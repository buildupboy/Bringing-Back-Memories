// R-13-1 등록 완료 · R-18 자료 더하기 · R-13-2 이야기 시작 · R-13 이야기 편집 · R-13-3 사진 추가
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { newId } from './persist.js';
import { useRecipe } from './RecipeContext.jsx';
import { AI_STORY, AI_STORY_SOURCE, METHODS, photoInfo, SCENES, STORY_QUESTIONS, STORY_TITLES } from './mock.js';
import { captureScenePhotos, mmss, videoHighlightOptions, videoScenePhotos, videoStorySuggestion } from './videoRead.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

const RECIPE_PHOTOS_ID = 's-recipe-photos';

function SampleFrame({ info }) {
  if (!info.src) return <><Icon name="image" />{info.label}</>;
  return (
    <>
      <img className="r-photo__frame" src={info.src} alt="" draggable={false} />
      <span className="r-photo__frame-caption">{info.label}<span>{info.at}</span></span>
    </>
  );
}

/* ---------- R-13-1 ---------- */
export function DonePage() {
  const navigate = useNavigate();
  const { pending, recipeTitle, stories: allStories, extraPhotos, extraQrs, aiBacked, sourceLabel, videoReading, videoReadingValid } = useRecipe();
  // 이야기·사진·QR 은 사용자가 더한 만큼 이 화면에 그대로 보인다
  const stories = allStories.filter((st) => st.title || st.body); // 사진만 고르다 만 빈 이야기는 보이지 않는다
  const validPhoto = (id) => /^(done|proc|fam)\d+$/.test(id) || extraPhotos.some((p) => p.id === id);
  const photoCount = new Set(allStories.flatMap((st) => (st.photos ?? []).filter(validPhoto))).size;
  const reading = videoReadingValid ? videoReading : null;
  const suggestion = videoStorySuggestion(reading);
  const photoCandidates = reading?.videos.reduce((sum, v) => sum + (v.segments?.length ?? 0), 0) ?? 0;
  const qrCandidates = reading?.videos.flatMap(videoHighlightOptions).length ?? 0;
  const qrCount = extraQrs.filter((qr) => (qr.recipe ?? 'cur') === 'cur').length;
  const items = [
    // 이야기는 여러 개 쓸 수 있다: 쓴 이야기마다 한 줄씩, 아래에 "이야기 더 추가"
    ...(stories.length
      ? stories.map((st, i) => ({ t: `가족 이야기 ${stories.length > 1 ? i + 1 : ''}`.trim(), d: `“${st.title || '제목 없는 이야기'}”`, b: '작성 완료', done: true, to: '/recipe/story/edit', state: { storyId: st.id } }))
      : [{ t: '가족 이야기', d: suggestion ? '요리 영상에서 이야기 초안을 만들었어요' : '이 음식에 얽힌 이야기를 남겨요', b: suggestion ? '초안 있음' : '추가', to: '/recipe/story' }]),
    { t: '사진', d: photoCount ? `추가한 사진 ${photoCount}장` : photoCandidates ? `영상 ${photoCandidates}개 장면에서 사진을 골라요` : '레시피와 함께 남길 사진을 골라요', b: photoCount ? '추가됨' : '선택', done: photoCount > 0, to: '/recipe/photos', state: { storyId: RECIPE_PHOTOS_ID } },
    { t: 'QR 콘텐츠', d: qrCount ? `등록한 QR ${qrCount}개` : qrCandidates ? `AI가 추천한 영상 구간 ${qrCandidates}개` : '영상 구간이나 목소리를 담아요', b: qrCount ? '등록됨' : '추가', done: qrCount > 0, to: qrCount ? '/recipe/qr' : '/recipe/qr/new', state: qrCount ? { sel: extraQrs.find((qr) => (qr.recipe ?? 'cur') === 'cur').id } : { recipe: 'cur' } },
    // 영상·메모·녹음이 없는 레시피(글만 쓴 경우)는 확인할 계량이 없다
    ...(aiBacked ? [{ t: '확인 필요 계량', d: '책 주문 전까지만 확인하면 돼요', b: pending.length ? `${pending.length}개 남음` : '완료', to: '/recipe/result', warn: pending.length > 0, done: pending.length === 0 }] : []),
  ];
  return (
    <Screen>
      <RHeader title="" left="close" onLeft={() => navigate('/recipe/list')} />
      <Body>
        <div className="r-col r-center" style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center' }}>
          <span className="r-bigcheck"><Icon name="check" /></span>
          <h2 className="r-h1">{`${recipeTitle} 레시피가
저장됐어요`}</h2>
          {sourceLabel && <p className="r-lead">{sourceLabel}으로 만들었어요</p>}
        </div>
        <h3 className="r-h3">책에 더 담아볼까요? <span className="r-small">(선택)</span></h3>
        {items.map((it) => (
          <button key={it.t + (it.state?.storyId ?? '')} type="button" className="r-opt" onClick={() => navigate(it.to, it.state ? { state: it.state } : undefined)}>
            <span className="r-grow">
              <span className="r-opt__t">{it.t}</span>
              <span className="r-small">{it.d}</span>
            </span>
            <Badge tone={it.warn ? 'warn' : it.done ? 'ok' : 'mute'}>{it.b}</Badge>
            <Icon name="chevron" />
          </button>
        ))}
        {stories.length > 0 && (
          <Btn kind="line" onClick={() => navigate('/recipe/story')}>+ 가족 이야기 더 추가</Btn>
        )}
      </Body>
      <Foot>
        <Btn onClick={() => navigate('/recipe/list')}>내 레시피 보기</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-18 ---------- */
export function AddSourcePage() {
  const navigate = useNavigate();
  const { sources, videoCount } = useRecipe();
  // 이미 더한 자료만 개수가 보인다
  const counts = { ...(sources.video && { video: `${videoCount}개 있음` }), ...(sources.memo && { memo: '1장 있음' }), ...(sources.voice && { voice: '1개 있음' }), ...(sources.write && { write: '있음' }) };
  const rec = 'voice';
  return (
    <Screen>
      <RHeader title="자료 더하기" />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>어떤 자료를 더할까요?</h2>
          <p className="r-lead">더한 자료는 지금 레시피와 자동으로 합쳐져요. 이미 확인한 값은 바뀌지 않아요</p>
        </div>
        {METHODS.filter((m) => m.id !== 'studio').map((m) => (
          <button key={m.id} type="button" className={`r-opt ${m.id === rec ? 'is-on' : ''}`} onClick={() => navigate(m.to)}>
            <span className="r-icontile"><Icon name={m.icon} /></span>
            <span className="r-grow">
              <span className="r-opt__t">{m.title}{m.id === rec && <Badge>추천</Badge>}</span>
              <span className="r-small">{m.id === rec ? '계량이 애매한 곳만 골라 질문해요' : m.desc}</span>
            </span>
            {counts[m.id] && <Badge tone="mute">{counts[m.id]}</Badge>}
          </button>
        ))}
        <div className="r-card r-card--cream">
          <b>가족에게 자료 요청하기</b>
          <p className="r-small" style={{ margin: '4px 0 10px' }}>“엄마, 예전에 적어둔 메모 있으면 찍어줘요” 링크를 보내면 가족이 올린 자료도 같은 레시피에 붙어요</p>
          <Btn kind="line" small>링크 보내기</Btn>
        </div>
      </Body>
    </Screen>
  );
}

/* ---------- R-13-2 ---------- */
export function StoryStartPage() {
  const navigate = useNavigate();
  const { stories, videoReading, videoReadingValid } = useRecipe();
  const suggestion = videoStorySuggestion(videoReadingValid ? videoReading : null);
  const found = suggestion && !stories.some((story) => story.aiDraft?.source === suggestion.source);
  const opts = [
    { t: '영상으로 만든 초안 쓰기', d: '초안을 열어 우리 가족 이야기를 더해요', rec: found, to: '/recipe/story/edit', state: { origin: 'ai', draft: suggestion } },
    { t: '질문에 답하며 쓰기', d: '“처음 먹어본 건 언제였나요?” 등 3가지 질문', rec: !found, to: '/recipe/story/questions' },
    { t: '말로 들려주기', d: '녹음하면 글로 바꾸고, 목소리는 QR로', to: '/recipe/story/voice' },
    { t: '직접 쓰기', d: '자유롭게 적어요', to: '/recipe/story/edit', state: { origin: 'free' } },
  ].filter((o) => found || o.state?.origin !== 'ai');
  return (
    <Screen>
      <RHeader title="이야기" />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>{'이 음식에 담긴 이야기를\n어떻게 남길까요?'}</h2>
          <p className="r-lead">어떤 방법이든 RE가 책에 맞는 글로 다듬어 드려요</p>
        </div>
        {found && (
          <div className="r-card r-card--cream">
            <p className="r-small">영상으로 만든 초안</p>
            <p style={{ fontFamily: 'var(--font-serif)', margin: '6px 0' }}>{suggestion.body}</p>
            <p className="r-small">{suggestion.source}</p>
          </div>
        )}
        {opts.map((o) => (
          <button key={o.t} type="button" className={`r-opt ${o.rec ? 'is-on' : ''}`} onClick={() => navigate(o.to, o.state ? { state: o.state } : undefined)}>
            <span className="r-grow">
              <span className="r-opt__t">{o.t}{o.rec && <Badge>추천</Badge>}</span>
              <span className="r-small">{o.d}</span>
            </span>
            <Icon name="chevron" />
          </button>
        ))}
      </Body>
    </Screen>
  );
}

/* ---------- 질문에 답하며 이야기 쓰기 ---------- */
export function StoryQuestionsPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { stories, saveStory, extraPhotos } = useRecipe();
  const { storyId } = location.state ?? {};
  const [sid] = useState(() => storyId ?? newId('s')); // 사진 고르기에 다녀와도 같은 이야기로 이어지도록 id 를 고정
  const draft = stories.find((x) => x.id === sid); // 사진을 고르러 다녀온 경우 그때 적어 둔 답과 사진
  const N = STORY_QUESTIONS.length;
  const [i, setI] = useState(draft ? N : 0); // 사진 고르기에서 돌아오면 사진 단계로
  const [answers, setAnswers] = useState(() => draft?.answers ?? STORY_QUESTIONS.map(() => ''));
  const photos = (draft?.photos ?? []).filter((id) => /^(done|proc|fam)\d+$/.test(id) || extraPhotos.some((p) => p.id === id));
  const photoStep = i === N; // 질문 3개 다음의 마지막 단계: 관련된 사진 (선택)
  const q = STORY_QUESTIONS[i];
  const set = (v) => setAnswers((a) => a.map((x, k) => (k === i ? v : x)));
  const body = answers.map((x) => x.trim()).filter(Boolean).join('\n\n'); // 답을 이어 붙여 이야기 초안으로

  // 사진 고르기로 가기 전에 적던 답을 임시로 저장해 두고, 돌아오면 같은 이야기가 열리게 한다
  const addPhotos = () => {
    saveStory({ id: sid, title: '', body, origin: 'questions', photos, answers });
    navigate(location.pathname, { replace: true, state: { storyId: sid } });
    navigate('/recipe/photos', { state: { storyId: sid } });
  };

  return (
    <Screen>
      <RHeader title="질문에 답하며 쓰기" left="close" right={`${i + 1} / ${N + 1}`} />
      <Body>
        <div className="r-bar" aria-hidden="true"><i style={{ width: `${((i + 1) / (N + 1)) * 100}%` }} /></div>
        {answers.slice(0, Math.min(i, N)).map((a, k) => (
          <button key={k} type="button" className="r-card r-row r-row--between" style={{ padding: '10px 16px', textAlign: 'left' }} onClick={() => setI(k)}>
            <span className="r-small">{STORY_QUESTIONS[k].q}</span>
            <b style={{ maxWidth: '45%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a || '건너뜀'}</b>
          </button>
        ))}
        {photoStep ? (
          <>
            <div>
              <p className="r-eyebrow">마지막 · 선택</p>
              <h2 className="r-h1" style={{ marginTop: 6 }}>{'이 이야기와 함께 담을\n사진이 있나요?'}</h2>
              <p className="r-lead" style={{ marginTop: 8 }}>영상 장면이나 앨범, 카메라 사진을 넣을 수 있어요. 건너뛰어도 돼요</p>
            </div>
            {photos.length ? (
              <div className="r-photos">
                {photos.map((id) => {
                  const ex = extraPhotos.find((p) => p.id === id);
                  const info = ex ? null : photoInfo(id);
                  return (
                    <div key={id} className={`r-photo${info?.src ? ' r-photo--frame' : ''}`} style={ex ? { padding: 0, overflow: 'hidden' } : undefined}>
                      {ex ? <img src={ex.url} alt={ex.label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <SampleFrame info={info} />}
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="r-small">아직 넣은 사진이 없어요.</p>
            )}
            <Btn kind="line" onClick={addPhotos}>{photos.length ? '+ 사진 더 추가 / 바꾸기' : '+ 사진 추가'}</Btn>
          </>
        ) : (
          <>
            <div>
              <p className="r-eyebrow">질문 {i + 1}</p>
              <h2 className="r-h1" style={{ marginTop: 6 }}>{q.q}</h2>
            </div>
            <textarea className="r-field r-field--faint" rows={6} placeholder={q.ph} value={answers[i]} onChange={(e) => set(e.target.value)} aria-label={q.q} />
            <div className="r-chips">
              <button type="button" className="r-chip r-chip--line" onClick={() => setI((n) => n + 1)}>잘 모르겠어요</button>
            </div>
          </>
        )}
      </Body>
      <Foot>
        <div className="r-foot__row">
          <Btn kind="ghost" disabled={i === 0} onClick={() => setI((n) => n - 1)}>이전</Btn>
          <Btn
            disabled={photoStep && !body}
            onClick={() =>
              photoStep
                ? navigate('/recipe/story/edit', { state: { storyId: draft ? sid : undefined, origin: 'questions', draft: { title: '', body } } })
                : setI((n) => n + 1)
            }
          >
            {photoStep ? '이야기 만들기' : '다음 질문'}
          </Btn>
        </div>
      </Foot>
    </Screen>
  );
}

const PHOTO_KEY = /^(done|proc|fam)\d+$/; // 영상에서 고르는 사진 후보의 id 모양

/* ---------- R-13 ---------- */
export function StoryEditPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { storyId, origin: originFromStart, draft } = location.state ?? {};
  const { stories, saveStory, removeStory, extraPhotos } = useRecipe();
  const existing = stories.find((x) => x.id === storyId);
  const [sid] = useState(() => existing?.id ?? newId('s')); // 저장할 때 같은 이야기를 덮어쓰도록 id 를 고정
  const saved = stories.find((x) => x.id === sid);
  // 이야기를 어떻게 시작했는지: 'ai'(AI 가 찾은 이야기) | 'questions'(질문에 답함) | 'free'(직접·말로). AI 안내와 되돌리기는 'ai' 일 때만 쓴다.
  const origin = saved?.origin ?? originFromStart ?? (saved?.body === AI_STORY ? 'ai' : 'free');
  const aiDraft = saved?.aiDraft ?? (origin === 'ai' ? draft ?? (saved?.body === AI_STORY ? { title: STORY_TITLES[0], body: AI_STORY, source: AI_STORY_SOURCE } : null) : null);
  const base = saved ?? { title: draft?.title ?? '', body: draft?.body ?? '', photos: [] };
  const [title, setTitle] = useState(base.title);
  const [body, setBody] = useState(base.body);
  // 이 이야기에 넣은 사진 id (영상 후보 키 또는 앨범·촬영 사진 id). 새 이야기는 사진 없이 시작한다.
  const [photos, setPhotos] = useState(base.photos ?? []);
  const extraById = Object.fromEntries(extraPhotos.map((p) => [p.id, p]));
  const list = photos.filter((id) => PHOTO_KEY.test(id) || extraById[id]); // 지워진 사진은 빼고 보여준다
  const samePhotos = (a, b) => a.length === b.length && a.every((x, k) => x === b[k]);
  const dirty = title !== base.title || body !== base.body || !samePhotos(list, (base.photos ?? []).filter((id) => PHOTO_KEY.test(id) || extraById[id]));
  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const n = [...list];
    [n[i], n[j]] = [n[j], n[i]];
    setPhotos(n);
  };

  // 마우스·손가락으로 사진을 끌어 다른 사진 위로 가져가면 그 자리로 들어간다. (창 전체에서 포인터를 따라가야 DOM 이 재배열돼도 끊기지 않는다)
  const gridRef = useRef(null);
  const orderRef = useRef(list);
  orderRef.current = list;
  const movedRef = useRef(false); // 끈 직후에는 클릭(사진 화면 이동)을 무시한다
  const [dragId, setDragId] = useState(null);
  const onTileDown = (e, id) => {
    if (e.button) return; // 왼쪽 버튼·터치만
    const start = { x: e.clientX, y: e.clientY, active: false };
    movedRef.current = false;
    const onMove = (ev) => {
      if (!start.active) {
        if (Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return; // 살짝 눌렀다 뗀 건 클릭
        start.active = true;
        movedRef.current = true;
        setDragId(id);
      }
      const over = [...(gridRef.current?.querySelectorAll('[data-pid]') ?? [])].find((t) => {
        const r = t.getBoundingClientRect();
        return ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom;
      })?.dataset.pid;
      if (!over || over === id) return;
      const cur = orderRef.current;
      const from = cur.indexOf(id);
      const to = cur.indexOf(over);
      if (from < 0 || to < 0) return;
      const n = [...cur];
      n.splice(from, 1);
      n.splice(to, 0, id);
      setPhotos(n);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      setDragId(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // 글 위의 작은 저장: 이 화면에 남은 채 이야기만 저장. 아래 저장하기: 저장하고 다음 화면으로.
  const empty = !title.trim() && !body.trim(); // 제목도 본문도 비었으면 저장하지 않는다
  const saveText = () => !empty && saveStory({ id: sid, title: title.trim() || '제목 없는 이야기', body, origin, photos: list, aiDraft });
  const save = () => {
    saveText();
    navigate('/recipe/done');
  };
  // 사진 고르기로 가기 전에 쓰던 글과 사진을 임시로 저장해 둔다. 돌아오면 같은 이야기가 열리도록 현재 화면의 이동 정보도 바꿔 둔다.
  const addPhotos = () => {
    saveStory({ id: sid, title: title.trim(), body, origin, photos: list, aiDraft });
    navigate(location.pathname, { replace: true, state: { storyId: sid } });
    navigate('/recipe/photos', { state: { storyId: sid } });
  };

  return (
    <Screen>
      <RHeader title="이야기·사진" onLeft={() => navigate('/recipe/done')} />
      <Body>
        <section>
          <h3 className="r-h3">이야기 제목 추천</h3>
          <div className="r-chips" style={{ marginTop: 8 }}>
            {(aiDraft?.title ? [aiDraft.title] : STORY_TITLES).map((t) => (
              <button key={t} type="button" className={`r-chip ${title === t ? 'is-on' : ''}`} onClick={() => setTitle(t)}>{t}</button>
            ))}
          </div>
        </section>
        <input className="r-field r-field--faint" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="이야기 제목" aria-label="이야기 제목" style={{ fontWeight: 700 }} />
        <div>
          {aiDraft && <p className="r-small">영상 출처 · {aiDraft.source}</p>}
          {origin === 'questions' && <p className="r-small">답해 주신 내용을 이어 붙였어요 · 자유롭게 고쳐 쓰세요</p>}
          {origin === 'free' && <p className="r-small">이 음식에 담긴 이야기를 자유롭게 적어주세요</p>}
          <div className="r-row r-row--between" style={{ marginTop: 4 }}>
            {/* AI 가 찾은 이야기로 시작한 이야기에만 "원래 내용으로 되돌리기"가 있다 */}
            {aiDraft ? (
              <button type="button" className="r-link" onClick={() => { setTitle(aiDraft.title); setBody(aiDraft.body); }}>AI 초안으로 되돌리기</button>
            ) : (
              <span />
            )}
            <span className="r-row" style={{ gap: 6 }}>
              <span style={{ fontSize: 10, color: 'var(--r-mute)' }} aria-live="polite">{dirty ? '저장 안 됨' : saved?.title || saved?.body ? '저장됨' : ''}</span>
              <button
                type="button"
                onClick={saveText}
                disabled={empty}
                style={{ padding: '3px 10px', borderRadius: 6, background: 'var(--r-dark)', color: 'var(--on-primary)', fontSize: 11, fontWeight: 700, lineHeight: 1.4, opacity: empty ? 0.4 : 1 }}
              >
                저장
              </button>
            </span>
          </div>
        </div>
        <textarea className="r-field r-field--faint" rows={8} placeholder="예) 겨울방학이면 손주들 온다고 가장 먼저 끓이던 찌개…" value={body} onChange={(e) => setBody(e.target.value)} aria-label="이야기 본문" />
        <section>
          <div className="r-row r-row--between">
            <h3 className="r-h3">사진</h3>
            <button type="button" className="r-link" style={{ fontSize: 'var(--text-md)', fontWeight: 700 }} onClick={addPhotos}>
              + 사진 추가
            </button>
          </div>
          {list.length ? (
            <>
              <p className="r-small" style={{ marginTop: 4 }}>사진을 끌어서 책에 들어갈 순서를 바꿔요</p>
              <div ref={gridRef} className="r-photos" style={{ marginTop: 8 }}>
                {list.map((id, i) => {
                  const ex = extraById[id];
                  const info = ex ? null : photoInfo(id);
                  return (
                    <div key={id} data-pid={id} style={{ display: 'flex' }}>
                      <button
                        type="button"
                        className={`r-photo${info?.src ? ' r-photo--frame' : ''}`}
                        style={{
                          width: '100%',
                          position: 'relative',
                          touchAction: 'none',
                          userSelect: 'none',
                          cursor: dragId ? 'grabbing' : 'grab',
                          opacity: dragId === id ? 0.45 : 1,
                          transform: dragId === id ? 'scale(0.96)' : undefined,
                          transition: 'transform 0.12s, opacity 0.12s',
                          ...(ex ? { padding: 0, overflow: 'hidden' } : {}),
                        }}
                        onPointerDown={(e) => onTileDown(e, id)}
                        onClick={() => {
                          if (movedRef.current) { movedRef.current = false; return; }
                          addPhotos();
                        }}
                        onKeyDown={(e) => {
                          if (!e.shiftKey) return; // 키보드: Shift+← / Shift+→ 로 순서 이동
                          if (e.key === 'ArrowLeft') { e.preventDefault(); move(i, -1); }
                          if (e.key === 'ArrowRight') { e.preventDefault(); move(i, 1); }
                        }}
                        aria-label={`${i + 1}번 사진 ${ex ? ex.label : info.label} · 끌어서 순서 변경`}
                      >
                        {ex ? (
                          <img src={ex.url} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }} />
                        ) : (
                          <SampleFrame info={info} />
                        )}
                        <b style={{ position: 'absolute', top: 6, left: 6, minWidth: 20, height: 20, borderRadius: 10, background: 'var(--r-dark)', color: 'var(--on-primary)', fontSize: 11, display: 'grid', placeItems: 'center' }}>{i + 1}</b>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <p className="r-small" style={{ marginTop: 8 }}>이 이야기에 넣은 사진이 없어요. “+ 사진 추가”로 골라 보세요.</p>
          )}
          {list.includes('proc1') && <p className="r-small" style={{ marginTop: 8 }}>양념 넣기 사진은 크게 쓰면 흐릿할 수 있어요</p>}
        </section>
      </Body>
      <Foot>
        <div className="r-foot__row">
          {saved && (saved.title || saved.body) && (
            <Btn kind="ghost" onClick={() => { if (window.confirm('이 이야기를 삭제할까요?')) { removeStory(sid); navigate('/recipe/done'); } }}>삭제</Btn>
          )}
          <Btn disabled={empty} onClick={save}>저장</Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- 앨범에서 고른·카메라로 찍은 사진 목록 ---------- */
// picked 에 든 사진(이 이야기에 넣기로 한 사진)은 선택 표시가 되고, 눌러서 넣거나 뺄 수 있다.
function ExtraGrid({ list, picked, onToggle, onRemove }) {
  if (!list.length) return null;
  return (
    <div className="r-photos">
      {list.map((p) => (
        <div key={p.id} className={`r-photo ${picked.has(p.id) ? 'is-on' : ''}`} role="button" tabIndex={0} aria-pressed={picked.has(p.id)} onClick={() => onToggle(p.id)} onKeyDown={(e) => e.key === 'Enter' && onToggle(p.id)} style={{ padding: 0, overflow: 'hidden', position: 'relative', cursor: 'pointer' }}>
          <img src={p.url} alt={p.label} draggable={false} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onRemove(p.id); }}
            aria-label={`${p.label} 삭제`}
            style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, background: 'rgb(0 0 0 / 0.55)', color: '#fff', fontSize: 12 }}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}

function AlbumTab({ picked, onToggle, onAdded, onRemoved }) {
  const { extraPhotos, addExtraPhoto, removeExtraPhoto } = useRecipe();
  const ref = useRef(null);
  const onPick = (e) => {
    Array.from(e.target.files ?? []).forEach((f) => onAdded(addExtraPhoto(f, f.name)));
    e.target.value = '';
  };
  return (
    <>
      <input ref={ref} type="file" accept="image/*" multiple hidden onChange={onPick} />
      <Btn kind="line" onClick={() => ref.current?.click()}>+ 앨범에서 사진 고르기</Btn>
      <ExtraGrid list={extraPhotos} picked={picked} onToggle={onToggle} onRemove={(id) => { onRemoved(id); removeExtraPhoto(id); }} />
    </>
  );
}

// 노트북·휴대폰 카메라를 브라우저에서 바로 켜서 찍는다. (https 또는 localhost 에서만 동작)
function CameraTab({ picked, onToggle, onAdded, onRemoved }) {
  const { extraPhotos, addExtraPhoto, removeExtraPhoto } = useRecipe();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [on, setOn] = useState(false);
  const [err, setErr] = useState('');

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setOn(false);
  };
  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);
  useEffect(() => {
    if (on && videoRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [on]);

  const start = async () => {
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      setErr('');
      setOn(true);
    } catch {
      setErr('카메라를 쓸 수 없어요. 주소창의 카메라 권한을 허용한 뒤 다시 눌러주세요.');
    }
  };
  const shoot = () => {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob((b) => b && onAdded(addExtraPhoto(b, `촬영 ${extraPhotos.length + 1}`)), 'image/jpeg', 0.92);
  };

  return (
    <>
      {err && <div className="r-notice"><Icon name="warn" size={18} /> {err}</div>}
      {on ? (
        <>
          <video ref={videoRef} playsInline muted style={{ width: '100%', borderRadius: 16, background: '#000', transform: 'scaleX(-1)' }} />
          <div className="r-foot__row">
            <Btn kind="ghost" onClick={stop}>카메라 끄기</Btn>
            <Btn onClick={shoot}>사진 찍기</Btn>
          </div>
        </>
      ) : (
        <Btn kind="line" onClick={start}>카메라 켜기</Btn>
      )}
      <ExtraGrid list={extraPhotos} picked={picked} onToggle={onToggle} onRemove={(id) => { onRemoved(id); removeExtraPhoto(id); }} />
    </>
  );
}

/* ---------- R-13-3 ---------- */
export function PhotosPage() {
  const navigate = useNavigate();
  const { storyId } = useLocation().state ?? {};
  const { stories, saveStory, extraPhotos, addExtraPhoto, pickedVideos, videoReading, videoReadingValid, videoSegs } = useRecipe();
  const [sid] = useState(() => storyId ?? stories[0]?.id ?? newId('s'));
  const story = stories.find((x) => x.id === sid);
  const [tab, setTab] = useState('video');
  const [capture, setCapture] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const reading = videoReadingValid ? videoReading : null;
  const loaded = capture?.reading === reading && capture.videoSegs === videoSegs && capture.retryCount === retryCount;
  const frames = loaded ? capture.frames : [];

  useEffect(() => {
    if (!reading) return undefined;
    const controller = new AbortController();
    const urls = [];
    const jobs = pickedVideos.map(async (video) => {
      const result = reading.videos.find((v) => v.id === video.id);
      const candidates = videoScenePhotos(video, result, videoSegs[video.id]);
      if (!candidates.length) return [];
      const photos = await captureScenePhotos(video, candidates, controller.signal);
      if (controller.signal.aborted) return [];
      return photos.map((photo) => {
        const src = URL.createObjectURL(photo.blob);
        urls.push(src);
        const at = pickedVideos.length > 1 ? `${video.name} · ${mmss(photo.at)}` : mmss(photo.at);
        return { ...photo, src, label: photo.note || SCENES[photo.scene]?.label || video.name, at };
      });
    });
    Promise.allSettled(jobs).then((results) => {
      if (controller.signal.aborted) return;
      setCapture({ reading, videoSegs, retryCount, frames: results.flatMap((r) => r.status === 'fulfilled' ? r.value : []), failed: results.some((r) => r.status === 'rejected') });
    });
    return () => {
      controller.abort();
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [pickedVideos, reading, retryCount, videoSegs]);
  // 처음에는 이 이야기에 이미 넣은 사진만 선택돼 있다 (새 이야기는 아무것도 선택돼 있지 않다)
  const [picked, setPicked] = useState(() => new Set(story?.photos ?? []));
  const toggle = (k) => setPicked((s) => { const n = new Set(s); n.has(k) ? n.delete(k) : n.add(k); return n; });
  const onAdded = (id) => setPicked((s) => new Set(s).add(id)); // 앨범에서 고르거나 찍은 사진은 바로 선택
  const onRemoved = (id) => setPicked((s) => { const n = new Set(s); n.delete(id); return n; });

  return (
    <Screen>
      <RHeader title="사진 추가" />
      <Body>
        <div className="r-tabs">
          {[['video', '영상에서 고르기'], ['album', '앨범'], ['shoot', '촬영']].map(([k, l]) => (
            <button key={k} type="button" className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{l}</button>
          ))}
        </div>
        {tab === 'album' ? (
          <AlbumTab picked={picked} onToggle={toggle} onAdded={onAdded} onRemoved={onRemoved} />
        ) : tab === 'shoot' ? (
          <CameraTab picked={picked} onToggle={toggle} onAdded={onAdded} onRemoved={onRemoved} />
        ) : (
          <>
            {!reading && <p className="r-small">요리 영상을 분석하면 장면별 사진을 여기서 고를 수 있어요.</p>}
            {reading && !loaded && <p className="r-small" role="status">영상에서 장면별 사진을 뽑고 있어요…</p>}
            {loaded && !frames.length && !capture.failed && <p className="r-small">사진으로 뽑을 장면을 찾지 못했어요.</p>}
            {loaded && capture.failed && <div className="r-notice"><span className="r-grow">일부 장면의 사진을 뽑지 못했어요.</span><Btn small kind="line" onClick={() => setRetryCount((n) => n + 1)}>다시 뽑기</Btn></div>}
            {Object.entries(SCENES).map(([scene, { label }]) => {
              const group = frames.filter((photo) => photo.scene === scene);
              return group.length > 0 && (
                <section key={scene}>
                  <h3 className="r-h3">{label}</h3>
                  <div className="r-photos" style={{ marginTop: 8 }}>
                    {group.map((photo) => (
                      <button key={photo.id} type="button" className={`r-photo r-photo--frame${picked.has(photo.id) ? ' is-on' : ''}`} onClick={() => toggle(photo.id)} aria-pressed={picked.has(photo.id)}>
                        <SampleFrame info={photo} />
                        {picked.has(photo.id) && <span className="r-photo__frame-check" aria-hidden="true"><Icon name="check" size={14} /></span>}
                      </button>
                    ))}
                  </div>
                </section>
              );
            })}
          </>
        )}
      </Body>
      <Foot>
        <Btn
          disabled={Boolean(reading && !loaded && [...picked].some((id) => id.startsWith('frame-') && !extraPhotos.some((photo) => photo.id === id)))}
          onClick={() => {
            const selectedFrames = frames.filter((photo) => picked.has(photo.id));
            selectedFrames.forEach(({ id, blob, label }) => addExtraPhoto(blob, label, id));
            const valid = [...picked].filter((id) => PHOTO_KEY.test(id) || extraPhotos.some((p) => p.id === id) || selectedFrames.some((p) => p.id === id));
            const prev = story?.photos ?? [];
            const next = [...prev.filter((id) => valid.includes(id)), ...valid.filter((id) => !prev.includes(id))];
            if (story || next.length) saveStory({ ...(story ?? { id: sid, title: '', body: '', origin: 'free' }), photos: next });
            navigate(-1);
          }}
        >
          사진 {picked.size}장 추가
        </Btn>
      </Foot>
    </Screen>
  );
}
