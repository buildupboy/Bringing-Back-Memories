// 상품 4종. /product/:type 의 type 값이며, 백엔드 projects.product_type 과 같은 문자열이다.
// 가격·설명 등 바뀌는 정보는 API 에서 받는다. 여기엔 라우팅/라벨용 최소 정보만.
export const PRODUCTS = [
  { type: 'photo-album', name: '사진첩 복원' },
  { type: 'recipe-book', name: '레시피북' },
  { type: 'letter-book', name: '서간집' },
  { type: 'integrated-book', name: '책 만들기' },
  { type: 'nfc-keyring', name: 'NFC 키링' },
];

// ＋만들기 시트에 뜨는 상품: 기존 4종 그대로. (통합 책 'integrated-book' 은 시트에 넣지 않는다)
export const CREATE_PRODUCTS = PRODUCTS.filter((product) => ['photo-album', 'recipe-book', 'letter-book', 'nfc-keyring'].includes(product.type));

export const findProduct = (type) => PRODUCTS.find((p) => p.type === type);
