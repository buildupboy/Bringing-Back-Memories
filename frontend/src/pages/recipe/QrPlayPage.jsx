// QR 을 찍으면 열리는 화면(미리 써 보기)과 QR 그림. 결제 전에는 QR 이 작동하지 않는다: 그림은 흐리게 가려 두고, 주소로 들어와도 잠금 화면만 보인다.
import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useNavigate, useParams } from 'react-router-dom';
import { QRS, QR_CAPTIONS } from './mock.js';
import { useRecipeName } from './BookSpread.jsx';
import { useRecipe } from './RecipeContext.jsx';
import { Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

// 이 QR 을 찍으면 열릴 주소
export const qrUrl = (id) => `${window.location.origin}/recipe/qr/play/${id}`;

// 진짜 QR 코드 그림. locked 이면 흐리게 가리고 잠금 표시를 올려, 휴대폰으로 찍어도 읽히지 않는다.
export function QrImage({ id, locked, size = 150 }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(qrUrl(id), { margin: 1, width: size * 2, color: { dark: '#3b2f27', light: '#ffffff' } }).then((u) => alive && setSrc(u)).catch(() => {});
    return () => { alive = false; };
  }, [id, size]);
  return (
    <div style={{ position: 'relative', width: size, height: size, borderRadius: 10, overflow: 'hidden', background: '#fff', boxShadow: '0 0 0 1px var(--r-line)' }}>
      {src && <img src={src} alt={locked ? '결제 전이라 잠긴 QR' : 'QR 코드'} style={{ width: '100%', height: '100%', display: 'block', filter: locked ? 'blur(7px) grayscale(1)' : undefined, opacity: locked ? 0.55 : 1 }} />}
      {locked && (
        <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', textAlign: 'center', padding: 8 }}>
          <span style={{ background: 'rgb(59 47 39 / .88)', color: '#fff', borderRadius: 999, padding: '6px 12px', fontSize: 12, fontWeight: 800 }}>결제 후 열려요</span>
        </div>
      )}
    </div>
  );
}

// QR 을 찍었을 때 보이는 화면
export function QrPlayPage() {
  const navigate = useNavigate();
  const { qrId } = useParams();
  const id = Number(qrId);
  const { paid, extraQrs, qrVoices, qrHighlights, qrTitleOf, qrCaptions } = useRecipe();
  const recipeNameOf = useRecipeName();
  const qr = [...QRS, ...extraQrs].find((q) => q.id === id);
  const back = () => navigate('/recipe/qr', { state: { sel: id } });

  if (!qr) {
    return (
      <Screen>
        <RHeader title="QR" left="close" onLeft={back} />
        <Body><p className="r-lead">없는 QR 이에요. 책에서 지워졌을 수 있어요.</p></Body>
      </Screen>
    );
  }

  // 결제 전: 내용은 보여 주지 않는다
  if (!paid) {
    return (
      <Screen>
        <RHeader title="QR" left="close" onLeft={back} />
        <Body>
          <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, paddingTop: 24 }}>
            <span className="r-icontile"><Icon name="warn" size={26} /></span>
            <h2 className="r-h1">아직 열 수 없어요</h2>
            <p className="r-lead">책을 결제하기 전에는 QR을 찍어도 영상과 목소리가 재생되지 않아요.<br />결제가 끝나면 이 QR이 바로 열려요.</p>
            <p className="r-small">‘{qrTitleOf(qr)}’ · {recipeNameOf(qr.recipe)} 레시피</p>
          </div>
        </Body>
        <Foot><Btn onClick={() => navigate('/recipe/order/delivery')}>주문하러 가기</Btn></Foot>
      </Screen>
    );
  }

  const kind = qr.kind ?? 'video';
  const v = qrVoices[qr.id];
  const clip = (qrHighlights[qr.id] ?? []).find((h) => h.on);
  const caption = qrCaptions[qr.id]?.text ?? QR_CAPTIONS[0];
  return (
    <Screen>
      <RHeader title={qrTitleOf(qr)} left="close" onLeft={back} />
      <Body>
        <p className="r-eyebrow">{recipeNameOf(qr.recipe)} 레시피</p>
        {kind === 'voice' && v ? (
          <audio src={`${v.url}#t=${v.mode === 'full' ? 0 : v.from},${v.mode === 'full' ? v.duration : v.to}`} controls style={{ width: '100%' }} />
        ) : (
          <div className="r-card r-card--cream"><p className="r-small">{kind === 'voice' ? '아직 올린 목소리가 없어요' : `영상 구간 · ${clip ? clip.t : '아직 고르지 않았어요'}`}</p></div>
        )}
        <p className="r-lead">{caption}</p>
      </Body>
    </Screen>
  );
}
