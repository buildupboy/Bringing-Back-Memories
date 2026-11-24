// 상품 상세 — 공용 하위 화면. 홈 상품 카드와 ＋만들기 시트 양쪽에서 들어온다.
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import PagePlaceholder from '../../components/common/PagePlaceholder.jsx';
import { findProduct } from '../../constants/products.js';
import NotFoundPage from '../NotFoundPage.jsx';
import AlbumArt from '../album/AlbumArt.jsx';
import './ProductPage.css';

// 사진첩 상품 대표 이미지. 파일이 없거나 불러오지 못하면 기존 SVG 그림을 보여 준다.
function AlbumHero() {
  const [failed, setFailed] = useState(false);
  if (failed) return <AlbumArt kind="album" className="album-product__art" />;
  return <img src="/demo/art/product-album-hero.jpg" alt="RE 사진첩" className="album-product__art" onError={() => setFailed(true)} />;
}

export default function ProductPage() {
  const { type } = useParams();
  const product = findProduct(type);

  if (!product) return <NotFoundPage />;

  if (type === 'photo-album') {
    return (
      <section className="page album-product">
        <p className="page__desc">RE 사진첩</p>
        <h1 className="page__title">소중한 사진을 한 권의 이야기로</h1>
        <AlbumHero />
        <p className="page__desc">사진을 모으고 이야기를 더해 우리만의 사진첩을 만들어 보세요.</p>
        <Link to="/album/start" className="album-product__start">사진첩 만들기 시작</Link>
      </section>
    );
  }

  // TODO(만들기·제작): GET /api/v1/products/:type 연결, 제작 시작 → 프로젝트 생성
  return <PagePlaceholder title={product.name} description={`상품 상세 (${type}) — 구현 예정`} />;
}
