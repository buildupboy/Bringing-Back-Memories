// repository: 테이블 1개당 파일 1개. supabase 쿼리는 여기서만 쓴다.
// 테이블: products
//
// TODO(home): products 테이블이 schema.sql 에 확정되면 아래 목업을 실제 쿼리로 교체한다.
//   import { supabase } from '../lib/supabase.js';
//   import { AppError } from '../utils/AppError.js';
//
//   export async function findAllActive() {
//     const { data, error } = await supabase
//       .from('products')
//       .select('type, name, description, start_price')
//       .eq('is_active', true)
//       .order('sort_order');
//     if (error) throw new AppError(500, 'DB_ERROR', error.message);
//     return data;
//   }

const MOCK_PRODUCTS = [
  {
    type: 'photo-album',
    name: '사진첩 복원',
    description: '바랜 사진을 복원해 한 권의 앨범으로',
    startPrice: 39000,
  },
  {
    type: 'recipe-book',
    name: '레시피북',
    description: '가족의 손맛을 기록한 요리책',
    startPrice: 29000,
  },
  {
    type: 'letter-book',
    name: '서간집',
    description: '오래된 손편지를 엮은 편지 모음집',
    startPrice: 32000,
  },
  {
    type: 'nfc-keyring',
    name: 'NFC 키링',
    description: '휴대폰을 대면 추억이 열리는 키링',
    startPrice: 15000,
  },
];

export async function findAllActive() {
  return MOCK_PRODUCTS;
}
