// 사진첩 예상 견적 · 책에 저장된 사양으로 추가 요금 계산
import { FALLBACK_PRODUCT_OPTIONS } from '../constants/products.js';
import { supabase } from '../lib/supabase.js';
import * as albumRepository from '../repositories/album.repository.js';
import * as bookSpecRepository from '../repositories/book_spec.repository.js';
import * as productOptionRepository from '../repositories/product_option.repository.js';
import { priceAlbumExtras } from './albumPricing.js';

async function photobookOptions() {
  const rows = supabase ? await productOptionRepository.findActiveByProductTypes(['photobook']) : [];
  return rows.length ? rows : FALLBACK_PRODUCT_OPTIONS.filter((r) => r.product_type === 'photobook');
}

// 저장된 사양(book_specs)과 서버가 센 복원 · QR 수로 추가 요금을 계산한다. 결제 금액은 이 값만 쓴다.
export async function extrasForProject(projectId, optionRows) {
  const [specs, counts] = await Promise.all([bookSpecRepository.findByProjects([projectId]), albumRepository.countAddOns(projectId)]);
  const spec = specs[0];
  return priceAlbumExtras(optionRows, { pageCount: spec?.page_count, paper: spec?.paper, ...counts });
}

// POST /photos/albums/estimate — 화면이 보낸 값으로 미리 보는 견적. 청구 금액은 아니다.
export async function estimateAlbum(body = {}) {
  const options = await photobookOptions();
  const base = options.find((o) => o.kind === 'base')?.price_delta ?? 0;
  const extras = priceAlbumExtras(options, body);
  const included = options.find((o) => o.kind === 'page')?.included_qty ?? 0;
  const items = [
    { key: 'base', label: '앨범 기본 제작비', detail: included ? `내지 ${included}페이지 포함` : '', amount: base },
    ...extras.items.map(({ once, ...item }) => item),
  ];
  return { items, subtotal: base + extras.perCopy + extras.once, shippingNote: '배송비는 장바구니에서 확인해요.' };
}
