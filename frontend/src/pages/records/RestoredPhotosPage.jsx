// N-08 복원 사진 모음 — 연도별 묶음 · 복원 전후 비교 · 고화질 내려받기 (보관 기간 안내 함께)
import { useState } from 'react';
import { Link } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatFullDate } from '../../utils/format.js';
import { useRestoredPhotos } from './useRecords.js';
import './RestoredPhotosPage.css';

// 복원 전후 비교 슬라이더. 원본 파일이 연결되기 전까지 '복원 전'은 바랜 효과로 보여준다.
function CompareSlider({ photo }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="compare">
      <div className="compare__stage">
        <PhotoTile tone={photo.tone} className="compare__img" />
        <div className="compare__before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <PhotoTile tone={photo.tone} className="compare__img compare__img--faded" />
        </div>
        <span className="compare__handle" style={{ left: `${pos}%` }} aria-hidden="true" />
        <span className="compare__label compare__label--before">복원 전</span>
        <span className="compare__label compare__label--after">복원 후</span>
      </div>
      <label className="sr-only" htmlFor="compare-range">
        복원 전후 비교 위치
      </label>
      <input
        id="compare-range"
        className="compare__range"
        type="range"
        min={0}
        max={100}
        value={pos}
        onChange={(e) => setPos(Number(e.target.value))}
      />
    </div>
  );
}

export default function RestoredPhotosPage() {
  const query = useRestoredPhotos();
  const [selected, setSelected] = useState(null);
  const toast = useToast();

  return (
    <section className="page">
      <PageHeader title="복원 사진 모음" backTo="/records/shelf" right={query.data ? `${query.data.total}장` : null} />
      <QueryState query={query}>
        {(data) => (
          <>
            <Link to="/my/storage" className={`notice${data.retention.noticeSoon ? ' notice--danger' : ''} restored-retention`}>
              <span>
                {data.retention.keepOriginals
                  ? '원본 고해상도 파일을 계속 보관하고 있어요.'
                  : `고해상도 원본은 ${formatFullDate(data.retention.deleteAt)}에 지워져요 (${data.retention.daysLeft}일 남음).`}{' '}
                <b>내 자료 관리 ›</b>
              </span>
            </Link>

            {data.groups.map((group) => (
              <section key={group.yearLabel}>
                <h2 className="section-title">
                  {group.yearLabel} <span className="muted">{group.count}장</span>
                </h2>
                <div className="restored-grid">
                  {group.photos.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="restored-grid__item"
                      onClick={() => setSelected(p)}
                      aria-label={`${group.yearLabel} 사진 전후 비교`}
                    >
                      <PhotoTile tone={p.tone} className="restored-grid__tile" />
                    </button>
                  ))}
                </div>
              </section>
            ))}

            <BottomSheet open={Boolean(selected)} onClose={() => setSelected(null)} title="복원 전후 비교">
              {selected && (
                <div className="restored-sheet">
                  <CompareSlider photo={selected} />
                  <p className="text-xs muted">
                    {selected.bookTitle} · {selected.width}×{selected.height}
                  </p>
                  {/* TODO(Storage): 서명 URL 로 고화질 원본 내려받기 */}
                  <button
                    type="button"
                    className="btn btn--primary btn--block"
                    onClick={() => toast.show('고화질 파일을 준비하고 있어요')}
                  >
                    <Icon name="download" size={18} /> 고화질 내려받기
                  </button>
                </div>
              )}
            </BottomSheet>
          </>
        )}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
