// 상품 상세 — 공용 하위 화면. 홈 상품 카드와 ＋만들기 시트 양쪽에서 들어온다.
import { useParams } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';
import { findProduct } from '../../constants/products.js';
import NotFoundPage from '../NotFoundPage.jsx';
import ProductDetail from '../memories/ProductDetail.jsx';

export default function ProductPage() {
  const { type } = useParams();
  const product = findProduct(type);

  if (!product) return <NotFoundPage />;

  if (type === 'letter-book' || type === 'nfc-keyring') return <ProductDetail type={type} />;

  // TODO(만들기·제작): GET /api/v1/products/:type 연결, 제작 시작 → 프로젝트 생성
  return <PagePlaceholder title={product.name} description={`상품 상세 (${type}) — 구현 예정`} />;
}

