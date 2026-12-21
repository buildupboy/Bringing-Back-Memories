import { useState } from 'react';
import { Link } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import '../../components/common/ui.css';
import { formatFullDate } from '../../utils/format.js';
import { useRestoredPhotos } from './useRecords.js';
import './RestoredPhotosPage.css';

function CompareSlider({ photo }) {
  const [pos, setPos] = useState(50);
  return (
    <div className="compare">
      <div className="compare__stage">
        {photo.restoredUrl ? <PhotoTile src={photo.restoredUrl} alt="복원된 사진" className="compare__img" /> : <div className="compare__missing">복원 사진이 없습니다.</div>}
        <div className="compare__before" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          {photo.originalUrl ? <PhotoTile src={photo.originalUrl} alt="복원 전 원본 사진" className="compare__img" /> : <div className="compare__missing">원본 사진이 없습니다.</div>}
        </div>
        <span className="compare__handle" style={{ left: `${pos}%` }} aria-hidden="true" />
        <span className="compare__label compare__label--before">복원 전</span>
        <span className="compare__label compare__label--after">복원 후</span>
      </div>
      <label className="sr-only" htmlFor={`compare-range-${photo.id}`}>복원 전후 비교 위치</label>
      <input id={`compare-range-${photo.id}`} className="compare__range" type="range" min={0} max={100} value={pos} onChange={(e) => setPos(Number(e.target.value))} />
    </div>
  );
}

export default function RestoredPhotosPage() {
  const query = useRestoredPhotos();
  const [selected, setSelected] = useState(null);
  return (
    <section className="page">
      <PageHeader title="복원 사진 모음" backTo="/records/shelf" right={query.data ? `${query.data.total}장` : null} />
      <QueryState query={query}>
        {(data) => (
          <>
            <Link to="/my/storage" className={`notice${data.retention.noticeSoon ? ' notice--danger' : ''} restored-retention`}>
              <span>{data.retention.keepOriginals ? '원본 고화질 파일을 계속 보관하고 있어요.' : `고화질 원본은 ${formatFullDate(data.retention.deleteAt)}에 지워져요 (${data.retention.daysLeft}일 남음).`} <b>자료 관리</b></span>
            </Link>
            {data.groups.map((group) => (
              <section key={group.yearLabel}>
                <h2 className="section-title">{group.yearLabel} <span className="muted">{group.count}장</span></h2>
                <div className="restored-grid">
                  {group.photos.map((photo) => (
                    <button key={photo.id} type="button" className="restored-grid__item" onClick={() => setSelected(photo)} aria-label={`${group.yearLabel} 사진 전후 비교`}>
                      <PhotoTile src={photo.restoredUrl || photo.originalUrl} tone={photo.tone} className="restored-grid__tile" />
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <BottomSheet open={Boolean(selected)} onClose={() => setSelected(null)} title="복원 전후 비교">
              {selected && (
                <div className="restored-sheet">
                  <CompareSlider photo={selected} />
                  <p className="text-xs muted">{selected.bookTitle} · {selected.width && selected.height ? `${selected.width}×${selected.height}` : '크기 정보 없음'}</p>
                  <div className="restored-downloads">
                    {selected.originalDownloadUrl && <a className="btn btn--plain btn--block" href={selected.originalDownloadUrl}>원본 내려받기</a>}
                    {selected.restoredDownloadUrl && <a className="btn btn--primary btn--block" href={selected.restoredDownloadUrl}>복원 사진 내려받기</a>}
                    {!selected.originalDownloadUrl && !selected.restoredDownloadUrl && <p className="text-xs muted">내려받을 수 있는 실제 파일이 없습니다.</p>}
                  </div>
                </div>
              )}
            </BottomSheet>
          </>
        )}
      </QueryState>
    </section>
  );
}
