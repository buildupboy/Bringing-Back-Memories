// 표지 디자인 선택지와 기본값. 표지 화면·미리보기·제작 확인 화면이 같은 값을 쓴다.

export const COVER_STYLES = [
  { id: 'classic', label: '클래식', description: '따뜻한 종이와 액자 사진' },
  { id: 'modern', label: '모던', description: '깔끔한 여백과 큰 사진' },
  { id: 'vintage', label: '빈티지', description: '차분한 색과 이중 테두리' },
  { id: 'minimal', label: '미니멀', description: '작은 사진과 넉넉한 여백' },
  { id: 'fullphoto', label: '포토 풀', description: '사진이 표지 전체를 채워요' },
  { id: 'polaroid', label: '폴라로이드', description: '인화 사진 느낌의 프레임' },
  { id: 'linen', label: '린넨', description: '직물 질감과 금빛 라벨' },
  { id: 'arch', label: '아치', description: '아치 모양 사진 창' },
];

// 글씨체는 웹 폰트(AlbumCover.css 에서 불러옴)를 우선 쓰고, 불러오지 못하면 뒤의 기본 글꼴로 보인다.
export const COVER_FONTS = [
  { id: 'batang', label: '고운바탕', family: "'Gowun Batang', 'Noto Serif KR', 'Nanum Myeongjo', serif", weight: 700 },
  { id: 'gothic', label: '고딕', family: "'Noto Sans KR', 'Pretendard Variable', Pretendard, sans-serif", weight: 700 },
  { id: 'hand', label: '손글씨', family: "'Gaegu', 'Nanum Pen Script', cursive", weight: 700 },
  { id: 'round', label: '둥근체', family: "'Jua', 'Noto Sans KR', sans-serif", weight: 400 },
  { id: 'pen', label: '펜글씨', family: "'Nanum Pen Script', 'Gaegu', cursive", weight: 400 },
  { id: 'bold', label: '굵은체', family: "'Black Han Sans', 'Noto Sans KR', sans-serif", weight: 400 },
];

export const COVER_TITLE_SIZES = [
  { id: 'sm', label: '작게', scale: 0.8 },
  { id: 'md', label: '보통', scale: 1 },
  { id: 'lg', label: '크게', scale: 1.25 },
];

export const COVER_PHOTO_SIZE = { min: 50, max: 100 };

export const COVER_TEXT_LIMIT = 5; // 추가 글상자 최대 개수
export const COVER_TEXT_SIZE = { min: 2, max: 16, default: 5 }; // 글자 크기: 표지 너비의 %(cqw)
export const COVER_TITLE_ZOOM = { min: 0.5, max: 3 };

export const defaultCoverCrop = { scale: 1, x: 50, y: 50, fit: 'cover' };

export const defaultCover = {
  style: 'classic',
  title: '우리 가족의 사진첩',
  photoId: null,
  font: 'batang',
  titleSize: 'md',
  photoSize: 100, // 전체 크기(%)
  photoWidth: 100, // 가로(좌우) 크기(%)
  photoHeight: 100, // 세로(상하) 크기(%)
  photoOffset: { x: 0, y: 0 }, // 표지 안에서 사진 영역을 옮긴 정도. 표지 너비의 %(cqw) 단위라 미리보기 크기와 상관없이 같은 자리에 놓인다.
  titleOffset: { x: 0, y: 0 }, // 제목 글상자를 옮긴 정도(표지 너비의 %)
  titleZoom: 1, // 제목 글상자를 끌어 키운 배율(글자 크기 보통·크게 위에 곱해짐)
  titleBox: { w: null, h: null }, // 제목 글상자의 폭·높이(표지 너비의 %, null 이면 글에 맞춤)
  texts: [], // 추가 글상자 [{ id, text, x, y, size }] — x·y 는 글상자 가운데의 위치(표지의 %)
  crop: defaultCoverCrop,
};

// 예전에 저장된 표지(새 항목이 없는 것)도 그대로 열리도록 기본값을 채워 준다.
export function withCoverDefaults(cover) {
  return { ...defaultCover, ...cover, photoOffset: { ...defaultCover.photoOffset, ...(cover?.photoOffset || {}) }, titleOffset: { ...defaultCover.titleOffset, ...(cover?.titleOffset || {}) }, titleBox: { ...defaultCover.titleBox, ...(cover?.titleBox || {}) }, texts: Array.isArray(cover?.texts) ? cover.texts : [], crop: { ...defaultCoverCrop, ...(cover?.crop || {}) } };
}

export const coverStyleLabel = (id) => COVER_STYLES.find((item) => item.id === id)?.label || '미선택';
export const coverFontLabel = (id) => COVER_FONTS.find((item) => item.id === id)?.label || COVER_FONTS[0].label;

// 표지 설정값 검증. 올바르지 않으면 null.
export function sanitizeCoverField(field, value) {
  if (field === 'style') return COVER_STYLES.some((item) => item.id === value) ? value : null;
  if (field === 'font') return COVER_FONTS.some((item) => item.id === value) ? value : null;
  if (field === 'titleSize') return COVER_TITLE_SIZES.some((item) => item.id === value) ? value : null;
  if (field === 'photoSize' || field === 'photoWidth' || field === 'photoHeight') {
    const size = Math.round(Number(value));
    return Number.isFinite(size) ? Math.min(COVER_PHOTO_SIZE.max, Math.max(COVER_PHOTO_SIZE.min, size)) : null;
  }
  if (field === 'titleZoom') {
    const zoom = Number(value);
    return Number.isFinite(zoom) ? Math.round(Math.min(COVER_TITLE_ZOOM.max, Math.max(COVER_TITLE_ZOOM.min, zoom)) * 100) / 100 : null;
  }
  if (field === 'titleBox') {
    if (!value || typeof value !== 'object') return null;
    const w = value.w == null ? null : Math.round(Math.min(100, Math.max(8, Number(value.w) || 8)) * 10) / 10;
    const h = value.h == null ? null : Math.round(Math.min(100, Math.max(3, Number(value.h) || 3)) * 10) / 10;
    return { w, h };
  }
  if (field === 'texts') {
    if (!Array.isArray(value)) return null;
    const clampPercent = (n) => Math.round(Math.min(100, Math.max(0, Number(n) || 0)) * 10) / 10;
    return value.slice(0, COVER_TEXT_LIMIT).map((item, index) => ({
      id: String(item?.id || `text-${index}`),
      text: String(item?.text ?? '').slice(0, 40),
      x: clampPercent(item?.x ?? 50),
      y: clampPercent(item?.y ?? 50),
      font: COVER_FONTS.some((f) => f.id === item?.font) ? item.font : null, // null 이면 표지 제목 글씨체를 따른다
      w: item?.w == null ? null : Math.round(Math.min(100, Math.max(6, Number(item.w) || 6)) * 10) / 10,
      h: item?.h == null ? null : Math.round(Math.min(100, Math.max(3, Number(item.h) || 3)) * 10) / 10,
      size: Math.round(Math.min(COVER_TEXT_SIZE.max, Math.max(COVER_TEXT_SIZE.min, Number(item?.size) || COVER_TEXT_SIZE.default)) * 10) / 10,
    }));
  }
  if (field === 'photoOffset' || field === 'titleOffset') {
    if (!value || typeof value !== 'object') return null;
    const clampOffset = (n) => Math.round(Math.min(100, Math.max(-100, Number(n) || 0)) * 10) / 10;
    return { x: clampOffset(value.x), y: clampOffset(value.y) };
  }
  if (field === 'crop') {
    if (!value || typeof value !== 'object') return null;
    return {
      scale: Math.min(2, Math.max(1, Number(value.scale) || 1)),
      x: Math.min(100, Math.max(0, Number(value.x ?? 50))),
      y: Math.min(100, Math.max(0, Number(value.y ?? 50))),
      fit: value.fit === 'contain' ? 'contain' : 'cover',
    };
  }
  return undefined;
}
