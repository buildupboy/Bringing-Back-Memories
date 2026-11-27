// Y-05 알림 설정 — 주문 진행 / 시안 도착 / 기념일 각각 켜고 끄기
import PageHeader from '../../components/common/PageHeader.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import '../../components/common/ui.css';
import { useNotifications, useUpdateNotifications } from './useMy.js';

const ITEMS = [
  { key: 'orderProgress', label: '주문 진행', hint: '단계가 넘어갈 때마다 알려드려요' },
  { key: 'proofArrived', label: '시안 도착', hint: '시안이 도착하면 바로 알려드려요. 끄면 응답이 늦어질 수 있어요' },
  { key: 'anniversary', label: '기념일', hint: '등록한 기념일 전에 미리 만든 선물을 알려드려요' },
];

export default function NotificationsPage() {
  const query = useNotifications();
  const update = useUpdateNotifications();

  return (
    <section className="page">
      <PageHeader title="알림 설정" backTo="/my" />
      <QueryState query={query}>
        {(s) => (
          <>
            <div className="list-group">
              {ITEMS.map((item) => (
                <div key={item.key} className="list-group__item">
                  <span className="list-group__label">
                    {item.label}
                    <span className="list-group__hint">{item.hint}</span>
                  </span>
                  <Toggle
                    label={`${item.label} 알림`}
                    checked={s[item.key]}
                    disabled={update.isPending}
                    onChange={(v) => update.mutate({ [item.key]: v })}
                  />
                </div>
              ))}
            </div>
            {/* 원본 보관 기간 만료 안내는 사고를 막기 위한 필수 알림이라 끌 수 없다 */}
            <p className="text-xs muted">원본 삭제 전 안내는 꼭 필요한 알림이라 끌 수 없어요.</p>
          </>
        )}
      </QueryState>
    </section>
  );
}
