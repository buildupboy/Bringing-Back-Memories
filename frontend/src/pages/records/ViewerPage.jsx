// N-07 디지털 앨범 뷰어 (MVP: 시안 수준) — 쪽 넘기기 + QR 없이 페이지 안에서 목소리 · 영상 바로 재생
//   실물 책의 QR 과 같은 기록 페이지를 쓴다. 완성된 책은 편집 대상이 아니다.
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { formatDuration } from '../../utils/format.js';
import { useViewer } from './useRecords.js';
import './ViewerPage.css';

// 재생 카드. 실제 음성 파일이 연결되기 전까지는 진행 막대만 움직인다.
// TODO(제작 파트 연동): project_media 의 파일 URL 이 생기면 <audio>/<video> 로 교체
function MediaCard({ media }) {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef(null);

  useEffect(() => {
    if (!playing) return undefined;
    timer.current = setInterval(() => {
      setElapsed((s) => {
        if (s + 1 >= media.durationSec) {
          setPlaying(false);
          return 0;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(timer.current);
  }, [playing, media.durationSec]);

  useEffect(() => {
    setPlaying(false);
    setElapsed(0);
  }, [media.id]);

  return (
    <div className="media-card">
      <button
        type="button"
        className="media-card__play"
        onClick={() => setPlaying((p) => !p)}
        aria-label={playing ? '일시 정지' : `${media.title} 재생`}
      >
        {playing ? <span className="media-card__pause" aria-hidden="true" /> : <Icon name="play" size={16} />}
      </button>
      <span className="media-card__body">
        <span className="media-card__kind">{media.kind === 'voice' ? '목소리' : '영상'}</span>
        <span className="media-card__title">{media.title}</span>
        <span className="media-card__track">
          <span style={{ width: `${(elapsed / media.durationSec) * 100}%` }} />
        </span>
      </span>
      <span className="media-card__time">
        {formatDuration(elapsed)} / {formatDuration(media.durationSec)}
      </span>
    </div>
  );
}

export default function ViewerPage() {
  const { projectId } = useParams();
  const query = useViewer(projectId);
  const [pageIndex, setPageIndex] = useState(0);
  const [tocOpen, setTocOpen] = useState(false);
  const touchX = useRef(null);
  const toast = useToast();

  const share = async (title) => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.show('보기 전용 링크를 복사했어요');
      }
    } catch {
      /* 공유 창을 닫은 경우 */
    }
  };

  return (
    <section className="page">
      <QueryState query={query}>
        {(book) => {
          const index = Math.min(pageIndex, book.pages.length - 1);
          const page = book.pages[index];
          const go = (n) => setPageIndex(Math.max(0, Math.min(book.pages.length - 1, n)));
          return (
            <>
              <PageHeader
                title={book.title}
                backTo="/records/shelf"
                right={
                  <button type="button" className="btn btn--plain btn--sm" onClick={() => setTocOpen(true)}>
                    목차
                  </button>
                }
              />
              <div
                className="viewer-page"
                onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
                onTouchEnd={(e) => {
                  if (touchX.current === null) return;
                  const dx = e.changedTouches[0].clientX - touchX.current;
                  if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
                  touchX.current = null;
                }}
              >
                <p className="viewer-page__chapter">{page.chapter}</p>
                <PhotoTile tone={page.tone} className={`viewer-page__photo viewer-page__photo--${page.layout}`} />
                <span className="viewer-page__line" />
                <span className="viewer-page__line viewer-page__line--short" />
                {page.media && <MediaCard media={page.media} />}
              </div>
              <div className="viewer-nav">
                <button type="button" className="btn btn--plain btn--sm" onClick={() => go(index - 1)} disabled={index === 0}>
                  <Icon name="back" size={16} /> 이전
                </button>
                <span className="viewer-nav__count">
                  {page.no} / {book.pageCount}
                </span>
                <button
                  type="button"
                  className="btn btn--plain btn--sm"
                  onClick={() => go(index + 1)}
                  disabled={index >= book.pages.length - 1}
                >
                  다음 <Icon name="chevron" size={16} />
                </button>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn--plain" onClick={() => share(book.title)}>
                  <Icon name="share" size={18} /> 공유
                </button>
                <button type="button" className="btn btn--plain" onClick={() => toast.show('PDF는 준비되면 알림으로 보내드려요')}>
                  <Icon name="download" size={18} /> PDF 받기
                </button>
              </div>
              <p className="text-xs muted">공유 링크는 보기 전용이에요. 받은 사람은 이 책만 볼 수 있어요.</p>

              <BottomSheet open={tocOpen} onClose={() => setTocOpen(false)} title="목차">
                <ul className="viewer-toc">
                  {book.toc.map((item) => (
                    <li key={item.page}>
                      <button
                        type="button"
                        className="list-group__item"
                        onClick={() => {
                          go(item.page - 1);
                          setTocOpen(false);
                        }}
                      >
                        <span className="list-group__label">{item.title}</span>
                        <span className="muted text-xs">{item.page}쪽</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </BottomSheet>
            </>
          );
        }}
      </QueryState>
      <Toast state={toast} />
    </section>
  );
}
