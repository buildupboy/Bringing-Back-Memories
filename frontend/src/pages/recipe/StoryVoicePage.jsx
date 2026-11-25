// 이야기 "말로 들려주기": 녹음 → 글로 옮기기(확인·수정) → AI 가 책에 실을 이야기로 다듬기 → 이야기 편집
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { draftStory, transcribeAudio } from '../../api/recipe.api.js';
import { STORY_QUESTIONS } from './mock.js';
import { useRecipe } from './RecipeContext.jsx';
import { useRecorder } from './useRecorder.js';
import { Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';
import { LiveWave } from './WriteAndVoicePages.jsx';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

export function StoryVoicePage() {
  const navigate = useNavigate();
  const { recipeTitle, addVoiceLib } = useRecipe();
  const rec = useRecorder();
  const [phase, setPhase] = useState('record'); // record | confirm
  const [heard, setHeard] = useState('');
  const [stt, setStt] = useState('loading'); // loading | done | fallback
  const [making, setMaking] = useState(false);
  const [err, setErr] = useState('');
  const take = useRef(null); // { blob, sec } 방금 녹음한 것

  const finish = async () => {
    const { blob, sec, text } = await rec.stop();
    take.current = blob ? { blob, sec } : null;
    setHeard(text); // 서버 결과가 오기 전까지는 브라우저 자동 자막을 보여준다
    setPhase('confirm');
    if (!blob) { setStt('fallback'); return; }
    setStt('loading');
    transcribeAudio(blob)
      .then(({ text: t }) => {
        if (!t) throw new Error('empty');
        setHeard(t);
        setStt('done');
      })
      .catch(() => setStt('fallback'));
  };
  const again = () => { rec.reset(); setHeard(''); setErr(''); take.current = null; setPhase('record'); };

  // 받아 쓴 글을 AI 가 이야기로 다듬어 편집 화면으로 보낸다. 녹음 파일은 QR 에 쓸 수 있게 목소리 목록에도 담아 둔다.
  // raw=true 면 AI 없이 받아 쓴 글 그대로 쓴다.
  const make = async (raw) => {
    if (making) return;
    setMaking(true);
    setErr('');
    let draft = { title: '', body: heard.trim() };
    if (!raw) {
      try {
        const r = await draftStory({ recipeTitle, spoken: heard.trim() });
        if (r.body) draft = { title: r.title, body: r.body };
      } catch (e) {
        setErr(`AI가 이야기로 다듬지 못했어요${e?.message ? ` — ${e.message}` : ''}`);
        setMaking(false);
        return;
      }
    }
    if (take.current) addVoiceLib({ name: `${recipeTitle} 이야기 녹음`, blob: take.current.blob, duration: take.current.sec, source: '앱에서 녹음', recipe: 'cur' });
    navigate('/recipe/story/edit', { state: { origin: 'free', draft } });
  };

  if (phase === 'confirm') {
    return (
      <Screen>
        <RHeader title="이야기 확인" onLeft={again} />
        <Body>
          <div>
            <p className="r-eyebrow">들려주신 이야기를 글로 옮겼어요</p>
            <h2 className="r-h1" style={{ margin: '6px 0' }}>이렇게 들었는데 맞나요?</h2>
            <p className="r-small">
              {stt === 'loading' && 'AI가 녹음을 글로 옮기는 중이에요…'}
              {stt === 'done' && '틀린 부분은 눌러서 바로 고칠 수 있어요'}
              {stt === 'fallback' && '서버 음성 인식을 쓸 수 없어 브라우저 자동 자막으로 보여드려요 · 틀린 부분은 고쳐 주세요'}
            </p>
          </div>
          <textarea
            className="r-field"
            rows={9}
            value={heard}
            readOnly={stt === 'loading'}
            placeholder={stt === 'loading' ? '받아 적는 중…' : '받아 적은 글이 없어요. 녹음은 저장됐으니 여기에 직접 적어도 돼요.'}
            onChange={(e) => setHeard(e.target.value)}
          />
          {err && (
            <div className="r-notice">
              <Icon name="warn" size={18} />
              <span className="r-grow">{err}</span>
              <Btn small kind="line" onClick={() => make(true)}>그대로 쓰기</Btn>
            </div>
          )}
        </Body>
        <Foot>
          <div className="r-foot__row">
            <Btn kind="ghost" onClick={again}>다시 말할게요</Btn>
            <Btn disabled={stt === 'loading' || making || !heard.trim()} onClick={() => make(false)}>{making ? 'AI가 다듬는 중…' : '이야기로 만들기'}</Btn>
          </div>
        </Foot>
      </Screen>
    );
  }

  return (
    <Screen>
      <RHeader title="말로 들려주기" left="close" right={fmt(rec.sec)} />
      <Body>
        <div>
          <p className="r-eyebrow">이 음식에 담긴 이야기</p>
          <h2 className="r-h1" style={{ margin: '6px 0' }}>{'편하게 기억나는 대로\n들려주세요'}</h2>
        </div>
        <div className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <p className="r-small">이런 이야기를 해 주셔도 좋아요</p>
          {STORY_QUESTIONS.map((q) => <p key={q.q}>· {q.q}</p>)}
        </div>
        <div className="r-voice">
          {rec.micError && <div className="r-notice"><Icon name="warn" size={18} /> {rec.micError}</div>}
          <p className="r-voice__cap" aria-live="polite">
            {!rec.started ? '아래 마이크 버튼을 누르면 녹음이 시작돼요' : rec.paused ? '일시정지됨' : rec.transcript ? `“…${rec.transcript.slice(-80)}”` : '듣고 있어요…'}
          </p>
          <LiveWave analyserRef={rec.analyserRef} active={rec.started && !rec.paused} n={36} tall={44} />
        </div>
      </Body>
      <Foot>
        <div className="r-voice__ctrl">
          <span style={{ flex: 1 }} />
          <button
            type="button"
            className="r-rec"
            aria-label={!rec.started ? '녹음 시작' : rec.paused ? '이어서 녹음' : '일시정지'}
            onClick={rec.started ? rec.togglePause : rec.start}
          >
            <Icon name={!rec.started || rec.paused ? 'mic' : 'pause'} size={28} />
          </button>
          <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end' }}>
            <Btn small disabled={!rec.started} onClick={finish}>다 말했어요</Btn>
          </div>
        </div>
      </Foot>
    </Screen>
  );
}
