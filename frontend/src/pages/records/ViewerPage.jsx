import { useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import Icon from '../../components/common/Icon.jsx';
import PageHeader from '../../components/common/PageHeader.jsx';
import PhotoTile from '../../components/common/PhotoTile.jsx';
import QueryState from '../../components/common/QueryState.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import '../../components/common/ui.css';
import { useViewer } from './useRecords.js';
import './ViewerPage.css';

function MediaCard({ media }) {
  if (!media.url) return <p className="media-unavailable">연결된 미디어 파일을 찾을 수 없습니다.</p>;
  const isVideo = media.kind === 'video' || media.mimeType?.startsWith('video/');
  return (
    <div className="media-player">
      <p className="media-player__title">{media.title}</p>
      {isVideo ? <video controls preload="metadata" src={media.url} /> : <audio controls preload="metadata" src={media.url} />}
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
        toast.show('보기 전용 링크를 복사했어요.');
      }
    } catch { /* 공유 창을 닫은 경우 */ }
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
              <PageHeader title={book.title} backTo="/records/shelf" right={<button type="button" className="btn btn--plain btn--sm" onClick={() => setTocOpen(true)}>목차</button>} />
              <div className="viewer-page"
                onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
                onTouchEnd={(e) => {
                  if (touchX.current === null) return;
                  const dx = e.changedTouches[0].clientX - touchX.current;
                  if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
                  touchX.current = null;
                }}>
                <p className="viewer-page__chapter">{page.chapter}</p>
                {page.photoUrl ? <PhotoTile src={page.photoUrl} alt={page.caption || ''} tone={page.tone} className={`viewer-page__photo viewer-page__photo--${page.layout}`} /> : <p className="viewer-page__empty">이 페이지에 표시할 사진이 없습니다.</p>}
                {(Array.isArray(page.media) ? page.media : page.media ? [page.media] : []).map((media) => <MediaCard key={media.id} media={media} />)}
              </div>
              <div className="viewer-nav">
                <button type="button" className="btn btn--plain btn--sm" onClick={() => go(index - 1)} disabled={index === 0}><Icon name="back" size={16} /> 이전</button>
                <span className="viewer-nav__count">{page.no} / {book.pageCount}</span>
                <button type="button" className="btn btn--plain btn--sm" onClick={() => go(index + 1)} disabled={index >= book.pages.length - 1}>다음 <Icon name="chevron" size={16} /></button>
              </div>
              <div className="btn-row">
                <button type="button" className="btn btn--plain" onClick={() => share(book.title)}><Icon name="share" size={18} /> 공유</button>
                <button type="button" className="btn btn--plain" onClick={() => window.print()}><Icon name="download" size={18} /> PDF 저장·인쇄</button>
              </div>
              <p className="text-xs muted">인쇄 창에서 ‘PDF로 저장’을 선택하면 파일로 저장할 수 있어요.</p>
              <div className="viewer-print" aria-hidden="true">
                <h1>{book.title}</h1>
                {book.pages.map((printPage) => (
                  <article className="viewer-print__page" key={printPage.no}>
                    <h2>{printPage.chapter}</h2>
                    {printPage.photoUrl && <img src={printPage.photoUrl} alt={printPage.caption || ''} />}
                    {(Array.isArray(printPage.media) ? printPage.media : printPage.media ? [printPage.media] : []).map((media) => <p key={media.id}>{media.kind === 'voice' ? '음성' : '영상'}: {media.title}</p>)}
                    <small>{printPage.no} / {book.pageCount}</small>
                  </article>
                ))}
              </div>
              <BottomSheet open={tocOpen} onClose={() => setTocOpen(false)} title="목차">
                <ul className="viewer-toc">
                  {book.toc.map((item) => <li key={item.page}><button type="button" className="list-group__item" onClick={() => { go(item.page - 1); setTocOpen(false); }}><span className="list-group__label">{item.title}</span><span className="muted text-xs">{item.page}쪽</span></button></li>)}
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
