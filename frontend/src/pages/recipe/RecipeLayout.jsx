// 레시피북 제작 플로우 공통 틀. 하단 탭 위로 전체 화면을 덮는다.
import { useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { RecipeProvider } from './RecipeContext.jsx';
import { useRecipe } from './RecipeContext.jsx';
import './recipe.css';

function IntegratedBookRecipeAction() {
  const navigate = useNavigate();
  const { recipeName, ingredients, steps, servings, writtenText } = useRecipe();
  const [active] = useState(() => {
    try { return sessionStorage.getItem('re-integrated-book-recipe-mode') === '1'; } catch { return false; }
  });
  if (!active) return null;
  const canAdd = Boolean(recipeName?.trim()) && Boolean(ingredients?.some((item) => item.name?.trim()) || steps?.some((step) => (typeof step === 'string' ? step : step?.t)?.trim()));
  const addToIntegratedBook = () => {
    const content = { type: 'recipe', title: recipeName.trim(), sourceId: 'cur', content: { key: 'cur', servings, ingredients: ingredients || [], steps: steps || [], writtenText: writtenText || '' }, body: [servings, writtenText, ...(ingredients || []).map((item) => `${item.name || ''} ${item.amount || ''}`), ...(steps || []).map((step) => typeof step === 'string' ? step : step?.t || '')].filter(Boolean).join('\n') };
    try {
      sessionStorage.setItem('re-integrated-book-recipe-handoff', JSON.stringify(content));
      sessionStorage.removeItem('re-integrated-book-recipe-mode');
    } catch { return; }
    navigate('/make/book');
  };
  return <aside className="recipe__integrated-return"><span>통합 책에 넣을 레시피를 기존 제작 과정에서 작성하세요.</span><button type="button" disabled={!canAdd} onClick={addToIntegratedBook}>이 레시피를 통합 책에 추가</button></aside>;
}

export default function RecipeLayout() {
  return (
    <RecipeProvider>
      <div className="recipe">
        <Outlet />
        <IntegratedBookRecipeAction />
      </div>
    </RecipeProvider>
  );
}
