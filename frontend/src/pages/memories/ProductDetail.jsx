import { Link, useNavigate } from 'react-router-dom';
import letterHero from './images/tutorial-4.jpg';
import { useLocation } from 'react-router-dom';
import letterExample from './images/tutorial-2.jpg';
import ClassicKeyring from './ClassicKeyring.jsx';
import './Memories.css';

const content = {
  'integrated-book': {
    name: '책 만들기', category: 'MY MEMORY BOOK', title: '사진과 레시피, 편지를\n한 권으로 엮어요',
    description: '원하는 기록을 골라 순서를 정하고, 우리 가족만의 책으로 만들어 보세요.',
    featuresTitle: '세 가지 기록을 자유롭게',
    features: [['01', '원하는 기록을 모아요', '사진, 레시피, 편지를 필요한 만큼 골라 담아요.'], ['02', '순서를 직접 정해요', '사진과 편지, 레시피를 원하는 순서로 섞어 배치해요.'], ['03', '한 권으로 미리 봐요', '표지와 판형을 정하고 전체 책을 확인해요.']],
    steps: ['사진·레시피·편지 고르기', '순서와 페이지 편집', '표지 설정과 전체 미리보기'],
    button: '책 만들기 시작', path: '/make/book',
  },
  'photo-album': {
    name: '사진첩 복원', category: 'PHOTO ALBUM', title: '소중한 사진을\n한 권의 이야기로',
    description: '오래된 가족사진을 모아 이야기를 더하고, 우리 가족만의 사진첩으로 간직해 보세요.',
    hero: { src: '/demo/art/product-album-hero.jpg', alt: '가족사진을 모아 만든 사진첩' },
    featuresTitle: '한 장 한 장에 담긴 기억',
    features: [
      ['01', '가족과 함께 사진 모으기', '내 사진을 올리고, 가족을 초대해 서로의 사진을 모을 수 있어요.'],
      ['02', '오래된 사진도 선명하게', '원하는 사진을 골라 AI 복원과 전문가 검수를 요청할 수 있어요.'],
      ['03', '목소리와 영상까지', '사진에 가족의 목소리와 영상을 연결하고, 사진첩 속 QR로 다시 만나요.'],
    ],
    example: {
      src: '/demo/art/tutorial-2-restore.jpg', alt: '오래된 사진의 복원 전후 예시',
      title: '간직하고 싶은 사진만 골라 복원해요', description: '복원을 요청할 사진을 직접 선택하고, 나머지는 원본 그대로 담을 수 있어요.',
    },
    steps: ['가족사진 모으고 고르기', '사진에 이야기 추가하고 복원 요청하기', '표지와 페이지를 꾸미고 미리보기'],
    button: '사진첩 만들기', path: '/album/method',
  },
  'recipe-book': {
    name: '레시피북', category: 'FAMILY RECIPES', title: '우리 가족의 손맛을\n한 권의 책으로',
    description: '눈대중과 감각으로 전해 온 가족의 요리법을, 다시 펼쳐 따라 만들 수 있는 레시피북으로 남겨 보세요.',
    hero: { src: '/media/recipe-book-hero.jpg', alt: '갈비찜 사진과 재료, 조리법이 인쇄된 레시피북과 옆에 놓인 갈비찜' },
    featuresTitle: '익숙한 손맛을 오래도록',
    features: [
      ['01', '편한 방법으로 기록하기', '요리 영상, 사진, 손글씨 메모, 음성 중 편한 방법으로 남겨요.'],
      ['02', '따라 하기 쉬운 레시피로', 'RE가 재료, 계량, 조리 순서를 정리하면 내용을 직접 확인하고 다듬을 수 있어요.'],
      ['03', '목소리와 장면까지', '책 속 QR로 요리하는 모습과 가족의 목소리를 다시 만나요.'],
    ],
    example: {
      src: '/media/reco-recipe-notes.jpg', alt: '손글씨로 적은 가족 레시피 노트',
      title: '레시피 하나면 시작할 수 있어요', description: '가장 자주 해 먹는 요리 하나를 먼저 담고, 다른 요리는 나중에 더해도 좋아요.',
    },
    steps: ['레시피 자료 등록', '재료와 조리 순서 확인', '표지와 구성 선택 후 미리보기'],
    button: '레시피북 만들기', path: '/recipe/list',
  },
  'letter-book': {
    name: '서간집', category: 'LETTER ARCHIVE', title: '소중한 편지를\n한 권의 기록으로',
    description: '종이와 디지털에 흩어져 있는 소중한 편지를 한 권의 서간집으로 간직해 보세요.',
    hero: { src: letterHero, alt: '편지와 서간집' },
    featuresTitle: '흩어진 마음을 모아서',
    example: {
      src: letterExample, alt: '종이 편지와 디지털 메시지',
      title: '어떤 편지든 괜찮아요', description: '한 통으로 시작해 나중에 새로운 편지를 더할 수 있어요.',
    },
    features: [['01', '종이와 디지털을 함께', '손편지, 메시지 캡처, 직접 쓴 글을 한 권에 담아요.'], ['02', '마음에 드는 모습으로', '편지 순서와 표지, 페이지 구성을 직접 정할 수 있어요.'], ['03', '오래도록 곁에', '실물 책과 디지털 책자 중 원하는 형태를 선택해요.']],
    steps: ['편지 등록과 내용 확인', '서간집 구성과 디자인', '미리보기와 제작 형태 선택'],
    button: '서간집 만들기', path: '/make/letter-book',
  },
  'nfc-keyring': {
    name: 'NFC 추억 키링', category: 'SOUND · MEMORY', title: '소중한 순간을\n언제나 곁에',
    description: '소중한 목소리와 영상을 작은 키링에 담아, 언제 어디서나 다시 만나보세요.',
    hero: { src:'/media/keyring-product-hero.jpg', alt:'따뜻한 배경 위에 놓인 투명 아크릴 하트 키링과 가족 사진' },
    featuresTitle: '작은 키링에 담긴 큰 기억',
    features: [['01', '간직하고 싶은 목소리', '직접 녹음하거나 가지고 있는 음성 파일을 선택해요.'], ['02', '다시 보고 싶은 순간', '좋아하는 동영상을 담고, 보관함 앨범 연결도 준비하고 있어요.'], ['03', '사진으로 만드는 디자인', '사진을 넣고 키링 모양 안에서 위치와 크기를 직접 맞춰요.']],
    steps: ['음성·동영상 또는 앨범 선택', '추억 페이지와 클래식 키링 확인', '제작 정보 확인'],
    button: 'NFC 키링 만들기', path: '/make/nfc-keyring',
  },
};

export default function ProductDetail({ type }) {
  const navigate = useNavigate();
  const location = useLocation();
  const product = content[type];

  function goBack() {
    navigate('/', {
      replace: true,
      state: location.state?.fromCreate ? { openCreate: true } : null,
    });
  }

  return <main className="memory"><header className="memory__header"><button type="button" onClick={goBack} aria-label="뒤로 가기">‹</button><h1>{product.name}</h1><span /></header>
    <div className="memory__body product-detail">
      {product.hero ? <img className={`product-detail__image${type === 'recipe-book' ? ' product-detail__image--recipe' : ''}${type === 'nfc-keyring' ? ' product-detail__image--keyring' : ''}`} src={product.hero.src} alt={product.hero.alt} /> : <div className="product-detail__hero product-detail__hero--keyring"><ClassicKeyring /></div>}
      <p className="memory__eyebrow">{product.category}</p><h2>{product.title}</h2><p>{product.description}</p>
      <section className="product-detail__section"><p className="memory__eyebrow">SPECIAL MOMENTS</p><h3>{product.featuresTitle}</h3><div className="product-detail__features">{product.features.map(([number,title,description]) => <div key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
      {product.example ? <section className="product-detail__example"><img src={product.example.src} alt={product.example.alt} /><div><h3>{product.example.title}</h3><p>{product.example.description}</p></div></section> : <section className="memory__card"><h3>휴대폰을 가까이 대면</h3><p>키링의 NFC에는 미디어가 아닌 공유 재생 페이지 주소를 기록해요. 주소 발행과 지원 기기에서의 태그 기록 기능이 있으며, 실제 태그 인식은 기기에서 확인해 주세요.</p></section>}
      <section className="product-detail__section product-detail__section--steps"><p className="memory__eyebrow">HOW IT WORKS</p><h3>이렇게 만들어요</h3><ol className="product-detail__steps">{product.steps.map(step => <li key={step}>{step}</li>)}</ol></section>
      <div className="product-detail__actions">
        <Link className="memory__primary" to={product.path} state={type === 'nfc-keyring' ? { startFresh:true } : undefined}>{product.button}</Link>
      </div>
    </div></main>;
}

