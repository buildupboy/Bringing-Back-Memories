import { useQuery } from '@tanstack/react-query';
import { cartKeys, fetchRecipeBookEstimate } from '../../api/cart.api.js';
import { useRecipe } from './RecipeContext.jsx';

const COVER = { 하드커버: 'hard', 소프트커버: 'soft', '천 표지': 'cloth', 린넨: 'cloth' };
const PAPER = { 무광: 'matte', 유광: 'gloss', '미색 종이': 'cream' };
const SIZE = { 정사각형: 'square_210', A5: 'a5', B5: 'b5' };
const won = (amount) => `${amount.toLocaleString('ko-KR')}원`;

export function useRecipeBookQrCounts(include) {
  const { registeredQrs, qrVideos, qrVoices, pickedVideos } = useRecipe();
  const placed = registeredQrs.filter(include);
  return {
    voiceCount: placed.filter((qr) => qr.kind === 'voice' && qrVoices[qr.id]).length,
    videoCount: placed.filter((qr) => qr.kind !== 'voice' && pickedVideos.some(({ id }) => id === qrVideos[qr.id])).length,
  };
}

export function recipeBookPricingInput(book, spreads, counts) {
  return {
    cover: COVER[book.cover] ?? 'hard',
    recipeSpec: {
      size: SIZE[book.size] ?? 'square_210',
      paper: PAPER[book.paper] ?? 'matte',
      pageCount: spreads.filter(({ template }) => template !== 'cover').length * 2,
      ...counts,
    },
  };
}

export default function RecipeBookPrice({ input }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: cartKeys.recipeEstimate(input),
    queryFn: () => fetchRecipeBookEstimate(input),
    enabled: input.recipeSpec.pageCount > 0,
  });
  if (!input.recipeSpec.pageCount) return null;
  return (
    <section className="r-card" aria-label="레시피북 예상 제작비">
      <div className="r-row r-row--between"><h3 className="r-h3">예상 제작비</h3>{data && <strong>{won(data.subtotal)}</strong>}</div>
      {isPending && <p className="r-small" role="status">가격을 계산하고 있어요.</p>}
      {isError && <button type="button" className="r-link" onClick={() => refetch()}>가격 다시 불러오기</button>}
      {data && <dl className="r-list" style={{ marginTop: 8 }}>
        {data.items.filter(({ amount, key }) => amount !== 0 || key === 'base').map(({ key, label, amount }) => (
          <div key={key} className="r-row r-row--between"><dt>{label}</dt><dd style={{ margin: 0 }}>{won(amount)}</dd></div>
        ))}
      </dl>}
      <p className="r-small" style={{ marginTop: 8 }}>추가 부수는 인쇄비 20% 할인 · 배송비는 장바구니에서 확인해요.</p>
    </section>
  );
}
