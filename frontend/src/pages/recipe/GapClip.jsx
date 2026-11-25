// 보충이 필요한 영상 구간을 다시 보여주는 접이식 카드. 말로·글로 보충, 구간 수정 화면에서 같이 쓴다.
import { GAP, SCENES } from './mock.js';
import { useRecipe } from './RecipeContext.jsx';

// 소리가 안 들려 장면을 알 수 없으므로, 영상을 보고 사용자가 장면 종류를 고르게 한다.
export function GapScenePicker() {
  const { setGapScene } = useRecipe();
  return (
    <div className="r-sheet">
      <div>
        <p className="r-eyebrow">먼저 확인해요</p>
        <h2 className="r-h1" style={{ margin: '6px 0' }}>{'이 부분은 어떤\n장면인가요?'}</h2>
        <p className="r-lead">위 영상을 눌러 다시 보고 골라주세요. 고른 장면에 맞춰 질문해 드려요.</p>
      </div>
      <div className="r-compare">
        {Object.entries(SCENES).map(([k, v]) => (
          <button key={k} type="button" onClick={() => setGapScene(k)}>
            <span className={`r-tag sc-${k}`} style={{ alignSelf: 'flex-start' }}>{v.label}</span>
            <span className="r-small">{v.desc}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function GapClip({ defaultOpen = false }) {
  const { pickedVideos } = useRecipe();
  const video = pickedVideos[GAP.videoIndex] ?? pickedVideos[0];

  return (
    <details className="r-card r-gap" open={defaultOpen}>
      <summary>
        <b>보충할 부분 · {GAP.from}~{GAP.to}</b>
        <span className="r-small"> {GAP.reason} · 눌러서 영상 보기</span>
      </summary>
      <div className="r-gap__body">
        {video ? (
          // #t=시작,끝 : 해당 구간만 재생된다. 영상이 더 짧으면 처음부터 재생된다.
          <video key={video.url} src={`${video.url}#t=${GAP.fromSec},${GAP.toSec}`} controls playsInline preload="metadata" />
        ) : (
          <p className="r-small">샘플 영상이라 재생할 파일이 없어요. 앨범에서 영상을 고르면 이 구간을 볼 수 있어요.</p>
        )}
      </div>
    </details>
  );
}
