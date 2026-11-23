// 종이·천 질감 무늬. 사진 파일 없이, 브라우저가 노이즈에 빛을 비춰(SVG 조명 필터) 만든 무늬를 배경으로 깐다.
// 표면의 오돌토돌한 정도를 높이로 보고 한쪽 위에서 빛을 비추는 방식이라, 색을 입힌 면 위에 겹치면(multiply) 실제 종이결·천결처럼 보인다.
const url = (w, h, inner) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'>${inner}</svg>`)}")`;

// 노이즈(높이) → 조명으로 음영을 만든 회색 무늬
const lit = (turb, scale, elevation, azimuth = 45) =>
  `<filter id='f' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'>${turb}<feDiffuseLighting in='n' surfaceScale='${scale}' lighting-color='#ffffff'><feDistantLight azimuth='${azimuth}' elevation='${elevation}'/></feDiffuseLighting></filter><rect width='100%' height='100%' filter='url(#f)'/>`;

const noise = (freq, oct, seed) => `<feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='${oct}' seed='${seed}' stitchTiles='stitch' result='n'/>`;

// 천(북클로스): 세로 실과 가로 실을 따로 만들어 엮은 직물 무늬
const weave =
  "<feTurbulence type='fractalNoise' baseFrequency='0.012 0.8' numOctaves='2' seed='3' stitchTiles='stitch' result='a'/>" +
  "<feTurbulence type='fractalNoise' baseFrequency='0.8 0.012' numOctaves='2' seed='9' stitchTiles='stitch' result='b'/>" +
  "<feComposite in='a' in2='b' operator='arithmetic' k1='0' k2='0.5' k3='0.5' k4='0' result='n'/>";

export const TEX = {
  // 코팅한 인쇄 표지·무광 속지: 아주 고운 결
  fine: url(160, 160, lit(noise(1.15, 3, 7), 0.32, 76)),
  // 하드커버 표지 종이: 조금 더 거친 결
  grain: url(160, 160, lit(noise(0.8, 4, 5), 0.9, 70)),
  // 천 표지
  weave: url(120, 120, lit(weave, 3.2, 58)),
  // 미색(모조) 종이: 섬유가 보이는 결
  fiber: url(200, 200, lit(noise('0.6 0.7', 5, 12), 0.7, 68)),
  // 미색 종이의 작은 점(섬유 부스러기)
  specks: url(200, 200, "<filter id='s' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='1.7' numOctaves='1' seed='4'/><feColorMatrix values='0 0 0 0 .55  0 0 0 0 .44  0 0 0 0 .3  0 0 0 6 -4.45'/></filter><rect width='100%' height='100%' filter='url(#s)'/>"),
  // 책 옆면(종이 두께): 가는 줄이 촘촘히
  pagesV: 'repeating-linear-gradient(90deg, #f6efe0 0 1px, #e6dcc4 1px 2px)',
  pagesH: 'repeating-linear-gradient(0deg, #f6efe0 0 1px, #e6dcc4 1px 2px)',
};
