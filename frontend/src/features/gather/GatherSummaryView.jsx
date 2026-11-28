// 함께 모으기 수집 현황 (노션 G-01) — 내 기록 「함께 모으기」와 사진첩 「사진 수집 현황」이 같이 쓰는 화면 조각.
//   올라온 · 같은 사진 합침 · 쓸 수 있는 · 고른 사진 / 링크 보내기 / 누가 올렸나 / 같은 날끼리
//   데이터: GET /gather/:projectId (실제 DB 프로젝트는 사진첩 데이터 그대로)
import { Link } from 'react-router-dom';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import '../../components/common/ui.css';
import '../../pages/gather/GatherPage.css';

export default function GatherSummaryView({ summary: s, duplicatesTo, manageTo, onShare, onCopy, sharing = false }) {
  const max = Math.max(1, ...s.contributors.map((c) => c.count));
  return (
    <>
      <section className="card card--dark gather-hero">
        <p className="gather-hero__eyebrow on-dark-accent">{s.familyCount}명이 함께 모았어요</p>
        <p className="gather-hero__total">
          <span className="gather-hero__num">{s.totals.uploaded}장</span>
          <span className="on-dark-sub">올라왔어요</span>
        </p>
        <div className="gather-hero__stats">
          <Link to={duplicatesTo} className="gather-stat">
            <b>{s.totals.merged}장</b>
            <span>같은 사진 합침 ›</span>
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
          <h2 className="card__title">함께할 사람에게 링크 보내기</h2>
          <p className="card__desc">가족 · 연인 · 친구 누구든, 앱을 안 깔아도 웹에서 사진을 올릴 수 있어요</p>
          <div className="btn-row gather-share">
            <button type="button" className="btn btn--primary" onClick={() => onShare(s)} disabled={sharing}>
              카톡으로 보내기
            </button>
            <button type="button" className="btn btn--outline" onClick={() => onCopy(s)} disabled={sharing}>
              링크 복사
            </button>
          </div>
          <Link to={manageTo} className="gather-share__manage">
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
                <span
                  className={`gather-bar__fill${c.isOwner ? ' is-owner' : ''}`}
                  style={{ width: `${(c.count / max) * 100}%` }}
                />
              </span>
              <span className="gather-bar__count">{c.count}장</span>
            </div>
          ))}
        </div>
      </section>

      {s.groups.length > 0 && (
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
                    {[g.yearLabel && g.key !== 'unknown' ? g.yearLabel : null, `${g.count}장`]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                </span>
                {g.mergedCount > 0 && <span className="badge badge--danger">중복 {g.mergedCount}장 합침</span>}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
