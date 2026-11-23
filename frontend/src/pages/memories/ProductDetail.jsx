import { Link, useNavigate } from 'react-router-dom';
import letterHero from './images/tutorial-4.jpg';
import letterExample from './images/tutorial-2.jpg';
import './Memories.css';

const content = {
  'letter-book': {
    name: '서간집', category: 'LETTER ARCHIVE', title: '소중한 편지를\n한 권의 기록으로',
    description: '종이와 디지털에 흩어져 있는 소중한 편지를 한 권의 서간집으로 간직해 보세요.',
    features: [['01', '종이와 디지털을 함께', '손편지, 메시지 캡처, 직접 쓴 글을 한 권에 담아요.'], ['02', '마음에 드는 모습으로', '편지 순서와 표지, 페이지 구성을 직접 정할 수 있어요.'], ['03', '오래도록 곁에', '실물 책과 디지털 책자 중 원하는 형태를 선택해요.']],
    steps: ['편지 등록과 내용 확인', '서간집 구성과 디자인', '미리보기와 제작 형태 선택'],
    button: '서간집 만들기', path: '/make/letter-book',
  },
  'nfc-keyring': {
    name: 'NFC 추억 키링', category: 'SOUND · MEMORY', title: '소중한 순간을\n언제나 곁에',
    description: '소중한 목소리와 영상을 작은 키링에 담아, 언제 어디서나 다시 만나보세요.',
    features: [['01', '간직하고 싶은 목소리', '직접 녹음하거나 가지고 있는 음성 파일을 선택해요.'], ['02', '다시 보고 싶은 순간', '좋아하는 동영상에 제목과 이야기를 더해요.'], ['03', '나만의 추억 키링', '마음에 드는 모양과 색상으로 키링을 완성해요.']],
    steps: ['음성 또는 동영상 등록', '추억 페이지와 키링 디자인', '제작 정보 확인'],
    button: 'NFC 키링 만들기', path: '/make/nfc-keyring',
  },
};

export default function ProductDetail({ type }) {
  const navigate = useNavigate();
  const product = content[type];
  const isLetter = type === 'letter-book';
  return <main className="memory"><header className="memory__header"><button type="button" onClick={() => navigate(-1)} aria-label="뒤로 가기">‹</button><h1>{product.name}</h1><span /></header>
    <div className="memory__body product-detail">
      {isLetter ? <img className="product-detail__image" src={letterHero} alt="편지와 서간집" /> : <div className="product-detail__hero product-detail__hero--keyring"><div className="memory__keyring memory__keyring--라운드 memory__keyring--브라운"><span>RE</span></div></div>}
      <p className="memory__eyebrow">{product.category}</p><h2>{product.title}</h2><p>{product.description}</p>
      <section className="product-detail__section"><p className="memory__eyebrow">SPECIAL MOMENTS</p><h3>{isLetter ? '흩어진 마음을 모아서' : '작은 키링에 담긴 큰 기억'}</h3><div className="product-detail__features">{product.features.map(([number,title,description]) => <div key={number}><span>{number}</span><div><strong>{title}</strong><p>{description}</p></div></div>)}</div></section>
      {isLetter ? <section className="product-detail__example"><img src={letterExample} alt="종이 편지와 디지털 메시지" /><div><h3>어떤 편지든 괜찮아요</h3><p>한 통으로 시작해 나중에 새로운 편지를 더할 수 있어요.</p></div></section> : <section className="memory__card"><h3>휴대폰을 가까이 대면</h3><p>키링의 NFC에는 미디어가 아닌 재생 페이지 주소가 연결돼요. 태그 연결과 실제 재생 주소는 준비 중이에요.</p></section>}
      <section className="product-detail__section"><p className="memory__eyebrow">HOW IT WORKS</p><h3>이렇게 만들어요</h3><ol className="product-detail__steps">{product.steps.map(step => <li key={step}>{step}</li>)}</ol></section>
      <section className="memory__card"><h3>제작 안내</h3><p>가격과 제작 기간은 확인 중이에요. 제작 과정에서 여러 옵션을 미리 살펴볼 수 있어요.</p></section>
      {isLetter && <Link className="memory__secondary" to="/make/letter-book?tutorial=1">서간집 소개 다시 보기</Link>}
      <Link className="memory__primary product-detail__action" to={product.path}>{product.button}</Link>
    </div></main>;
}
