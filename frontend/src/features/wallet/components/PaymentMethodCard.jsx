// 결제 수단 한 개. featured 면 기본 결제 수단으로 크게 보여준다.
//   카드는 PG 가 알려준 끝 4자리만 보여준다 (번호 전체는 우리 서버에도 없다).
import Icon from '../../../components/common/Icon.jsx';
import './PaymentMethodCard.css';

const MARK = { card: 'CARD', kakaopay: 'pay', tosspay: 'toss' };

export function ProviderMark({ provider }) {
  return (
    <span className={`pm-mark pm-mark--${provider}`} aria-hidden="true">
      {MARK[provider] ?? ''}
    </span>
  );
}

export function methodTitle(method) {
  return method.last4 ? `${method.displayName} ····${method.last4}` : method.displayName;
}

function methodSub(method) {
  if (method.provider !== 'card') return '간편결제';
  return [method.cardType, method.expiry && `유효기간 ${method.expiry}`].filter(Boolean).join(' · ');
}

export default function PaymentMethodCard({ method, featured = false, autoPayEnabled = false, onSelect }) {
  if (featured) {
    return (
      <section className="pm-featured" aria-label="기본 결제 수단">
        <button type="button" className="pm-row" onClick={() => onSelect?.(method)} aria-label={`${methodTitle(method)} 관리`}>
          <ProviderMark provider={method.provider} />
          <span className="pm-row__body">
            <span className="pm-row__title">{methodTitle(method)}</span>
            <span className="pm-row__sub">{methodSub(method)}</span>
          </span>
          <span className="badge">기본</span>
        </button>
        {autoPayEnabled && <p className="pm-featured__note">기념일 자동 배달 결제에 이 수단을 씁니다</p>}
      </section>
    );
  }
  return (
    <button type="button" className="pm-row pm-row--list" onClick={() => onSelect?.(method)} aria-label={`${methodTitle(method)} 관리`}>
      <ProviderMark provider={method.provider} />
      <span className="pm-row__body">
        <span className="pm-row__title">{methodTitle(method)}</span>
        <span className="pm-row__sub">{methodSub(method)}</span>
      </span>
      <Icon name="chevron" size={15} className="row-link__chevron" />
    </button>
  );
}
