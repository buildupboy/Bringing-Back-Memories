// ＋만들기 바텀시트. 라우트가 아니다 — AppLayout 이 띄운다.
// 상품을 고르면 공용 하위 화면 /product/:type 으로 보낸다. (홈 상품 카드와 같은 경로)
import { Link, useLocation } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { PRODUCTS } from '../../constants/products.js';
import './CreateSheet.css';

export default function CreateSheet({ open, onClose }) {
  const location = useLocation();
  return (
    <BottomSheet open={open} onClose={onClose} title="무엇을 만들까요?">
      <ul className="create-sheet__list">
        {PRODUCTS.map((p) => (
          <li key={p.type}>
            <Link to={`/product/${p.type}`} state={{ fromCreate: true, returnTo: location.pathname + location.search + location.hash }} className="create-sheet__item" onClick={onClose}>
              {p.name}
            </Link>
          </li>
        ))}
      </ul>
    </BottomSheet>
  );
}
