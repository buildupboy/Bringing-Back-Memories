// T-01~04. 레시피북 튜토리얼
import { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TUTORIAL } from './mock.js';
import TutorialArt from './TutorialArt.jsx';
import { Btn, Body, Foot, RHeader, Screen } from './ui.jsx';

// 그림은 TutorialArt.jsx 의 SVG 일러스트. 남는 높이를 채우는 크림색 판 안에 가운데로 놓는다.
function Art({ kind }) {
  return (
    <div className="r-art" style={{ padding: 'var(--space-3)' }}>
      <TutorialArt kind={kind} />
    </div>
  );
}

export default function TutorialPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const [page, setPage] = useState(0);
  const startX = useRef(null);
  const last = page === TUTORIAL.length - 1;
  const item = TUTORIAL[page];

  const finish = () => navigate('/recipe/new', { replace: true, state: { skippedTutorial: !last } });
  const go = (delta) => setPage((p) => Math.min(TUTORIAL.length - 1, Math.max(0, p + delta)));

  function goBack() {
    if (page > 0) {
      go(-1);
    } else if (state?.fromCreate) {
      navigate('/', { replace: true, state: { openCreate: true } });
    } else if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/', { replace: true });
    }
  }

  return (
    <Screen>
      <RHeader
        title={(
          <span className="r-dots" aria-label={`${page + 1} / ${TUTORIAL.length}`}>
            {TUTORIAL.map((_, i) => (
              <i key={i} className={i === page ? 'is-on' : ''} />
            ))}
          </span>
        )}
        onLeft={goBack}
        right={last ? undefined : '건너뛰기'}
        onRight={finish}
      />
      <Body className="r-body--fit">
        <div
          className="r-tut"
          onTouchStart={(e) => (startX.current = e.touches[0].clientX)}
          onTouchEnd={(e) => {
            if (startX.current == null) return;
            const dx = e.changedTouches[0].clientX - startX.current;
            if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
            startX.current = null;
          }}
          style={{ gap: 24 }}
        >
          <Art kind={item.art} />
          <div>
            <p className="r-eyebrow">{page + 1} / {TUTORIAL.length}</p>
            <h2 className="r-h1" style={{ margin: '8px 0 12px' }}>{item.title}</h2>
            <p className="r-lead">{item.desc}</p>
          </div>
        </div>
      </Body>
      <Foot note={last ? '레시피 1개부터 가볍게 시작해도 돼요' : undefined}>
        <Btn onClick={last ? finish : () => go(1)}>{last ? '우리 가족 레시피북 만들기' : '다음'}</Btn>
      </Foot>
    </Screen>
  );
}
