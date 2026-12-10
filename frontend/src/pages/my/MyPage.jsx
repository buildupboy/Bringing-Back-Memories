// Y-01 MY 홈 — 프로필 · 우리 가족 · 기념일 · 내 자료 관리 · 설정 목록
//   내 자료 관리를 눈에 띄게 둔다: 민감한 자료를 다루는 서비스라 통제권을 먼저 보여준다.
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { client } from '../../api/client.js';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import Icon from '../../components/common/Icon.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import Toggle from '../../components/common/Toggle.jsx';
import '../../components/common/ui.css';
import { supabase } from '../../lib/supabase.js';
import { formatDday, formatMonthDay } from '../../utils/format.js';
import { useAnniversaries, useFamily, useMe, useResetDemo, useStorage, useUpdateStorage } from './useMy.js';
import './MyPage.css';

function LabsLink() {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => { let active = true; client.get('/labs/access').then(value => { if (active) setAllowed(value.allowed === true); }).catch(() => {}); return () => { active = false; }; }, []);
  return allowed ? <Link to="/labs" className="list-group__item"><span className="list-group__label">RE 실험실</span><Icon name="chevron" size={15} className="row-link__chevron" /></Link> : null;
}

function accountLine(me) {
  if (me.isDemo) return '시연 모드 · 눌러서 로그인';
  if (me.provider === 'email') return me.email;
  return me.email ? `${me.providerLabel} 로그인 · ${me.email}` : `${me.providerLabel}로 로그인`;
}

function ProfileCard() {
  const query = useMe();
  return (
    <QueryState query={query}>
      {(me) =>
        // 카카오 · 구글 첫 로그인처럼 기본 정보 · 약관 동의가 없으면 먼저 받는다
        !me.isDemo && !me.profileCompleted ? (
          <Navigate to="/my/signup/complete" replace />
        ) : (
          <Link to={me.isDemo ? '/my/login' : '/my/profile'} className="row-link my-profile">
            <span className="my-profile__avatar">
              <Icon name="person" size={24} strokeWidth={1.7} />
            </span>
            <span className="row-link__body">
              <span className="my-profile__name">{me.nickname}</span>
              {/* 어떤 계정으로 들어와 있는지 — 카카오 · 구글 · 이메일 계정이 여럿일 수 있다 */}
              <span className="row-link__desc">{accountLine(me)}</span>
            </span>
            <Icon name="chevron" size={16} className="row-link__chevron" />
          </Link>
        )
      }
    </QueryState>
  );
}

function FamilyCard() {
  const query = useFamily();
  return (
    <section className="card">
      <h2 className="card__title">우리 가족</h2>
      <p className="card__desc my-card__desc">등록하면 사진 정보 입력에서 인물 태그로 바로 써요</p>
      <QueryState query={query}>
        {(family) => (
          <div className="chip-row">
            {family.map((m) => (
              <Link key={m.id} to="/my/family" className="chip">
                {m.name}
              </Link>
            ))}
            <Link to="/my/family?add=1" className="chip chip--add">
              ＋ 추가
            </Link>
          </div>
        )}
      </QueryState>
    </section>
  );
}

function AnniversaryCard() {
  const query = useAnniversaries();
  return (
    <section className="card">
      <div className="my-card__head">
        <h2 className="card__title">기념일</h2>
        <Link to="/my/anniversaries" className="my-card__more">
          관리 ›
        </Link>
      </div>
      <QueryState query={query}>
        {(list) =>
          list.length === 0 ? (
            <Link to="/my/anniversaries?add=1" className="text-sm my-card__empty">
              기념일을 등록하면 미리 알려드려요 ›
            </Link>
          ) : (
            <ul className="my-anniv">
              {list.slice(0, 3).map((a) => (
                <li key={a.id} className="my-anniv__row">
                  <span className={`badge ${a.dday !== null && a.dday <= 30 ? '' : 'badge--muted'}`}>
                    {formatDday(a.dday)}
                  </span>
                  <span className="my-anniv__name">{a.name}</span>
                  <span className="text-xs muted">{formatMonthDay(a.nextDate)}</span>
                </li>
              ))}
            </ul>
          )
        }
      </QueryState>
    </section>
  );
}

function StorageCard() {
  const query = useStorage();
  const update = useUpdateStorage();
  return (
    <section className="card card--alert my-storage">
      <Link to="/my/storage" className="my-storage__head">
        <Icon name="lock" size={17} />
        <h2 className="card__title">내 자료 관리</h2>
        <Icon name="chevron" size={14} className="my-storage__chevron" />
      </Link>
      <QueryState query={query}>
        {(s) => (
          <>
            <p className="card__desc my-card__desc">
              {s.keepOriginals
                ? '원본 고해상도 파일을 계속 보관하고 있어요'
                : `원본 고해상도 파일은 기본 ${s.retentionDays}일 뒤 삭제돼요 (${s.daysLeft}일 남음)`}
            </p>
            <div className="my-storage__toggle">
              <span className="text-sm text-strong">원본 계속 보관하기</span>
              <Toggle
                label="원본 계속 보관하기"
                checked={s.keepOriginals}
                disabled={update.isPending}
                onChange={(v) => update.mutate({ keepOriginals: v })}
              />
            </div>
          </>
        )}
      </QueryState>
    </section>
  );
}

// 로그인 전 — 카드마다 「로그인하면 볼 수 있어요」를 늘어놓지 않고 한 곳에서 로그인 · 가입으로 보낸다
function GuestMy() {
  return (
    <section className="page">
      <h1 className="page__title">MY</h1>
      <section className="card my-guest">
        <p className="my-guest__lead">
          로그인하고
          <br />
          우리 가족의 기록을 이어가세요
        </p>
        <p className="card__desc">진행 중인 책, 우리 가족, 기념일을 한곳에서 볼 수 있어요.</p>
        <Link to="/my/login" className="btn btn--primary btn--block">
          로그인
        </Link>
        <Link to="/my/signup" className="btn btn--plain btn--block">
          회원가입
        </Link>
      </section>
      <nav className="list-group" aria-label="도움말">
        <Link to="/my/support" className="list-group__item">
          <span className="list-group__label">고객센터 · 원본 분실 보상 정책</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
      </nav>
    </section>
  );
}

export default function MyPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const reset = useResetDemo();
  const toast = useToast();
  const me = useMe();

  if (me.error?.status === 401) return <GuestMy />;
  // 로그인 여부가 정해지기 전에는 카드들(가족 · 기념일 · 보관)을 부르지 않는다
  if (!me.isSuccess) {
    return (
      <section className="page">
        <h1 className="page__title">MY</h1>
        <QueryState query={me}>{() => null}</QueryState>
      </section>
    );
  }

  return (
    <section className="page">
      <h1 className="page__title">MY</h1>
      <ProfileCard />
      <FamilyCard />
      <AnniversaryCard />
      <StorageCard />

      <nav className="list-group" aria-label="설정">
        <LabsLink />
        <Link to="/my/wallet" className="list-group__item">
          <span className="list-group__label">결제 수단 · 쿠폰 · 적립금</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        <Link to="/my/orders" className="list-group__item">
          <span className="list-group__label">주문 내역 · 영수증</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        <Link to="/my/addresses" className="list-group__item">
          <span className="list-group__label">배송지 관리</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        <Link to="/my/notifications" className="list-group__item">
          <span className="list-group__label">알림 설정</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        <Link to="/my" state={{ openCreate: true }} replace className="list-group__item">
          <span className="list-group__label">기념일 준비 · 선물 만들기</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        <Link to="/make/letter-book?tutorial=1" className="list-group__item">
          <span className="list-group__label">서간집 소개 다시 보기</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        <Link to="/my/support" className="list-group__item">
          <span className="list-group__label">고객센터 · 원본 분실 보상 정책</span>
          <Icon name="chevron" size={15} className="row-link__chevron" />
        </Link>
        {supabase && !me.data?.isDemo && (
          <button
            type="button"
            className="list-group__item"
            onClick={async () => {
              await supabase.auth.signOut();
              queryClient.clear(); // 이전 계정 데이터가 남지 않게
              navigate('/my/login');
            }}
          >
            <span className="list-group__label">로그아웃</span>
          </button>
        )}
      </nav>

      {import.meta.env.DEV && me.data?.isDemo && (
        <button
          type="button"
          className="btn btn--plain btn--sm my-demo-reset"
          disabled={reset.isPending}
          onClick={() =>
            reset.mutate(undefined, {
              onSuccess: () => toast.show('시연 데이터를 처음 상태로 되돌렸어요'),
            })
          }
        >
          <Icon name="refresh" size={14} /> 시연 데이터 초기화
        </button>
      )}
      <Toast state={toast} />
    </section>
  );
}
