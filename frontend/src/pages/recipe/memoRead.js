// 메모 사진을 AI 로 읽어 { sig, servings, ingredients, steps, tip, failed } 로 합친다.
// 비교 화면(R-08)과 AI 정리(R-04)가 같이 쓴다: 함께 모으기·자료 모으기로 담은 메모는 비교 화면을 거치지 않으므로 정리 때 읽어야 한다.
import { readMemo } from '../../api/recipe.api.js';
import { fixPhoto, shrinkForAi } from './memoFix.js';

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
  return { agg, lastErr, allFailed: agg.failed === photos.length };
}
