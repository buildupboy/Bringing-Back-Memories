// 레시피북 제작 플로우 공통 틀. 하단 탭 위로 전체 화면을 덮는다.
import { Outlet } from 'react-router-dom';
import { RecipeProvider } from './RecipeContext.jsx';
import './recipe.css';

export default function RecipeLayout() {
  return (
    <RecipeProvider>
      <div className="recipe">
        <Outlet />
      </div>
    </RecipeProvider>
  );
}
