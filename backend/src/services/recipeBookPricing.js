import { AppError } from '../utils/AppError.js';

export const RECIPE_BASE = 34_900;
export const RECIPE_COPY_DISCOUNT = 0.2;
export const RECIPE_COVERS = [
  { code: 'hard', label: '하드커버', price_delta: 0, is_default: true },
  { code: 'soft', label: '소프트커버', price_delta: -4_000 },
  { code: 'cloth', label: '린넨', price_delta: 6_000 },
];

export function readRecipeBookSpec(input = {}) {
  const { pageCount, paper, size, voiceCount = 0, videoCount = 0 } = input ?? {};
  if (!Number.isInteger(pageCount) || pageCount < 1 || pageCount > 500 ||
      !['matte', 'gloss', 'cream'].includes(paper) || !['square_210', 'a5', 'b5'].includes(size) ||
      ![voiceCount, videoCount].every((n) => Number.isInteger(n) && n >= 0 && n <= 500)) {
    throw new AppError(400, 'INVALID_INPUT', '레시피북의 페이지, 내지 또는 QR 수를 확인해 주세요.');
  }
  return { pageCount, paper, size, voiceCount, videoCount };
}

export function recipeBookExtras({ pageCount = 20, paper, voiceCount = 0, videoCount = 0 } = {}) {
  const pages = Math.max(0, pageCount - 20);
  const voices = Math.max(0, voiceCount - 5);
  const items = [
    { key: 'pages', label: `추가 내지 ${pages}쪽`, amount: pages * 800 },
    { key: 'paper', label: '텍스처 용지', amount: paper === 'cream' ? 4_000 : 0 },
    { key: 'voice', label: `목소리 QR 초과 ${voices}건`, amount: voices * 500 },
    { key: 'video', label: `동영상 QR ${videoCount}건`, amount: videoCount * 1_500 },
  ];
  return { items, perCopy: items[0].amount + items[1].amount, once: items[2].amount + items[3].amount };
}

export function estimateRecipeBook({ cover, recipeSpec } = {}) {
  const selected = RECIPE_COVERS.find(({ code }) => code === cover) ?? RECIPE_COVERS[0];
  const extras = recipeBookExtras(readRecipeBookSpec(recipeSpec));
  const items = [
    { key: 'base', label: '기본 제작비 · 내지 20쪽 포함', amount: RECIPE_BASE },
    { key: 'cover', label: selected.label, amount: selected.price_delta },
    ...extras.items,
  ];
  return { items, subtotal: RECIPE_BASE + selected.price_delta + extras.perCopy + extras.once };
}
