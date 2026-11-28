// service: 비즈니스 로직. 여러 repository 를 조합하고, 규칙 위반은 AppError 로 throw 한다.
// req/res 를 모른다. supabase 를 직접 부르지 않는다.
//
// 홈 메인 (H-01) · 질문 시트 (H-07) · 시기 제안 (H-08) · 추천 (H-06) · 검색 (H-10)
// 홈 상태는 B → D → C → A 순서로 판정한다.
//   B 만드는 중   : 진행 중인 프로젝트가 있다 (draft · completed · canceled 제외)
//   D 책장       : 진행 중은 없고 완성된 책이 있다
//   C 보관함     : 위 둘 다 없고, 올린 사진이 100장 이상
//   A 처음       : 그 밖 (비로그인 포함)
import * as anniversaryRepository from '../repositories/anniversary.repository.js';
import * as anniversarySuggestionRepository from '../repositories/anniversary_suggestion.repository.js';
import * as homePromptRepository from '../repositories/home_prompt.repository.js';
import * as photoRepository from '../repositories/photo.repository.js';
import * as productOptionRepository from '../repositories/product_option.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as projectStatusHistoryRepository from '../repositories/project_status_history.repository.js';
import * as proofRepository from '../repositories/proof.repository.js';
import * as recommendationRepository from '../repositories/recommendation.repository.js';
import * as recommendationItemRepository from '../repositories/recommendation_item.repository.js';
import * as seasonGuideProgressRepository from '../repositories/season_guide_progress.repository.js';
import * as seasonGuideRepository from '../repositories/season_guide.repository.js';
import * as searchHistoryRepository from '../repositories/search_history.repository.js';
import * as showcaseStoryRepository from '../repositories/showcase_story.repository.js';
import * as userRepository from '../repositories/user.repository.js';
import { AppError } from '../utils/AppError.js';
import { addDays, daysUntil, monthDayLabel, todayKst } from '../utils/date.js';
import { toMediaUrl } from '../utils/media.js';
import { PRODUCT_LABEL, toClientType } from '../utils/productType.js';
import { assertUuid } from '../utils/validate.js';
import { toStoryCard } from './story.service.js';

const IN_PROGRESS = ['collecting', 'in_production', 'awaiting_customer', 'revising', 'confirmed', 'printing', 'shipping'];
const ARCHIVE_PHOTOS_FOR_C = 100;
const ANNIVERSARY_WINDOW_DAYS = 120; // 이 기간 안에 돌아오는 기념일만 홈에 띄운다
const RECO_LIMIT = { B: 1, C: 5, D: 1 };
const DISMISS_DAYS = 30; // '관심 없음' 후 다시 안 보이는 기간
const BANNER_COUNT = 3;

const STATUS_SUB = {
  collecting: '가족 자료를 모으는 중',
  in_production: 'RE가 만드는 중',
  awaiting_customer: '시안 확인을 기다리는 중',
  revising: '수정 작업 중',
  confirmed: '시안 확정 · 주문을 기다리는 중',
  printing: '인쇄 중',
  shipping: '배송 중',
};

const BEFORE_AFTER = {
  photobook: ['원본', '복원 후'],
  recipebook: ['손글씨', '정리본'],
  letterbook: ['손편지', '서간집'],
  keyring: ['녹음 파일', 'NFC 키링'],
};

const GROUPED_BY = {
  photo_group: '보관함에서 날짜와 장소가 같은 사진을 묶었어요',
  recipe_notes: '보관함에서 ‘레시피 메모’로 올린 사진을 묶었어요',
  letters: '보관함에서 ‘편지’로 올린 자료를 묶었어요',
  voice: '보관함에서 ‘음성’으로 올린 파일을 묶었어요',
};

// 기존 예시 API — GET /home/summary (상품 4종 · 기본가는 product_options 의 base 행)
const PRODUCT_ORDER = ['photobook', 'recipebook', 'letterbook', 'keyring'];

export async function getSummary() {
  const rows = await productOptionRepository.findActiveBase();
  const products = rows
    .sort((a, b) => PRODUCT_ORDER.indexOf(a.product_type) - PRODUCT_ORDER.indexOf(b.product_type))
    .map((r) => ({
      type: toClientType(r.product_type),
      name: PRODUCT_LABEL[r.product_type] ?? r.product_type,
      description: r.description ?? '',
      startPrice: r.price_delta,
    }));

  return {
    headline: '잊고 지낸 기억을, 다시 손에 잡히는 책으로.',
    products,
  };
}

// ---------------------------------------------------------------------
// H-01 홈 메인
// ---------------------------------------------------------------------
export async function getHome(user) {
  const stories = await showcaseStoryRepository.findPublished();
  const home = {
    state: 'A',
    userName: null,
    banners: [],
    stories: [],
    prompts: [],
    seasonGuide: null,
    recommendations: [],
    archivePhotoCount: 0,
    todos: [],
    activeProject: null,
    shelfBook: null,
    anniversary: null,
  };

  let leadProductType = null; // 배너 맨 앞에 올 이야기의 품목

  if (user) {
    const [profile, projects] = await Promise.all([userRepository.findById(user.id), projectRepository.findAllByUser(user.id)]);
    home.userName = profile?.name ?? null;

    const visible = projects.filter((p) => p.status !== 'draft' && p.status !== 'canceled');
    const active = visible.filter((p) => IN_PROGRESS.includes(p.status));
    const completed = visible.filter((p) => p.status === 'completed');
    // 보관함 테이블이 따로 없어서, 내 프로젝트(취소 제외)에 올린 사진 전체를 보관함으로 센다
    const photoCount = await photoRepository.countByProjects(projects.filter((p) => p.status !== 'canceled').map((p) => p.id));

    if (active.length) home.state = 'B';
    else if (completed.length) home.state = 'D';
    else if (photoCount >= ARCHIVE_PHOTOS_FOR_C) home.state = 'C';

    if (home.state === 'B') {
      home.todos = await buildTodos(active);
      home.activeProject = toActiveProject(active[0]);
    }
    if (home.state === 'C') {
      home.archivePhotoCount = photoCount;
      leadProductType = 'photobook';
    }
    if (home.state === 'D') {
      home.shelfBook = { ...toShelfBook(completed[0]), totalBooks: completed.length };
      leadProductType = stories.find((s) => s.product_type !== completed[0].product_type)?.product_type ?? null;
    }
    if (home.state !== 'A') {
      const [anniversary, recommendations] = await Promise.all([
        findUpcomingAnniversary(user.id),
        findRecommendationCards(user.id, RECO_LIMIT[home.state]),
      ]);
      home.anniversary = anniversary;
      home.recommendations = recommendations;
    }
  }

  if (home.state === 'A') {
    const [prompts, guide] = await Promise.all([homePromptRepository.findActive(), seasonGuideRepository.findCurrent(todayKst())]);
    home.prompts = prompts.map((p) => ({
      id: p.id,
      question: p.question,
      answerHint: p.answer_hint,
      productType: toClientType(p.product_type),
    }));
    home.seasonGuide = guide && { id: guide.id, seasonLabel: guide.season_label, title: guide.title };
  }

  // 배너: 상태에 맞는 품목 이야기를 맨 앞으로. 목록에서는 배너 맨 앞 이야기만 뺀다.
  const ordered = leadProductType
    ? [...stories.filter((s) => s.product_type === leadProductType), ...stories.filter((s) => s.product_type !== leadProductType)]
    : stories;
  home.banners = ordered.slice(0, BANNER_COUNT).map(toStoryCard);
  home.stories = stories.filter((s) => s.id !== ordered[0]?.id).map(toStoryCard);

  return home;
}

// 지금 해야 할 일: 도착한 시안 + 고객 답이 필요한 단계. 마감이 가까운 순
async function buildTodos(activeProjects) {
  const ids = activeProjects.map((p) => p.id);
  const titleOf = Object.fromEntries(activeProjects.map((p) => [p.id, p.title]));
  const [proofs, steps] = await Promise.all([
    proofRepository.findSentByProjects(ids),
    projectStatusHistoryRepository.findWaitingCustomerByProjects(ids),
  ]);
  const todos = [
    ...proofs.map((p) => ({
      id: p.id,
      kind: '시안 승인',
      text: p.version > 1 ? `${p.version}차 시안 도착` : '시안 도착',
      project: titleOf[p.project_id],
      sub: `수정 ${p.free_revisions_left}회 남음`,
      dday: p.respond_due_at ? daysUntil(p.respond_due_at) : null,
      projectId: p.project_id,
    })),
    ...steps.map((s) => ({
      id: s.id,
      kind: s.label,
      text: s.detail ?? '확인이 필요해요',
      project: titleOf[s.project_id],
      sub: s.expected_at ? `${monthDayLabel(s.expected_at)}까지` : '답해야 다음 단계로 넘어가요',
      dday: s.expected_at ? daysUntil(s.expected_at) : null,
      projectId: s.project_id,
    })),
  ];
  return todos.sort((a, b) => (a.dday ?? Infinity) - (b.dday ?? Infinity));
}

function toActiveProject(p) {
  return {
    id: p.id,
    title: p.title,
    productType: toClientType(p.product_type),
    stepLabel: `${p.current_step}/${p.total_steps}단계`,
    step: p.current_step,
    totalSteps: p.total_steps,
    sub: STATUS_SUB[p.status] ?? '',
  };
}

function toShelfBook(p) {
  return {
    id: p.id,
    title: p.title,
    productType: toClientType(p.product_type),
    sub: `${PRODUCT_LABEL[p.product_type] ?? ''} · 완성`,
  };
}

// 매년 반복하는 기념일은 올해(지났으면 내년) 날짜로 바꿔서 가장 가까운 것 1개
async function findUpcomingAnniversary(userId) {
  const today = todayKst();
  const [anniversaries, suggestions] = await Promise.all([
    anniversaryRepository.findAllByUser(userId),
    anniversarySuggestionRepository.findSentByUser(userId),
  ]);
  const upcoming = anniversaries
    .map((a) => ({ ...a, next: nextOccurrence(a, today) }))
    .filter((a) => a.next && daysUntil(a.next) <= ANNIVERSARY_WINDOW_DAYS)
    .sort((a, b) => a.next.localeCompare(b.next))[0];
  if (!upcoming) return null;

  const hasSuggestion = suggestions.some((s) => s.anniversary_id === upcoming.id);
  return {
    dday: daysUntil(upcoming.next),
    title: `${upcoming.name} · ${monthDayLabel(upcoming.next)}`,
    sub: hasSuggestion ? '미리 만든 시안이 있어요' : '지금 시작하면 날짜에 맞춰 받을 수 있어요',
  };
}

function nextOccurrence(anniversary, today) {
  const date = String(anniversary.date).slice(0, 10);
  if (!anniversary.repeat_yearly) return date >= today ? date : null;
  const thisYear = `${today.slice(0, 4)}${date.slice(4)}`;
  return thisYear >= today ? thisYear : `${Number(today.slice(0, 4)) + 1}${date.slice(4)}`;
}

async function findRecommendationCards(userId, limit) {
  const recos = await recommendationRepository.findVisibleByUser(userId, todayKst(), limit);
  const thumbs = await findThumbnails(recos.map((r) => r.id));
  return recos.map((r) => ({
    id: r.id,
    productType: toClientType(r.product_type),
    title: r.title,
    reason: r.reason,
    photoCount: r.item_count,
    restoreCount: r.restore_count ?? 0,
    thumbnailUrl: thumbs[r.id] ?? null,
  }));
}

// 추천마다 첫 번째 사진을 대표 이미지로
async function findThumbnails(recommendationIds) {
  const items = await recommendationItemRepository.findPhotosByRecommendations(recommendationIds);
  const firstPhotoOf = {};
  for (const item of items) firstPhotoOf[item.recommendation_id] ??= item.item_id;
  const photos = await photoRepository.findByIds(Object.values(firstPhotoOf));
  const urlOf = Object.fromEntries(photos.map((p) => [p.id, toMediaUrl(p.original_path, p.original_bucket)]));
  return Object.fromEntries(Object.entries(firstPhotoOf).map(([recoId, photoId]) => [recoId, urlOf[photoId] ?? null]));
}

// ---------------------------------------------------------------------
// H-07 질문 시트
// ---------------------------------------------------------------------
export async function getPrompt(id) {
  assertUuid(id, 'PROMPT_NOT_FOUND', '질문을 찾을 수 없어요.');
  const p = await homePromptRepository.findActiveById(id);
  if (!p) throw new AppError(404, 'PROMPT_NOT_FOUND', '질문을 찾을 수 없어요.');
  const [beforeLabel, afterLabel] = BEFORE_AFTER[p.product_type] ?? ['원본', '결과'];
  return {
    id: p.id,
    productType: toClientType(p.product_type),
    question: p.question,
    answerHint: p.answer_hint,
    chip: p.chip_label ?? p.question,
    lead: null,
    beforeLabel,
    afterLabel,
    beforeImageUrl: toMediaUrl(p.before_image_path),
    afterImageUrl: toMediaUrl(p.after_image_path),
    steps: p.steps ?? [],
  };
}

// ---------------------------------------------------------------------
// H-08 시기 제안
// ---------------------------------------------------------------------
async function findGuideOr404(id) {
  assertUuid(id, 'GUIDE_NOT_FOUND', '가이드를 찾을 수 없어요.');
  const guide = await seasonGuideRepository.findActiveById(id);
  if (!guide) throw new AppError(404, 'GUIDE_NOT_FOUND', '가이드를 찾을 수 없어요.');
  return guide;
}

export async function getSeasonGuide(user, id) {
  const guide = await findGuideOr404(id);
  const progress = user ? await seasonGuideProgressRepository.find(user.id, guide.id) : null;
  return {
    id: guide.id,
    seasonLabel: guide.season_label,
    title: guide.title,
    lead: null,
    dday: guide.target_date ? daysUntil(guide.target_date) : null,
    productType: guide.product_type ? toClientType(guide.product_type) : null,
    checklist: guide.checklist ?? [],
    questions: guide.questions ?? [],
    checkedItems: progress?.checked_items ?? [],
  };
}

export async function saveSeasonGuideProgress(user, id, checkedItems) {
  const guide = await findGuideOr404(id);
  const validIds = new Set((guide.checklist ?? []).map((c) => c.id));
  if (!Array.isArray(checkedItems) || !checkedItems.every((c) => validIds.has(c))) {
    throw new AppError(400, 'INVALID_INPUT', 'checkedItems 는 체크리스트 id 배열이어야 해요.');
  }
  await seasonGuideProgressRepository.upsert(user.id, guide.id, [...new Set(checkedItems)]);
  return null;
}

// ---------------------------------------------------------------------
// H-06 추천 상세
// ---------------------------------------------------------------------
export async function getRecommendation(user, id) {
  assertUuid(id, 'RECOMMENDATION_NOT_FOUND', '추천을 찾을 수 없어요.');
  const r = await recommendationRepository.findByIdForUser(user.id, id);
  if (!r) throw new AppError(404, 'RECOMMENDATION_NOT_FOUND', '추천을 찾을 수 없어요.');
  const [thumbs, anniversary] = await Promise.all([
    findThumbnails([r.id]),
    r.anniversary_id ? anniversaryRepository.findByIdForUser(user.id, r.anniversary_id) : null,
  ]);
  const next = anniversary && nextOccurrence(anniversary, todayKst());
  return {
    id: r.id,
    thumbnailUrl: thumbs[r.id] ?? null,
    productType: toClientType(r.product_type),
    title: r.title,
    cardTitle: r.title,
    reason: r.reason,
    groupedBy: GROUPED_BY[r.type] ?? '',
    photoCount: r.item_count,
    restoreCount: r.restore_count ?? 0,
    bookSummary: {
      title: PRODUCT_LABEL[r.product_type] ?? '',
      spec: r.restore_count ? `자료 ${r.item_count}개 · 복원 ${r.restore_count}장 포함` : `자료 ${r.item_count}개`,
    },
    anniversary: next && {
      label: `${monthDayLabel(next)}, ${anniversary.name}`,
      note: '지금 시작하면 날짜에 맞춰 받을 수 있어요',
    },
  };
}

export async function dismissRecommendation(user, id) {
  assertUuid(id, 'RECOMMENDATION_NOT_FOUND', '추천을 찾을 수 없어요.');
  const updated = await recommendationRepository.dismiss(user.id, id, addDays(todayKst(), DISMISS_DAYS));
  if (!updated.length) throw new AppError(404, 'RECOMMENDATION_NOT_FOUND', '추천을 찾을 수 없어요.');
  return null;
}

// ---------------------------------------------------------------------
// H-10 검색
// ---------------------------------------------------------------------
const SCOPES = ['all', 'mine', 'stories'];

// PostgREST or() 필터를 깨뜨리는 문자는 지운다
const cleanTerm = (q) => String(q ?? '').replace(/[,()%*\\]/g, ' ').trim().slice(0, 50);

export async function search(user, q, scope = 'all') {
  if (!SCOPES.includes(scope)) throw new AppError(400, 'INVALID_INPUT', 'scope 는 all · mine · stories 중 하나예요.');
  const term = cleanTerm(q);
  if (term.length < 2) return { mine: [], stories: [] };

  const wantMine = user && scope !== 'stories';
  const [mine, stories] = await Promise.all([
    wantMine ? searchMine(user.id, term) : [],
    scope === 'mine' ? [] : showcaseStoryRepository.searchPublished(term),
  ]);
  if (user) await searchHistoryRepository.insert(user.id, term);

  return {
    mine,
    stories: stories.map((s) => ({ id: s.slug, title: s.title, familyLabel: s.family_label, durationSec: s.duration_sec })),
  };
}

async function searchMine(userId, term) {
  const projects = await projectRepository.findAllByUser(userId);
  const visible = projects.filter((p) => p.status !== 'draft');
  const [matchedProjects, photos] = await Promise.all([
    projectRepository.searchByTitle(userId, term),
    photoRepository.searchByProjects(visible.map((p) => p.id), term),
  ]);
  const titleOf = Object.fromEntries(visible.map((p) => [p.id, p.title]));
  return [
    ...matchedProjects.map((p) => ({
      id: p.id,
      kind: 'project',
      icon: 'doc',
      title: p.title,
      sub: PRODUCT_LABEL[p.product_type] ?? '',
      to: `/records/${p.id}`,
    })),
    ...photos.map((ph) => ({
      id: ph.id,
      kind: 'photo',
      icon: 'image',
      title: ph.title ?? ph.place ?? '사진',
      sub: `사진 · ${titleOf[ph.project_id] ?? ''}`,
      to: `/records/${ph.project_id}`,
    })),
  ];
}

export async function getRecentSearches(user) {
  const rows = await searchHistoryRepository.findRecentByUser(user.id);
  return [...new Set(rows.map((r) => r.query))].slice(0, 10);
}
