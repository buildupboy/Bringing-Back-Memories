// 상품 상세 — 공용 하위 화면. 홈 상품 카드와 ＋만들기 시트 양쪽에서 들어온다.
import { useParams } from 'react-router-dom';
import { findProduct } from '../../constants/products.js';
import NotFoundPage from '../NotFoundPage.jsx';
import ProductDetail from '../memories/ProductDetail.jsx';

export default function ProductPage() {
  const { type } = useParams();
  return findProduct(type) ? <ProductDetail type={type} /> : <NotFoundPage />;
}

