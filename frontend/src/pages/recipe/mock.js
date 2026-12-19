// 레시피 파트 목업 데이터. 백엔드 연결 전까지 화면 확인용으로만 쓴다.
// TODO(레시피): 서버 연결 시 api/recipe.api.js + react-query 로 교체.

export const SCENES = {
  intro: { label: '재료 소개', desc: '재료를 보여주는 장면' },
  cook: { label: '조리 과정', desc: '손질·볶기·끓이기 등' },
  done: { label: '완성', desc: '완성된 음식을 보여주는 장면' },
  msg: { label: '한마디', desc: '가족에게 남기는 말' },
};

export const METHODS = [
  { id: 'video', icon: 'video', title: '요리 영상 올리기', badge: '추천', desc: '손놀림·불 조절까지 기록 · QR 영상 활용', to: '/recipe/video/guide' },
  { id: 'memo', icon: 'pencil', title: '손글씨 메모 찍기', desc: '원본 필체를 그대로 책에 담아요', to: '/recipe/memo/capture' },
  { id: 'write', icon: 'lines', title: '질문에 답하며 글로 쓰기', desc: '7개 질문에 대충 답해도 정리돼요', to: '/recipe/write' },
  { id: 'voice', icon: 'mic', title: '말로 설명하기', desc: '어르신께 가장 쉬운 방법 · 목소리는 QR로', to: '/recipe/voice' },
  { id: 'studio', icon: 'camera', title: '스튜디오 촬영 예약', desc: '인터뷰·요리·푸드 촬영 · 레시피 1개부터', dark: true, to: '/recipe/studio' },
];

export const TUTORIAL = [
  { title: '기억 속 손맛을\n기록해요', desc: '눈대중과 감각으로 전해진 우리 가족의 요리법을 정확한 기록으로 남겨보세요.', art: 'card' },
  { title: '가장 편한 방법으로\n알려주세요', desc: '영상, 사진, 손글씨 메모, 음성 중 편한 방법으로 레시피를 보내주세요.', art: 'methods' },
  { title: 'RE가 레시피로\n정리해요', desc: '말로 설명한 조리법도 재료, 계량, 순서와 비법으로 보기 좋게 정리해 드려요.', art: 'ai' },
  { title: '목소리와 장면까지\n책에 담아요', desc: '책 속 QR을 스캔하면 요리 영상과 가족의 목소리를 다시 만날 수 있어요.', art: 'qr' },
];

export const CHECKLIST = [
  { t: '완성될 음식 소개', d: '“오늘은 김치찌개 할 거야”' },
  { t: '재료 전체 보여주기', d: '도마 위에 한 번에 펼쳐서' },
  { t: '재료 손질', d: '써는 모양과 크기' },
  { t: '양념 및 계량', d: '숟가락·병을 화면 가운데에', key: true },
  { t: '불 조절과 조리 과정', d: '불 세기를 바꿀 때 말로 알려주기', key: true },
  { t: '완성된 음식', d: '그릇에 담은 모습' },
  { t: '가족에게 한마디', d: 'QR 영상 메시지로 쓸 수 있어요' },
];

export const VIDEOS = [
  { id: 1, name: '01 · 재료 소개와 손질', len: '04:12', segs: [['intro', 40], ['cook', 60]] },
  { id: 2, name: '02 · 끓이고 간 맞추기', len: '12:06', segs: [['cook', 85], ['msg', 15]] },
  { id: 3, name: '03 · 완성과 한마디', len: '02:10', segs: [['done', 55], ['msg', 45]] },
];

export const SEGMENTS = [
  { id: 1, scene: 'intro', from: '00:00', to: '02:10', len: '2분 10초', note: '재료를 도마 위에 펼쳐 보여줌' },
  { id: 2, scene: 'cook', from: '02:10', to: '05:20', len: '3분 10초', note: '돼지고기와 김치 볶기' },
  { id: 3, scene: 'cook', from: '05:20', to: '07:30', len: '2분 10초', note: '양념 넣기 · 간 보기' },
  { id: 4, scene: 'done', from: '07:30', to: '11:00', len: '3분 30초', note: '완성된 찌개를 그릇에 담음' },
  { id: 5, scene: 'msg', from: '11:00', to: '12:06', len: '1분 6초', note: '가족에게 한마디' },
];

export const PROCESS_STEPS = [
  '음성을 글로 옮기기',
  '재료와 양 찾기',
  '조리 순서·불 세기·시간 나누기',
  '요리 팁과 가족이 한 말 고르기',
  'QR에 담을 주요 장면 고르기',
];

export const INGREDIENTS = [
  { name: '신김치', amount: '300g', src: '영상·메모' },
  { name: '돼지고기 앞다리살', amount: '200g', src: '영상' },
  { id: 'soy', name: '간장', src: '영상' },
  { id: 'pepper', name: '고춧가루', src: '영상' },
  { id: 'broth', name: '멸치 육수', src: '영상·메모' },
  { name: '두부 · 대파 · 설탕', amount: '½모 · 1대 · 1작은술', src: '메모' },
];

export const STEPS = [
  { t: '냄비에 기름 두르고 돼지고기를 중불에 볶아요.', at: '03:10' },
  { t: '고기 색이 변하면 김치를 넣고 5분 더 볶아요.', at: '05:42' },
  { t: '간장과 멸치 육수를 붓고 센 불로 끓여요.', at: '07:02' },
  { t: '끓으면 약불로 줄이고 10분 끓여요.', at: '08:20' },
  { t: '두부와 대파를 넣고 2분 더 끓여요.', at: '10:15' },
  { t: '그릇에 담아 완성해요.', at: '11:00' },
];

// 이 레시피에 담긴 자료(영상·손글씨 메모). 서버 연결 전 목업.
export const SOURCES = {
  videos: [
    { name: '01 · 재료 소개와 손질', len: '04:12', who: '할머니', note: '재료를 보여주고 손질하는 장면' },
    { name: '02 · 끓이고 간 맞추기', len: '12:06', who: '할머니', note: '볶고 끓이며 간을 맞추는 장면' },
    { name: '03 · 완성과 한마디', len: '02:10', who: '할머니', note: '완성된 찌개와 가족에게 한마디' },
  ],
  memos: [
    { name: '손글씨 메모 1장', who: '엄마', note: '멸치 육수 “두 컵”, 간장 양념이 적혀 있어요' },
  ],
};

export const MEASURES = [
  { id: 'soy', name: '간장', original: '한 바퀴', amount: 15, unit: 'ml', hint: '= 1큰술', quote: '간장은 그냥 한 바퀴 휘~ 둘러.', at: '04:21' },
  { id: 'pepper', name: '고춧가루', original: '솔솔', amount: 1, unit: '큰술', hint: '약 ½~1작은술 기준', quote: '고춧가루는 솔솔 뿌려.', at: '05:30' },
  {
    id: 'broth', name: '멸치 육수', original: '자작하게', amount: 500, unit: 'ml', hint: '재료가 살짝 잠길 정도', quote: '육수는 자작하게 부어.', at: '07:02',
    conflict: {
      video: { who: '영상 · 할머니', value: '약 500ml', quote: '“자작하게 부어” (07:02)', amount: 500 },
      memo: { who: '메모 · 엄마', value: '약 400ml', quote: '“두 컵”', amount: 400 },
    },
  },
];

export const UNITS = ['ml', '큰술', '작은술', 'g'];

export const MEMO_LINES = [
  { id: 1, color: 'g', raw: '신김치 반포기', out: '신김치', orig: '“반포기”', val: '약 600g' },
  { id: 2, color: 'y', raw: '돼지고기 한근 반', out: '돼지고기', orig: '“한근 반”', val: '900g' },
  { id: 3, color: 'o', raw: '간장 한바퀴', out: '간장', orig: '“한바퀴”', val: '약 15ml', check: true },
];

export const QUESTIONS = [
  { q: '누가 주로 만들어 주셨나요?', ph: '예) 할머니' },
  { q: '몇 명이 먹는 양인가요?', ph: '예) 4인분' },
  { q: '필요한 재료는 무엇인가요?', req: true, ph: '예) 신김치 반포기, 돼지고기 한 근, 간장 한 바퀴…', area: true },
  { q: '어떤 순서로 만드나요?', req: true, ph: '아는 만큼만 편하게 적어주세요', area: true },
  { q: '꼭 지켜야 하는 비법이 있나요?', ph: '예) 김치는 푹 신 걸로', area: true },
  { q: '이 음식과 관련된 추억이 있나요?', ph: '예) 겨울방학이면 손주들 온다고…', area: true },
];

export const VOICE_STAGES = ['준비', '재료', '손질', '조리', '마무리'];
export const VOICE_PROMPTS = [
  { stage: 0, tag: '준비', q: '오늘 만들 음식은 뭐예요? 몇 명 먹을 양으로 설명해 주실래요?', cap: '김치찌개요. 네 식구 먹을 양으로 할게요.' },
  { stage: 1, tag: '재료', q: '들어가는 재료를 전부 불러주세요.', cap: '신김치랑 돼지고기, 두부, 대파, 간장, 고춧가루…' },
  { stage: 2, tag: '손질', q: '재료는 어떻게 손질하세요?', cap: '김치는 한입 크기로 숭덩숭덩 썰어요.' },
  { stage: 3, tag: '조리 · 3번째 순서', q: '그다음엔 뭘 하세요?', cap: '간장 넣고 멸치 육수를 자작하게 부어요.', sub: '다 끝나면 “끝이야”라고 말씀해 주세요' },
  { stage: 3, tag: '이어서 묻기 · 간장', q: '간장은 밥숟가락으로 몇 번쯤 넣으세요?', cap: '한 숟가락 정도요.', follow: true },
  { stage: 4, tag: '마무리', q: '이건 꼭 지켜야 한다, 하는 게 있나요?', cap: '김치는 무조건 푹 신 걸로 해야 국물이 달아.' },
];

export const VOICE_SUMMARY = [
  '돼지고기 200g을 기름에 중불로 볶기',
  '신김치 300g 넣고 5분 더 볶기',
  '간장 1숟가락, 멸치 육수 약 500ml 붓기',
  '센 불로 끓이다 끓으면 약불로 10분',
  '두부·대파 넣고 2분 더 끓여 완성',
];

// 영상 정리에서 "소리가 작아요"로 걸린 구간. 보충(말·글)과 구간 수정 화면이 같은 구간을 보여주고 묻는다.
// 서버 연결 전 목업: 02번 영상(videoIndex 1)의 07:00~09:30. 구간 시작·끝(초)은 영상 재생 범위에 쓴다.
// 소리가 안 들려 AI 는 이 구간이 어떤 장면인지 모른다. 장면 종류는 사용자가 영상을 보고 고르고(RecipeContext.gapScene),
// 보충 질문은 그 선택에 따라 달라진다.
export const GAP = {
  videoIndex: 1,
  from: '07:00',
  to: '09:30',
  fromSec: 420,
  toSec: 570,
  reason: '소리가 작아서 AI가 내용을 알아듣지 못했어요',
};

// 장면별 보충 질문. stages 는 말로 설명 상단 진행 단계, voice 는 단계별 질문, write 는 글로 쓰기 질문.
// 첫 단계(확인)는 모든 장면 공통으로 "영상 속 이 장면" 확인 질문.
const GAP_SETS = {
  intro: {
    stages: ['확인', '재료', '양', '손질'],
    voice: [
      ['재료', '이 장면에서 어떤 재료를 보여주고 계신 거예요?'],
      ['재료', '들어가는 재료를 전부 불러주세요.'],
      ['양', '재료는 각각 얼마나 필요한가요?'],
      ['손질', '재료는 어떻게 손질하세요?'],
    ],
    write: [
      { q: '이 장면에서 보여주신 재료는 무엇인가요?', req: true, ph: '예) 신김치, 돼지고기, 두부, 대파', area: true },
      { q: '재료는 각각 얼마나 필요한가요?', req: true, ph: '예) 신김치 300g, 돼지고기 200g', area: true },
      { q: '손질은 어떻게 하세요?', ph: '예) 김치는 한입 크기로 썰어요', area: true },
    ],
  },
  cook: {
    stages: ['확인', '양념', '불·시간', '간'],
    voice: [
      ['조리', '영상 속 이 장면에서 뭘 하고 계신 거예요?'],
      ['양념', '이 장면에서 어떤 양념을 얼마나 넣으셨어요?'],
      ['불·시간', '불은 어떻게 하시고, 얼마나 끓이셨어요?'],
      ['간', '간은 어떻게 맞추세요? 꼭 지켜야 하는 게 있나요?'],
    ],
    write: [
      { q: '이 장면에서 어떤 양념을 넣으셨나요?', req: true, ph: '예) 간장, 고춧가루, 다진 마늘', area: true },
      { q: '양념은 각각 얼마나 넣으셨나요?', req: true, ph: '예) 간장 한 숟가락, 고춧가루 반 숟가락', area: true },
      { q: '불 세기는 어떻게 하셨나요?', ph: '예) 센 불로 끓이다가 끓으면 약불' },
      { q: '얼마나 끓이셨나요?', ph: '예) 10분 정도' },
      { q: '간은 어떻게 맞추세요?', ph: '예) 국물 맛보고 싱거우면 소금 한 꼬집', area: true },
    ],
  },
  done: {
    stages: ['확인', '모습', '곁들임'],
    voice: [
      ['완성', '영상 속 완성된 음식을 어떻게 담아내시는 거예요?'],
      ['모습', '어떻게 되면 잘 만들어진 거예요? 색이나 국물 상태를 알려주세요.'],
      ['곁들임', '같이 먹으면 좋은 반찬이나 먹는 방법이 있나요?'],
    ],
    write: [
      { q: '완성된 음식은 어떻게 담아내시나요?', req: true, ph: '예) 뚝배기째 상에 올려요', area: true },
      { q: '잘 만들어졌는지 어떻게 아세요?', ph: '예) 국물이 자작하고 김치가 푹 물러야 해요', area: true },
      { q: '같이 먹으면 좋은 것이 있나요?', ph: '예) 갓 지은 밥과 계란말이' },
    ],
  },
  msg: {
    stages: ['확인', '한마디', '추억'],
    voice: [
      ['한마디', '영상 속에서 가족에게 어떤 말씀을 하셨어요?'],
      ['한마디', '가족에게 꼭 전하고 싶은 말을 다시 한 번 해주세요.'],
      ['추억', '이 음식에 얽힌 추억이 있으면 들려주세요.'],
    ],
    write: [
      { q: '가족에게 어떤 말씀을 하셨나요?', req: true, ph: '예) 밥 거르지 말고 잘 챙겨 먹어라', area: true },
      { q: '이 음식과 관련된 추억이 있나요?', ph: '예) 겨울방학이면 손주들 온다고…', area: true },
    ],
  },
};

const GAP_CAP = '말씀하시면 여기에 글자로 나타나요';

// 사용자가 고른 장면(scene)에 맞는 보충 질문 묶음. 아직 안 골랐으면 null.
export function getGapSet(scene) {
  const set = GAP_SETS[scene];
  if (!set) return null;
  return {
    questions: set.write,
    stages: set.stages,
    prompts: set.voice.map(([tag, q], i) => ({
      stage: i,
      tag: i === 0 ? `보충 · 영상 ${GAP.from}~${GAP.to}` : tag,
      q,
      cap: GAP_CAP,
      sub: i === 0 ? '위의 영상을 다시 보면서 말씀해 주세요' : undefined,
    })),
  };
}

export const STORY_TITLES = [
  '계량할 수 없는 한 스푼',
  '엄마의 부엌에서 시작된 맛',
  '우리 집 식탁이 기억하는 것',
  '함께 먹어서 더 맛있었던 순간',
  '다음 세대에게 전하는 레시피',
];
// "질문에 답하며 쓰기": 가족 이야기를 끌어내는 질문 3개
export const STORY_QUESTIONS = [
  { q: '이 음식을 처음 먹어본 건 언제였나요?', ph: '예) 어릴 적 겨울방학, 외할머니 댁에서…' },
  { q: '이 음식을 만들어 주던 분은 어떤 분이셨나요?', ph: '예) 손이 크셔서 늘 넉넉하게 끓여 주셨어요' },
  { q: '이 음식을 먹으면 떠오르는 장면이 있나요?', ph: '예) 온 가족이 둘러앉아 밥을 두 공기씩 먹던 저녁' },
];

export const TONES = ['따뜻하게', '담백하게', '유쾌하게', '원문 그대로'];

export const FOUND_STORY = '“겨울방학이면 손주들 온다고 이거부터 끓였지. 다들 밥 두 공기씩 먹었어.”';

// 영상에서 AI 가 찾아 이야기 초안으로 자동 입력해 두는 말. 서버 연결 전 목업.
export const AI_STORY_SOURCE = '영상 03 · 01:52 · 할머니';
export const AI_STORY = `${FOUND_STORY}\n\n겨울방학이면 가장 먼저 끓이던 찌개. 그 냄새가 우리 집의 겨울이었어요.`;

export const PHOTO_CANDIDATES = {
  done: [['완성된 김치찌개', '11:02'], ['그릇에 담기', '11:20'], ['완성된 식탁', '10:48']],
  process: [['고기 볶기', '03:10'], ['양념 넣기', '05:42'], ['육수 붓기', '07:02']],
  family: [['함께 먹는 장면', '01:52']],
};

// 사진 후보 키('done0', 'proc1', 'fam0' …) → 이야기 화면 칸에 쓸 이름과 영상 시각
export function photoInfo(key) {
  const [, kind, n] = key.match(/^(done|proc|fam)(\d+)$/) ?? [];
  const group = { done: 'done', proc: 'process', fam: 'family' }[kind];
  const candidate = PHOTO_CANDIDATES[group]?.[Number(n)];
  if (!candidate) return { label: '사진', at: '', src: '' };
  const [label, at] = candidate;
  return { label, at, src: `/media/recipe-frames/${kind}${Number(n)}.jpg` };
}

export const QRS = [
  { id: 1, kind: 'video', title: '할머니가 직접 설명하는 비법', has: '영상 구간' },
  { id: 2, kind: 'video', title: '김치 볶는 장면', has: '영상 구간' },
];
export const QR_CAPTIONS = [
  '직접 설명하는 요리 비법을 들어보세요.',
  '그날의 목소리와 장면을 다시 만나보세요.',
  '이 음식에 담긴 이야기를 영상으로 확인해보세요.',
  '우리 가족의 요리 시간을 재생해보세요.',
];

export const HIGHLIGHTS = [
  { id: 1, t: '양념 넣는 장면', rec: true, from: '03:05', to: '03:35', sec: 30, on: true },
  { id: 2, t: '“김치는 푹 신 걸로”', rec: true, from: '08:20', to: '08:35', sec: 15, on: true },
  { id: 3, t: '재료 손질', from: '01:10', to: '02:30', sec: 80, on: false },
  { id: 4, t: '가족에게 한마디', rec: true, from: '15:37', to: '16:25', sec: 48, on: true },
];

export const CHAPTERS = [
  { name: '국·찌개', items: [
    { id: 1, name: '할머니 김치찌개', by: '할머니', how: '영상 3개 · 메모 1장', st: 'check', n: 1 },
    { id: 2, name: '된장찌개', by: '할머니', how: '말로 설명', st: 'done' },
    { id: 3, name: '소고기뭇국', by: '엄마', how: '글쓰기', st: 'writing' },
  ] },
  { name: '밥·반찬', items: [
    { id: 4, name: '계란말이', by: '엄마', how: '손글씨 메모', st: 'done' },
    { id: 5, name: '멸치볶음', by: '이모', how: '초대한 가족', st: 'wait' },
  ] },
  { name: '명절 음식', items: [
    { id: 6, name: '갈비찜', by: '할머니', how: '스튜디오 촬영', st: 'studio' },
  ] },
];
// 이미 있는 레시피 이름인지. 내가 만드는 레시피(1번 자리)는 빼고, 목록에 이미 있는 다른 레시피와 같은 이름은 못 쓴다. (띄어쓰기는 무시)
const nameKey = (name) => String(name ?? '').replace(/\s+/g, '');
export const isTakenRecipeName = (name) => {
  const key = nameKey(name);
  return Boolean(key) && CHAPTERS.some((c) => c.items.some((r) => r.id !== 1 && nameKey(r.name) === key));
};
export const TAKEN_NAME_MESSAGE = '이미 있는 레시피 이름이에요. 다른 이름을 적어 주세요.';

export const STATUS = {
  done: ['완료', 'ok'],
  check: ['확인 필요', 'warn'],
  writing: ['작성 중', 'mute'],
  wait: ['대기', 'mute'],
  studio: ['촬영 예정', 'dark'],
};

export const BOOK_SIZES = [
  ['정사각형', '210×210'],
  ['A5', '148×210'],
  ['B5', '182×257'],
];
export const BOOK_COVERS = ['하드커버', '소프트커버', '천 표지'];
export const BOOK_DESIGNS = ['사진 크게', '손글씨 제목', '단색 미니멀'];
export const BOOK_PAPERS = ['무광', '유광', '미색 종이'];

// 페이지 템플릿: 펼침면(양쪽 쪽) 배치. id 는 BookSpread.jsx 에서 실제로 그려지는 배치와 같다.
export const TEMPLATES = [
  { id: 'photo', name: '완성 사진 중심', desc: '왼쪽에 큰 사진, 오른쪽에 재료와 만드는 법' },
  { id: 'steps', name: '레시피 + 사진 한 쪽에', desc: '재료·만드는 법 글 아래에 사진을 함께 넣어요 (사진 1~4장)' },
  { id: 'story', name: '사진 + 이야기', desc: '사진 아래 제목, 오른쪽에 가족 이야기' },
  { id: 'grid', name: '사진 여러 장', desc: '사진 4장과 레시피를 함께' },
  { id: 'memo', name: '손글씨 메모', desc: '메모 원본 사진과 정리한 레시피' },
  { id: 'quote', name: '가족의 한마디', desc: '가족이 한 말을 크게, 오른쪽에 사진' },
];
// 레시피 분류 (레시피를 등록할 때 고른다)
export const RECIPE_CATEGORIES = ['국·찌개', '밥·반찬', '면·만두', '구이·볶음', '명절 음식', '간식·디저트'];
// 샘플 레시피의 만드는 법 (서버 연결 전)
export const RECIPE_STEPS = {
  2: ['멸치 육수에 된장을 풀고 끓여요.', '감자와 애호박을 넣고 익혀요.', '두부와 대파를 넣고 한소끔 끓여요.'],
  3: ['소고기와 무를 참기름에 볶아요.', '물을 붓고 푹 끓여요.', '국간장으로 간을 맞춰요.'],
  4: ['계란을 풀고 소금으로 간해요.', '약불에서 얇게 부쳐 돌돌 말아요.', '식혀서 먹기 좋게 썰어요.'],
  5: ['멸치를 마른 팬에 볶아 비린내를 날려요.', '간장·올리고당 양념을 끓여요.', '멸치와 견과류를 넣고 버무려요.'],
  6: ['갈비를 찬물에 담가 핏물을 빼요.', '양념에 재워 두었다가 무와 함께 졸여요.', '밤과 대추를 넣고 윤기 나게 졸여요.'],
};
export const BOOK_THUMBS = ['표지', '소개', '목차', '챕터 표지', '레시피', '레시피', '레시피', '레시피'];

export const DELIVERY = [
  { id: 'both', title: '실물 책 + 디지털', badge: '추천', desc: '책장에 꽂고, 멀리 사는 가족과는 링크로', sub: '정사각형 하드커버 · 웹에서 넘겨보기 · 영상·목소리 바로 재생' },
  { id: 'print', title: '실물 책', desc: '손으로 넘겨보는 한 권', sub: '정사각형 하드커버 · 책 속 QR로 영상 보기' },
  { id: 'digital', title: '디지털 레시피북', desc: '인쇄 없이 바로 완성', sub: '웹에서 넘겨보기 · 영상·목소리 바로 재생 · PDF 다운로드' },
];
export const PRINT_STEPS = ['주문 완료', '인쇄 파일 검수', '인쇄 중', '제본', '배송'];

// 스튜디오 촬영 예약 (서버 연결 전 샘플 값: 가격·시간·안내 문구는 운영 기준에 맞게 바꾼다)
export const STUDIO = {
  basePrice: 150000, // 기본 촬영비 (레시피 includedRecipes 개 포함)
  includedRecipes: 1,
  extraRecipePrice: 70000, // 레시피 1개 추가
  physicalBookPrice: 39000, // 실물 레시피북 1권 (촬영 고객가). 디지털 레시피북은 촬영비에 포함
  maxBooks: 5,
  maxRecipes: 4,
  depositRate: 0.2, // 예약금 = 촬영비 총액의 20%
  durationHours: 3, // 촬영 시간
  bufferHours: 1, // 촬영이 끝난 뒤 청소·세트 정리 시간 (이 시간은 다음 예약을 받지 않는다)
  openHour: 10, // 영업 시작
  closeHour: 21, // 영업 끝 (마지막 촬영이 이 시간까지 끝나야 한다)
  leadDays: 4, // 오늘부터 이 날짜 뒤부터 예약 가능 (재료 수정 마감 prepDays 보다 길어야 예약 직후에도 수정할 시간이 있다)
  maxPeople: 6,
  slots: [], // 아래에서 영업시간·촬영 시간·정리 시간으로 계산해 채운다 (10:00, 14:00, 18:00)
  includes: [
    '요리 장면 촬영 (손놀림·불 조절까지)',
    '가족 인터뷰 · 레시피에 얽힌 이야기',
    '완성 음식 사진 촬영 (푸드 포토)',
    '촬영본을 디지털 레시피북에 자동 반영 (QR 영상 포함)',
    '디지털 레시피북 제작·가족 공유 링크',
  ],
  // 세트장에 기본으로 있는 것. 이 밖의 재료(주재료·우리 집만 쓰는 재료)는 예약할 때 미리 적어 주셔야 한다.
  provided: [
    ['주방 기기', '가스레인지 · 인덕션 · 오븐 · 전자레인지 · 냉장고'],
    ['조리도구', '냄비 · 프라이팬 · 칼 · 도마 · 그릇 · 수저 일체'],
    ['기본 양념', '소금 · 설탕 · 간장 · 국간장 · 고추장 · 된장 · 고춧가루 · 식초 · 맛술 · 참기름 · 들기름 · 식용유 · 후추 · 깨 · 다진 마늘 · 액젓'],
    ['기본 재료', '쌀 · 물 · 대파 · 양파 · 마늘 · 생강 · 청양고추 · 감자 · 당근 · 계란'],
  ],
  prepDays: 3, // 촬영 며칠 전까지 필요한 재료를 알려 줘야 하는지
  prepNote: '고기·생선·김치·두부 같은 주재료와 우리 집만 쓰는 재료는 미리 알려 주셔야 해요. 스튜디오가 준비하는 재료는 장 본 비용을 영수증대로 촬영 당일 정산해요.',
  refund: [
    ['촬영 7일 전까지', '예약금 전액 환불'],
    ['촬영 3~6일 전', '예약금 50% 환불'],
    ['촬영 2일 전 ~ 당일', '환불 불가 (일정 변경 1회 가능)'],
  ],
  // 실물 책은 인쇄·배송 원가가 권수마다 들어서 선택 추가로 둔다.
  bookNote: '디지털 레시피북은 촬영비에 포함돼요. 실물 책은 원하는 만큼 추가할 수 있고, 촬영 고객 할인가로 드려요.',
  todo: [
    '촬영 시작 15분 전까지 도착해 주세요',
    '요리하시는 분의 편한 복장 (앞치마는 준비돼 있어요)',
    '우리 집만의 특별한 재료는 미리 챙겨 오세요',
    '인터뷰 때 들려주실 추억 한두 가지를 떠올려 두세요',
  ],
};

// 촬영 시작 시각 목록: 촬영(3시간) + 정리(1시간) 마다 하나씩, 영업 끝 전에 촬영이 끝나는 것만
STUDIO.slots = (() => {
  const out = [];
  for (let h = STUDIO.openHour; h + STUDIO.durationHours <= STUDIO.closeHour; h += STUDIO.durationHours + STUDIO.bufferHours) out.push(`${String(h).padStart(2, '0')}:00`);
  return out;
})();

// 등록된 레시피별 재료 (서버 연결 전 샘플. id 는 CHAPTERS 의 레시피 id). 1번(지금 만들던 레시피)은 앱에서 정리한 실제 재료를 쓴다.
export const RECIPE_INGREDIENTS = {
  1: [['신김치', '반 포기'], ['돼지고기 앞다리살', '한 근'], ['두부', '1모']],
  2: [['애호박', '1개'], ['두부', '1모'], ['국물용 멸치', '한 줌'], ['표고버섯', '3개']],
  3: [['소고기 양지', '300g'], ['무', '반 개'], ['콩나물', '한 줌']],
  4: [['당근', '반 개'], ['쪽파', '3대']],
  5: [['잔멸치', '200g'], ['견과류', '한 줌'], ['올리고당', '2큰술']],
  6: [['소갈비', '1.5kg'], ['밤', '10개'], ['대추', '10개'], ['무', '반 개']],
};
