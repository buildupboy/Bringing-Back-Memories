// 다른 가족이 만든 책 — 예시용 하드코딩 (DB 안 씀)

// DB 에 있는 책의 미리보기 페이지. key: 이야기 slug (book.storyId)
// 여기에 있으면 API 의 previewPages 대신 이걸 보여준다.
export const BOOK_PREVIEW_PAGES = {
  'grandma-recipe': [
    { pages: '표지', imageUrl: '/media/books/recipe-cover.jpg' },
    { pages: '1', imageUrl: '/media/books/recipe-p1.jpg' },
    { pages: '2', imageUrl: '/media/books/recipe-p2.jpg' },
    { pages: '3', imageUrl: '/media/books/recipe-p3.jpg' },
    { pages: '4', imageUrl: '/media/books/recipe-p4.jpg' },
    { pages: '5', imageUrl: '/media/books/recipe-p5.jpg' },
  ],
  // 가로형 A4 라서 이미지도 가로로 길다
  'dad-twenties': [
    { pages: '표지', imageUrl: '/media/books/dad-cover.jpg' },
    { pages: '1', imageUrl: '/media/books/dad-p1.jpg' },
    { pages: '2', imageUrl: '/media/books/dad-p2.jpg' },
    { pages: '3', imageUrl: '/media/books/dad-p3.jpg' },
    { pages: '4', imageUrl: '/media/books/dad-p4.jpg' },
    { pages: '5', imageUrl: '/media/books/dad-p5.jpg' },
  ],
};

// DB 에 책이 없는 이야기의 예시 책. key 는 이야기 slug 이고, 책 주소도 /home/books/<slug> 로 쓴다.
export const SAMPLE_BOOKS = {
  'letters-214': {
    id: 'letters-214',
    storyId: 'letters-214',
    productType: 'letter-book',
    title: '214통의 편지',
    familyLabel: '최○○ 님 부부',
    itemLabel: '편지 214통',
    pageCount: 236,
    specs: ['정사각형 190×190', '하드커버', '원본 필체 수록', '편지 214통'],
    materials: [
      { label: '손편지', value: '214' },
      { label: '복원한 글자', value: '37' },
      { label: '편지를 쓴 해', value: '30년' },
    ],
    previewPages: [
      { pages: '표지', imageUrl: '/media/books/letters-cover.jpg' },
      { pages: '1', imageUrl: '/media/books/letters-p1.jpg' },
      { pages: '2', imageUrl: '/media/books/letters-p2.jpg' },
      { pages: '3', imageUrl: '/media/books/letters-p3.jpg' },
      { pages: '4', imageUrl: '/media/books/letters-p4.jpg' },
      { pages: '5', imageUrl: '/media/books/letters-p5.jpg' },
    ],
  },
  'mom-voice-keyring': {
    id: 'mom-voice-keyring',
    storyId: 'mom-voice-keyring',
    productType: 'nfc-keyring',
    title: '엄마의 자장가',
    familyLabel: '박○○ 님 가족',
    itemLabel: '목소리 3개',
    pageCount: null,
    specs: ['NFC 키링', '지름 4cm', '선물 카드', '목소리 3개'],
    materials: [
      { label: '카세트테이프', value: '2' },
      { label: '담은 목소리', value: '3' },
      { label: '전체 길이', value: '3분 14초' },
    ],
    previewPages: [
      { pages: '키링', imageUrl: '/media/books/keyring-1.jpg' },
      { pages: '카드 앞', imageUrl: '/media/books/keyring-2.jpg' },
      { pages: '카드 뒤', imageUrl: '/media/books/keyring-3.jpg' },
      { pages: '재생 화면', imageUrl: '/media/books/keyring-4.jpg' },
    ],
  },
};

// 이야기 상세의 "이 가족이 만든 책" 카드용 한 줄 요약
export const sampleBookCard = (slug) => {
  const book = SAMPLE_BOOKS[slug];
  if (!book) return null;
  const spec = [book.specs[0], book.pageCount && `${book.pageCount}쪽`, book.specs.at(-1)].filter(Boolean).join(' · ');
  return { id: book.id, title: book.title, spec };
};
