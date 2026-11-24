import { useState } from 'react';
import { useNavigate } from './albumNavigate.js';
import { AlbumButton, AlbumPage } from './AlbumUI.jsx';
import { completeAlbumTutorial } from './albumOnboarding.js';

const SLIDES = [
  {
    title: '흩어진 사진을 한곳에 모아요',
    description: '내 사진은 물론, 가족과 함께 추억을 모아 한 권의 앨범으로 만들 수 있어요.',
    art: '/demo/art/tutorial-1-gather.jpg',
  },
  {
    title: '오래된 사진도 새롭게 복원해요',
    description: '바래고 흐릿한 사진을 AI로 정리하고, 필요한 사진만 복원해서 더 선명하게 남길 수 있어요.',
    art: '/demo/art/tutorial-2-restore.jpg',
  },
  {
    title: '목소리와 움직임까지 담아 둬요',
    description: '목소리와 동영상을 QR로 연결해 더 생생하게 기억할 수 있어요.',
    art: '/demo/art/tutorial-3-voice-video.jpg',
  },
  {
    title: '우리만의 이야기를 한 권으로 완성해요',
    description: '사진을 모으고, 복원하고, 이야기를 더해 소중한 추억을 실물 사진첩으로 남길 수 있어요.',
    art: '/demo/art/tutorial-4-album.jpg',
  },
];

export default function AlbumTutorialPage() {
  const [index, setIndex] = useState(0);
  const navigate = useNavigate();
  const slide = SLIDES[index];

  function finish() {
    completeAlbumTutorial();
    navigate('/album/method', { replace: true });
  }

  return (
    <AlbumPage
      onBack={() => index === 0 ? navigate('/product/photo-album') : setIndex(index - 1)}
      preferOnBack={index > 0}
      topAction={<button type="button" className="album-flow__text-action" onClick={finish}>건너뛰기</button>}
      footer={<AlbumButton onClick={() => index === SLIDES.length - 1 ? finish() : setIndex(index + 1)}>{index === SLIDES.length - 1 ? '우리 가족 사진첩 만들기' : '다음'}</AlbumButton>}
    >
      <div className="album-tutorial__art"><img src={slide.art} alt="" /></div>
      <div className="album-tutorial__copy">
        <div className="album-tutorial__dots" aria-label={`${index + 1} / ${SLIDES.length}`}>
          {SLIDES.map((item, dotIndex) => <span key={item.title} className={dotIndex === index ? 'is-current' : ''} />)}
        </div>
        <span className="album-tutorial__count">{index + 1} / {SLIDES.length}</span>
        <h1>{slide.title}</h1>
        <p>{slide.description}</p>
      </div>
    </AlbumPage>
  );
}
