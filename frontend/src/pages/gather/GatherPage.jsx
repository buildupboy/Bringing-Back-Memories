// G-01 가족 공동 수집 현황 — 함께 모으기
//   숫자 세 개를 나란히 두는 이유: 중복 제거가 실제로 얼마나 줄였는지 보여주기 위함 (스캔 · 복원은 장당 비용)
import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { fetchMe, myKeys } from '../../api/my.api.js';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { inviteUrl, resolveInvite, shareInvite, useCreateInvite, useGatherSummary } from './useGather.js';
import './GatherPage.css';

export default function GatherPage() {
  const { projectId } = useParams();
  const query = useGatherSummary(projectId);
  const me = useQuery({ queryKey: myKeys.me(), queryFn: fetchMe });
  const createInvite = useCreateInvite(projectId);
  const toast = useToast();

  // 링크가 없으면(또는 이 기기가 원문을 모르면) 만들어서 보낸다
  const ensureLink = async (summary) => {
    const link = resolveInvite(summary);
    return link?.path ? link : createInvite.mutateAsync(undefined);
  };

  const onShare = async (summary) => {
    const link = await ensureLink(summary);
    const result = await shareInvite({
      url: inviteUrl(link.path),
      title: summary.project.title,
      ownerName: me.data?.nickname ?? '가족',
    });
    if (result === 'copied') toast.show('링크와 안내 문구를 복사했어요. 카톡에 붙여넣어 주세요');
  };

  const onCopy = async (summary) => {
    const link = await ensureLink(summary);
    await navigator.clipboard.writeText(inviteUrl(link.path));
    toast.show('링크를 복사했어요');
  };

  return (
    <section className="page page--with-action-bar">
      <PageHeader title="함께 모으기" backTo="/records" right={query.data?.project.title} />
      <QueryState query={query}>
        {(s) => {
          const max = Math.max(1, ...s.contributors.map((c) => c.count));
          return (
            <>
              <section className="card card--dark gather-hero">
                <p className="gather-hero__eyebrow on-dark-accent">가족 {s.familyCount}명이 모았어요</p>
                <p className="gather-hero__total">
                  <span className="gather-hero__num">{s.totals.uploaded}장</span>
                  <span className="on-dark-sub">올라왔어요</span>
                </p>
                <div className="gather-hero__stats">
                  <Link to={`/gather/${projectId}/duplicates`} className="gather-stat">
                    <b>{s.totals.merged}장</b>
                    <span>같은 사진 자동 합침 ›</span>
                  </Link>
                  <div className="gather-stat">
                    <b>{s.totals.usable}장</b>
                    <span>쓸 수 있는 사진</span>
                  </div>
                  <div className="gather-stat is-accent">
                    <b>{s.totals.selected}장</b>
                    <span>앨범에 고른 사진</span>
                  </div>
                </div>
              </section>

              {s.project.canCollect ? (
                <section className="card card--soft">
                  <h2 className="card__title">가족에게 링크 보내기</h2>
                  <p className="card__desc">앱을 안 깔아도 웹에서 사진을 올릴 수 있어요</p>
                  <div className="btn-row gather-share">
                    <button type="button" className="btn btn--primary" onClick={() => onShare(s)} disabled={createInvite.isPending}>
                      카톡으로 보내기
                    </button>
                    <button type="button" className="btn btn--outline" onClick={() => onCopy(s)} disabled={createInvite.isPending}>
                      링크 복사
                    </button>
                  </div>
                  <Link to={`/gather/${projectId}/invite`} className="gather-share__manage">
                    참여자 · 링크 만료와 회수 관리 ›
                  </Link>
                </section>
              ) : (
                <p className="notice text-sm">제작이 시작돼 사진 모으기가 끝났어요.</p>
              )}

              <section>
                <h2 className="section-title">누가 올렸나</h2>
                <div className="card gather-bars">
                  {s.contributors.map((c) => (
                    <div key={c.memberId} className="gather-bar">
                      <span className="gather-bar__name">{c.name}</span>
                      <span className="gather-bar__track">
                        <span className={`gather-bar__fill${c.isOwner ? ' is-owner' : ''}`} style={{ width: `${(c.count / max) * 100}%` }} />
                      </span>
                      <span className="gather-bar__count">{c.count}장</span>
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <h2 className="section-title">같은 날끼리 묶었어요</h2>
                <p className="text-xs muted gather-groups__hint">촬영 정보와 사진이 닮은 정도로 자동 분류했어요</p>
                <div className="row-stack">
                  {s.groups.map((g) => (
                    <div key={g.key} className="row-link">
                      <PhotoTile tone={g.tone} src={g.cover} className="gather-group__thumb" />
                      <span className="row-link__body">
                        <span className="row-link__title">{g.label}</span>
                        <span className="row-link__desc">
                          {[g.yearLabel && g.key !== 'unknown' ? g.yearLabel : null, `${g.count}장`].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      {g.mergedCount > 0 && <span className="badge badge--danger">중복 {g.mergedCount}장 합침</span>}
                    </div>
                  ))}
                </div>
              </section>

              {/* 최종 선별 · 제작 시작은 제작 파트 화면에서 한다 */}
              <div className="action-bar">
                <Link to={`/product/photo-album?projectId=${projectId}`} className="btn btn--primary">
                  {s.totals.selected > 0 ? `${s.totals.selected}장으로 앨범 만들기` : '사진 고르러 가기'}
                  <Icon name="chevron" size={16} />
                </Link>
              </div>
            </>
          );
        }}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
