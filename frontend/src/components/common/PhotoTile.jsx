// 사진 자리. 썸네일이 있으면 보여주고, 없으면 톤(0~5) 그라데이션 자리표시.
import './PhotoTile.css';

export default function PhotoTile({ tone = 0, src, alt = '', className = '', children, style }) {
  return (
    <span className={`photo-tile photo-tile--tone-${((tone % 6) + 6) % 6} ${className}`} style={style}>
      {src && <img src={src} alt={alt} loading="lazy" />}
      {children}
    </span>
  );
}
