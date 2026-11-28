// G-04 중복 합침 확인 — 합친 사진은 지우지 않고 숨긴다. 잘못 합쳐졌으면 「따로 두기」로 되돌린다.
import { Link, useParams } from 'react-router-dom';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { useDuplicates, useSplitDuplicate } from './useGather.js';
import './DuplicatesPage.css';

function Photo({ photo, isRep }) {
  return (
    <figure className={`dup-photo${isRep ? ' is-rep' : ''}`}>
      <PhotoTile tone={photo.tone} src={photo.thumbUrl} className={`dup-photo__tile${isRep ? '' : ' is-hidden'}`}>
        {isRep && <span className="dup-photo__badge">대표</span>}
      </PhotoTile>
      <figcaption className="dup-photo__cap">
        {photo.uploaderName}
        <br />
        {photo.width}×{photo.height}
      </figcaption>
    </figure>
  );
}

export default function DuplicatesPage() {
  const { projectId } = useParams();
  const query = useDuplicates(projectId);
  const split = useSplitDuplicate(projectId);
  const toast = useToast();

  return (
    <section className="page">
      <PageHeader title="중복 합침 확인" backTo={`/gather/${projectId}`} />
      <QueryState query={query}>
        {(d) => (
          <>
            <div>
              <p className="dup-headline">같은 사진 {d.mergedCount}장을 합쳤어요</p>
              <p className="text-xs muted">
                {d.manageTo
                  ? '똑같은 파일이 여러 번 올라온 사진이에요. 지우거나 고르는 건 사진첩 「중복 사진 확인하기」에서 해요.'
                  : '해상도가 높은 사진을 대표로 남겼어요. 합친 사진은 지우지 않고 숨겨 두었어요.'}
              </p>
            </div>
            {d.groups.length === 0 && <p className="notice text-sm">합쳐진 사진이 없어요.</p>}
            {d.groups.map((g) => (
              <section key={g.id} className="card dup-group">
                <div className="dup-group__head">
                  <span className="text-xs muted">{g.groupLabel ?? '날짜 모름'} · {g.merged.length + 1}장 중 1장만 써요</span>
                  {d.manageTo ? (
                    <Link to={d.manageTo} className="btn btn--plain btn--sm">
                      사진첩에서 정리
                    </Link>
                  ) : (
                  <button
                    type="button"
                    className="btn btn--plain btn--sm"
                    disabled={split.isPending}
                    onClick={() =>
                      split.mutate(g.id, {
                        onSuccess: () => toast.show(`${g.merged.length}장을 따로 두었어요`),
                        onError: (e) => toast.show(e.message),
                      })
                    }
                  >
                    따로 두기
                  </button>
                  )}
                </div>
                <div className="dup-group__photos">
                  <Photo photo={g.representative} isRep />
                  {g.merged.map((p) => (
                    <Photo key={p.id} photo={p} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
