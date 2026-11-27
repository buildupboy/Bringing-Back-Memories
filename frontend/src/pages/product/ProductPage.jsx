// 상품 상세 — 공용 하위 화면. 홈 상품 카드와 ＋만들기 시트 양쪽에서 들어온다.
import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';
import { findProduct } from '../../constants/products.js';
import NotFoundPage from '../NotFoundPage.jsx';
import ProductDetail from '../memories/ProductDetail.jsx';
import AlbumArt from '../album/AlbumArt.jsx';
import './ProductPage.css';

// 사진첩 상품 대표 이미지. 파일이 없거나 불러오지 못하면 기존 SVG 그림을 보여 준다.
function AlbumHero() {
  const [failed, setFailed] = useState(false);
  if (failed) return <AlbumArt kind="album" className="album-product__art" />;
  return <img src="/demo/art/product-album-hero.jpg" alt="RE 사진첩" className="album-product__art" onError={() => setFailed(true)} />;
}

const ALBUM_POINTS = [
  { title: '사진 모으기', text: '내 사진을 올리고, 가족과 함께 모을 수 있어요.' },
  { title: '오래된 사진도 선명하게', text: '복원을 요청하면 AI 복원과 전문가 검수를 거쳐 보정해 드려요.' },
  { title: '목소리와 영상까지', text: '사진마다 목소리와 동영상을 연결해 QR로 만나요.' },
  { title: '나만의 표지와 구성', text: '표지 스타일과 제목, 페이지 배치를 직접 꾸며요.' },
];

// 사진첩 상품 소개. 사진첩 제작 화면과 같은 상단 바(뒤로 가기 + 이름)를 쓴다.
function AlbumProduct() {
  const navigate = useNavigate();
  const goBack = () => (Number.isInteger(window.history.state?.idx) && window.history.state.idx > 0 ? navigate(-1) : navigate('/'));
  return (
    <section className="album-product">
      <header className="album-product__header">
        <button type="button" className="album-product__back" aria-label="뒤로 가기" onClick={goBack}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 4-8 8 8 8" /></svg>
        </button>
        <span className="album-product__brand">RE · 사진첩</span>
      </header>
      <div className="album-product__body">
        <AlbumHero />
        <div className="album-product__intro">
          <p className="album-product__eyebrow">RE 사진첩</p>
          <h1>소중한 사진을 한 권의 이야기로</h1>
          <p>사진을 모으고 이야기를 더해 우리만의 사진첩을 만들어 보세요.</p>
        </div>
        <ul className="album-product__points">
          {ALBUM_POINTS.map((point, index) => (
            <li key={point.title}><span aria-hidden="true">{index + 1}</span><div><strong>{point.title}</strong><small>{point.text}</small></div></li>
          ))}
        </ul>
      </div>
      <div className="album-product__footer">
        <Link to="/album/start" className="album-product__start">사진첩 만들기 시작</Link>
      </div>
    </section>
  );
}

export default function ProductPage() {
  const { type } = useParams();
  const product = findProduct(type);

  if (!product) return <NotFoundPage />;

  if (type === 'photo-album') return <AlbumProduct />;

  // 레시피북은 상세 화면 없이 바로 튜토리얼로 보낸다. (뒤로가기 시 이 화면에 걸리지 않도록 replace)
  if (type === 'recipe-book') return <Navigate to="/recipe/tutorial" replace />;

  if (type === 'letter-book' || type === 'nfc-keyring') return <ProductDetail type={type} />;

  // TODO(만들기·제작): GET /api/v1/products/:type 연결, 제작 시작 → 프로젝트 생성
  return <PagePlaceholder title={product.name} description={`상품 상세 (${type}) — 구현 예정`} />;
}

