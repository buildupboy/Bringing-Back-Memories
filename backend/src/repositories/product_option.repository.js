// 테이블: product_options — 품목 기본가 · 옵션 추가금 (운영자 seed)
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function findActiveByProductTypes(productTypes) {
  if (!productTypes.length) return [];
  return unwrap(
    await supabase
      .from('product_options')
      .select('product_type, kind, code, label, description, price_delta, discount_rate, is_default, sort_order')
      .eq('is_active', true)
      .in('product_type', productTypes)
      .order('sort_order', { ascending: true }),
  );
}

// 품목별 기본가 행 (kind = base) — 홈 요약 · 상품 카드
export async function findActiveBase() {
  return unwrap(
    await supabase
      .from('product_options')
      .select('product_type, description, price_delta')
      .eq('is_active', true)
      .eq('kind', 'base'),
  );
}
