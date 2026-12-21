// 통합 책의 레시피 챕터 편집: 책에 담긴 레시피를 레시피북 쪽으로 배치해 두고(자동 배치) 편집 화면을 보여 준다.
// 이미 편집한 쪽은 그대로 두고, 새로 담은 레시피만 뒤에 붙이고, 책에서 뺀 레시피의 쪽은 뺀다.
import { useEffect } from 'react';
import { useRecipe } from '../recipe/RecipeContext.jsx';
import { autoSpreads, resolveSpreads, useBookData } from '../recipe/BookSpread.jsx';
import { writeRecord } from '../memories/localStore.js';
import { RECIPE_SNAPSHOT_KEY, inlineBlobUrls } from './integratedRecipe.js';

export default function IntegratedRecipeGate({ keys, exporter, children }) {
  const { book, setBook } = useRecipe();
  const dataOf = useBookData();
  const spreads = book.spreads ?? [];
  const have = new Set(spreads.filter((spread) => spread.recipe).map((spread) => spread.recipe));
  const stale = spreads.some((spread) => spread.recipe && !keys.includes(spread.recipe));
  const missing = keys.filter((key) => !have.has(key));
  // 「편집 완료」때 쪽 구성을 책 화면으로 넘긴다: 표지를 뺀 쪽마다 왼쪽 · 오른쪽 한 쪽씩.
  if (exporter) {
    exporter.current = async () => {
      const resolved = resolveSpreads(book.spreads ?? [], dataOf, book.size);
      const recipes = {};
      const pages = [];
      resolved.forEach((spread) => {
        if (spread.template === 'cover' || !spread.recipe) return;
        recipes[spread.recipe] = recipes[spread.recipe] || dataOf(spread.recipe);
        ['left', 'right'].forEach((side) => pages.push({ key: spread.recipe, spread, side }));
      });
      const snapshot = JSON.parse(JSON.stringify(await inlineBlobUrls({ book: { size: book.size, paper: book.paper, cover: book.cover, title: book.title }, recipes, pages })));
      await writeRecord(RECIPE_SNAPSHOT_KEY, snapshot);
    };
  }
  const needsSync = !spreads.length || stale || missing.length > 0;
  useEffect(() => {
    if (!needsSync) return;
    setBook((current) => {
      const opts = current.opts ?? { stories: true, memo: true };
      if (!current.spreads?.length) return { ...current, title: current.title || '우리 가족의 레시피', spreads: autoSpreads(keys, dataOf, current.size, opts) };
      const kept = current.spreads.filter((spread) => !spread.recipe || keys.includes(spread.recipe));
      const added = missing.length ? autoSpreads(missing, dataOf, current.size, opts).slice(1) : []; // 표지 쪽은 빼고
      return { ...current, spreads: [...kept, ...added] };
    });
  }, [needsSync]); // eslint-disable-line react-hooks/exhaustive-deps
  if (needsSync) return null;
  return children;
}
