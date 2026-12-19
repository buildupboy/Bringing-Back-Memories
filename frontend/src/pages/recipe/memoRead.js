// 메모 사진을 AI 로 읽어 { sig, servings, ingredients, steps, tip, failed } 로 합친다.
// 비교 화면(R-08)과 AI 정리(R-04)가 같이 쓴다: 함께 모으기·자료 모으기로 담은 메모는 비교 화면을 거치지 않으므로 정리 때 읽어야 한다.
import { readMemo } from '../../api/recipe.api.js';
import { fixPhoto, shrinkForAi } from './memoFix.js';

// 메모에 "500g", "2큰술"처럼 숫자와 단위로 정확히 적혀 있으면 AI 가 추정할 것이 없다. AI 가 과하게 '확인 필요'로 표시해도 확인 항목으로 만들지 않는다.
const VAGUE = /(한\s*바퀴|바퀴|조금|약간|적당|자작|듬뿍|살짝|넉넉|한\s*줌|두\s*줌|취향|알아서|눈대중|한\s*꼬집)/;
const EXACT = /^\s*(?:반|[\d½¼¾⅓⅔][\d.,/½¼¾⅓⅔\s반]*)\s*(kg|g|mg|ml|mL|L|l|cc|큰술|작은술|숟가락|스푼|T|t|컵|개|쪽|대|뿌리|모|장|마리|봉지|알|캔|팩|줄기)/;
export function isExactAmount(written) {
  const w = String(written ?? '').trim();
  return Boolean(w) && EXACT.test(w) && !VAGUE.test(w);
}

export async function readMemoPhotos(photos, fix, sig) {
  const agg = { sig, servings: '', ingredients: [], steps: [], tip: '', failed: 0 };
  let lastErr = null;
  for (const p of photos) {
    try {
      // 보정이 안 되는 사진(예: 아이폰 HEIC)은 원본 그대로, 줄이기가 안 되면 그대로 보낸다
      let src;
      try { src = await fixPhoto(p.id, p.url, fix); } catch { src = await (await fetch(p.url)).blob(); }
      let blob;
      try { blob = await shrinkForAi(src); } catch { blob = src; }
      const r = await readMemo(blob);
      agg.ingredients.push(...r.ingredients);
      agg.steps.push(...r.steps);
      agg.servings = agg.servings || r.servings;
      agg.tip = agg.tip || r.tip;
    } catch (e) {
      agg.failed += 1;
      lastErr = e;
    }
  }
  agg.ingredients = agg.ingredients.map((x) => (x.check && isExactAmount(x.written) ? { ...x, check: false } : x));
  return { agg, lastErr, allFailed: agg.failed === photos.length };
}
