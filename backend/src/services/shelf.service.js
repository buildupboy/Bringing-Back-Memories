// 내 기록 — 책장 · 디지털 앨범 뷰어 · 복원 사진 모음 · 다시 만들기 (노션 N-06 ~ N-09)
import {
  PRODUCT_LABEL,
  REORDER_LABEL,
  REORDER_PRICE,
  STEP_TEMPLATES,
  stepTemplateFor,
} from '../constants/records.js';
import { CHECKOUT_RULES, ORDER_KIND, ORDER_STATUS } from '../constants/checkout.js';
import * as orderRepository from '../repositories/order.repository.js';
import * as photoRepository from '../repositories/photo.repository.js';
import * as albumRepository from '../repositories/album.repository.js';
import { listVoices } from './voice.service.js';
import { optionsFor } from './productOrder.service.js';
import { toDbProductType } from '../constants/products.js';
import * as projectMediaRepository from '../repositories/projectMedia.repository.js';
import * as projectMemberRepository from '../repositories/projectMember.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as historyRepository from '../repositories/projectStatusHistory.repository.js';
import * as storageSettingRepository from '../repositories/storageSetting.repository.js';
import { AppError } from '../utils/AppError.js';
import { addMinutes, DAY_MS } from '../utils/dates.js';
import { int, oneOf } from '../utils/validate.js';
import { getOwnedProject } from './projectTimeline.js';
import { retentionInfo } from './my.service.js';

async function completedBooks(userId) {
  const books = await projectRepository.findAllByOwner(userId, ['completed']);
  return books.sort((a, b) => (b.completed_at ?? '').localeCompare(a.completed_at ?? ''));
}

const toBook = (p) => ({
  id: p.id,
  title: p.title,
  productType: p.product_type,
  productLabel: PRODUCT_LABEL[p.product_type],
  year: p.completed_at ? new Date(p.completed_at).getFullYear() : null,
  pageCount: p.page_count ?? null,
  coverTone: p.cover_tone ?? 0,
  hasPhysical: Boolean(p.has_physical),
  completedAt: p.completed_at,
});

// 고를 수 있는 다시 만들기
//   - 디지털로만 받은 책: 「추가 1권」 대신 「실물로 바꾸기(차액만)」 — 같은 책 실물을 정가로 또 사게 하지 않는다
//   - 디지털본은 책마다 한 번이면 된다 → 「디지털 함께 받기」는 새 책인 「개정판」에서만 (priceReorder 참고)
function reorderOptions(project) {
  const type = project.product_type;
  const options = [
    { type: 'revision', label: REORDER_LABEL.revision, price: REORDER_PRICE.revision[type], description: '새로 올라온 사진을 더해 다시 제작 · 기존 사진은 다시 복원하지 않아요' },
  ];
  if (project.has_physical) {
    options.unshift({ type: 'extra_copy', label: REORDER_LABEL.extra_copy, price: REORDER_PRICE.extra_copy[type], description: '같은 책을 한 권 더 · 다른 주소로 선물 발송 가능' });
  } else {
    options.unshift({
      type: 'to_physical',
      label: REORDER_LABEL.to_physical,
      price: Math.max(0, REORDER_PRICE.physical[type] - (project.digital_price_paid ?? 0)),
      description: '디지털로만 받은 책을 실물로 · 차액만 결제',
    });
  }
  return options;
}

// GET /shelf
export async function getShelf(userId) {
  const books = await completedBooks(userId);
  const ids = books.map((b) => b.id);
  const photos = (await photoRepository.findAllByProjects(ids)).filter((p) => p.status === 'restored');
  const voiceSummary = await listVoices(userId);

  // 가족 공동 보관함: 가장 많이 공유된 책 기준
  let vault = null;
  for (const book of books) {
    const shared = (await projectMemberRepository.findAllByProject(book.id)).filter((m) => m.role !== 'owner');
    if (shared.length > (vault?.sharedCount ?? 0)) {
      vault = { projectId: book.id, title: book.title, sharedCount: shared.length, members: shared.map((m) => m.display_name) };
    }
  }

  // 다시 만들기 박스: 디지털만 산 책이 있으면 「실물로 바꾸기 (차액만)」를 먼저 띄운다
  const digitalOnly = books.find((b) => !b.has_physical) ?? null;
  const featured = books.find((b) => b.has_physical) ?? null; // 「추가 1권」은 실물로 받은 책만 (디지털만 받은 책은 위 「실물로 바꾸기」)
  return {
    books: books.map(toBook),
    restoredPhotos: { count: photos.length },
    // 목소리 모음 요약 — 모든 책 · 사진첩 목소리 QR (화면은 /records/shelf/voices)
    voices: { count: voiceSummary.count, totalMinutes: Math.round(voiceSummary.totalSec / 60) },
    vault,
    reorder: featured && {
      projectId: featured.id,
      title: featured.title,
      extraCopyPrice: REORDER_PRICE.extra_copy[featured.product_type],
    },
    toPhysical: digitalOnly && {
      projectId: digitalOnly.id,
      title: digitalOnly.title,
      price: Math.max(0, REORDER_PRICE.physical[digitalOnly.product_type] - (digitalOnly.digital_price_paid ?? 0)),
    },
  };
}

async function getOwnedBook(userId, projectId) {
  const project = await getOwnedProject(userId, projectId);
  if (project.status !== 'completed') {
    throw new AppError(404, 'BOOK_NOT_FOUND', '아직 완성되지 않은 기록이에요.');
  }
  return project;
}

const CHAPTERS = {
  'photo-album': ['처음 만난 날', '우리 집', '함께 떠난 곳', '지금의 우리'],
  'recipe-book': ['김치와 장', '밥상', '명절 음식', '할머니의 말'],
  'letter-book': ['첫 편지', '멀리서', '다시 만나', '답장'],
  'nfc-keyring': ['목소리', '영상'],
};

// GET /shelf/:id/viewer — 디지털 앨범 (N-07, MVP 에서는 시안 수준)
//   실물 책의 QR 과 같은 기록 페이지를 쓴다. 페이지 안 재생 카드로 QR 없이 바로 재생.
export async function getViewer(userId, projectId) {
  const book = await getOwnedBook(userId, projectId);
  const chapters = CHAPTERS[book.product_type] ?? CHAPTERS['photo-album'];
  if (projectRepository.isDbProject(book) && book.product_type === 'photo-album') {
    const photos = (await albumRepository.listPhotos(book.id))
      .filter((photo) => photo.selection_status === 'included' && photo.original_path);
    const pageCount = Math.max(1, photos.length);
    const per = Math.ceil(pageCount / chapters.length);
    const pages = await Promise.all(Array.from({ length: pageCount }, async (_, i) => {
      const photo = photos[i];
      return {
        no: i + 1,
        tone: (i * 5 + (book.cover_tone ?? 0)) % 6,
        layout: i % 3,
        chapter: chapters[Math.min(chapters.length - 1, Math.floor(i / per))],
        caption: photo?.title ?? photo?.file_name ?? null,
        photoUrl: photo ? await albumRepository.signedUrl(photo.original_bucket, photo.original_path) : null,
        media: await Promise.all((photo?.photo_media ?? []).map(async (item) => ({
          id: item.id,
          kind: item.kind,
          title: item.file_name || photo?.title || (item.kind === 'voice' ? '사진에 연결된 음성' : '사진에 연결된 영상'),
          durationSec: item.duration_seconds,
          mimeType: item.mime_type,
          url: await albumRepository.signedUrl(item.bucket, item.path),
        }))),
      };
    }));
    return {
      ...toBook(book), pageCount,
      toc: chapters.map((title, i) => ({ title, page: i * per + 1 })),
      pages, shareable: true,
    };
  }
  const media = await projectMediaRepository.findAllByProjects([book.id]);
  const pageCount = book.page_count ?? 24;
  const per = Math.ceil(pageCount / chapters.length);
  return {
    ...toBook(book),
    pageCount,
    toc: chapters.map((title, i) => ({ title, page: i * per + 1 })),
    pages: Array.from({ length: pageCount }, (_, i) => {
      const no = i + 1;
      const item = media.find((m) => m.page_no === no);
      return {
        no,
        tone: (i * 5 + (book.cover_tone ?? 0)) % 6,
        layout: i % 3,
        chapter: chapters[Math.min(chapters.length - 1, Math.floor(i / per))],
        media: item ? { id: item.id, kind: item.kind, title: item.title, durationSec: item.duration_sec } : null,
      };
    }),
    shareable: true,
    // TODO(N-07): PDF 받기 · 공유 링크 발급은 제작 파트의 완성물 파일이 생기면 연결
  };
}

// GET /shelf/photos — 복원 사진 모음 (N-08)
export async function getRestoredPhotos(userId) {
  const books = await completedBooks(userId);
  const mockPhotos = (await photoRepository.findAllByProjects(books.map((b) => b.id))).filter(
    (p) => p.status === 'restored',
  );
  const groups = new Map();
  for (const p of mockPhotos) {
    const key = p.year_label ?? '연도 모름';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({
      id: p.id,
      tone: p.tone ?? 0,
      caption: p.caption,
      bookTitle: books.find((b) => b.id === p.project_id)?.title ?? null,
      width: p.width,
      height: p.height,
      originalUrl: p.original_url ?? null,
      restoredUrl: p.restored_url ?? null,
      originalDownloadUrl: p.original_download_url ?? null,
      restoredDownloadUrl: p.restored_download_url ?? null,
    });
  }
  const dbBooks = books.filter(projectRepository.isDbProject);
  const [dbPhotos, restoreResults] = await Promise.all([
    Promise.all(dbBooks.map((book) => albumRepository.listPhotos(book.id))),
    albumRepository.listCompletedRestorationResults(dbBooks.map((book) => book.id)),
  ]);
  const projectById = new Map(dbBooks.map((book) => [book.id, book]));
  const latestRestoreByPhoto = new Map();
  for (const result of restoreResults) {
    if (!latestRestoreByPhoto.has(result.photo_id)) latestRestoreByPhoto.set(result.photo_id, result);
  }
  for (const photo of dbPhotos.flat()) {
    const result = latestRestoreByPhoto.get(photo.id);
    if (!result?.restored_bucket || !result.restored_path || !photo.original_path) continue;
    const book = projectById.get(photo.project_id);
    const key = photo.taken_on ? String(photo.taken_on).slice(0, 4) : '연도 모름';
    const filename = `${photo.file_name || photo.title || photo.id}.jpg`;
    if (!groups.has(key)) groups.set(key, []);
    const [originalUrl, restoredUrl, originalDownloadUrl, restoredDownloadUrl] = await Promise.all([
      albumRepository.signedUrl(photo.original_bucket, photo.original_path),
      albumRepository.signedUrl(result.restored_bucket, result.restored_path),
      albumRepository.signedDownloadUrl(photo.original_bucket, photo.original_path, `original-${filename}`),
      albumRepository.signedDownloadUrl(result.restored_bucket, result.restored_path, `restored-${filename}`),
    ]);
    groups.get(key).push({
      id: photo.id, tone: 0, caption: photo.title ?? photo.file_name ?? '', bookTitle: book?.title ?? null,
      width: photo.width ?? null, height: photo.height ?? null,
      originalUrl, restoredUrl, originalDownloadUrl, restoredDownloadUrl,
    });
  }
  const total = [...groups.values()].reduce((sum, items) => sum + items.length, 0);
  const storage = await storageSettingRepository.findByUser(userId);
  return {
    total,
    groups: [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'ko'))
      .map(([yearLabel, items]) => ({ yearLabel, count: items.length, photos: items })),
    retention: retentionInfo(storage),
  };
}

// ── 책 설정 (표지 · 디지털 함께 받기 · 선물 포장 · 둘째 권부터 할인) ──
// 가격표는 만들기 주문과 같은 product_options (DB). 다시 만들기 기본값(REORDER_PRICE)에 설정 추가금을 더한다.
const REORDER_MAX_QUANTITY = 10;

function indexSettings(rows) {
  const covers = rows.filter((r) => r.kind === 'cover');
  const digital = rows.find((r) => r.kind === 'digital') ?? null;
  const gift = rows.find((r) => r.kind === 'gift_wrap') ?? null;
  return {
    covers: covers.map((c) => ({ code: c.code, label: c.label ?? c.code, priceDelta: c.price_delta, isDefault: Boolean(c.is_default ?? c.code === 'hard') })),
    digital: digital && { label: digital.label ?? '디지털 함께 받기', priceDelta: digital.price_delta },
    giftWrap: gift && { label: gift.label ?? '선물 포장 · 메시지 카드', priceDelta: gift.price_delta },
    extraCopyRate: Number(rows.find((r) => r.kind === 'extra_copy')?.discount_rate ?? 0),
    maxQuantity: REORDER_MAX_QUANTITY,
  };
}

// 다시 만들기 금액 — 프론트가 보여주는 합계도 같은 식이지만, 결제 금액은 항상 이 서버 계산이다
function priceReorder(option, settings, { quantity, cover, addDigital, giftWrap }) {
  const coverRow = cover ? settings.covers.find((c) => c.code === cover) : null;
  if (cover && !coverRow) throw new AppError(400, 'INVALID_INPUT', '고를 수 없는 표지예요.');
  const unitPrice = option.price + (coverRow?.priceDelta ?? 0) + (addDigital && settings.digital ? settings.digital.priceDelta : 0);
  const gift = giftWrap && settings.giftWrap ? settings.giftWrap.priceDelta : 0;
  const amount = Math.round(unitPrice + unitPrice * (quantity - 1) * (1 - settings.extraCopyRate) + gift);
  return { unitPrice, amount, coverLabel: coverRow?.label ?? null, giftWrapFee: gift };
}

async function settingsFor(book) {
  return indexSettings(await optionsFor(toDbProductType(book.product_type)));
}

// GET /shelf/:id/reorder — 다시 만들기 선택지 (N-09) + 책 설정
export async function getReorderOptions(userId, projectId) {
  const book = await getOwnedBook(userId, projectId);
  return { book: toBook(book), options: reorderOptions(book), settings: await settingsFor(book) };
}

// POST /shelf/:id/reorder — 다시 만들기 (추가 1권 / 실물 전환 / 개정판)
//   여기서는 "결제 전 주문서"만 만든다. 금액은 서버 가격표로 계산하고, 프론트는 /checkout/:orderId 로 넘어간다.
//   제작(프로젝트 생성)은 결제가 끝난 뒤 order.service 가 fulfillReorder 를 불러서 시작한다.
export async function reorder(userId, projectId, body = {}) {
  const book = await getOwnedBook(userId, projectId);
  const options = reorderOptions(book);
  const type = oneOf(body.type, '다시 만들기 종류', options.map((o) => o.type));
  const option = options.find((o) => o.type === type);
  const quantity = type === 'extra_copy' ? int(body.quantity ?? 1, '수량', { min: 1, max: REORDER_MAX_QUANTITY }) : 1;
  // 책 설정 — 디지털본은 책마다 한 번이면 되므로 「디지털 함께 받기」는 새 책인 개정판에서만 받는다
  const settings = await settingsFor(book);
  const cover = body.cover ? String(body.cover) : (settings.covers.find((c) => c.isDefault)?.code ?? null);
  const addDigital = type === 'revision' && body.addDigital === true;
  const giftWrap = body.giftWrap === true;
  const price = priceReorder(option, settings, { quantity, cover, addDigital, giftWrap });
  const settingLabel = [price.coverLabel, addDigital && '디지털 함께', giftWrap && '선물 포장'].filter(Boolean).join(' · ');

  const now = new Date().toISOString();
  const order = await orderRepository.insert({
    user_id: userId,
    kind: ORDER_KIND.REORDER,
    status: ORDER_STATUS.PENDING,
    order_no: null, // 결제가 끝나면 붙인다
    title: `${book.title} · ${REORDER_LABEL[type]}`,
    coupon_kind: type, // 쿠폰 적용 범위 판단용 (revision 전용 쿠폰 등)
    items: [
      {
        label: [REORDER_LABEL[type], settingLabel].filter(Boolean).join(' · '),
        title: book.title,
        productType: book.product_type,
        productLabel: PRODUCT_LABEL[book.product_type],
        deliveryType: addDigital ? 'print_digital' : 'print',
        coverTone: book.cover_tone ?? 0,
        unitPrice: price.unitPrice,
        quantity,
        amount: price.amount,
        options: { cover, addDigital, giftWrap },
      },
    ],
    payload: { sourceProjectId: book.id, type, quantity, cover, addDigital, giftWrap },
    shipping: null,
    expires_at: addMinutes(now, CHECKOUT_RULES.ORDER_EXPIRE_HOURS * 60),
  });

  return {
    orderId: order.id,
    type,
    label: REORDER_LABEL[type],
    quantity,
    amount: price.amount,
    paymentRequired: true,
  };
}

// 결제 완료 후 — 새 프로젝트를 만들고 제작 단계를 시작한다. (order.service 만 부른다)
export async function fulfillReorder(userId, order) {
  const { sourceProjectId, type, quantity } = order.payload;
  const book = await getOwnedProject(userId, sourceProjectId);
  const now = new Date().toISOString();
  const isRevision = type === 'revision';
  const created = await projectRepository.insert({
    owner_id: userId,
    product_type: book.product_type,
    title: isRevision ? `${book.title} 개정판` : book.title,
    intake_method: 'mobile',
    status: isRevision ? 'draft' : 'producing',
    order_no: order.order_no,
    order_id: order.id,
    thumb_tone: book.thumb_tone ?? 0,
    page_count: book.page_count,
    reorder_of: book.id,
    reorder_type: type,
    quantity,
    shipping: order.shipping,
    has_physical: true,
  });

  // 추가 1권 · 실물 전환은 편집이 끝난 책이라 인쇄부터. 개정판은 처음 단계부터.
  const template = isRevision ? stepTemplateFor(book.product_type, 'mobile') : STEP_TEMPLATES.reprint;
  let expected = Date.now();
  for (const [i, step] of template.entries()) {
    const state = i === 0 ? 'done' : i === 1 ? 'current' : 'pending';
    if (state !== 'done') expected += step.days * DAY_MS;
    await historyRepository.insert({
      project_id: created.id,
      seq: i + 1,
      key: step.key,
      label: step.label,
      state,
      needs_customer: step.needsCustomer,
      action: step.action,
      occurred_at: state === 'done' ? now : null,
      expected_at: state === 'done' ? null : new Date(expected).toISOString(),
      detail: i === 0 ? `「${book.title}」 ${REORDER_LABEL[type]} · 결제 완료` : null,
      progress_text: null,
      due_at: null,
    });
  }
  await projectRepository.update(created.id, { expected_arrival_at: new Date(expected).toISOString() });
  return created;
}
