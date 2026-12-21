// 레시피북 제작 플로우 공통 틀. 하단 탭 위로 전체 화면을 덮는다.
import { useRef, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import IntegratedReturnToast from '../book/IntegratedReturnToast.jsx';
import { recipeHandoffItems } from './toIntegratedBook.js';
import IntegratedRecipeGate from '../book/IntegratedRecipeGate.jsx';
import { NEW_RECIPE_SCOPE, BOOK_STEP_KEY, RECIPE_EDIT_KEY, RECIPE_EDIT_PATHS, RECIPE_EDIT_SCOPE } from '../book/integratedRecipe.js';
import { RecipeProvider } from './RecipeContext.jsx';
import { useRecipe } from './RecipeContext.jsx';
import '../book/IntegratedBookMaker.css';
import './recipe.css';

// 통합 책에서 「새로 제작」으로 시작한 레시피: 저장이 끝나는 화면(/recipe/done)에서 책에 추가할지 묻는다.
function IntegratedBookRecipeAction() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { recipeName, ingredients, steps, servings, writtenText } = useRecipe();
  const [returning, setReturning] = useState(false);
  const [active] = useState(() => {
    try { return sessionStorage.getItem('re-integrated-book-recipe-mode') === '1'; } catch { return false; }
  });
  if (!active || pathname !== '/recipe/done') return null;
  const addToIntegratedBook = () => {
    const [content] = recipeHandoffItems(['cur'].map((recipe) => ({ recipe })), { recipeName, ingredients, steps, servings, writtenText });
    if (!content) return;
    try {
      sessionStorage.setItem('re-integrated-book-recipe-handoff', JSON.stringify(content));
      sessionStorage.removeItem('re-integrated-book-recipe-mode');
    } catch { return; }
    setReturning(true);
  };
  const saveOnly = () => { try { sessionStorage.removeItem('re-integrated-book-recipe-mode'); } catch { /* 표시 해제는 선택 사항 */ } navigate('/make/book'); };
  if (returning) return <IntegratedReturnToast message="레시피를 책에 담았어요. 통합 책으로 돌아갑니다." onDone={() => navigate('/make/book')} />;
  return (
    <div className="integrated-book__dialog-backdrop" role="presentation">
      <div className="integrated-book__dialog" role="dialog" aria-modal="true" aria-labelledby="recipe-add-title">
        <h2 id="recipe-add-title">이 레시피를 통합 책에 추가할까요?</h2>
        <p>레시피는 이미 저장됐어요. 책에 담으면 레시피 챕터로 들어가요.</p>
        <div><button type="button" onClick={saveOnly}>추가하지 않고 저장하기</button><button type="button" className="is-primary" onClick={addToIntegratedBook}>통합 책에 추가</button></div>
      </div>
    </div>
  );
}

// 통합 책에서 「레시피 챕터 편집」으로 열린 경우: 내 레시피북 초안과 따로 저장하는 편집기로 책 편집 화면만 연다.
function readEditMode() {
  try { return JSON.parse(sessionStorage.getItem(RECIPE_EDIT_KEY) || 'null'); } catch { return null; }
}

function IntegratedRecipeEditor({ mode }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const exporter = useRef(null);
  const leave = () => { try { sessionStorage.removeItem(RECIPE_EDIT_KEY); sessionStorage.setItem(BOOK_STEP_KEY, '2'); } catch { /* 모드 해제는 선택 사항 */ } navigate('/make/book'); };
  const finish = async () => { try { await exporter.current?.(); } catch { /* 가져오지 못해도 책으로는 돌아간다 */ } leave(); };
  if (!RECIPE_EDIT_PATHS.includes(pathname)) { // 책 편집 화면 밖으로 나가면 통합 책으로 돌아간다
    return <LeaveAsk onApply={finish} onDiscard={leave} onStay={() => navigate('/recipe/book/preview', { replace: true })} />;
  }
  return (
    <RecipeProvider scope={RECIPE_EDIT_SCOPE} initial={mode.initial} onDone={finish}>
      <IntegratedRecipeGate keys={mode.initial?.bookPick ?? []} exporter={exporter}>
        <div className="recipe"><Outlet /></div>
      </IntegratedRecipeGate>
    </RecipeProvider>
  );
}

// 편집기 밖으로 나가려 할 때(뒤로가기, QR 새로 만들기 같은 다른 화면으로 가는 버튼): 편집 내용을 책에 반영할지 묻는다.
function LeaveAsk({ onApply, onDiscard, onStay }) {
  return (
    <div className="integrated-book__dialog-backdrop" role="presentation">
      <div className="integrated-book__dialog" role="dialog" aria-modal="true" aria-labelledby="recipe-leave-title">
        <h2 id="recipe-leave-title">레시피 편집을 마칠까요?</h2>
        <p>이 편집 화면에서는 QR 만들기 같은 다른 화면으로 갈 수 없어요. 편집한 내용을 책에 반영하고 돌아갈 수 있어요.</p>
        <div className="integrated-book__dialog-stack">
          <button type="button" className="is-primary" onClick={onApply}>책에 반영하고 돌아가기</button>
          <button type="button" onClick={onDiscard}>반영하지 않고 돌아가기</button>
          <button type="button" onClick={onStay}>계속 편집하기</button>
        </div>
      </div>
    </div>
  );
}

export default function RecipeLayout() {
  const mode = readEditMode();
  // 책에서 「새로 제작」으로 들어왔으면 책 전용 초안에서 시작한다. 들어온 뒤에는 표시가 지워져도 바뀌지 않게 처음 값을 붙들어 둔다.
  const [newForBook] = useState(() => { try { return sessionStorage.getItem('re-integrated-book-recipe-mode') === '1'; } catch { return false; } });
  if (mode) return <IntegratedRecipeEditor mode={mode} />;
  return (
    <RecipeProvider scope={newForBook ? NEW_RECIPE_SCOPE : null}>
      <div className="recipe">
        <Outlet />
        <IntegratedBookRecipeAction />
      </div>
    </RecipeProvider>
  );
}
