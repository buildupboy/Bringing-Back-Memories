// 홈 파트 목업 데이터. 백엔드 홈 API 가 준비되면 api/home.api.js 의 USE_MOCK 을 끄고 이 파일은 지운다.
// 이야기·가족 이름은 모두 예시다. 실제 서비스에는 동의한 고객 이야기만 싣는다.

const wait = (data, ms = 250) => new Promise((resolve) => setTimeout(() => resolve(structuredClone(data)), ms));

export const STORIES = [
  {
    id: 'grandma-recipe',
    category: 'recipe-book',
    title: '할머니의 레시피가 책이 되기까지',
    familyLabel: '김○○ 님 가족 · 3대',
    publishedLabel: '2026년 10월',
    durationSec: 51,
    videoUrl: '/media/story-grandma-recipe.mp4',
    thumbnailUrl: '/media/story-grandma-recipe.jpg',
    tone: 'warm',
    summary:
      '할머니의 김치찌개는 계량이 없었어요. 명절마다 딸들이 영상을 찍고, 할머니가 말로 설명한 걸 RE가 숫자로 바꿨어요.',
    subtitles: ['“엄마, 이거 몇 숟갈이야?”', '“그냥 눈대중이지 뭐”'],
    interview: { quote: '책을 펼치면 QR로 할머니 목소리가 나와요. 그게 제일 좋아요.', by: '큰딸 김○○ 님' },
    showcaseBookId: 'book-recipe-3gen',
  },
  {
    id: 'dad-twenties',
    thumbnailUrl: '/media/story-dad-twenties.jpg',
    category: 'photo-album',
    title: '아빠의 20대를 처음 본 날',
    familyLabel: '이○○ 님 · 사진 86장 복원',
    publishedLabel: '2026년 9월',
    durationSec: 110,
    videoUrl: null,
    tone: 'sepia',
    summary: '장롱 속 앨범 세 권을 앨범째 찍어 올렸어요. 얼룩과 색 바램을 지우고 한 권으로 다시 엮었어요.',
    subtitles: ['“이게 아빠야? 나랑 똑같네”'],
    interview: { quote: '아빠가 사진을 한참 넘기다가 그때 얘기를 처음 해주셨어요.', by: '딸 이○○ 님' },
    showcaseBookId: 'book-dad-album',
  },
  {
    id: 'letters-214',
    thumbnailUrl: '/media/story-letters-214.jpg',
    category: 'letter-book',
    title: '30년 동안 주고받은 편지 214통',
    familyLabel: '최○○ 님 부부',
    publishedLabel: '2026년 8월',
    durationSec: 192,
    videoUrl: null,
    tone: 'paper',
    summary: '연애 시절부터 쓴 손편지를 날짜순으로 모았어요. 원래 필체를 살려 서간집으로 만들었어요.',
    subtitles: ['“이 편지 기억나?”'],
    interview: { quote: '결혼기념일에 아이들이 선물해 줬어요.', by: '최○○ 님' },
    showcaseBookId: null,
  },
  {
    id: 'mom-voice-keyring',
    thumbnailUrl: '/media/story-mom-voice-keyring.jpg',
    category: 'nfc-keyring',
    title: '엄마 목소리를 키링에 담은 날',
    familyLabel: '박○○ 님 가족',
    publishedLabel: '2026년 7월',
    durationSec: 74,
    videoUrl: null,
    tone: 'warm',
    summary: '엄마가 불러주던 자장가를 녹음해 키링에 담았어요. 휴대폰을 대면 언제든 다시 들을 수 있어요.',
    subtitles: ['“엄마 목소리다”'],
    interview: { quote: '출근길에 한 번씩 대 봐요.', by: '박○○ 님' },
    showcaseBookId: null,
  },
];

export const SHOWCASE_BOOKS = {
  'book-recipe-3gen': {
    id: 'book-recipe-3gen',
    storyId: 'grandma-recipe',
    productType: 'recipe-book',
    title: '3대 레시피북',
    familyLabel: '김○○ 님 가족',
    itemLabel: '레시피 12개 · 가족 이야기 5편',
    pageCount: 48,
    specs: ['정사각형 210×210', '하드커버', '무광 속지', 'QR 영상 12개'],
    materials: [
      { label: '요리 영상', value: '31' },
      { label: '손글씨 메모', value: '8' },
      { label: '음성 인터뷰', value: '2시간' },
    ],
    previewPages: [
      { pages: '12–13', title: '할머니 김치찌개', meta: '4인분 · 35분', note: '“김치는 무조건 푹 신 걸로”' },
      { pages: '20–21', title: '명절 동그랑땡', meta: '6인분 · 50분', note: '“반죽은 손으로 치대야 해”' },
    ],
  },
  'book-dad-album': {
    id: 'book-dad-album',
    storyId: 'dad-twenties',
    productType: 'photo-album',
    title: '아빠의 1985',
    familyLabel: '이○○ 님',
    itemLabel: '복원 사진 86장',
    pageCount: 40,
    specs: ['가로형 A4', '하드커버', '복원 86장'],
    materials: [
      { label: '복원 사진', value: '86' },
      { label: '음성 메모', value: '6' },
      { label: 'QR 영상', value: '3' },
    ],
    previewPages: [{ pages: '8–9', title: '1985 · 대학 동아리', meta: '사진 4장', note: '“이 친구가 네 삼촌이야”' }],
  },
};

const PROMPTS = {
  'wedding-photos': {
    id: 'wedding-photos',
    productType: 'photo-album',
    question: '부모님 결혼식 사진',
    answerHint: '사진첩으로 복원해 남겨요',
    chip: '부모님 결혼식 사진',
    lead: '앨범째 찍어 올려도 돼요. 한 장씩 뺄 필요 없어요',
    beforeLabel: '원본',
    afterLabel: '복원 후',
    steps: [
      { title: '사진 찍어 올리기', desc: '앨범 페이지째' },
      { title: 'RE가 복원·정리', desc: '얼룩, 찢김, 색 바램' },
      { title: '사진첩으로', desc: '날짜에 맞춰 배송' },
    ],
  },
  'recipe-note': {
    id: 'recipe-note',
    productType: 'recipe-book',
    question: '엄마가 적어둔 레시피 노트',
    answerHint: '손글씨 그대로 레시피북에',
    chip: '레시피 노트',
    lead: '노트를 찍기만 하면 RE가 재료와 순서로 정리해요',
    beforeLabel: '손글씨',
    afterLabel: '정리본',
    steps: [
      { title: '노트 사진 찍기', desc: '앞뒤 페이지 모두' },
      { title: 'RE가 정리', desc: '재료 · 계량 · 순서' },
      { title: '레시피북으로', desc: '원본 필체도 함께' },
    ],
  },
  letters: {
    id: 'letters',
    productType: 'letter-book',
    question: '주고받은 손편지',
    answerHint: '한 권의 서간집으로',
    chip: '손편지',
    lead: '카톡·문자로 주고받은 편지도 함께 넣을 수 있어요',
    beforeLabel: '손편지',
    afterLabel: '서간집',
    steps: [
      { title: '편지 찍어 올리기', desc: '봉투와 날짜까지' },
      { title: 'RE가 복원·정리', desc: '번진 글씨, 날짜순 정리' },
      { title: '서간집으로', desc: '원래 필체 그대로' },
    ],
  },
  voice: {
    id: 'voice',
    productType: 'nfc-keyring',
    question: '부모님 목소리 녹음',
    answerHint: '대면 재생되는 NFC 키링으로',
    chip: '목소리 녹음',
    lead: '통화 녹음이나 영상 속 목소리도 쓸 수 있어요',
    beforeLabel: '녹음 파일',
    afterLabel: 'NFC 키링',
    steps: [
      { title: '녹음 올리기', desc: '음성 파일 또는 영상' },
      { title: 'RE가 다듬기', desc: '잡음 줄이기 · 구간 고르기' },
      { title: '키링으로', desc: '휴대폰을 대면 재생' },
    ],
  },
};

const SEASON_GUIDE = {
  id: 'lunar-new-year',
  seasonLabel: '설 연휴',
  title: '모이는 날, 엄마 레시피 영상 찍기',
  lead: '한 요리에 10분이면 충분해요',
  dday: 58,
  productType: 'recipe-book',
  checklist: [
    { id: 'c1', title: '휴대폰은 가로로', desc: '세워두면 손이 자유로워요' },
    { id: 'c2', title: '손과 냄비가 함께 보이게', desc: '위에서 비스듬히' },
    { id: 'c3', title: '“몇 숟갈?” 말로 물어보기', desc: '계량은 나중에 RE가 숫자로' },
    { id: 'c4', title: '끝나고 한 줄 인터뷰', desc: '“이 요리 언제 처음 했어?”' },
  ],
  questions: ['이 요리 누구한테 배웠어?', '제일 맛있게 된 날은?', '비법 한 가지만'],
};

const RECOMMENDATIONS = {
  'reco-wedding-1987': {
    id: 'reco-wedding-1987',
    thumbnailUrl: '/media/reco-wedding-1987.jpg',
    productType: 'photo-album',
    title: '1987년 결혼식 사진 42장을 찾았어요',
    cardTitle: '결혼식 사진 42장 발견',
    reason: '내년 3월 부모님 30주년',
    groupedBy: '보관함에서 날짜와 장소가 같은 사진을 묶었어요',
    photoCount: 42,
    restoreCount: 9,
    bookSummary: { title: '사진첩 · 약 32쪽', spec: '정사각형 · 복원 9장 포함' },
    anniversary: { label: '내년 3월 15일, 결혼 30주년', note: '2월 말까지 시작하면 날짜에 맞춰 도착해요' },
  },
  'reco-letters-dad': {
    id: 'reco-letters-dad',
    thumbnailUrl: '/media/reco-letters-dad.jpg',
    productType: 'letter-book',
    title: '아빠가 보낸 편지 23통을 찾았어요',
    cardTitle: '아빠가 보낸 편지 23통 발견',
    reason: '서간집 한 권 분량이에요',
    groupedBy: '보관함에서 ‘편지’로 올린 자료를 묶었어요',
    photoCount: 23,
    restoreCount: 4,
    bookSummary: { title: '서간집 · 약 40쪽', spec: '원본 필체 + 정리본' },
    anniversary: null,
  },
  'reco-recipe-notes': {
    id: 'reco-recipe-notes',
    thumbnailUrl: '/media/reco-recipe-notes.jpg',
    productType: 'recipe-book',
    title: '할머니 손글씨 메모 8장을 찾았어요',
    cardTitle: '할머니 손글씨 메모',
    reason: '레시피북 · 메모 8장',
    groupedBy: '보관함에서 ‘레시피 메모’로 올린 사진을 묶었어요',
    photoCount: 8,
    restoreCount: 2,
    bookSummary: { title: '레시피북 · 약 24쪽', spec: '손글씨 원본 + 정리본' },
    anniversary: null,
  },
  'reco-voice-mom': {
    id: 'reco-voice-mom',
    thumbnailUrl: '/media/reco-voice-mom.jpg',
    productType: 'nfc-keyring',
    title: '엄마 목소리 12분이 있어요',
    cardTitle: '엄마 목소리 12분',
    reason: '대면 재생되는 키링으로',
    groupedBy: '보관함에서 ‘음성’으로 올린 파일을 묶었어요',
    photoCount: 5,
    restoreCount: 0,
    bookSummary: { title: 'NFC 키링 · 음성 3구간', spec: '잡음 줄이기 포함' },
    anniversary: null,
  },
};

// 내 기록 파트 API 자리 (/projects/:id/todos, /projects, /shelf, /anniversaries/suggestions)
const TODOS = [
  { id: 't1', kind: '시안 승인', text: '시안 도착', project: '1987 우리', sub: '수정 2회 남음', dday: 4, projectId: 'p-1987' },
  { id: 't2', kind: '계량 확인', text: '설탕 양 질문', project: '할머니의 손맛', sub: '질문 1개', dday: null, projectId: 'p-grandma' },
];
const ACTIVE_PROJECT = {
  id: 'p-grandma',
  title: '할머니의 손맛',
  productType: 'recipe-book',
  stepLabel: '3/4단계',
  step: 3,
  totalSteps: 4,
  sub: '가족 자료 3/5 도착 · 엄마, 삼촌 기다리는 중',
};
const SHELF_BOOK = {
  id: 'p-1987',
  title: '1987 우리',
  productType: 'photo-album',
  sub: '지난주 도착 · 원본 사진 38장 반환 완료',
  totalBooks: 2,
};
const ANNIVERSARY = {
  B: { dday: 12, title: '엄마 생신 · 12월 5일', sub: '미리 만든 엽서·캘린더 시안이 있어요' },
  C: { dday: 24, title: '부모님 결혼 30주년', sub: '3월 15일 · 사진첩은 2월 말까지 시작' },
  D: { dday: 24, title: '엄마 환갑 · 12월 17일', sub: '이 책 사진으로 엽서를 미리 만들어 뒀어요' },
};

const BANNER_BY_STATE = {
  A: ['grandma-recipe', 'dad-twenties', 'letters-214'],
  B: ['grandma-recipe', 'dad-twenties', 'letters-214'],
  C: ['dad-twenties', 'grandma-recipe', 'letters-214'],
  D: ['letters-214', 'grandma-recipe', 'dad-twenties'],
};

const pickStory = (id) => {
  const s = STORIES.find((story) => story.id === id);
  return { id: s.id, title: s.title, familyLabel: s.familyLabel, durationSec: s.durationSec, category: s.category, tone: s.tone, thumbnailUrl: s.thumbnailUrl ?? null };
};

export function getHome(state = 'B') {
  const banners = BANNER_BY_STATE[state].map(pickStory);
  const base = {
    state,
    userName: '해리',
    banners,
    // 목록 노출 규칙: 지금 배너 맨 앞에 나온 이야기는 아래 목록에서 뺀다.
    stories: STORIES.filter((s) => s.id !== banners[0].id).map((s) => pickStory(s.id)),
    prompts: [],
    seasonGuide: null,
    recommendations: [],
    archivePhotoCount: 0,
    // 아래 4개는 내 기록 파트 API 가 생기면 그쪽에서 받는다.
    todos: [],
    activeProject: null,
    shelfBook: null,
    anniversary: null,
  };
  const reco = (id) => {
    const r = RECOMMENDATIONS[id];
    return { id: r.id, productType: r.productType, title: r.cardTitle, reason: r.reason, photoCount: r.photoCount, restoreCount: r.restoreCount, thumbnailUrl: r.thumbnailUrl ?? null };
  };

  if (state === 'A') {
    base.prompts = Object.values(PROMPTS).map(({ id, question, answerHint, productType }) => ({ id, question, answerHint, productType }));
    base.seasonGuide = { id: SEASON_GUIDE.id, seasonLabel: SEASON_GUIDE.seasonLabel, title: SEASON_GUIDE.title };
  }
  if (state === 'B') {
    base.todos = TODOS;
    base.activeProject = ACTIVE_PROJECT;
    base.anniversary = ANNIVERSARY.B;
    base.recommendations = [reco('reco-letters-dad')];
  }
  if (state === 'C') {
    base.archivePhotoCount = 1284;
    base.anniversary = ANNIVERSARY.C;
    base.recommendations = [reco('reco-wedding-1987'), reco('reco-recipe-notes'), reco('reco-letters-dad'), reco('reco-voice-mom')];
  }
  if (state === 'D') {
    base.shelfBook = SHELF_BOOK;
    base.anniversary = ANNIVERSARY.D;
    base.recommendations = [reco('reco-voice-mom')];
  }
  return wait(base);
}

export const getStories = (category) =>
  wait(category && category !== 'all' ? STORIES.filter((s) => s.category === category) : STORIES);

export const getStory = (id) => {
  const story = STORIES.find((s) => s.id === id);
  if (!story) return Promise.reject(Object.assign(new Error('이야기를 찾을 수 없어요.'), { code: 'STORY_NOT_FOUND' }));
  const book = story.showcaseBookId ? SHOWCASE_BOOKS[story.showcaseBookId] : null;
  return wait({
    ...story,
    showcaseBook: book && { id: book.id, title: book.title, spec: `${book.specs[0].split(' ')[0]} · ${book.pageCount}쪽 · ${book.specs.at(-1)}` },
  });
};

export const getShowcaseBook = (id) =>
  SHOWCASE_BOOKS[id] ? wait(SHOWCASE_BOOKS[id]) : Promise.reject(Object.assign(new Error('책을 찾을 수 없어요.'), { code: 'BOOK_NOT_FOUND' }));

export const getPrompt = (id) => wait(PROMPTS[id]);

export const getRecommendation = (id) =>
  RECOMMENDATIONS[id]
    ? wait(RECOMMENDATIONS[id])
    : Promise.reject(Object.assign(new Error('추천을 찾을 수 없어요.'), { code: 'RECOMMENDATION_NOT_FOUND' }));

export const getSeasonGuide = () => wait(SEASON_GUIDE);

const NOTIFICATIONS = [
  { id: 'n1', type: 'my_book', icon: 'image', title: '사진 42장 복원이 끝났어요', sub: '사진첩 복원', time: '10분 전', group: '오늘', read: false, to: '/records/p-1987' },
  { id: 'n2', type: 'family', icon: 'heart', title: '엄마가 레시피 영상 2개를 올렸어요', sub: '할머니의 손맛', time: '1시간 전', group: '오늘', read: false, to: '/records/p-grandma' },
  { id: 'n3', type: 'family', icon: 'upload', title: '엄마가 사진 12장을 올렸어요', sub: '1987 우리 · 가족 공동 수집', time: '3시간 전', group: '오늘', read: false, to: '/gather/p-1987' },
  { id: 'n4', type: 'my_book', icon: 'doc', title: '시안이 도착했어요', sub: '1987 우리', time: '어제', group: '이번 주', read: true, to: '/records/p-1987' },
  { id: 'n5', type: 'my_book', icon: 'truck', title: '‘1987 우리’ 앨범이 출발했어요', sub: '배송', time: '2일 전', group: '이번 주', read: true, to: '/records/p-1987' },
  { id: 'n6', type: 're_news', icon: 'gift', title: '부모님 결혼 30주년이 4개월 남았어요', sub: '추천', time: '3일 전', group: '이번 주', read: true, to: '/home/recommendations/reco-wedding-1987' },
];
let notificationState = NOTIFICATIONS;

export const getNotifications = (type) =>
  wait(type && type !== 'all' ? notificationState.filter((n) => n.type === type) : notificationState);
export const getUnreadCount = () => wait(notificationState.filter((n) => !n.read).length, 100);
export const markNotificationRead = (id) => {
  notificationState = notificationState.map((n) => (n.id === id ? { ...n, read: true } : n));
  return wait(null, 80);
};
export const markAllNotificationsRead = () => {
  notificationState = notificationState.map((n) => ({ ...n, read: true }));
  return wait(null, 80);
};

const MY_RECORDS = [
  { id: 'm1', kind: 'recipe', icon: 'doc', title: '할머니 김치찌개', sub: '레시피 · 할머니의 손맛', to: '/records/p-grandma' },
  { id: 'm2', kind: 'voice', icon: 'mic', title: '엄마 인터뷰 · 김치 담그는 법', sub: '음성 3분 12초 지점', to: '/records/p-grandma' },
  { id: 'm3', kind: 'photo', icon: 'image', title: '2019 김치장 담그던 날', sub: '사진 18장', to: '/records/p-1987' },
  { id: 'm4', kind: 'photo', icon: 'image', title: '1987 부모님 결혼식', sub: '사진 42장', to: '/records/p-1987' },
  { id: 'm5', kind: 'letter', icon: 'doc', title: '아빠가 보낸 편지 · 1994 봄', sub: '편지 · 3장', to: '/records' },
];
let recent = ['엄마 목소리', '1995 제주', '할머니 김치찌개', '졸업식'];

export function search(q, scope = 'all') {
  const term = q.trim();
  if (term.length < 2) return wait({ mine: [], stories: [] }, 0);
  recent = [term, ...recent.filter((r) => r !== term)].slice(0, 10);
  const hit = (s) => s.toLowerCase().includes(term.toLowerCase());
  return wait({
    mine: scope === 'stories' ? [] : MY_RECORDS.filter((r) => hit(r.title) || hit(r.sub)),
    stories:
      scope === 'mine'
        ? []
        : STORIES.filter((s) => hit(s.title) || hit(s.summary)).map((s) => ({ id: s.id, title: s.title, familyLabel: s.familyLabel, durationSec: s.durationSec })),
  });
}
export const getRecentSearches = () => wait(recent, 60);
