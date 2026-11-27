// H-07 이런 기록 안내 시트 — 홈 A 의 질문 줄이 연다. 칩·예시·3단계 문구만 바뀐다.
import { Link } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { Thumb } from './components/HomeUI.jsx';
import { usePrompt } from './useHomeQueries.js';
import './PromptSheet.css';

export default function PromptSheet({ promptId, onClose }) {
  const { data: prompt, isPending } = usePrompt(promptId);

  return (
    <BottomSheet open={!!promptId} onClose={onClose} title="이렇게 남길 수 있어요">
      {isPending || !prompt ? (
        <p className="prompt-sheet__loading">불러오는 중…</p>
      ) : (
        <div className="prompt-sheet">
          <span className="home-chip">{prompt.chip}</span>
          <p className="prompt-sheet__lead">{prompt.lead}</p>
          <div className="prompt-sheet__compare">
            <Thumb tone="sepia" src={prompt.beforeImageUrl}>
              <span className="prompt-sheet__label">{prompt.beforeLabel}</span>
            </Thumb>
            <Thumb tone="warm" src={prompt.afterImageUrl}>
              <span className="prompt-sheet__label">{prompt.afterLabel}</span>
            </Thumb>
          </div>
          <ol className="prompt-sheet__steps">
            {prompt.steps.map((s, i) => (
              <li key={s.title}>
                <b>{i + 1}</b>
                <span>
                  <strong>{s.title}</strong> {s.desc}
                </span>
              </li>
            ))}
          </ol>
          <div className="prompt-sheet__actions">
            {/* 가족 초대 링크(G-02)는 프로젝트가 있어야 만들 수 있어서, 지금은 해당 상품 화면에서 시작한다 */}
            <Link to={`/product/${prompt.productType}`} className="home-btn home-btn--sub" onClick={onClose}>
              가족에게 요청하기
            </Link>
            <Link to={`/product/${prompt.productType}`} className="home-btn" onClick={onClose}>
              지금 올리기
            </Link>
          </div>
          <p className="prompt-sheet__hint">자료가 부모님 댁에 있다면 요청을 보내 보세요</p>
        </div>
      )}
    </BottomSheet>
  );
}
