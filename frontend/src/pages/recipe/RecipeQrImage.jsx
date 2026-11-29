import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

const qrUrl = (id) => `${window.location.origin}/recipe/qr/play/${id}`;

export function getBookQrsAt(label, placements, qrs, titleOf, paid) {
  return qrs.filter(({ id }) => placements[id] === label).map((qr) => ({
    id: qr.id, kind: qr.kind, title: titleOf(qr), locked: !paid,
  }));
}

export default function QrImage({ id, locked, size = 150, compact = false }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(qrUrl(id), { margin: 1, width: size * 2, color: { dark: '#3b2f27', light: '#ffffff' } }).then((url) => {
      if (alive) setSrc(url);
    }).catch(() => {});
    return () => { alive = false; };
  }, [id, size]);
  return (
    <span className={`r-recipe-qr-image${compact ? ' is-compact' : ''}`} style={{ width: size, height: size }}>
      {src && <img src={src} alt={locked ? '결제 전 잠긴 QR 코드' : 'QR 코드'} className={locked ? 'is-locked' : undefined} />}
      {locked && !compact && <span className="r-recipe-qr-image__lock"><span>결제 후 열려요</span></span>}
    </span>
  );
}
