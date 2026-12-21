// 사진첩 만들기가 끝나는 화면(/album/design/done)에서 「책에 추가하시겠습니까?」를 묻는다. 사진 고르기·페이지 편집 같은 중간 화면에는 아무것도 띄우지 않는다.
// 사진첩 화면 파일은 건드리지 않고, 앱 공통 틀(AppLayout)에서만 붙인다.
import { useEffect, useState } from 'react';
import IntegratedReturnToast from './IntegratedReturnToast.jsx';
import { LETTER_MODE_KEY } from './integratedRecipe.js';
import { useLocation, useNavigate } from 'react-router-dom';
import { getSelectedPhotos, useAlbumDraft } from '../album/albumDraft.js';

export const ALBUM_MODE_KEY = 're-integrated-book-album-mode';
export const ALBUM_HANDOFF_KEY = 're-integrated-book-album-handoff';
export const ALBUM_EDIT_KEY = 're-integrated-book-album-edit'; // sessionStorage: 책의 사진첩 챕터를 사진첩 편집기로 고치러 나간 동안(값은 고치는 사진첩의 항목 id)


export default function IntegratedBookAlbumReturn() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const [dismissed, setDismissed] = useState(false);
  // 통합 책에서 만들러 나온 동안 뒤로 가서 각 상품의 시작 화면에 닿으면, 그 화면 대신 통합 책으로 돌아간다
  useEffect(() => {
    const started = { '/album/method': ALBUM_MODE_KEY, '/product/photo-album': ALBUM_MODE_KEY, '/recipe/list': 're-integrated-book-recipe-mode', '/product/letter-book': LETTER_MODE_KEY }[pathname];
    if (!started) return;
    let fromBook = false;
    try { fromBook = sessionStorage.getItem(started) === '1'; } catch { fromBook = false; }
    if (!fromBook) return;
    try { sessionStorage.removeItem(started); } catch { /* 표시 해제는 선택 사항 */ }
    navigate('/make/book', { replace: true });
  }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  const isDone = pathname === '/album/design/done'; // 사진첩 꾸미기가 끝나는 화면
  const count = getSelectedPhotos(draft).length;
  const fromBook = (() => { try { return sessionStorage.getItem(ALBUM_MODE_KEY) === '1'; } catch { return false; } })();
  const toBook = () => {
    try { sessionStorage.setItem(ALBUM_HANDOFF_KEY, '1'); sessionStorage.removeItem(ALBUM_MODE_KEY); } catch { return; }
    navigate('/make/book');
  };
  const editing = (() => { try { return Boolean(sessionStorage.getItem(ALBUM_EDIT_KEY)); } catch { return false; } })();
  const applyEdit = () => { try { sessionStorage.setItem(ALBUM_HANDOFF_KEY, '1'); } catch { return; } navigate('/make/book'); };
  const discardEdit = () => { try { sessionStorage.removeItem(ALBUM_EDIT_KEY); } catch { /* 표시 해제는 선택 사항 */ } navigate('/make/book'); };
  // 책의 사진첩 챕터를 고치는 동안에는 사진첩 화면 위에 「책에 반영하고 돌아가기」 줄을 띄운다
  if (editing && pathname.startsWith('/album/')) {
    return <div className="integrated-book__edit-bar" role="region" aria-label="통합 책 사진첩 편집 중"><span>통합 책의 사진첩을 편집하는 중이에요</span><div><button type="button" onClick={discardEdit}>반영하지 않고 돌아가기</button><button type="button" className="is-primary" onClick={applyEdit}>책에 반영하고 돌아가기</button></div></div>;
  }
  if (!isDone || dismissed || !count) return null;
  // 통합 책에서 시작한 사진첩은 묻지 않고, 위쪽 알림 뒤 책으로 돌아간다
  if (fromBook) return <IntegratedReturnToast message="사진첩을 책에 담았어요. 통합 책으로 돌아갑니다." onDone={toBook} />;
  return <div className="integrated-book__dialog-backdrop" role="presentation"><div className="integrated-book__dialog" role="dialog" aria-modal="true" aria-labelledby="integrated-book-add-title">
      <h2 id="integrated-book-add-title">책에 추가하시겠습니까?</h2>
      <p>사진첩을 다 꾸몄어요. 꾸민 쪽 그대로 책의 한 챕터로 담고, 서간집 · 레시피도 이어서 추가해 한 권으로 만들 수 있어요.</p>
      <div><button type="button" onClick={() => setDismissed(true)}>아니요</button><button type="button" className="is-primary" onClick={toBook}>예, 책에 담고 더 추가하기</button></div>
    </div></div>;
}
