// RE 첫 상품의 기획 사양. 실제 업체 발주를 보장하는 인쇄 데이터는 아니다.
export const LETTER_BOOK_CLASSIC = Object.freeze({
  id:'re-letter-book-classic', name:'RE Letter Book — Classic', vendor:'레드프린팅',
  product:'토너 무선 책자(컬러)', widthMm:148, heightMm:210, binding:'좌철 무선제본',
  cover:'스노우지 250g 후보 · 무광 코팅', paper:'백색 모조지 100g 후보',
  printing:'양면 컬러', targetPages:32, minimumQuantity:2,
  productUrl:'https://www.redprinting.co.kr/ko/product/item/PR/PRBKOPR',
});
export const MEMORY_KEYRING_CLASSIC = Object.freeze({
  id:'re-memory-keyring-classic', name:'RE Memory Keyring — Classic', vendor:'마플',
  product:'NFC 자유형 아크릴 키링(투명)', widthMm:50, heightMm:56, thicknessMm:3,
  material:'투명 아크릴', ring:'기본 메탈 고리', design:'딥브라운 · 봉투 심볼 · RE',
  minimumQuantity:1, card:'별도 동봉 안내 카드 · 55 × 85mm 제안',
  productUrl:'https://www.marpple.com/kr/product/detail?bp_id=8663',
});

export function validQuantity(value, minimum) {
  const quantity = Number(value);
  return Number.isSafeInteger(quantity) && quantity >= minimum;
}
export function letterBookOrderConfiguration(book, quantity) {
  return { ...book, specVersion:'classic-v1', template:'클래식', subtitle:book.subtitle ?? book.note ?? '', chapterMode:'없음', fontSize:'보통',
    letters:(book.letters || []).map(letter => ({...letter, font:'기본', fontSize:'보통', layout:'이미지 먼저'})),
    productSpec:LETTER_BOOK_CLASSIC, printOptions:book.format === '디지털 서간집' ? null : {quantity:Number(quantity)} };
}
export function keyringOrderConfiguration(draft) {
  const {color, material, productSpec, ...content} = draft;
  const shapeLabel = { rounded:'모서리 둥근 사각형', circle:'원형', heart:'하트' }[draft.keyringShape] || '모서리 둥근 사각형';
  return {...content, quantity:Number(draft.quantity), productSpec:{...MEMORY_KEYRING_CLASSIC, design:draft.keyringPhoto ? `앞면 사진 · ${shapeLabel}` : `사진 미선택 · ${shapeLabel}`}};
}

