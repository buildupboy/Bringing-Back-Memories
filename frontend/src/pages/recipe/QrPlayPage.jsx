// QR 을 찍으면 열리는 화면(미리 써 보기)과 QR 그림. 결제 전에는 QR 이 작동하지 않는다: 그림은 흐리게 가려 두고, 주소로 들어와도 잠금 화면만 보인다.
import { useNavigate, useParams } from 'react-router-dom';
import { QR_CAPTIONS } from './mock.js';
import { useRecipeName } from './BookSpread.jsx';
import { useRecipe } from './RecipeContext.jsx';
import { videoTimeSeconds } from './videoRead.js';
import { Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

// QR 을 찍었을 때 보이는 화면
export function QrPlayPage() {
  const navigate = useNavigate();
  const { qrId } = useParams();
  const id = Number(qrId);
  const { isQrUnlocked, registeredQrs, pickedVideos, qrVideos, qrVoices, qrHighlights, qrModes, qrTitleOf, qrCaptions } = useRecipe();
  const recipeNameOf = useRecipeName();
  const qr = registeredQrs.find((q) => q.id === id);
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
  if (!isQrUnlocked(id)) {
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
        <Foot><Btn onClick={() => navigate('/recipe/book/preview')}>레시피북 구성 보기</Btn></Foot>
      </Screen>
    );
  }

  const kind = qr.kind ?? 'video';
  const v = qrVoices[qr.id];
  const clip = (qrHighlights[qr.id] ?? []).find((h) => h.on);
  const video = pickedVideos.find((file) => file.id === qrVideos[qr.id]);
  const fullVideo = qrModes[qr.id] === '전체 영상';
  const caption = qrCaptions[qr.id]?.text ?? QR_CAPTIONS[0];
  return (
    <Screen>
      <RHeader title={qrTitleOf(qr)} left="close" onLeft={back} />
      <Body>
        <p className="r-eyebrow">{recipeNameOf(qr.recipe)} 레시피</p>
        {kind === 'voice' && v ? (
          <audio src={`${v.url}#t=${v.mode === 'full' ? 0 : v.from},${v.mode === 'full' ? v.duration : v.to}`} controls style={{ width: '100%' }} />
        ) : kind === 'video' && video && (fullVideo || clip) ? (
          <video src={fullVideo ? video.url : `${video.url}#t=${videoTimeSeconds(clip.from)},${videoTimeSeconds(clip.to)}`} controls playsInline preload="metadata" aria-label={fullVideo ? video.name : clip.t} style={{ width: '100%', borderRadius: 12, background: '#000' }} />
        ) : (
          <div className="r-card r-card--cream"><p className="r-small">{kind === 'voice' ? '아직 올린 목소리가 없어요' : `영상 구간 · ${clip ? clip.t : '아직 고르지 않았어요'}`}</p></div>
        )}
        <p className="r-lead">{caption}</p>
      </Body>
    </Screen>
  );
}
