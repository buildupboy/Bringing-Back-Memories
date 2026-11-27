// 지갑 — 결제 수단 · 쿠폰 · 적립금 (시안 Y-09 ~ Y-11). MY 설정 목록의 한 줄에서 열린다.
//   세 가지 모두 결제 직전에 함께 확인하는 정보라 한 화면 안의 탭 3개로 둔다.
//   탭은 ?tab=payment|coupon|point 로 둬서 뒤로가기 · 새로고침에도 유지된다.
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import CouponTab from '../../features/wallet/CouponTab.jsx';
import PaymentTab from '../../features/wallet/PaymentTab.jsx';
import PointTab from '../../features/wallet/PointTab.jsx';
import './WalletPage.css';

const TABS = [
  { key: 'payment', label: '결제 수단', Component: PaymentTab },
  { key: 'coupon', label: '쿠폰', Component: CouponTab },
  { key: 'point', label: '적립금', Component: PointTab },
];

export default function WalletPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const current = TABS.find((t) => t.key === params.get('tab')) ?? TABS[0];
  const { Component } = current;

  // 탭 이동은 기록을 쌓아 뒤로가기로 이전 탭에 돌아갈 수 있게 한다
  const select = (key) => setParams({ tab: key });

  const onKeyDown = (e) => {
    const i = TABS.indexOf(current);
    if (e.key === 'ArrowRight') select(TABS[(i + 1) % TABS.length].key);
    if (e.key === 'ArrowLeft') select(TABS[(i + TABS.length - 1) % TABS.length].key);
  };

  return (
    <section className="page wallet">
      <PageHeader title="지갑" backTo="/my" />
      <div className="wallet-tabs" role="tablist" aria-label="지갑" onKeyDown={onKeyDown}>
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            id={`wallet-tab-${t.key}`}
            aria-selected={t.key === current.key}
            aria-controls="wallet-panel"
            tabIndex={t.key === current.key ? 0 : -1}
            className={`wallet-tabs__tab${t.key === current.key ? ' is-active' : ''}`}
            onClick={() => select(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div id="wallet-panel" role="tabpanel" aria-labelledby={`wallet-tab-${current.key}`}>
        <Component toast={toast} />
      </div>
      <Toast state={toast} />
    </section>
  );
}
