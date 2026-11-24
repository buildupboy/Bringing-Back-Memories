import { useNavigate } from 'react-router-dom';
import { AlbumPage } from './AlbumUI.jsx';
import { albumDraft } from './albumDraft.js';

const METHODS = [
  { title: '한 번에 만드는 앨범', description: '가족사진, 여행, 기념일의 추억을 한 권으로 만들어요.', art: '/demo/art/method-once.jpg', mode: 'once', to: '/album/collect' },
  { title: '차곡차곡 만드는 앨범', description: '사진과 기록을 꾸준히 모아 정기적으로 제작해요.', art: '/demo/art/method-recurring.jpg', mode: 'recurring', to: '/album/recurring' },
];

export default function AlbumMethodPage() {
  const navigate = useNavigate();

  return (
    <AlbumPage title="어떤 방식으로 만들까요?" intro="추억을 남길 방법을 선택해 주세요." onBack={() => navigate('/product/photo-album')}>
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
