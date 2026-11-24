import { useNavigate } from './albumNavigate.js';
import { AlbumPage } from './AlbumUI.jsx';
import { useState } from 'react';
import { albumDraft, useAlbumDraft } from './albumDraft.js';
import { deleteAlbum } from '../../api/photo.api.js';

const METHODS = [
  { title: '한 번에 만드는 앨범', description: '가족사진, 여행, 기념일의 추억을 한 권으로 만들어요.', art: '/demo/art/method-once.jpg', mode: 'once', to: '/album/collect' },
  { title: '차곡차곡 만드는 앨범', description: '사진과 기록을 꾸준히 모아 정기적으로 제작해요.', art: '/demo/art/method-recurring.jpg', mode: 'recurring', to: '/album/recurring' },
];

export default function AlbumMethodPage() {
  const navigate = useNavigate();
  const draft = useAlbumDraft();
  const [confirmingReset, setConfirmingReset] = useState(false);
  const canResume = draft.ready && draft.photos.length > 0 && draft.lastPath;

  return (
    <AlbumPage title="어떤 방식으로 만들까요?" intro="추억을 남길 방법을 선택해 주세요." onBack={() => navigate('/product/photo-album')}>
      {canResume && <div className="album-resume"><strong>작성 중인 사진첩이 있어요</strong><small>사진 {draft.photos.length}장 · 이어서 만들 수 있어요.</small>{confirmingReset ? <><small className="album-resume__warn">지금까지 모은 사진과 기록이 모두 삭제돼요. 새로 시작할까요?</small><div className="album-resume__actions"><button type="button" onClick={() => setConfirmingReset(false)}>취소</button><button type="button" className="is-danger" onClick={() => { const projectId = draft.serverProjectId; albumDraft.reset(); setConfirmingReset(false); if (projectId) deleteAlbum(projectId).catch(() => {}); /* 서버에 올라간 작성 중 사진첩도 정리한다. 실패해도 새로 시작은 막지 않는다. */ }}>삭제하고 새로 시작</button></div></> : <div className="album-resume__actions"><button type="button" onClick={() => setConfirmingReset(true)}>새로 시작</button><button type="button" className="is-primary" onClick={() => navigate(draft.lastPath, { state: { resumed: true } })}>이어서 만들기</button></div>}</div>}
      <div className="album-method__list">
        {METHODS.map((method) => (
          <button key={method.title} type="button" className="album-method__card" onClick={() => { albumDraft.setMode(method.mode); navigate(method.to); }}>
            <img src={method.art} alt="" className="album-method__art" />
            <span className="album-method__content"><strong>{method.title}</strong><small>{method.description}</small></span>
            <span className="album-method__chevron" aria-hidden="true">›</span>
          </button>
        ))}
      </div>
    </AlbumPage>
  );
}
