// 상품 상세 — 공용 하위 화면. 홈 상품 카드와 ＋만들기 시트 양쪽에서 들어온다.
import { Navigate, useParams } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';
import { findProduct } from '../../constants/products.js';
import NotFoundPage from '../NotFoundPage.jsx';

export default function ProductPage() {
  const { type } = useParams();
  const product = findProduct(type);

  if (!product) return <NotFoundPage />;

  // 레시피북은 상세 화면 없이 바로 튜토리얼로 보낸다. (뒤로가기 시 이 화면에 걸리지 않도록 replace)
  if (type === 'recipe-book') return <Navigate to="/recipe/tutorial" replace />;

  // TODO(만들기·제작): GET /api/v1/products/:type 연결, 제작 시작 → 프로젝트 생성
  return <PagePlaceholder title={product.name} description={`상품 상세 (${type}) — 구현 예정`} />;
}
