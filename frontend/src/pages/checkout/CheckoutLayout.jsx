// 결제 화면 틀 — 하단 탭 없이 결제 버튼만 고정한다 (결제 중에 다른 탭으로 새지 않게).
import { Outlet } from 'react-router-dom';
import '../../components/layout/AppLayout.css';
import './CheckoutPage.css';

export default function CheckoutLayout() {
  return (
    <div className="app-shell checkout-shell">
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
