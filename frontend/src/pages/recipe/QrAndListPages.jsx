// R-14 QR 콘텐츠 · R-14-1 QR 추가 · R-14-2 하이라이트 편집 · R-15 레시피 목록·챕터
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { useRecipe } from './RecipeContext.jsx';
import { LiveWave } from './WriteAndVoicePages.jsx';
import { useBookData, useRecipeName, useRegisteredRecipes } from './BookSpread.jsx';
import { RECIPE_BOOK_TITLE, RecipeBookCover } from './RecipeBookCover.jsx';
import QrImage from './RecipeQrImage.jsx';
import { HIGHLIGHTS, QR_CAPTIONS, QRS, STATUS, VIDEOS } from './mock.js';
import { videoHighlightOptions } from './videoRead.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';


// 화살표를 안쪽에 둔 드롭다운 스타일 (브라우저 기본 화살표는 칸 끝에 붙는다)
const SELECT_STYLE = {
  appearance: 'none',
  WebkitAppearance: 'none',
  padding: '8px 34px 8px 12px',
  backgroundImage:
    "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%238b7461' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
  backgroundRepeat: 'no-repeat',
  backgroundPosition: 'right 12px center',
};

// 레시피에 담긴 영상 목록. 앨범에서 고른 영상이 있으면 그것을(재생 가능), 없으면 샘플 영상 이름만 보여준다(재생 불가).
const videoSources = (picked) =>
  picked.length
    ? picked.map((v) => ({ id: v.id, name: v.name, url: v.url }))
    : VIDEOS.map((v) => ({ id: `mock-${v.id}`, name: v.name, url: null }));

// 레시피별 영상 목록. 지금 만들던 레시피는 앨범·촬영 영상(없으면 샘플), 다른 레시피는 그 레시피 이름이 붙은 샘플 영상 (서버 연결 전)
const videoSourcesFor = (key, picked, nameOf) =>
  !key || key === 'cur'
    ? videoSources(picked)
    : VIDEOS.map((v) => ({ id: `mock-${key}-${v.id}`, name: `${nameOf(key)} · ${v.name.replace(/^\d+ · /, '')}`, url: null }));

// QR 하나에는 구간 한 개만 담는다. 후보(AI 추천 + 직접 추가) 중 하나만 켜 둔다.
const onlyFirst = (list) => list.map((h) => ({ ...h, on: h.id === 1 }));

/* ---------- R-14 ---------- */
export function QrPage() {
  const navigate = useNavigate();
  const { registeredQrs: allQrs, qrHighlights, qrModes, qrPlaces, qrVoices, qrVideos, pickedVideos, qrCaptions, qrTitleOf, setQrCaption, setQrMode, saveQrVoice, saveQrHighlight, setBookReturn, paid, qrStale, ackQr } = useRecipe();
  useEffect(() => { setBookReturn(null); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const recipeNameOf = useRecipeName();
  const nameOfVideo = (q) => {
    const list = videoSourcesFor(q.recipe, pickedVideos, recipeNameOf);
    return (list.find((v) => v.id === qrVideos[q.id]) ?? list[0]).name;
  };
  const [sel, setSel] = useState(useLocation().state?.sel ?? allQrs[0]?.id);
  const [scope, setScope] = useState('링크가 있는 사람만');
  const [download, setDownload] = useState(false);
  const qr = allQrs.find((q) => q.id === sel) ?? allQrs[0] ?? QRS[0];
  // 목록에 보이는 한 줄 요약: 그 QR 에 실제로 담긴 구간·목소리 (고른 적이 없으면 처음 안내 글)
  const qrSummary = (q) => {
    if ((q.kind ?? 'video') === 'voice') {
      const v = qrVoices[q.id];
      if (!v) return '목소리 · 아직 올리지 않았어요';
      return `목소리 · ${v.clipName || v.name} · ${v.mode === 'full' ? `전체 ${fmt(v.duration)}` : fmt(v.to - v.from)}`;
    }
    const c = (qrHighlights[q.id] ?? onlyFirst(HIGHLIGHTS)).find((h) => h.on);
    return c ? `영상 구간 · ${nameOfVideo(q)} · ${c.t}` : '영상 구간 · 아직 고르지 않았어요';
  };
  const cap = qrCaptions[qr.id] ?? { custom: false, text: QR_CAPTIONS[0] }; // QR 아래 문구
  // 구간 이름을 QR 설정에서 바로 고친다 (영상 구간·목소리 모두). null 이면 고치는 중이 아님.
  const [nameDraft, setNameDraft] = useState(null);
  useEffect(() => setNameDraft(null), [qr.id]);
  const saveClipName = () => {
    const t = nameDraft.trim();
    if (t) {
      if (kind === 'voice') saveQrVoice(qr.id, { ...voiceClip, clipName: t });
      else saveQrHighlight(qr.id, (qrHighlights[qr.id] ?? onlyFirst(HIGHLIGHTS)).map((h) => (h.on ? { ...h, t } : h)));
    }
    setNameDraft(null);
  };
  // 이름 줄(보기 ↔ 입력)과 오른쪽 위 링크(구간 수정하기 ↔ 저장/취소)를 영상·목소리 카드가 같이 쓴다
  const nameEditor = (current, canEdit) =>
    nameDraft !== null ? (
      <input
        className="r-field"
        autoFocus
        maxLength={30}
        value={nameDraft}
        aria-label="구간 이름"
        style={{ padding: '4px 10px', fontWeight: 700 }}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setNameDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') saveClipName();
          if (e.key === 'Escape') setNameDraft(null);
        }}
      />
    ) : canEdit ? (
      // 이름 글자를 누르면 바로 고칠 수 있다. 점선 밑줄이 "고칠 수 있음" 표시.
      <button type="button" title="눌러서 구간 이름 수정" onClick={() => setNameDraft(current)} style={{ font: 'inherit', fontWeight: 700, textAlign: 'left', alignSelf: 'flex-start', borderBottom: '1px dashed var(--r-mute)' }}>
        {current}
      </button>
    ) : (
      <b>{current}</b>
    );
  const nameActions = (editLink) =>
    nameDraft !== null ? (
      <span className="r-row" style={{ gap: 10 }}>
        <button type="button" onClick={saveClipName} disabled={!nameDraft.trim()} style={{ padding: '2px 10px', borderRadius: 5, background: 'var(--r-dark)', color: 'var(--on-primary)', fontSize: 11, fontWeight: 700, lineHeight: 1.5, opacity: nameDraft.trim() ? 1 : 0.4 }}>저장</button>
        <button type="button" className="r-link" style={{ fontSize: 11, fontWeight: 400, color: 'var(--r-mute)' }} onClick={() => setNameDraft(null)}>취소</button>
      </span>
    ) : (
      editLink
    );
  const [capDraft, setCapDraft] = useState(null); // 직접 작성 중인 문구 (null 이면 작성 중 아님)
  useEffect(() => setCapDraft(null), [qr.id]);
  const kind = qr.kind ?? 'video'; // QR 하나에는 영상 구간 또는 목소리 중 하나만 담는다
  const mode = qrModes[qr.id] ?? '하이라이트';
  const voiceClip = qrVoices[qr.id];
  // QR 하나에는 구간 한 개. 저장한 적이 없으면 AI 추천 첫 구간을 보여준다.
  const clip = (qrHighlights[qr.id] ?? onlyFirst(HIGHLIGHTS)).find((h) => h.on);

  if (!allQrs.length) return (
    <Screen>
      <RHeader title="QR 콘텐츠" onLeft={() => navigate('/recipe/done')} />
      <Body><p className="r-lead">영상 구간이나 목소리를 골라 첫 QR을 만들어 보세요.</p></Body>
      <Foot><Btn onClick={() => navigate('/recipe/qr/new')}>QR 추가</Btn></Foot>
    </Screen>
  );

  return (
    <Screen>
      <RHeader title="QR 콘텐츠" onLeft={() => navigate('/recipe/done')} />
      <Body>
        {!paid && (
          <div className="r-notice r-notice--soft"><Icon name="info" size={18} /> QR은 책을 결제한 뒤에 작동해요. 결제 전에는 QR을 찍어도 열리지 않아요.</div>
        )}
        {allQrs.some(qrStale) && (
          <div className="r-notice" role="alert">
            <Icon name="warn" size={18} />
            <span>
              QR을 만든 뒤 레시피가 수정됐어요. 아래 표시된 QR의 영상·목소리가 아직 맞는지 확인해 주세요.
              <br />
              {allQrs.filter(qrStale).map((q) => `‘${qrTitleOf(q)}’(${recipeNameOf(q.recipe)})`).join(', ')}
            </span>
          </div>
        )}
        <h3 className="r-h3">QR 목록 <span className="r-small">· 어느 레시피의 QR인지 함께 보여요</span></h3>
        {allQrs.map((q) => (
          <button key={q.id} type="button" className={`r-opt ${qr.id === q.id ? 'is-on' : ''}`} onClick={() => setSel(q.id)}>
            <span className="r-icontile"><Icon name="qr" /></span>
            <span className="r-grow">
              <span className="r-small"><b style={{ color: 'var(--r-dark)' }}>{recipeNameOf(q.recipe)}</b> 레시피 · {qrPlaces[q.id] ? `책 ${qrPlaces[q.id]}에 배치` : '아직 책에 배치하지 않았어요'}</span>
              <span className="r-opt__t">{qrTitleOf(q)}{qrStale(q) && <Badge tone="warn">레시피 수정됨</Badge>}</span>
              <span className="r-small">{qrSummary(q)}</span>
            </span>
          </button>
        ))}
        <div className="r-row r-row--between">
          <Btn kind="line" small onClick={() => navigate('/recipe/qr/new')}>+ QR 추가</Btn>
        </div>
        <p className="r-small">QR을 책의 어느 쪽에 넣을지는 책 편집의 “QR” 도구에서 정해요.</p>

        <section className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h3 className="r-h3">선택한 QR 설정 · {qrTitleOf(qr)}</h3>
          {qrStale(qr) && (
            <div className="r-notice" role="alert">
              <Icon name="warn" size={18} />
              <span className="r-grow">‘{recipeNameOf(qr.recipe)}’ 레시피가 이 QR을 만든 뒤에 수정됐어요. 담긴 {(qr.kind ?? 'video') === 'voice' ? '목소리' : '영상 구간'}이 지금 레시피와 맞는지 확인해 주세요.</span>
              <Btn small kind="line" onClick={() => ackQr(qr.id)}>확인했어요</Btn>
            </div>
          )}
          <div className="r-row" style={{ gap: 14, alignItems: 'center' }}>
            <QrImage id={qr.id} locked={!paid} size={112} />
            <div className="r-grow" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <b>{paid ? 'QR이 열려 있어요' : '결제 전이라 잠겨 있어요'}</b>
              <span className="r-small">{paid ? '책에 인쇄된 이 QR을 찍으면 아래 내용이 재생돼요' : '결제하면 이 QR이 선명해지고, 찍으면 바로 재생돼요'}</span>
              <Btn small kind="line" onClick={() => navigate(`/recipe/qr/play/${qr.id}`)}>찍어 본 화면 보기</Btn>
            </div>
          </div>
          {kind === 'voice' ? (
            <>
              {voiceClip && (
                <div>
                  <p className="r-small">담는 방식 · 둘 중 하나</p>
                  <div className="r-chips" style={{ marginTop: 6 }} role="radiogroup" aria-label="담는 방식">
                    {[['clip', '구간만'], ['full', '전체 목소리']].map(([k, l]) => (
                      <button
                        key={k}
                        type="button"
                        role="radio"
                        aria-checked={(voiceClip.mode ?? 'clip') === k}
                        className={`r-chip ${(voiceClip.mode ?? 'clip') === k ? 'is-on' : ''}`}
                        disabled={k === 'full' && voiceClip.duration > MAX_FULL_SEC}
                        title={k === 'full' && voiceClip.duration > MAX_FULL_SEC ? '녹음이 30분을 넘어 전체로는 담을 수 없어요' : undefined}
                        onClick={() => saveQrVoice(qr.id, { ...voiceClip, mode: k })}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div className="r-row r-row--between">
                  <span className="r-small">QR에 담기는 목소리 (한 개)</span>
                  {nameActions(
                    <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={() => navigate('/recipe/qr/voice', { state: { qrId: qr.id } })}>{voiceClip ? '구간 수정하기' : '목소리 올리기'}</button>,
                  )}
                </div>
                {nameEditor(voiceClip ? voiceClip.clipName || voiceClip.name : '아직 올리지 않았어요', Boolean(voiceClip))}
                {voiceClip?.clipName && <span className="r-small">녹음: {voiceClip.name}</span>}
                {voiceClip && (
                  <span className="r-small">
                    {voiceClip.mode === 'full' ? `녹음 전체 · ${fmt(voiceClip.duration)}` : `${mmss(voiceClip.from)}–${mmss(voiceClip.to)} · ${fmt(voiceClip.to - voiceClip.from)}`}
                  </span>
                )}
                {voiceClip && <audio src={voiceClip.url} controls style={{ width: '100%', marginTop: 4 }} />}
              </div>
            </>
          ) : (
            <>
            <div>
              <p className="r-small">담는 방식 · 둘 중 하나</p>
              <div className="r-chips" style={{ marginTop: 6 }}>
                {['하이라이트', '전체 영상'].map((m) => (
                  <button key={m} type="button" className={`r-chip ${mode === m ? 'is-on' : ''}`} onClick={() => setQrMode(qr.id, m)}>{m}</button>
                ))}
              </div>
            </div>
            {mode === '하이라이트' ? (
              <div className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                <div className="r-row r-row--between">
                  <span className="r-small">QR에 담기는 구간 (한 개)</span>
                  {nameActions(
                    <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={() => navigate('/recipe/qr/highlight', { state: { qrId: qr.id } })}>구간 수정하기</button>,
                  )}
                </div>
                <span className="r-small">{nameOfVideo(qr)}</span>
                {nameEditor(clip ? clip.t : '아직 고르지 않았어요', Boolean(clip))}
                {clip && <span className="r-small">{clip.from}–{clip.to} · {fmt(clip.sec)}</span>}
              </div>
            ) : (
              <p className="r-small">원본 영상 전체가 QR에 담겨요. 하이라이트 구간은 쓰지 않아요.</p>
            )}
            </>
          )}
          <div>
            <p className="r-small">QR 아래 문구</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 6 }}>
              {QR_CAPTIONS.map((c) => (
                <label key={c} className="r-check">
                  <input type="radio" name="cap" checked={capDraft === null && !cap.custom && cap.text === c} onChange={() => { setCapDraft(null); setQrCaption(qr.id, { custom: false, text: c }); }} />
                  {c}
                </label>
              ))}
              {/* 추천 문구 말고 직접 쓸 수도 있다: 쓰고 "저장"을 눌러야 반영된다 */}
              <label className="r-check">
                <input type="radio" name="cap" checked={cap.custom || capDraft !== null} onChange={() => setCapDraft(cap.custom ? cap.text : '')} />
                직접 작성
              </label>
              {capDraft !== null ? (
                <div className="r-row" style={{ gap: 8 }}>
                  <input
                    className="r-field"
                    autoFocus
                    maxLength={40}
                    placeholder="QR 아래에 들어갈 문구 (40자 이내)"
                    value={capDraft}
                    onChange={(e) => setCapDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && capDraft.trim()) { setQrCaption(qr.id, { custom: true, text: capDraft.trim() }); setCapDraft(null); }
                      if (e.key === 'Escape') setCapDraft(null);
                    }}
                    aria-label="QR 아래 문구 직접 작성"
                    style={{ padding: '4px 10px', fontSize: 'var(--text-sm)', flex: 1, minWidth: 0 }}
                  />
                  <button
                    type="button"
                    disabled={!capDraft.trim()}
                    onClick={() => { setQrCaption(qr.id, { custom: true, text: capDraft.trim() }); setCapDraft(null); }}
                    style={{ padding: '3px 12px', borderRadius: 6, background: 'var(--r-dark)', color: 'var(--on-primary)', fontSize: 12, fontWeight: 700, opacity: capDraft.trim() ? 1 : 0.4, flex: 'none' }}
                  >
                    저장
                  </button>
                  <button type="button" className="r-link" style={{ fontSize: 12, fontWeight: 400, color: 'var(--r-mute)', flex: 'none' }} onClick={() => setCapDraft(null)}>취소</button>
                </div>
              ) : (
                cap.custom && (
                  <div className="r-row r-row--between" style={{ paddingLeft: 28, gap: 12 }}>
                    <span className="r-small" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>“{cap.text}”</span>
                    <button type="button" className="r-link" style={{ fontSize: 12, flex: 'none' }} onClick={() => setCapDraft(cap.text)}>수정</button>
                  </div>
                )
              )}
            </div>
          </div>
          <div className="r-row r-row--between">
            <span>공개 범위</span>
            <select
              className="r-field"
              style={{
                width: 'auto',
                padding: '6px 34px 6px 12px',
                // 기본 화살표는 칸 끝에 붙어서 직접 그린다: 안쪽(오른쪽에서 12px)에 둔다
                appearance: 'none',
                WebkitAppearance: 'none',
                backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1.5l5 5 5-5' fill='none' stroke='%238b7461' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E\")",
                backgroundRepeat: 'no-repeat',
                backgroundPosition: 'right 12px center',
              }}
              value={scope} onChange={(e) => setScope(e.target.value)}>
              <option>링크가 있는 사람만</option>
              <option>비밀번호 사용</option>
            </select>
          </div>
          <label className="r-check"><input type="checkbox" checked={download} onChange={(e) => setDownload(e.target.checked)} />원본 다운로드 허용</label>
          <p className="r-small">보관 기간 기본 5년 · 이후 연장</p>
        </section>

        <p className="r-small">레시피마다 메인 QR 1개는 기본이에요. 추가 QR 요금은 마지막 인쇄 옵션·결제 화면에서 합산돼요.</p>
      </Body>
      <Foot>
        <Btn onClick={() => navigate('/recipe/done')}>저장</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-14-1 ---------- */
export function QrNewPage() {
  const navigate = useNavigate();
  const { extraQrs, registeredQrs: allQrs, recipeTitle, qrPlaces, qrVoices, qrVideos, qrHighlights, qrTitleOf, videoReading, videoReadingValid } = useRecipe();
  // 레시피 목록(분류별). 지금 만들던 레시피가 목록에 없으면 맨 위에 따로 넣는다.
  const groups = useRegisteredRecipes().map((g) => ({ name: g.name, items: g.items.map((r) => ({ key: r.key, name: r.name, by: r.by, how: r.how })) }));
  if (!groups.some((g) => g.items.some((r) => r.key === 'cur'))) groups.unshift({ name: '지금 만드는 레시피', items: [{ key: 'cur', name: recipeTitle, by: '나', how: '작성 중' }] });
  const allRecipes = groups.flatMap((g) => g.items);
  const countOf = (key) => allQrs.filter((q) => (q.recipe ?? 'cur') === key).length;
  // 책 편집에서 왔으면 보던 쪽의 레시피를, 아니면 지금 만들던 레시피를 처음 고른 것으로 둔다
  const [recipe, setRecipe] = useState(useLocation().state?.recipe ?? 'cur');
  const [pickOpen, setPickOpen] = useState(false);
  const [query, setQuery] = useState('');
  const chosen = allRecipes.find((r) => r.key === recipe) ?? allRecipes[0];
  const mine = allQrs.filter((q) => (q.recipe ?? 'cur') === recipe); // 고른 레시피에 이미 만든 QR
  const [name, setName] = useState('');
  const [kind, setKind] = useState('video'); // QR 하나에는 영상 구간 또는 목소리 중 하나만 담는다
  const suggestions = kind === 'video' && recipe === 'cur' && videoReadingValid
    ? videoReading.videos.flatMap((video) => videoHighlightOptions(video).map((clip) => ({ ...clip, video })))
    : [];
  const available = suggestions.filter((clip) => !mine.some((qr) => qrVideos[qr.id] === clip.video.id && qrHighlights[qr.id]?.some((h) => h.on && h.from === clip.from && h.to === clip.to)));
  const openContent = (suggestion) => {
    const id = Math.max(...QRS.map((q) => q.id), ...extraQrs.map((q) => q.id)) + 1;
    const newQr = { kind, recipe, title: name.trim() || `새 QR ${extraQrs.length + 1}`, auto: !name.trim(), has: kind === 'voice' ? '목소리' : '하이라이트 영상' };
    navigate(kind === 'voice' ? '/recipe/qr/voice' : '/recipe/qr/highlight', {
      state: { qrId: id, newQr, initialVideoId: suggestion?.video.id, initialHighlightId: suggestion?.id },
    });
  };
  const clipOf = (q) => {
    if ((q.kind ?? 'video') === 'voice') {
      const v = qrVoices[q.id];
      return v ? `목소리 · ${v.clipName || v.name}` : '목소리 · 아직 올리지 않았어요';
    }
    const c = (qrHighlights[q.id] ?? onlyFirst(HIGHLIGHTS)).find((h) => h.on);
    return c ? `영상 구간 · ${c.t}` : '영상 구간 · 아직 고르지 않았어요';
  };

  return (
    <Screen>
      <RHeader title="QR 추가" left="close" />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>QR에 무엇을 담을까요?</h2>
          <p className="r-lead">QR 하나에는 영상 구간 한 개 또는 목소리 한 개를 담아요. 책의 어느 쪽에 넣을지는 책 편집에서 정해요</p>
        </div>
        <section>
          <h3 className="r-h3">어느 레시피의 QR인가요?</h3>
          <p className="r-small" style={{ marginTop: 4 }}>고른 레시피에 담긴 영상·목소리만 아래에서 고를 수 있어요</p>
          {/* 레시피가 많아도 쓰기 편하도록 누르면 검색·분류가 있는 목록이 열린다 */}
          <button type="button" className="r-field r-row r-row--between" style={{ marginTop: 8, textAlign: 'left' }} onClick={() => { setQuery(''); setPickOpen(true); }} aria-haspopup="dialog">
            <span><b>{chosen.name}</b><br /><span className="r-small">{chosen.by} · QR {countOf(chosen.key)}개</span></span>
            <span className="r-link" style={{ fontSize: 12 }}>바꾸기</span>
          </button>
        </section>

        {mine.length > 0 && (
          <section className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 className="r-h3">‘{chosen.name}’에 이미 만든 QR <span className="r-small">{mine.length}개</span></h3>
            {mine.map((q) => (
              <button key={q.id} type="button" className="r-row" style={{ gap: 10, textAlign: 'left' }} onClick={() => navigate('/recipe/qr', { state: { sel: q.id } })}>
                <Icon name="qr" />
                <span className="r-grow" style={{ minWidth: 0 }}>
                  <b style={{ overflowWrap: 'anywhere' }}>{qrTitleOf(q)}</b>
                  <br />
                  <span className="r-small">{clipOf(q)} · {qrPlaces[q.id] ? `책 ${qrPlaces[q.id]}` : '아직 책에 배치 안 함'}</span>
                </span>
                <span className="r-small" aria-hidden="true">›</span>
              </button>
            ))}
            <p className="r-small">같은 장면을 또 만들지 않았는지 확인해 보세요. 누르면 그 QR 설정으로 가요</p>
          </section>
        )}

        <BottomSheet open={pickOpen} onClose={() => setPickOpen(false)} title="레시피 고르기">
          <div className="r-sheet" style={{ maxHeight: '62vh', overflowY: 'auto' }}>
            <input className="r-field" placeholder="레시피 이름 검색" aria-label="레시피 검색" value={query} onChange={(e) => setQuery(e.target.value)} />
            {groups.map((g) => {
              const items = g.items.filter((r) => r.name.includes(query.trim()));
              if (!items.length) return null;
              return (
                <div key={g.name} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <p className="r-small" style={{ fontWeight: 700 }}>{g.name}</p>
                  {items.map((r) => (
                    <button
                      key={r.key}
                      type="button"
                      role="radio"
                      aria-checked={recipe === r.key}
                      className={`r-opt ${recipe === r.key ? 'is-on' : ''}`}
                      onClick={() => { setRecipe(r.key); setPickOpen(false); }}
                    >
                      <span className="r-grow">
                        <span className="r-opt__t">{r.name}</span>
                        <span className="r-small">{r.by} · {r.how}</span>
                      </span>
                      <Badge tone={countOf(r.key) ? 'ok' : undefined}>QR {countOf(r.key)}개</Badge>
                    </button>
                  ))}
                </div>
              );
            })}
            {!allRecipes.some((r) => r.name.includes(query.trim())) && <p className="r-small">“{query}”에 맞는 레시피가 없어요</p>}
          </div>
        </BottomSheet>
        <input className="r-field r-field--faint" placeholder="QR 이름 (선택) 예) 김치 볶는 장면 · 비우면 구간 이름이 QR 이름이 돼요" value={name} onChange={(e) => setName(e.target.value)} aria-label="QR 이름" />
        <section>
          <h3 className="r-h3">담을 내용 <span className="r-small">· 하나만 고르세요</span></h3>
          <div className="r-chips" style={{ marginTop: 8 }} role="radiogroup" aria-label="담을 내용">
            {[['video', '영상 구간'], ['voice', '목소리']].map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={kind === k} className={`r-chip ${kind === k ? 'is-on' : ''}`} onClick={() => setKind(k)}>{l}</button>
            ))}
          </div>
        </section>
        {available.length > 0 && (
          <section>
            <h3 className="r-h3" style={{ marginBottom: 8 }}>AI가 추천한 영상 구간</h3>
            <div className="r-col" style={{ display: 'grid', gap: 8 }}>
              {available.map((clip) => (
                <button key={`${clip.video.id}-${clip.id}`} type="button" className="r-opt" onClick={() => openContent(clip)}>
                  <span className="r-grow"><span className="r-opt__t">{clip.t}</span><span className="r-small">{clip.video.name} · {clip.from}–{clip.to}</span></span>
                  <Icon name="chevron" />
                </button>
              ))}
            </div>
          </section>
        )}
        <div className="r-notice r-notice--soft"><Icon name="info" size={18} /> 목소리 QR은 책당 5건 포함, 초과 시 건당 500원이에요. 동영상 QR은 건당 1,500원이에요.</div>
      </Body>
      <Foot>
        <Btn onClick={() => openContent(available[0])}>
          {kind === 'voice' ? '다음: 목소리 올리기' : '다음: 구간 고르기'}
        </Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-14-2 ---------- */
const MAX_SEC = 180;
const MAX_FULL_SEC = 30 * 60; // TODO: 팀 결정 후 확정. 전체 목소리 한 개의 최대 길이(임시 30분) — 서버 저장·재생 비용 때문에 제한이 필요하다

// 녹음(webm 등)을 16kHz 모노 WAV 로 바꾼다. 브라우저로 녹음한 파일은 길이 정보가 없어 구간 이동·조정이 어려워서, 길이가 정확한 WAV 로 만든다.
async function blobToWav(blob) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    ctx.close();
    const rate = 16000;
    const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * rate)), rate);
    const src = off.createBufferSource();
    src.buffer = decoded;
    src.connect(off.destination);
    src.start();
    const data = (await off.startRendering()).getChannelData(0);
    const out = new DataView(new ArrayBuffer(44 + data.length * 2));
    const w = (o, str) => [...str].forEach((c, i) => out.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); out.setUint32(4, 36 + data.length * 2, true); w(8, 'WAVEfmt ');
    out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, 1, true);
    out.setUint32(24, rate, true); out.setUint32(28, rate * 2, true); out.setUint16(32, 2, true); out.setUint16(34, 16, true);
    w(36, 'data'); out.setUint32(40, data.length * 2, true);
    for (let i = 0; i < data.length; i += 1) out.setInt16(44 + i * 2, Math.max(-1, Math.min(1, data[i])) * 0x7fff, true);
    return { blob: new Blob([out.buffer], { type: 'audio/wav' }), duration: Math.round(data.length / rate) };
  } catch {
    return null;
  }
}
const fmt = (s) => `${Math.floor(s / 60)}분 ${String(s % 60).padStart(2, '0')}초`;
const mmss = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
// "3:05" · "03:05" · "65"(초) 모두 받아서 초로 바꾼다. 형식이 틀리면 null.
const parseTime = (t) => {
  const m = t.trim().match(/^(?:(\d{1,3}):)?(\d{1,2})$/);
  if (!m) return null;
  return (m[1] ? Number(m[1]) * 60 : 0) + Number(m[2]);
};

const SAMPLE_DURATION = 16 * 60 + 25; // 영상이 없을 때 쓰는 목업 길이(16:25)
const CLIP_COLORS = ['sc-intro', 'sc-cook', 'sc-done', 'sc-msg']; // 구간마다 색을 돌려 쓴다 (영상 편집 타임라인처럼)

export function HighlightPage() {
  const navigate = useNavigate();
  const { pickedVideos, videoReading, videoReadingValid, qrHighlights, qrVideos, saveQrHighlight, saveQrVideo, addQr, bookReturn, setBookReturn, extraQrs } = useRecipe();
  const recipeNameOf = useRecipeName();
  // 저장 뒤: 책 편집에서 왔으면 거기로, 아니면 QR 화면으로
  const leaveQr = (id) => {
    if (bookReturn) { const r = bookReturn; setBookReturn(null); navigate('/recipe/book/edit', { replace: true, state: { idx: r.idx, tab: 'QR', placed: id } }); }
    else navigate('/recipe/qr', { state: { sel: id } });
  };
  // 어느 QR 의 하이라이트인지: QR 마다 하이라이트는 하나뿐이라, 그 QR 에 저장해 둔 것을 불러와 고친다.
  const { qrId = 1, newQr, initialVideoId, initialHighlightId } = useLocation().state ?? {};
  // 어느 영상에서 구간을 고를지: 레시피에 담긴 영상이 여러 개라 먼저 고른다. 영상마다 구간 후보를 따로 편집한다.
  // 이 QR 이 속한 레시피: 새로 만드는 중이면 방금 고른 레시피, 아니면 저장된 QR 의 레시피
  const recipeKey = newQr?.recipe ?? [...QRS, ...extraQrs].find((q) => q.id === qrId)?.recipe ?? 'cur';
  const sources = videoSourcesFor(recipeKey, pickedVideos, recipeNameOf);
  const [videoId, setVideoId] = useState(() => sources.find((v) => v.id === (initialVideoId ?? qrVideos[qrId]))?.id ?? sources[0].id);
  const current = sources.find((v) => v.id === videoId) ?? sources[0];
  const video = current.url ? current : null;
  const readingOf = (id) => videoReadingValid ? videoReading.videos.find((v) => v.id === id) : null;
  const defaultsFor = (id) => sources.some((v) => v.id === id && v.url)
    ? videoHighlightOptions(readingOf(id))
    : onlyFirst(HIGHLIGHTS);
  const initialList = () => {
    const defaults = defaultsFor(videoId);
    return qrHighlights[qrId] ?? (initialHighlightId ? defaults.map((clip) => ({ ...clip, on: clip.id === initialHighlightId })) : defaults);
  };
  const vref = useRef(null);
  const trackRef = useRef(null);
  const listRef = useRef(null);
  const playerRef = useRef(null);
  const [lists, setLists] = useState(() => ({ [videoId]: initialList() }));
  const list = lists[videoId] ?? defaultsFor(videoId);
  const setList = (u) =>
    setLists((m) => {
      const cur = m[videoId] ?? defaultsFor(videoId);
      return { ...m, [videoId]: typeof u === 'function' ? u(cur) : u };
    });
  const switchVideo = (id) => {
    if (id === videoId) return;
    vref.current?.pause();
    setVideoId(id);
    const nextDuration = readingOf(id)?.durationSec ?? SAMPLE_DURATION;
    setDuration(nextDuration);
    setPos(0);
    setRange([0, Math.min(30, nextDuration)]);
    setSelId(null);
    setEditId(null);
    setZoom(1);
  };
  const orderRef = useRef(list);
  orderRef.current = list;
  const [duration, setDuration] = useState(() => readingOf(videoId)?.durationSec ?? SAMPLE_DURATION);
  const [pos, setPos] = useState(0); // 재생 위치(초)
  const [range, setRange] = useState(() => [0, Math.min(30, duration)]); // 새로 추가할 구간(초)
  const [dragId, setDragId] = useState(null);
  const [selId, setSelId] = useState(null); // 타임라인에서 고른 구간 (고른 구간에만 조정 손잡이가 보인다)
  const [editId, setEditId] = useState(null); // 이름을 고치는 중인 구간
  const [editText, setEditText] = useState(''); // 고치는 중인 이름 (저장을 눌러야 반영된다)
  const saveName = (h, i) => {
    const t = editText.trim() || `구간 ${i + 1}`;
    setList((l) => l.map((x) => (x.id === h.id ? { ...x, t } : x)));
    setEditId(null);
  };
  const [zoom, setZoom] = useState(1); // 타임라인 확대 배율 (확대할수록 1픽셀이 가리키는 시간이 짧아져 초 단위로 맞출 수 있다)
  const scrollRef = useRef(null);
  const changeZoom = (z) => {
    setZoom(z);
    // 확대·축소해도 지금 재생 위치가 화면 가운데 오도록 맞춘다
    requestAnimationFrame(() => {
      const el = scrollRef.current;
      if (el) el.scrollLeft = (pos / duration) * el.scrollWidth - el.clientWidth / 2;
    });
  };

  const total = list.filter((h) => h.on).reduce((a, h) => a + h.sec, 0);
  const over = total > MAX_SEC;
  const [from, to] = range;

  const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
  const pct = (t) => `${clamp01(t / duration) * 100}%`;
  const timeAt = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    return Math.round(clamp01((clientX - r.left) / r.width) * duration);
  };
  const seek = (t) => {
    if (vref.current) vref.current.currentTime = t;
    setPos(t);
  };
  const track = (move, up) => {
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const untrack = (move, up) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  };

  // 타임라인의 빈 곳을 누르거나 끌면 재생 위치가 그곳으로 간다.
  const onTrackDown = (e) => {
    e.preventDefault();
    setSelId(null);
    seek(timeAt(e.clientX));
    const move = (ev) => seek(timeAt(ev.clientX));
    const up = () => untrack(move, up);
    track(move, up);
  };
  // 시작·끝 손잡이를 끌어 새 구간을 정한다. 끄는 동안 영상도 그 지점을 보여준다.
  const grab = (which) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const move = (ev) => {
      const t = timeAt(ev.clientX);
      setRange(([s, en]) => (which === 'from' ? [Math.min(t, en - 1), en] : [s, Math.max(t, s + 1)]));
      seek(t);
    };
    const up = () => untrack(move, up);
    track(move, up);
  };
  // AI 추천 구간을 포함한 모든 구간을 타임라인에서 직접 조정한다: 양 끝 손잡이로 길이, 가운데를 끌어 위치.
  const setClipTime = (id, a, b) => setList((l) => l.map((x) => (x.id === id ? { ...x, from: mmss(a), to: mmss(b), sec: b - a } : x)));
  const dragClip = (h, mode) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const a0 = parseTime(h.from) ?? 0;
    const b0 = parseTime(h.to) ?? 0;
    setSelId(h.id);
    const x0 = e.clientX;
    const t0 = timeAt(x0);
    let moved = false;
    const move = (ev) => {
      const dt = timeAt(ev.clientX) - t0;
      if (Math.abs(ev.clientX - x0) > 3) moved = true;
      if (mode === 'start') {
        const a = Math.min(Math.max(a0 + dt, 0), b0 - 1);
        setClipTime(h.id, a, b0);
        seek(a);
      } else if (mode === 'end') {
        const b = Math.max(Math.min(b0 + dt, duration), a0 + 1);
        setClipTime(h.id, a0, b);
        seek(b);
      } else if (moved) {
        const len = b0 - a0;
        const a = Math.min(Math.max(a0 + dt, 0), Math.max(duration - len, 0));
        setClipTime(h.id, a, a + len);
        seek(a);
      }
    };
    const up = () => {
      untrack(move, up);
      if (mode === 'move' && !moved) seek(t0); // 살짝 눌렀다 뗀 건 그 위치로 이동
    };
    track(move, up);
  };
  // 구간 번호를 누르면: 그 구간 시작으로 이동하고 영상 화면이 보이도록 위로 올린다. (재생 중이면 구간 이어붙이기와 꼬이지 않게 멈춘다)
  const goClip = (h) => {
    vref.current?.pause();
    setSelId(h.id);
    seek(parseTime(h.from) ?? 0);
    playerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  // QR 하나에는 구간 한 개만 담는다: 하나를 고르면 나머지는 후보로만 남는다.
  const pickClip = (id) => {
    setList((l) => l.map((x) => ({ ...x, on: x.id === id })));
    setSelId(id);
  };
  const addClip = () => {
    const [s, en] = range;
    const id = Math.max(0, ...list.map((x) => x.id)) + 1;
    // 직접 추가한 구간은 곧바로 이 QR에 담기는 구간이 된다
    setList((l) => [
      ...l.map((x) => ({ ...x, on: false })),
      { id, t: `직접 추가한 구간 ${l.filter((x) => x.custom).length + 1}`, rec: false, on: true, custom: true, from: mmss(s), to: mmss(en), sec: en - s },
    ]);
    setSelId(id);
  };

  // 목록에서 손잡이를 잡고 위아래로 끌면 순서가 바뀐다. (이 순서대로 미리보기·QR 영상이 이어진다)
  const onRowGrab = (e, id) => {
    e.preventDefault();
    setDragId(id);
    const move = (ev) => {
      const rows = [...(listRef.current?.querySelectorAll('[data-hid]') ?? [])];
      const overId = rows.find((r) => {
        const bb = r.getBoundingClientRect();
        return ev.clientY >= bb.top && ev.clientY <= bb.bottom;
      })?.dataset.hid;
      if (!overId || Number(overId) === id) return;
      const cur = orderRef.current;
      const fi = cur.findIndex((x) => x.id === id);
      const ti = cur.findIndex((x) => x.id === Number(overId));
      if (fi < 0 || ti < 0) return;
      const n = [...cur];
      const [m] = n.splice(fi, 1);
      n.splice(ti, 0, m);
      setList(n);
    };
    const up = () => {
      untrack(move, up);
      setDragId(null);
    };
    track(move, up);
  };

  return (
    <Screen>
      <RHeader title="구간 수정" left="close" right="초기화" onRight={() => { setList(defaultsFor(videoId)); setRange([0, Math.min(30, duration)]); }} />
      <Body>
        {sources.length > 1 && (
          <div>
            <p className="r-small">어느 영상에서 구간을 고를까요?</p>
            <select className="r-field" style={{ ...SELECT_STYLE, width: '100%', marginTop: 6 }} value={videoId} onChange={(e) => switchVideo(e.target.value)} aria-label={`영상 선택 (${recipeNameOf(recipeKey)})`}>
              {sources.map((v) => (
                <option key={v.id} value={v.id}>{v.name}</option>
              ))}
            </select>
          </div>
        )}
        <div ref={playerRef}>
        <PreviewPlayer
          key={videoId}
          list={list}
          video={video}
          vref={vref}
          onPos={setPos}
          onDuration={(d) => {
            setDuration(d);
            setRange(([s, en]) => [Math.min(s, d - 1), Math.min(en, d)]);
          }}
        />
        </div>
        <div className="r-row r-row--between">
          <h2 className="r-h2" style={{ color: over ? 'var(--danger)' : undefined }}>{fmt(total)}</h2>
          <span className="r-small">최대 3분</span>
        </div>
        {over && <div className="r-notice" style={{ color: 'var(--danger)' }}>3분을 넘었어요. 구간을 줄여주세요</div>}

        {/* 영상 편집 타임라인: 구간은 색으로 구분되고, 굵은 테두리 손잡이로 새 구간을 정한다 */}
        <div>
          <div ref={scrollRef} style={{ overflowX: zoom > 1 ? 'auto' : 'visible', padding: '6px 8px' }}>
          <div
            ref={trackRef}
            onPointerDown={onTrackDown}
            style={{ position: 'relative', height: 26, width: `${zoom * 100}%`, borderRadius: 6, background: 'var(--r-line)', touchAction: 'none', cursor: 'pointer' }}
            aria-label="전체 영상 타임라인"
          >
            {list.map((h, i) => {
              const a = parseTime(h.from) ?? 0;
              const b = parseTime(h.to) ?? 0;
              const picked = selId === h.id;
              // 눈에 보이는 손잡이는 가늘게(3px), 잡히는 영역은 넉넉하게(14px)
              const grip = (side) => ({ position: 'absolute', top: 0, bottom: 0, [side]: -7, width: 14, display: 'grid', placeItems: 'center', cursor: 'ew-resize', touchAction: 'none' });
              return (
                <div
                  key={h.id}
                  className={CLIP_COLORS[i % CLIP_COLORS.length]}
                  onPointerDown={dragClip(h, 'move')}
                  style={{ position: 'absolute', top: 3, bottom: 3, left: pct(a), width: `${(clamp01(b / duration) - clamp01(a / duration)) * 100}%`, minWidth: 16, borderRadius: 4, opacity: h.on ? 1 : 0.35, display: 'grid', placeItems: 'center', fontSize: 9, fontWeight: 800, color: 'var(--r-dark)', cursor: 'grab', touchAction: 'none', boxShadow: picked ? '0 0 0 1.5px var(--r-dark)' : undefined, zIndex: picked ? 2 : 1 }}
                  aria-label={`${i + 1}번 구간 ${h.from}–${h.to} · 눌러서 선택, 끌어서 이동`}
                >
                  {i + 1}
                  {picked && ['start', 'end'].map((m) => (
                    <span key={m} onPointerDown={dragClip(h, m)} style={grip(m === 'start' ? 'left' : 'right')} aria-label={m === 'start' ? '구간 시작 조정' : '구간 끝 조정'}>
                      <i style={{ width: 3, height: '70%', borderRadius: 2, background: 'var(--r-dark)' }} />
                    </span>
                  ))}
                </div>
              );
            })}
            {/* 새로 추가할 구간 */}
            <div style={{ position: 'absolute', top: 0, bottom: 0, left: pct(from), width: `${(clamp01(to / duration) - clamp01(from / duration)) * 100}%`, border: '1.5px solid var(--r-dark)', borderRadius: 4, background: 'rgb(59 47 39 / 0.12)', pointerEvents: 'none' }} />
            {[['from', from], ['to', to]].map(([k, t]) => (
              <button
                key={k}
                type="button"
                onPointerDown={grab(k)}
                aria-label={`${k === 'from' ? '시작' : '끝'} ${mmss(t)}`}
                style={{ position: 'absolute', top: -3, bottom: -3, left: pct(t), width: 10, marginLeft: -5, borderRadius: 4, background: 'var(--r-dark)', touchAction: 'none', cursor: 'ew-resize' }}
              />
            ))}
            <i style={{ position: 'absolute', top: -3, bottom: -3, left: pct(pos), width: 2, background: 'var(--danger)', pointerEvents: 'none' }} />
          </div>
          </div>
          <div className="r-row r-row--between" style={{ marginTop: 4 }}>
            <span className="r-small">{mmss(0)}</span>
            <span className="r-row" style={{ gap: 6 }}>
              <button type="button" className="r-chip r-chip--line" onClick={() => changeZoom(Math.max(1, zoom / 2))} disabled={zoom <= 1} aria-label="축소">－</button>
              <span className="r-small">확대 ×{zoom}</span>
              <button type="button" className="r-chip r-chip--line" onClick={() => changeZoom(Math.min(32, zoom * 2))} disabled={zoom >= 32} aria-label="확대">＋</button>
            </span>
            <span className="r-small">{mmss(duration)}</span>
          </div>
        </div>

        <div className="r-row r-row--between">
          <span>
            <b>{mmss(from)} – {mmss(to)}</b> <span className="r-small">({fmt(to - from)})</span>
          </span>
        </div>
        <Btn kind="line" onClick={addClip}>+ 직접 구간 추가</Btn>
        <p className="r-small">QR 하나에는 구간을 한 개만 담아요. 아래 후보 중 동그라미로 하나를 고르세요 · 구간의 양 끝을 끌면 길이가, 가운데를 끌면 위치가 바뀌어요 · 굵은 검은 손잡이로 새 구간을 정하고 “직접 구간 추가”를 누르면 그 구간이 담겨요</p>

        <div ref={listRef} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {list.map((h, i) => (
            <div key={h.id} data-hid={h.id} className="r-hlrow" style={{ opacity: dragId === h.id ? 0.5 : 1, boxShadow: selId === h.id ? 'inset 0 0 0 1.5px var(--r-dark)' : undefined }}>
              <span className="r-drag" onPointerDown={(e) => onRowGrab(e, h.id)} style={{ touchAction: 'none', cursor: dragId ? 'grabbing' : 'grab', display: 'grid', placeItems: 'center' }} aria-label="끌어서 순서 변경">
                <Icon name="drag" />
              </span>
              <div className="r-grow" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                <input type="radio" name="qr-clip" aria-label={`${h.t} 이 QR에 담기`} checked={h.on} onChange={() => pickClip(h.id)} />
                <span className="r-grow" style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
                  <span className="r-row" style={{ gap: 8 }}>
                    <button
                      type="button"
                      className={`r-tag ${CLIP_COLORS[i % CLIP_COLORS.length]}`}
                      onClick={() => goClip(h)}
                      aria-label={`${i + 1}번 구간으로 이동`}
                      title="누르면 이 구간으로 이동"
                      style={{ cursor: 'pointer', flex: 'none' }}
                    >
                      {i + 1}
                    </button>
                    {editId === h.id ? (
                      <input
                        className="r-field"
                        autoFocus
                        value={editText}
                        aria-label="구간 이름"
                        style={{ padding: '4px 10px', flex: 1, minWidth: 0 }}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => setEditText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') saveName(h, i);
                          if (e.key === 'Escape') setEditId(null);
                        }}
                      />
                    ) : (
                      // 이름 글자를 누르면 그 자리에서 바로 고칠 수 있다. 점선 밑줄이 "고칠 수 있음" 표시.
                      <button
                        type="button"
                        onClick={() => { setSelId(h.id); setEditText(h.t); setEditId(h.id); }}
                        title="눌러서 이름 수정"
                        style={{ font: 'inherit', fontWeight: 700, textAlign: 'left', minWidth: 0, borderBottom: '1px dashed var(--r-mute)' }}
                      >
                        {h.t}
                      </button>
                    )}
                  </span>
                  <span className="r-small r-row" style={{ gap: 6 }}>
                    {h.from}–{h.to} · {Math.floor(h.sec / 60)}:{String(h.sec % 60).padStart(2, '0')}
                    {h.rec && <Badge>AI 추천</Badge>}
                  </span>
                </span>
              </div>
              {editId === h.id ? (
                // 이름을 고치는 중에는 오른쪽 "삭제" 자리가 저장·취소로 바뀐다
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, flex: 'none' }}>
                  <button type="button" onClick={() => saveName(h, i)} style={{ padding: '2px 10px', borderRadius: 5, background: 'var(--r-dark)', color: 'var(--on-primary)', fontSize: 11, fontWeight: 700, lineHeight: 1.5 }}>저장</button>
                  <button type="button" className="r-link" onClick={() => setEditId(null)} style={{ fontSize: 11, fontWeight: 400, color: 'var(--r-mute)' }}>취소</button>
                </span>
              ) : (
                <button
                  type="button"
                  className="r-link"
                  style={{ fontSize: 12 }}
                  disabled={list.length <= 1}
                  onClick={() => {
                    // 담긴 구간을 지우면 남은 첫 후보가 대신 담긴다 (항상 한 개)
                    const rest = list.filter((x) => x.id !== h.id);
                    setList(h.on ? rest.map((x, k) => ({ ...x, on: k === 0 })) : rest);
                    setSelId((v) => (v === h.id ? null : v));
                  }}
                >
                  삭제
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="r-small">구간 사이에는 짧은 페이드 전환만 적용돼요. 자막·음악 편집은 유료 ‘RE 편집자 편집’ 옵션이에요.</p>
      </Body>
      <Foot>
        <Btn
          disabled={over || total === 0}
          onClick={() => {
            if (newQr) addQr({ id: qrId, ...newQr, title: newQr.auto ? list.find((h) => h.on)?.t ?? newQr.title : newQr.title }); // 새 QR 은 하이라이트를 저장할 때 만들어진다 (이름을 안 썼으면 구간 이름으로)
            saveQrHighlight(qrId, list);
            saveQrVideo(qrId, videoId);
            leaveQr(qrId);
          }}
        >
          이 구간으로 저장
        </Btn>
      </Foot>
    </Screen>
  );
}

// 체크된 구간을 목록 순서대로 이어서 재생한다. 구간 끝에 닿으면 다음 구간 시작으로 건너뛴다. (영상은 앨범에서 고른 첫 영상)
function PreviewPlayer({ list, video, vref, onPos, onDuration }) {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const clips = list
    .filter((h) => h.on)
    .map((h) => ({ t: h.t, from: parseTime(h.from) ?? 0, to: parseTime(h.to) ?? 0 }));
  const sig = clips.map((c) => `${c.from}-${c.to}`).join(',');

  // 구간을 켜거나 끄거나 순서를 바꾸면 처음부터 다시
  useEffect(() => {
    setIdx(0);
    vref.current?.pause();
  }, [sig]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = (i) => {
    const v = vref.current;
    if (!v || !clips[i]) return;
    setIdx(i);
    v.currentTime = clips[i].from;
    v.play().catch(() => {});
  };
  const toggle = () => {
    const v = vref.current;
    if (!v || !clips.length) return;
    if (!v.paused) { v.pause(); return; }
    const c = clips[idx];
    if (c && v.currentTime >= c.from && v.currentTime < c.to) v.play().catch(() => {}); // 이어서
    else start(idx >= clips.length ? 0 : idx);
  };
  const onTime = () => {
    const v = vref.current;
    if (!v) return;
    onPos(v.currentTime);
    const c = clips[idx];
    if (!c || !playing || v.currentTime < c.to) return;
    if (idx + 1 < clips.length) start(idx + 1);
    else { v.pause(); setIdx(clips.length); } // 끝까지 봤다
  };

  if (!video) {
    return (
      <div className="r-player">
        <Icon name="play" size={40} />
        <div className="r-player__cap"><span>샘플이라 재생할 영상이 없어요</span><span>앨범에서 영상을 고르면 미리 볼 수 있어요</span></div>
      </div>
    );
  }
  const c = clips[Math.min(idx, clips.length - 1)];
  return (
    <div className="r-player" style={{ overflow: 'hidden' }}>
      <video
        ref={vref}
        src={video.url}
        playsInline
        preload="metadata"
        onLoadedMetadata={(e) => onDuration(Math.round(e.currentTarget.duration) || SAMPLE_DURATION)}
        onTimeUpdate={onTime}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onClick={toggle}
        style={{ width: '100%', height: '100%', objectFit: 'contain', borderRadius: 'inherit' }}
      />
      <button
        type="button"
        onClick={toggle}
        disabled={!clips.length}
        aria-label={playing ? '일시정지' : '하이라이트 재생'}
        style={{ position: 'absolute', inset: 0, margin: 'auto', width: 56, height: 56, borderRadius: 28, background: 'rgb(0 0 0 / 0.5)', color: '#fff', display: 'grid', placeItems: 'center', opacity: playing ? 0 : 1, transition: 'opacity .15s' }}
      >
        <Icon name={playing ? 'pause' : 'play'} size={28} />
      </button>
      <div className="r-player__cap">
        <span>{clips.length ? `구간 ${Math.min(idx + 1, clips.length)} / ${clips.length}${c ? ` · ${c.t}` : ''}` : '체크한 구간이 없어요'}</span>
        <span>{c ? `${mmss(c.from)}–${mmss(c.to)}` : ''}</span>
      </div>
    </div>
  );
}

/* ---------- 목소리 QR: 녹음 파일 올리기 + 구간 조정 ---------- */
export function VoiceClipPage() {
  const navigate = useNavigate();
  const { qrId = 1, newQr } = useLocation().state ?? {};
  const { voice, qrVoices, saveQrVoice, addQr, voiceLib, addVoiceLib, removeVoiceLib, bookReturn, setBookReturn, extraQrs } = useRecipe();
  const recipeNameOf = useRecipeName();
  // 이 QR 이 속한 레시피 (새 QR 이면 방금 고른 레시피). 목소리 목록도 이 레시피의 것만 보인다.
  const recipeKey = newQr?.recipe ?? [...QRS, ...extraQrs].find((q) => q.id === qrId)?.recipe ?? 'cur';
  const leaveQr = (id) => {
    if (bookReturn) { const r = bookReturn; setBookReturn(null); navigate('/recipe/book/edit', { replace: true, state: { idx: r.idx, tab: 'QR', placed: id } }); }
    else navigate('/recipe/qr', { state: { sel: id } });
  };
  const saved = qrVoices[qrId];
  const [src, setSrc] = useState(saved ? { name: saved.name, url: saved.url, blobId: saved.blobId } : null);
  const [duration, setDuration] = useState(saved?.duration ?? 0);
  const [range, setRange] = useState(saved ? [saved.from, saved.to] : [0, 0]);
  const [mode, setMode] = useState(saved?.mode ?? 'clip'); // 'clip' 구간만 | 'full' 녹음 전체
  const [pos, setPos] = useState(0);
  const [clipName, setClipName] = useState(saved?.clipName ?? ''); // 구간 이름 (영상 구간처럼 이름을 붙인다). 비우면 녹음 이름을 쓴다
  const aref = useRef(null);
  const trackRef = useRef(null);
  const fileRef = useRef(null);
  const stopAt = useRef(null);
  const [from, to] = range;
  const tooLong = mode === 'clip' && to - from > MAX_SEC;
  const fullTooLong = mode === 'full' && duration > MAX_FULL_SEC; // 전체 목소리는 구간 제한(3분) 대신 더 긴 상한(30분)을 둔다

  const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
  const pct = (t) => `${duration ? clamp01(t / duration) * 100 : 0}%`;
  const timeAt = (clientX) => {
    const r = trackRef.current.getBoundingClientRect();
    return Math.round(clamp01((clientX - r.left) / r.width) * duration);
  };
  const seek = (t) => {
    if (aref.current) aref.current.currentTime = t;
    setPos(t);
  };
  const listen = (move, up) => {
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const unlisten = (move, up) => {
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', up);
    window.removeEventListener('pointercancel', up);
  };
  const onTrackDown = (e) => {
    e.preventDefault();
    seek(timeAt(e.clientX));
    const move = (ev) => seek(timeAt(ev.clientX));
    const up = () => unlisten(move, up);
    listen(move, up);
  };
  const grab = (which) => (e) => {
    e.preventDefault();
    e.stopPropagation();
    const move = (ev) => {
      const t = timeAt(ev.clientX);
      setRange(([s2, e2]) => (which === 'from' ? [Math.min(t, e2 - 1), e2] : [s2, Math.max(t, s2 + 1)]));
      seek(t);
    };
    const up = () => unlisten(move, up);
    listen(move, up);
  };

  // 오디오 길이(초)를 읽는다. 읽지 못하면 0.
  const readDuration = (url) =>
    new Promise((resolve) => {
      const a = new Audio();
      a.preload = 'metadata';
      a.onloadedmetadata = () => resolve(Number.isFinite(a.duration) ? Math.floor(a.duration) : 0);
      a.onerror = () => resolve(0);
      a.src = url;
    });
  const choose = (item) => {
    setSrc({ name: item.name, url: item.url, blobId: item.blobId });
    setDuration(item.duration || 0);
    setRange(item.duration ? [0, Math.min(item.duration, MAX_SEC)] : [0, 0]);
    setMode('clip');
    setClipName('');
    setPos(0);
  };
  const onFile = async (e) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    let last = null;
    for (const f of files) {
      const tmp = URL.createObjectURL(f);
      const duration = await readDuration(tmp);
      URL.revokeObjectURL(tmp);
      last = addVoiceLib({ name: f.name, blob: f, duration, source: '올린 파일', recipe: recipeKey }); // 파일은 브라우저에 저장되고, 화면에 쓸 항목이 돌아온다
    }
    if (last) choose(last); // 방금 올린 것을 바로 고른다. X 를 누르면 목록에서 다시 고를 수 있다.
  };
  // ---- 앱에서 바로 녹음 ----
  const [recSec, setRecSec] = useState(null); // null 이면 녹음 중이 아님
  const [recErr, setRecErr] = useState('');
  const mrRef = useRef(null);
  const streamRef = useRef(null);
  const chunksRef = useRef([]);
  const ctxRef = useRef(null);
  const analyserRef = useRef(null);
  const timerRef = useRef(null);
  const secRef = useRef(0);
  const cleanupRec = () => {
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    analyserRef.current = null;
    mrRef.current = null;
  };
  useEffect(() => cleanupRec, []); // eslint-disable-line react-hooks/exhaustive-deps
  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mr = new MediaRecorder(stream);
      chunksRef.current = [];
      mr.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      mr.start();
      mrRef.current = mr;
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const an = ctx.createAnalyser();
      an.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(an);
      ctxRef.current = ctx;
      analyserRef.current = an;
      secRef.current = 0;
      setRecSec(0);
      setRecErr('');
      timerRef.current = setInterval(() => {
        secRef.current += 1;
        setRecSec(secRef.current);
      }, 1000);
    } catch {
      setRecErr('마이크를 쓸 수 없어요. 주소창의 마이크 권한을 허용한 뒤 다시 눌러주세요.');
    }
  };
  const stopRec = async (save) => {
    const mr = mrRef.current;
    if (!mr) return;
    const sec = secRef.current;
    const blob = await new Promise((resolve) => {
      mr.onstop = () => resolve(new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' }));
      mr.stop();
    });
    cleanupRec();
    setRecSec(null);
    if (!save || !sec) return;
    const wav = await blobToWav(blob); // 실패하면 원본 그대로 쓴다
    const n = voiceLib.filter((x) => x.source === '앱에서 녹음' && (x.recipe ?? 'cur') === recipeKey).length + 1;
    const item = addVoiceLib({ name: `새 녹음 ${n}`, blob: wav?.blob ?? blob, duration: wav?.duration ?? sec, source: '앱에서 녹음', recipe: recipeKey });
    choose(item); // 녹음을 마치면 바로 구간을 고르는 화면으로
  };
  // 목록: 말로 설명하기로 녹음한 것 + 올린 파일들
  const library = [
    ...(voice && recipeKey === 'cur' ? [{ id: 'recorded', name: '말로 설명하기 녹음', url: voice.url, blobId: voice.blobId, duration: voice.sec, source: '앱에서 녹음' }] : []),
    ...voiceLib.filter((x) => (x.recipe ?? 'cur') === recipeKey), // 다른 레시피에서 올린 녹음은 보이지 않는다
  ];
  const onMeta = (e) => {
    const a = e.currentTarget;
    // 브라우저로 녹음한 파일은 길이를 모르는 경우(Infinity)가 있어 녹음 시간을 대신 쓴다
    const d = Number.isFinite(a.duration) && a.duration > 0 ? Math.floor(a.duration) : duration;
    if (!d) return;
    setDuration(d);
    setRange(([s2, e2]) => (e2 > 0 ? [Math.min(s2, d - 1), Math.min(e2, d)] : [0, Math.min(d, MAX_SEC)]));
  };
  const listenRange = () => {
    const a = aref.current;
    if (!a) return;
    a.currentTime = from;
    stopAt.current = to;
    a.play().catch(() => {});
  };

  return (
    <Screen>
      <RHeader
        title="구간 수정"
        left="close"
        // 목소리를 고른 상태면 한 단계만 돌아가 목소리 올리기 화면으로, 거기서 한 번 더 누르면 이전 화면으로 간다 (저장한 QR 도 같다)
        onLeft={() => {
          if (src) {
            setSrc(null);
            setRange([0, 0]);
            setDuration(0);
            setPos(0);
          } else {
            navigate(-1);
          }
        }}
      />
      <Body>
        {!src ? (
          <>
            <div>
              <h2 className="r-h1" style={{ marginBottom: 8 }}>QR에 담을 목소리를 골라주세요</h2>
              <p className="r-lead">올려 둔 녹음에서 고르거나 새로 올리세요. 고른 뒤 필요한 부분만 담을 수 있어요</p>
            </div>
            <input ref={fileRef} type="file" accept="audio/*" multiple hidden onChange={onFile} />

            <section>
              <h3 className="r-h3">‘{recipeNameOf(recipeKey)}’ 레시피의 녹음 <span className="r-small">{library.length}개</span></h3>
              {library.length ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                  {library.map((item) => (
                    <div key={item.id} className="r-hlrow">
                      <button type="button" className="r-grow" style={{ display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', minWidth: 0 }} onClick={() => choose(item)}>
                        <span className="r-icontile"><Icon name="mic" /></span>
                        <span className="r-grow" style={{ minWidth: 0 }}>
                          <b style={{ overflowWrap: 'anywhere' }}>{item.name}</b>
                          <br />
                          <span className="r-small">{item.duration ? fmt(item.duration) : '길이 확인 중'} · {item.source}</span>
                        </span>
                      </button>
                      {item.id !== 'recorded' && (
                        <button type="button" className="r-link" style={{ fontSize: 12, flex: 'none', color: 'var(--r-mute)', fontWeight: 400 }} onClick={() => removeVoiceLib(item.id)}>삭제</button>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="r-small" style={{ marginTop: 8 }}>아직 올린 녹음이 없어요. 아래에서 녹음 파일을 올리거나, “말로 설명하기”로 녹음해 보세요.</p>
              )}
            </section>

            {recSec === null ? (
              <>
                <Btn onClick={startRec}>🎙 앱에서 바로 녹음하기</Btn>
                <Btn kind="line" onClick={() => fileRef.current?.click()}>+ 녹음 파일 올리기</Btn>
                {recErr && <div className="r-notice" style={{ color: 'var(--danger)' }}>{recErr}</div>}
              </>
            ) : (
              <div className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div className="r-row r-row--between">
                  <b>녹음 중</b>
                  <b>{mmss(recSec)}</b>
                </div>
                <LiveWave analyserRef={analyserRef} active n={36} tall={44} />
                <div className="r-foot__row">
                  <Btn kind="ghost" onClick={() => stopRec(false)}>취소</Btn>
                  <Btn onClick={() => stopRec(true)}>녹음 끝내기</Btn>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <div className="r-card r-card--cream">
              <p className="r-small">올린 목소리 · {src.name}</p>
              <input
                className="r-field r-field--faint"
                maxLength={30}
                placeholder="구간 이름 (선택) 예) 할머니 비법 한마디"
                value={clipName}
                onChange={(e) => setClipName(e.target.value)}
                aria-label="구간 이름"
                style={{ padding: '4px 10px', fontWeight: 700, marginTop: 6 }}
              />
              <audio
                ref={aref}
                src={src.url}
                controls
                preload="metadata"
                style={{ width: '100%', marginTop: 8 }}
                onLoadedMetadata={onMeta}
                onTimeUpdate={(e) => {
                  const t = e.currentTarget.currentTime;
                  setPos(t);
                  if (stopAt.current != null && t >= stopAt.current) {
                    e.currentTarget.pause();
                    stopAt.current = null;
                  }
                }}
              />
              <button type="button" className="r-link" style={{ marginTop: 6 }} onClick={() => { setSrc(null); setRange([0, 0]); setDuration(0); }}>다른 파일로 바꾸기</button>
            </div>

            <div>
              <p className="r-small">담는 방식 · 둘 중 하나</p>
              <div className="r-chips" style={{ marginTop: 6 }} role="radiogroup" aria-label="담는 방식">
                {[['clip', '구간만'], ['full', '전체 목소리']].map(([k, l]) => (
                  <button key={k} type="button" role="radio" aria-checked={mode === k} className={`r-chip ${mode === k ? 'is-on' : ''}`} onClick={() => setMode(k)}>{l}</button>
                ))}
              </div>
            </div>

            {mode === 'full' ? (
              <>
                <p className="r-lead">녹음 전체{duration ? `(${fmt(duration)})` : ''}가 QR에 담겨요. 최대 30분까지예요.</p>
                {fullTooLong && <div className="r-notice" style={{ color: 'var(--danger)' }}>녹음이 30분을 넘어요. “구간만”으로 필요한 부분을 고르거나, 파일을 나눠서 올려주세요</div>}
              </>
            ) : (
              <>
            <div className="r-row r-row--between">
              <h2 className="r-h2" style={{ color: tooLong ? 'var(--danger)' : undefined }}>{fmt(Math.max(to - from, 0))}</h2>
              <span className="r-small">최대 3분</span>
            </div>
            {tooLong && <div className="r-notice" style={{ color: 'var(--danger)' }}>3분을 넘었어요. 구간을 줄여주세요</div>}

            {duration > 0 ? (
              <div>
                <div style={{ padding: '6px 8px' }}>
                  <div
                    ref={trackRef}
                    onPointerDown={onTrackDown}
                    style={{ position: 'relative', height: 26, borderRadius: 6, background: 'var(--r-line)', touchAction: 'none', cursor: 'pointer' }}
                    aria-label="목소리 타임라인"
                  >
                    <div className="sc-cook" style={{ position: 'absolute', top: 3, bottom: 3, left: pct(from), width: `${(clamp01(to / duration) - clamp01(from / duration)) * 100}%`, borderRadius: 4 }} />
                    <div style={{ position: 'absolute', top: 0, bottom: 0, left: pct(from), width: `${(clamp01(to / duration) - clamp01(from / duration)) * 100}%`, border: '1.5px solid var(--r-dark)', borderRadius: 4, pointerEvents: 'none' }} />
                    {[['from', from], ['to', to]].map(([k, t]) => (
                      <button
                        key={k}
                        type="button"
                        onPointerDown={grab(k)}
                        aria-label={`${k === 'from' ? '시작' : '끝'} ${mmss(t)}`}
                        style={{ position: 'absolute', top: -3, bottom: -3, left: pct(t), width: 10, marginLeft: -5, borderRadius: 4, background: 'var(--r-dark)', touchAction: 'none', cursor: 'ew-resize' }}
                      />
                    ))}
                    <i style={{ position: 'absolute', top: -3, bottom: -3, left: pct(pos), width: 2, background: 'var(--danger)', pointerEvents: 'none' }} />
                  </div>
                </div>
                <div className="r-row r-row--between">
                  <span className="r-small">{mmss(0)}</span>
                  <span className="r-small">{mmss(duration)}</span>
                </div>
                <div className="r-row r-row--between" style={{ marginTop: 8 }}>
                  <span><b>{mmss(from)} – {mmss(to)}</b></span>
                  <Btn kind="line" small onClick={listenRange}>이 구간 듣기</Btn>
                </div>
                <p className="r-small" style={{ marginTop: 8 }}>굵은 손잡이를 끌어 QR에 담을 구간을 정해요 · 빈 곳을 누르면 그 위치로 이동해요</p>
              </div>
            ) : (
              <p className="r-small">길이를 읽는 중이에요…</p>
            )}
              </>
            )}
          </>
        )}
      </Body>
      {/* 녹음을 고르기 전에는 저장할 것이 없으니 하단 버튼도 두지 않는다 */}
      {src && (
        <Foot>
          <Btn
            disabled={!src || (mode === 'full' ? !duration || fullTooLong : !(to > from) || tooLong)}
            onClick={() => {
              if (newQr) addQr({ id: qrId, ...newQr, title: newQr.auto ? clipName.trim() || src.name : newQr.title }); // 새 QR 은 목소리를 저장할 때 만들어진다 (이름을 안 썼으면 구간 이름으로)
              saveQrVoice(qrId, { name: src.name, clipName: clipName.trim(), url: src.url, blobId: src.blobId, from, to, duration, mode });
              leaveQr(qrId);
            }}
          >
            이 구간으로 저장
          </Btn>
        </Foot>
      )}
    </Screen>
  );
}

/* ---------- R-15 ---------- */
// 분류(국·찌개, 밥·반찬 …)별로 레시피를 모아 두고, 그중 책에 넣을 레시피를 골라 책을 만든다. (몇 개를 모아야 한다는 기준은 없다)
const bookDraftDate = new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' });

function SavedBooks({ books, onResume, onDelete }) {
  const recipeNameOf = useRecipeName();
  const coverLibrary = useBookData()().photoLibrary;
  return (
    <section className="r-card r-recipe-drafts">
      <h3 className="r-h3">만들던 책 <span className="r-small">{books.length}권</span></h3>
      <ul className="r-list">
        {books.map((draft) => {
          const { book, bookPick } = draft;
          const keys = book.spreads?.length ? [...new Set(book.spreads.map((spread) => spread.recipe).filter(Boolean))] : bookPick;
          const first = keys[0] ? recipeNameOf(keys[0]) : '';
          const contents = keys.length > 1 ? `${first} 외 ${keys.length - 1}개` : first;
          const stage = book.spreads?.length ? `${book.size} · ${book.spreads.length * 2}쪽` : '책 사양 선택 중';
          return (
            <li key={draft.id} style={{ display: 'grid', gap: 4 }}>
              <button type="button" className="r-recipe-drafts__book" onClick={() => onResume(draft)}>
                <span className="r-recipe-cover-tile" aria-hidden="true"><RecipeBookCover book={book} library={coverLibrary} compact /></span>
                <span className="r-recipe-drafts__summary">
                  <b>{book.title.trim() || RECIPE_BOOK_TITLE}</b>
                  <span className="r-small">{[contents, stage].filter(Boolean).join(' · ')}</span>
                  {draft.updatedAt > 0 && <time className="r-small" dateTime={new Date(draft.updatedAt).toISOString()}>{bookDraftDate.format(draft.updatedAt)} 편집</time>}
                </span>
                <span className="r-small r-recipe-drafts__resume">이어서 보기 <Icon name="chevron" size={16} /></span>
              </button>
              <button type="button" className="r-link" style={{ fontSize: 12, color: 'var(--r-mute)', fontWeight: 400, justifySelf: 'end', width: 'auto', textAlign: 'right', paddingBlock: 6 }}
                onClick={() => { if (window.confirm(`'${book.title.trim() || RECIPE_BOOK_TITLE}' 책을 삭제할까요?\n레시피와 영상은 그대로 남고, 이 책의 구성과 편집 내용만 지워져요.`)) onDelete(draft.id); }}>
                이 책 삭제
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function RecipeListPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const choosing = params.get('pick') === '1';
  const { bookPick, setBookPick, savedBooks, makeNewBook, resumeBook, deleteBook } = useRecipe();
  const registered = useRegisteredRecipes();
  const mine = registered.flatMap((group) => group.items.filter((recipe) => recipe.cur));
  // 예시 레시피도 구분 없이 전부 내가 작성한 레시피로 보여 주고, 밥·국 같은 분류는 그대로 나눈다
  const groups = registered;
  // 작성 중인 내 레시피는 아직 책에 넣을 수 없다
  const selectable = (r) => r.st === 'done' || r.st === 'check';
  const all = groups.flatMap((g) => g.items);
  const picked = bookPick.filter((k) => all.some((r) => r.key === k && selectable(r)));
  const toggle = (key) => setBookPick((l) => (l.includes(key) ? l.filter((k) => k !== key) : [...l, key]));
  const toggleGroup = (g) => {
    const keys = g.items.filter(selectable).map((r) => r.key);
    const allOn = keys.every((k) => picked.includes(k));
    setBookPick((l) => (allOn ? l.filter((k) => !keys.includes(k)) : [...new Set([...l, ...keys])]));
  };
  const open = (r) => navigate(r.cur && r.st === 'writing' ? '/recipe/new' : `/recipe/list/${r.key}`, { state: { choosing } });
  const openBook = (draft) => {
    resumeBook(draft.id);
    navigate(draft.book.spreads?.length ? '/recipe/book/preview' : '/recipe/book/spec');
  };

  return (
    <Screen>
      <RHeader title={choosing ? '책에 넣을 레시피 선택' : '내 레시피'} onLeft={() => navigate(choosing ? '/recipe/list' : '/product/recipe-book', { replace: true })} />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 6 }}>{choosing ? '어떤 레시피를 책에 담을까요?' : '우리 집 레시피 모음'}</h2>
          <p className="r-lead">{choosing ? '한 권에 담을 레시피를 하나 이상 골라 주세요.' : '모아 둔 레시피를 살펴보고, 원할 때 책으로 만들 수 있어요.'}</p>
        </div>
        {!choosing && mine.length > 0 && <section className="r-card r-recipe-drafts">
          <button type="button" className="r-recipe-drafts__book" onClick={() => navigate(mine[0].st === 'writing' ? '/recipe/new' : '/recipe/result')}>
            <span className="r-recipe-drafts__summary">
              <span className="r-h3">임시저장된 레시피 {mine.length}개</span>
              <span className="r-small">작성 내용은 이 브라우저에 자동 저장돼요.</span>
            </span>
            <span className="r-small r-recipe-drafts__resume">이어서 하기 <Icon name="chevron" size={16} /></span>
          </button>
        </section>}
        {!choosing && savedBooks.length > 0 && <SavedBooks books={savedBooks} onResume={openBook} onDelete={deleteBook} />}
        {!choosing && !groups.length && <div className="r-card">
          <h3 className="r-h3">내가 작성한 레시피</h3>
          <p className="r-small">아직 작성한 레시피가 없어요.</p>
        </div>}
        {choosing && <div className="r-row r-row--between">
          <span className="r-small">전체 {all.length}개 · 책에 넣을 것 <b>{picked.length}개</b></span>
          <button type="button" className="r-link" onClick={() => setBookPick(picked.length ? [] : all.filter(selectable).map((r) => r.key))}>{picked.length ? '모두 해제' : '모두 선택'}</button>
        </div>}
        {groups.length > 0 && <h2 className="r-h2">내가 작성한 레시피</h2>}
        {groups.map((g) => {
          const keys = g.items.filter(selectable).map((r) => r.key);
          const allOn = keys.length > 0 && keys.every((k) => picked.includes(k));
          return (
            <section key={g.name}>
              <div className="r-row r-row--between" style={{ marginBottom: 8 }}>
                <h3 className="r-h3">{g.name} <span className="r-small">{g.items.length}</span></h3>
                {choosing && keys.length > 0 && <button type="button" className="r-link" style={{ fontSize: 12 }} onClick={() => toggleGroup(g)}>{allOn ? '이 분류 해제' : '이 분류 모두 선택'}</button>}
              </div>
              {g.items.map((r) => {
                const [label, tone] = STATUS[r.st];
                const can = selectable(r);
                const on = picked.includes(r.key);
                return (
                  <div key={r.key} className="r-recipe">
                    {choosing && <button
                      type="button"
                      role="checkbox"
                      aria-checked={on}
                      aria-label={`${r.name} 책에 넣기`}
                      disabled={!can}
                      onClick={() => toggle(r.key)}
                      style={{ flex: 'none', width: 24, height: 24, borderRadius: 7, border: `2px solid ${can ? 'var(--r-dark)' : 'var(--r-line)'}`, background: on ? 'var(--r-dark)' : 'transparent', color: '#fff', display: 'grid', placeItems: 'center', opacity: can ? 1 : 0.5 }}
                    >{on && <Icon name="check" size={14} />}</button>}
                    <button type="button" className="r-row r-grow" style={{ gap: 12, textAlign: 'left', minWidth: 0 }} onClick={() => open(r)}>
                      <span className="r-thumb" style={{ width: 44, height: 44, background: 'var(--r-cream)', color: 'var(--r-mute)', flex: 'none' }}><Icon name="image" /></span>
                      <span className="r-grow" style={{ minWidth: 0 }}><b>{r.name}</b><br /><span className="r-small">{`나 · ${r.how}`}</span>{choosing && !can && <><br /><span className="r-small">작성을 마치면 책에 넣을 수 있어요</span></>}</span>
                      <Badge tone={tone}>{label}</Badge>
                    </button>
                  </div>
                );
              })}
            </section>
          );
        })}
        {groups.length === 0 && <p className="r-lead">아직 등록한 레시피가 없어요. 아래에서 레시피를 추가해 보세요.</p>}
      </Body>
      <Foot>
        <div className="r-foot__row">
          {choosing ? <>
            <Btn kind="ghost" onClick={() => navigate('/recipe/list', { replace: true })}>목록 보기</Btn>
            <Btn disabled={!picked.length} onClick={() => { setBookPick(picked); navigate('/recipe/book/spec'); }}>선택한 {picked.length}개로 계속</Btn>
          </> : <>
            <Btn kind="ghost" onClick={() => navigate('/recipe/new')}>레시피 추가</Btn>
            <Btn disabled={!all.some(selectable)} onClick={() => { makeNewBook(); navigate('/recipe/list?pick=1'); }}>{savedBooks.length ? '새 책 만들기' : '책 만들기'}</Btn>
          </>}
        </div>
      </Foot>
    </Screen>
  );
}

export function RecipeReadPage() {
  const navigate = useNavigate();
  const { recipeKey } = useParams();
  const { state } = useLocation();
  const recipe = useRegisteredRecipes().flatMap((group) => group.items).find((item) => item.key === recipeKey);
  const dataOf = useBookData();
  const { deleteRecipe } = useRecipe();
  const back = () => navigate(state?.choosing ? '/recipe/list?pick=1' : '/recipe/list', { replace: true });
  const data = recipe && dataOf(recipe.key);

  return (
    <Screen>
      <RHeader title="레시피 보기" onLeft={back} />
      <Body>
        {data ? <>
          <div><h2 className="r-h1">{data.title}</h2><p className="r-small">{data.meta}</p></div>
          <section className="r-card">
            <h3 className="r-h3">재료</h3>
            <ul className="r-list">{data.ingredients.map((item, index) => <li key={index}><span>{item.name}</span><b>{item.amount}</b></li>)}</ul>
            {!data.ingredients.length && <p className="r-small">등록된 재료가 없어요.</p>}
          </section>
          <section>
            <h3 className="r-h3">조리 순서</h3>
            <ol className="r-order">{data.steps.map((step, index) => <li key={index}><span className="r-num">{index + 1}</span><span>{step}</span></li>)}</ol>
            {!data.steps.length && <p className="r-small">등록된 조리 순서가 없어요.</p>}
          </section>
        </> : <p className="r-lead">레시피를 찾을 수 없어요.</p>}
      </Body>
      {recipe && (
        <Foot>
          <Btn onClick={() => navigate(recipe.cur ? '/recipe/result' : `/recipe/list/${recipe.key}/edit`)}>레시피 수정</Btn>
          <Btn kind="line" onClick={() => {
            if (!window.confirm(`'${data?.title ?? recipe.name}' 레시피를 삭제할까요?\n${recipe.cur ? '올린 영상·메모·녹음과 정리한 내용이 모두 지워져요. ' : ''}이 레시피가 들어간 책에서도 빠져요.`)) return;
            deleteRecipe(recipe.key);
            if (!recipe.cur) back();
          }}>레시피 삭제</Btn>
        </Foot>
      )}
    </Screen>
  );
}
