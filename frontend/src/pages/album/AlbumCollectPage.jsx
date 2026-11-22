import { useNavigate } from 'react-router-dom';
import AlbumArt from './AlbumArt.jsx';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { useAlbumDraft } from './albumDraft.js';

const OPTIONS = [
  { id: 'upload', title: '직접 업로드', description: '휴대폰이나 컴퓨터에 저장된 사진을 직접 추가해요.', to: '/album/upload' },
  { id: 'send', title: '실물 사진 보내기', description: '오래된 인화 사진을 보내 디지털화하는 방법을 알아봐요.', to: '/album/mail' },
  { id: 'together', title: '가족·친구와 함께 모으기', description: '가족과 친구를 초대해 추억을 함께 모아요.', to: '/album/shared' },
];

export default function AlbumCollectPage() {
  const navigate = useNavigate();
  const { photos } = useAlbumDraft();

  return (
    <AlbumPage title="사진을 어떻게 모을까요?" intro="원하는 방법으로 사진을 모아 보세요. 여러 방법을 함께 사용할 수 있어요." onBack={() => navigate('/album/method')} footer={photos.length > 0 && <AlbumButton onClick={() => navigate('/album/duplicates')}>{photos.length}장 모았어요 · 중복 사진 확인</AlbumButton>}>
      <div className="album-collect__list">
        {OPTIONS.map((option) => (
            <button key={option.id} type="button" className="album-collect__card" onClick={() => navigate(option.to)}>
              <AlbumArt kind={option.id} className="album-collect__art" />
              <span className="album-collect__copy"><strong>{option.title}</strong><small>{option.description}</small></span>
              <span className="album-method__chevron" aria-hidden="true">›</span>
            </button>
        ))}
      </div>
      <p className="album-flow__note">사진을 모으다가 이 화면으로 돌아와 다른 방법을 이용할 수 있어요.</p>
    </AlbumPage>
  );
}
