// 완료된 레시피 고치기: 이름 · 분량 · 재료(이름·양) · 조리 순서를 바꾸고, 저장하면 목록과 책에 바로 반영된다.
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useRecipe } from './RecipeContext.jsx';
import { useBookData, useRegisteredRecipes } from './BookSpread.jsx';
import { Body, Btn, Foot, RHeader, Screen } from './ui.jsx';

export default function RecipeEditPage() {
  const navigate = useNavigate();
  const { recipeKey } = useParams();
  const { saveRecipeEdit, resetRecipeEdit, recipeEdits } = useRecipe();
  const recipe = useRegisteredRecipes().flatMap((g) => g.items).find((r) => r.key === recipeKey);
  const dataOf = useBookData();
  const base = recipe && !recipe.cur ? dataOf(recipeKey) : null;
  const [title, setTitle] = useState(base?.title ?? '');
  const [meta, setMeta] = useState(base?.meta ?? '');
  const [ings, setIngs] = useState(() => (base?.ingredients ?? []).map((x) => ({ ...x })));
  const [stepList, setStepList] = useState(() => [...(base?.steps ?? [])]);
  const back = () => navigate(`/recipe/list/${recipeKey}`, { replace: true });

  if (!base) {
    return (
      <Screen>
        <RHeader title="레시피 수정" onLeft={() => navigate('/recipe/list', { replace: true })} />
        <Body><p className="r-lead">고칠 수 있는 레시피를 찾을 수 없어요.</p></Body>
      </Screen>
    );
  }
  const patchIng = (i, p) => setIngs((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const save = () => {
    saveRecipeEdit(recipeKey, {
      title: title.trim() || base.title,
      meta: meta.trim(),
      ingredients: ings.filter((x) => x.name.trim()).map((x) => ({ name: x.name.trim(), amount: (x.amount ?? '').trim() })),
      steps: stepList.map((t) => t.trim()).filter(Boolean),
    });
    back();
  };

  return (
    <Screen>
      <RHeader title="레시피 수정" onLeft={back} />
      <Body>
        <div>
          <label className="r-small" htmlFor="edit-title">레시피 이름</label>
          <input id="edit-title" className="r-field" maxLength={30} value={title} onChange={(e) => setTitle(e.target.value)} style={{ marginTop: 6 }} />
        </div>
        <div>
          <label className="r-small" htmlFor="edit-meta">분량 · 시간</label>
          <input id="edit-meta" className="r-field" maxLength={30} placeholder="예) 2인분 · 약 25분" value={meta} onChange={(e) => setMeta(e.target.value)} style={{ marginTop: 6 }} />
        </div>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">재료 <span className="r-small">{ings.length}개</span></h3>
          {ings.map((x, i) => (
            <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <input className="r-field" aria-label={`재료 ${i + 1} 이름`} placeholder="재료" value={x.name} onChange={(e) => patchIng(i, { name: e.target.value })} style={{ flex: 3, minWidth: 0 }} />
              <input className="r-field" aria-label={`재료 ${i + 1} 양`} placeholder="양" value={x.amount ?? ''} onChange={(e) => patchIng(i, { amount: e.target.value })} style={{ flex: 2, minWidth: 0 }} />
              <button type="button" className="r-small" aria-label={`재료 ${i + 1} 삭제`} style={{ color: 'var(--danger)', flex: 'none', padding: '6px 4px' }} onClick={() => setIngs((l) => l.filter((_, k) => k !== i))}>삭제</button>
            </div>
          ))}
          <Btn kind="line" small onClick={() => setIngs((l) => [...l, { name: '', amount: '' }])}>+ 재료 추가</Btn>
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className="r-h3">조리 순서 <span className="r-small">{stepList.length}단계</span></h3>
          {stepList.map((t, i) => (
            <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'flex-start' }}>
              <span className="r-num" style={{ marginTop: 10 }}>{i + 1}</span>
              <textarea className="r-field" aria-label={`${i + 1}단계`} rows={2} value={t} onChange={(e) => setStepList((l) => l.map((x, k) => (k === i ? e.target.value : x)))} style={{ flex: 1, minWidth: 0, resize: 'vertical' }} />
              <button type="button" className="r-small" aria-label={`${i + 1}단계 삭제`} style={{ color: 'var(--danger)', flex: 'none', padding: '10px 4px' }} onClick={() => setStepList((l) => l.filter((_, k) => k !== i))}>삭제</button>
            </div>
          ))}
          <Btn kind="line" small onClick={() => setStepList((l) => [...l, ''])}>+ 단계 추가</Btn>
        </section>

        {recipeEdits?.[recipeKey] && (
          <button type="button" className="r-small" style={{ color: 'var(--r-mute)', textAlign: 'left' }} onClick={() => { if (window.confirm('고친 내용을 버리고 처음 내용으로 되돌릴까요?')) { resetRecipeEdit(recipeKey); back(); } }}>처음 내용으로 되돌리기</button>
        )}
      </Body>
      <Foot>
        <Btn onClick={save}>저장</Btn>
      </Foot>
    </Screen>
  );
}
