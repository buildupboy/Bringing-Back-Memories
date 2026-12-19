// R-04 AI 정리 중 · R-05 AI 정리 결과 · R-17 담긴 자료 · R-06 계량 확인 시트 · R-19 자료 충돌 시트
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { mergeSources } from '../../api/recipe.api.js';
import { useQueryClient } from '@tanstack/react-query';
import { completeMeasureCheck, recordKeys } from '../../api/records.api.js'; // 내 기록 · My 파트: 계량 확인 끝 → 주문 추적
import { readAllVideos } from './videoRead.js';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import { readMemoPhotos } from './memoRead.js';
import { useRecipe } from './RecipeContext.jsx';
import { INGREDIENTS, PROCESS_STEPS, SOURCES, STEPS, UNITS } from './mock.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

/* ---------- R-04 ---------- */
// AI 가 합친 결과에 손글씨 메모의 재료·양이 빠지거나 영상의 추정 양에 밀렸으면 메모 내용으로 바로잡는다.
// 메모에 적힌 양은 가족이 직접 쓴 기록이라 영상에서 짐작한 양보다 우선한다. 합친 결과에 없는 메모 재료는 덧붙인다.
const sameName = (a, b) => Boolean(a && b) && (a === b || a.includes(b) || b.includes(a));
export function withMemo(merged, memo) {
  const list = merged.ingredients.map((x) => ({ ...x, from: [...(x.from ?? [])] }));
  for (const mi of memo.ingredients ?? []) {
    const name = String(mi.name || mi.raw || '').trim();
    const amount = String(mi.written || mi.estimate || '').trim();
    if (!name) continue;
    const hit = list.find((x) => sameName(x.name, name));
    if (hit) {
      if (amount) hit.amount = amount;
      if (!hit.from.includes('메모')) hit.from.push('메모');
    } else {
      list.push({ id: '', name, amount, from: ['메모'] });
    }
  }
  // 조리 순서는 AI 가 문장을 다듬어 합치므로 덧붙이면 겹친다. 합친 결과에 순서가 하나도 없을 때만 메모 순서를 쓴다.
  const steps = merged.steps.length ? merged.steps : (memo.steps ?? []).filter(Boolean).map((t) => ({ t, at: '', from: ['메모'] }));
  return { ...merged, servings: merged.servings || memo.servings || '', ingredients: list, steps };
}

export function ProcessingPage() {
  const navigate = useNavigate();
  const {
    recipeTitle, aiBacked, sources, writtenText, voice, applyMerged, memoReading, memoReadingValid,
    pickedVideos, realVideo, videoReading, videoReadingValid, setVideoReading,
    memoPhotos, memoFix, memoSig, setMemoReading,
  } = useRecipe();
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(''); // "영상 2/3 · 장면을 고르는 중" 같은 실제 진행 상황
  const [err, setErr] = useState('');
  // 서버 AI 가 자료를 읽고 합친다.
  //   - 앨범에서 고른 영상: 장면 사진 + 말소리를 AI 가 읽는다 (처음 한 번만, 결과는 저장해 둔다)
  //   - 손글씨 메모: 비교 화면에서 읽어 둔 내용
  //   - 녹음: 받아 쓴 말 / 직접 쓴 글
  //   - 글만 쓴 경우는 쓰기를 끝낼 때 이미 정리해 두었으니 다시 부르지 않는다
  // 합치기가 실패하면 있던 결과를 그대로 보여준다.
  const hasMock = sources.video && !realVideo; // 샘플 영상일 때만 샘플 결과를 쓴다
  const memoUnread = sources.memo && memoPhotos.length > 0 && !memoReadingValid; // 함께 모으기 등으로 담아 아직 읽지 않은 메모
  const memoRead = sources.memo && memoReadingValid ? memoReading : null;
  const spoken = sources.voice ? (voice?.transcript ?? '').trim() : '';
  const written = sources.write ? writtenText : null;
  const needMerge = Boolean(spoken) || Boolean(memoRead) || memoUnread || realVideo || (hasMock && Boolean(written));
  const [merged, setMerged] = useState(!needMerge);
  const started = useRef(false);
  const skipMemo = useRef(false); // 읽기에 실패했을 때 메모 없이 계속하기로 했는지
  const [memoFailed, setMemoFailed] = useState(false);

  const run = async () => {
    setErr('');
    let vr = realVideo && videoReadingValid ? videoReading : null;
    if (realVideo && !vr) {
      const agg = await readAllVideos(pickedVideos.map((v) => ({ id: v.id, name: v.name, url: v.url })), setProgress);
      if (!agg) {
        setProgress('');
        setErr('영상을 읽지 못했어요. 영상 형식이 브라우저에서 열리지 않거나 서버에 연결되지 않았어요.');
        return;
      }
      setVideoReading(agg);
      vr = agg;
    }
    // 담기만 하고 비교 화면을 거치지 않은 메모는 여기서 읽는다
    let mr = memoRead;
    if (memoUnread && !skipMemo.current) {
      setProgress('손글씨 메모를 읽는 중');
      const { agg, lastErr, allFailed } = await readMemoPhotos(memoPhotos, memoFix, memoSig);
      if (allFailed) {
        // 조용히 넘어가면 메모의 양이 빠진 채 정리돼서 이유를 알 수 없다. 이유를 보여 주고 다시 시도하거나 메모 없이 계속하게 한다.
        setProgress('');
        setErr(`손글씨 메모를 읽지 못했어요.${lastErr?.message ? ` (${lastErr.message})` : ''} 다시 시도하거나, 메모 없이 계속할 수 있어요.`);
        setMemoFailed(true);
        return;
      }
      setMemoFailed(false);
      setMemoReading(agg);
      mr = agg;
    }
    if (needMerge) {
      setProgress('읽은 내용을 하나로 합치는 중');
      // 합칠 때 영상에서 읽은 재료 중 "확인 필요"인 것은 id 를 달아 계량 확인 항목과 이어 준다
      const fromVideo = vr && {
        ingredients: vr.ingredients.map((x, i) => ({ id: x.check ? `video-${i}` : '', name: x.name, amount: x.written || x.estimate || '', src: '영상' })),
        steps: vr.steps.map((x) => ({ t: x.t, at: x.at })),
      };
      try {
        const m = await mergeSources({
          extracted: fromVideo ?? (hasMock ? { ingredients: INGREDIENTS.filter((x) => String(x.src).includes('영상')), steps: STEPS } : { ingredients: [], steps: [] }),
          memo: mr ? { servings: mr.servings, ingredients: mr.ingredients, steps: mr.steps, tip: mr.tip } : undefined,
          written: written ?? undefined,
          spoken: spoken || undefined,
        });
        applyMerged(mr ? withMemo(m, mr) : m);
      } catch {
        if (fromVideo) {
          // 합치기만 실패했으면 영상에서 읽은 그대로 보여준다
          const base = {
            servings: vr.servings,
            ingredients: fromVideo.ingredients.map((x) => ({ ...x, from: ['영상'] })),
            steps: fromVideo.steps.map((x) => ({ ...x, from: ['영상'] })),
          };
          applyMerged(mr ? withMemo(base, mr) : base);
        } else if (mr) {
          applyMerged(withMemo({ servings: '', ingredients: [], steps: [] }, mr)); // 합치기가 실패해도 메모에서 읽은 내용은 넣는다
        } else if (!hasMock && !written) {
          applyMerged({ servings: '', ingredients: [], steps: [] }); // 샘플 재료가 남지 않게 비운다
        }
      }
    }
    setProgress('');
    setMerged(true);
  };
  useEffect(() => {
    if (!needMerge || started.current) return;
    started.current = true;
    run();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // 글만 쓴 레시피는 말소리가 없으니 "음성을 글로 옮기기" 단계가 없다
  const STEPS_SHOWN = aiBacked ? PROCESS_STEPS : PROCESS_STEPS.slice(1);

  useEffect(() => {
    if (step >= STEPS_SHOWN.length) {
      if (!merged) return; // AI 가 읽고 합치는 중이면 끝날 때까지 기다린다
      const t = setTimeout(() => navigate('/recipe/result', { replace: true }), 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setStep((s) => s + 1), 1100);
    return () => clearTimeout(t);
  }, [step, navigate, STEPS_SHOWN.length, merged]);

  return (
    <Screen>
      <RHeader title="AI 정리" left={null} />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>{`RE가 ${recipeTitle} 레시피를\n정리하고 있어요`}</h2>
          <p className="r-lead">{progress || (realVideo ? '영상 길이에 따라 몇 분 걸려요' : aiBacked ? '16분 25초 분량 · 약 2분 남음' : '쓰신 글을 정리하고 있어요 · 약 1분 남음')}</p>
        </div>
        <ol className="r-steps" aria-live="polite">
          {STEPS_SHOWN.map((s, i) => (
            <li key={s} className={i < step ? 'is-done' : i === step ? 'is-on' : ''}>
              <i>{i < step ? <Icon name="check" size={14} /> : i + 1}</i>
              {s}
            </li>
          ))}
        </ol>
        {err && (
          <div className="r-notice">
            <Icon name="warn" size={18} />
            <span className="r-grow">{err}</span>
            <Btn small kind="line" onClick={() => { started.current = true; run(); }}>다시 시도</Btn>
            {memoFailed && <Btn small kind="ghost" onClick={() => { skipMemo.current = true; setMemoFailed(false); run(); }}>메모 없이 계속</Btn>}
          </div>
        )}
        <div className="r-card r-card--cream r-lead">
          {aiBacked
            ? '“한 바퀴”, “자작하게” 같은 표현은 AI가 숫자로 바꾸되, 원래 말투도 함께 저장해 둬요.'
            : '쓰신 재료와 조리 순서를 카드로 나눠 정리해요. 양이 빠진 재료는 결과에서 직접 적을 수 있어요.'}
        </div>
      </Body>
      <Foot>
        <Btn kind="ghost" onClick={() => navigate('/recipe/list')}>알림 받고 나가기</Btn>
      </Foot>
    </Screen>
  );
}

/* ---------- R-05 · R-17 ---------- */
export function ResultPage() {
  const navigate = useNavigate();
  const { measures, pending, ingredients, steps, pickedVideos, gapDone, recipeTitle, sources, aiBacked, mockBacked, realVideo, videoReading, videoReadingValid, servings, videoCount, voice, memoPhotos } = useRecipe();
  const [sheetAt, setSheetAt] = useState(null); // 열려 있는 계량 id
  // 내 기록 「계량 확인」에서 들어오면(?measure=1) 확인할 계량 시트를 바로 연다 — 내 기록 · My 파트 연결
  const [searchParams] = useSearchParams();
  const openMeasure = searchParams.get('measure') === '1';
  // 내 기록의 주문에서 왔으면(?projectId=) 다 승인한 뒤 책 만들기로 넘어가지 않고 그 주문 추적으로 돌아간다
  const recordsProjectId = openMeasure ? searchParams.get('projectId') : null;
  const [finishing, setFinishing] = useState(false);
  const [finishError, setFinishError] = useState(null);
  const queryClient = useQueryClient();
  const finishMeasureCheck = async () => {
    setFinishing(true);
    setFinishError(null);
    try {
      const project = await completeMeasureCheck(recordsProjectId);
      // 주문 추적 · 진행 중 목록이 예전(1분 캐시) 화면을 보여주지 않게 바로 바꾼다
      queryClient.setQueryData(recordKeys.project(recordsProjectId), project);
      queryClient.invalidateQueries({ queryKey: recordKeys.all });
      navigate(`/records/${recordsProjectId}`, { replace: true });
    } catch (e) {
      setFinishError(e.message ?? '내 기록에 반영하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
      setFinishing(false);
    }
  };
  const firstPendingId = pending[0]?.id ?? null;
  useEffect(() => {
    if (openMeasure && firstPendingId) setSheetAt((cur) => cur ?? firstPendingId);
  }, [openMeasure, firstPendingId]);
  const [srcOpen, setSrcOpen] = useState(false); // 담긴 자료 시트
  const [srcFocus, setSrcFocus] = useState(''); // 태그에서 열었을 때 강조할 출처 ('영상' 등)
  const openSources = (focus = '') => { setSrcFocus(focus); setSrcOpen(true); };
  const [stepsOpen, setStepsOpen] = useState(false);
  const [stepsSaved, setStepsSaved] = useState(false);
  const [edit, setEdit] = useState(null); // { kind: 'ing' | 'step', index } 재료·순서 수정 시트

  const byId = Object.fromEntries(measures.map((m) => [m.id, m]));
  const allDone = pending.length === 0;

  return (
    <Screen>
      <RHeader title="AI 정리 결과" onLeft={recordsProjectId ? () => navigate(`/records/${recordsProjectId}`) : undefined} />
      <Body>
        <div>
          <h2 className="r-h1" style={{ margin: '6px 0' }}>{recipeTitle}</h2>
          {/* 영상·메모·녹음이 있어야 AI 가 시간·불 세기를 읽어 낸다. 글만 쓴 레시피는 적은 몇 인분만 보인다. */}
          {mockBacked ? <p className="r-small">{servings || '4인분'} · 준비 10분 · 조리 25분 · 중불→약불</p> : servings && <p className="r-small">{servings}</p>}
        </div>

        <div className="r-stats">
          <div className="r-stat"><b>{ingredients.length}</b>재료</div>
          <div className="r-stat"><b>{steps.length}</b>조리 단계</div>
          <div className={`r-stat ${allDone ? '' : 'r-stat--warn'}`}><b>{pending.length}</b>확인 필요</div>
        </div>

        {/* 계량을 AI 가 추정하는 건 영상·메모·녹음이 있을 때뿐이다 */}
        {measures.length > 0 && (allDone ? (
          <div className="r-notice r-notice--soft" style={{ background: 'var(--r-ok-bg)', color: 'var(--ok)' }}>
            <Icon name="check" size={18} /> 모든 계량을 확인했어요
          </div>
        ) : (
          <div className="r-notice">
            <Icon name="warn" size={18} /> AI가 추정한 계량 {pending.length}개를 확인해야 책에 들어가요
          </div>
        ))}

        {/* R-17 담긴 자료 */}
        <section className="r-card r-card--cream" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <h3 className="r-h3">이 레시피에 담긴 자료</h3>
          <div className="r-chips">
            {/* 사용자가 실제로 한 방법만 보인다 */}
            {sources.video && <button type="button" className="r-chip r-chip--line" onClick={() => openSources('영상')}>영상 {videoCount}개</button>}
            {sources.memo && <button type="button" className="r-chip r-chip--line" onClick={() => openSources('메모')}>손글씨 메모 {memoPhotos.length || SOURCES.memos.length}장</button>}
            {sources.voice && <button type="button" className="r-chip r-chip--line" onClick={() => openSources('녹음')}>녹음 1개</button>}
            {sources.write && <button type="button" className="r-chip r-chip--line" onClick={() => openSources('글')}>직접 쓴 글</button>}
            <button type="button" className="r-chip is-on" onClick={() => navigate('/recipe/add-source')}>+ 자료 더하기</button>
          </div>
          {mockBacked && !gapDone && (
            <button type="button" className="r-card" style={{ textAlign: 'left' }} onClick={() => navigate('/recipe/add-source')}>
              <b>말로 설명을 더하면 계량이 더 정확해져요</b>
              <br />
              <span className="r-small">영상 속 말소리가 적은 부분이 있어요 · 2분이면 돼요</span>
            </button>
          )}
        </section>

        <section>
          <h3 className="r-h3">재료</h3>
          <ul className="r-list">
            {ingredients.map((ing, idx) => {
              const m = ing.id ? byId[ing.id] : null;
              const needs = m && m.status === 'check';
              return (
                <li key={ing.id ?? `${ing.name}-${idx}`}>
                  <button type="button" onClick={() => (m ? setSheetAt(m.id) : setEdit({ kind: 'ing', index: idx }))} style={{ cursor: 'pointer' }}>
                    <span>
                      <b>{ing.name}</b>{' '}
                      {ing.src && (
                        <span
                          role="button"
                          tabIndex={0}
                          onClick={(e) => { e.stopPropagation(); openSources(ing.src); }}
                          onKeyDown={(e) => e.key === 'Enter' && (e.stopPropagation(), openSources(ing.src))}
                        >
                          <Badge tone="src">{ing.src}</Badge>
                        </span>
                      )}
                      {m && <><br /><span className="r-small">“{m.original}”</span></>}
                      {m?.conflict && needs && <><br /><span className="r-small" style={{ color: 'var(--r-warn-ink)' }}>영상과 메모가 달라요</span></>}
                    </span>
                    <span className="r-row">
                      {m && (
                        <>
                          <Badge tone={needs ? 'warn' : 'ok'}>{needs ? '확인 필요' : '승인됨'}</Badge>
                          <span className={`r-amt ${needs ? 'r-amt--warn' : ''}`}>{needs && m.numeric === false ? '양을 적어 주세요' : `${needs ? '약 ' : ''}${m.amount}${m.unit}`}</span>
                        </>
                      )}
                      {!m && <><span className="r-amt">{ing.amount}</span><span className="r-small" aria-hidden="true">✎</span></>}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="r-small" style={{ marginTop: 8 }}>
            {ingredients.some((x) => x.src) && '태그를 누르면 그 재료가 나온 자료를 볼 수 있어요 · '}모든 항목은 눌러서 고칠 수 있어요
          </p>
        </section>

        <section>
          <div className="r-row r-row--between">
            <h3 className="r-h3">조리 순서 <span className="r-small">{steps.length}단계</span></h3>
            <button type="button" className="r-link" onClick={() => { setStepsSaved(false); setStepsOpen(true); }}>수정</button>
          </div>
          <p className="r-steps-save-status" role="status">{stepsSaved && '조리 순서를 저장했어요'}</p>
          <ol className="r-order">
            {steps.map((s, i) => (
              <li key={`${i}-${s.t}`}>
                <span className="r-num">{i + 1}</span>
                <span className="r-grow"><span className={s.em ? 'r-em' : ''}>{s.t}</span></span>
                {s.at && <button type="button" className="r-time">{s.at}</button>}
              </li>
            ))}
          </ol>
        </section>

        {/* 영상·녹음에서 뽑은 한마디: 영상이나 녹음이 있을 때만 */}
        {realVideo && videoReadingValid && videoReading.tip && (
          <blockquote className="r-quote" style={{ margin: 0 }}>
            “{videoReading.tip}”
            <p className="r-small" style={{ marginTop: 6, fontFamily: 'var(--font-sans)' }}>— 영상 {videoReading.tipAt}</p>
          </blockquote>
        )}
        {mockBacked && (
          <blockquote className="r-quote" style={{ margin: 0 }}>
            “김치는 무조건 푹 신 걸로 해야 돼. 그래야 국물이 달아.”
            <p className="r-small" style={{ marginTop: 6, fontFamily: 'var(--font-sans)' }}>— 할머니, {sources.video ? '영상 06:15' : '녹음'}</p>
          </blockquote>
        )}
      </Body>
      <Foot>
        <div className="r-foot__row">
          {allDone && recordsProjectId ? (
            <Btn onClick={finishMeasureCheck} disabled={finishing}>{finishing ? '반영하는 중…' : '확인 끝 · 내 기록으로'}</Btn>
          ) : allDone ? (
            <Btn onClick={() => navigate('/recipe/done')}>다음: 이야기·사진</Btn>
          ) : (
            <Btn onClick={() => setSheetAt(pending[0].id)}>확인 필요 {pending.length}개 보기</Btn>
          )}
        </div>
        {finishError && <p className="r-small" role="alert">{finishError}</p>}
      </Foot>

      <MeasureSheet openId={sheetAt} onClose={() => setSheetAt(null)} onGo={setSheetAt} />
      <SourcesSheet open={srcOpen} onClose={() => setSrcOpen(false)} pickedVideos={pickedVideos} focus={srcFocus} sources={sources} voice={voice} />
      <EditSheet edit={edit} onClose={() => setEdit(null)} />
      <StepsSheet
        open={stepsOpen}
        onClose={() => setStepsOpen(false)}
        onSave={() => { setStepsOpen(false); setStepsSaved(true); }}
      />
    </Screen>
  );
}

/* ---------- 이 레시피에 담긴 자료 보기 ---------- */
// 사진·영상을 화면 가득 크게 보여 주는 창. 시트 위에 떠야 해서 body 로 띄우고, 스타일은 전부 인라인으로 준다.
// item: { kind: 'photo' | 'video', url, title }
function Lightbox({ item, onClose }) {
  useEffect(() => {
    if (!item) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);
  if (!item) return null;
  return createPortal(
    <div role="dialog" aria-label={item.title} style={{ position: 'fixed', inset: 0, zIndex: 3000, background: 'rgba(0,0,0,.92)', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', color: '#fff' }}>
        <b style={{ fontSize: 15, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '75%' }}>{item.title}</b>
        <button type="button" onClick={onClose} style={{ color: '#fff', fontWeight: 700, fontSize: 15 }}>닫기</button>
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', padding: '0 8px 16px' }} onClick={onClose}>
        {item.kind === 'video' ? (
          <video src={item.url} controls autoPlay playsInline onClick={(e) => e.stopPropagation()} style={{ maxWidth: '100%', maxHeight: '100%', background: '#000', borderRadius: 8 }} />
        ) : (
          <img src={item.url} alt={item.title} onClick={(e) => e.stopPropagation()} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 8 }} />
        )}
      </div>
    </div>,
    document.body,
  );
}

// 담긴 자료 시트: 영상·메모 사진은 작은 썸네일로 보이고, 누르면 크게(라이트박스) 열린다.
export function SourcesSheet({ open, onClose, pickedVideos, focus, sources, voice }) {
  const { writtenText, memoPhotos, memoReading, removeSource, removePickedVideo, removeOneMemoPhoto } = useRecipe();
  const ask = (what, fn) => { if (window.confirm(`${what}을(를) 이 레시피에서 뺄까요?`)) fn(); };
  const delStyle = { color: 'var(--danger)', fontSize: 13, padding: '6px 4px', flex: 'none' };
  const hl = (on) => (on ? { boxShadow: 'inset 0 0 0 2px var(--r-dark)' } : undefined); // 태그에서 열면 해당 자료를 강조 (안쪽 테두리라 스크롤 영역에 잘리지 않는다)
  const [big, setBig] = useState(null); // 크게 보는 사진·영상
  // 앨범에서 고른 영상이 있으면 그 영상들을, 없으면 샘플 영상 이름을 보여준다(재생은 고른 영상만 가능)
  const videos = pickedVideos.length
    ? pickedVideos.map((v) => ({ id: v.id, name: v.name, sub: `${(v.size / 1024 / 1024).toFixed(1)}MB`, url: v.url }))
    : SOURCES.videos.map((v) => ({ name: v.name, sub: `${v.len} · ${v.note}`, url: null }));
  const none = !sources.video && !sources.memo && !sources.voice && !sources.write;
  const thumb = { width: 56, height: 56, borderRadius: 10, objectFit: 'cover', background: '#000', display: 'block', flex: 'none' };
  return (
    <>
      <BottomSheet open={open} onClose={onClose} title="이 레시피에 담긴 자료">
        <div className="r-sheet" style={{ maxHeight: '60vh', overflowY: 'auto' }}>
          {none && <p className="r-lead">아직 담긴 자료가 없어요. “+ 자료 더하기”로 영상, 메모, 글, 녹음을 더할 수 있어요.</p>}
          {sources.video && (
            <>
              <h3 className="r-h3">영상 {videos.length}개</h3>
              {videos.map((v, i) => (
                <div key={v.name + i} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="r-card r-row"
                  style={{ textAlign: 'left', gap: 12, ...hl(focus.includes('영상')) }}
                  disabled={!v.url}
                  onClick={() => v.url && setBig({ kind: 'video', url: v.url, title: v.name })}
                >
                  {v.url ? <video src={`${v.url}#t=0.5`} muted preload="metadata" playsInline style={thumb} /> : <span className="r-thumb"><Icon name="play" /></span>}
                  <span className="r-grow">
                    <b>{v.name}</b>
                    <br />
                    <span className="r-small">{v.url ? `${v.sub} · 눌러서 크게 보기` : `${v.sub} · 샘플 자료라 재생할 영상이 없어요`}</span>
                  </span>
                </button>
                {v.id && <button type="button" aria-label={`${v.name} 삭제`} style={delStyle} onClick={() => ask(`영상 '${v.name}'`, () => removePickedVideo(v.id))}>삭제</button>}
                </div>
              ))}
            </>
          )}
          {sources.memo && (
            <>
              <h3 className="r-h3">손글씨 메모 {memoPhotos.length || SOURCES.memos.length}장</h3>
              {memoPhotos.length > 0 && (
                <div className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 10, ...hl(focus.includes('메모')) }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {memoPhotos.map((m, i) => (
                      <div key={m.id} style={{ display: 'grid', gap: 2, justifyItems: 'center' }}>
                        <button type="button" aria-label={`메모 사진 ${i + 1} 크게 보기`} onClick={() => setBig({ kind: 'photo', url: m.url, title: `손글씨 메모 ${i + 1}` })} style={{ padding: 0 }}>
                          <img src={m.url} alt={`메모 사진 ${i + 1}`} style={{ width: 64, height: 84, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                        </button>
                        <button type="button" aria-label={`메모 사진 ${i + 1} 삭제`} style={delStyle} onClick={() => ask(`메모 사진 ${i + 1}`, () => removeOneMemoPhoto(m.id))}>삭제</button>
                      </div>
                    ))}
                  </div>
                  <p className="r-small">사진을 누르면 크게 보고, 아래 삭제로 한 장씩 뺄 수 있어요</p>
                  {memoReading?.ingredients?.length > 0 && (
                    <p className="r-small">읽은 재료 · {memoReading.ingredients.map((x) => x.name || x.raw).join(', ')}</p>
                  )}
                </div>
              )}
              {!memoPhotos.length && SOURCES.memos.map((m) => (
                <div key={m.name} className="r-card r-row" style={hl(focus.includes('메모'))}>
                  <span className="r-thumb"><Icon name="pencil" /></span>
                  <span className="r-grow">
                    <b>{m.name}</b>
                    <br />
                    <span className="r-small">{m.note}</span>
                  </span>
                </div>
              ))}
            </>
          )}
          {sources.voice && (
            <>
              <h3 className="r-h3" style={{ display: 'flex', justifyContent: 'space-between' }}>녹음 1개 <button type="button" style={delStyle} onClick={() => ask('녹음', () => removeSource('voice'))}>삭제</button></h3>
              <div className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 8, ...hl(focus.includes('녹음')) }}>
                <span className="r-row"><span className="r-thumb"><Icon name="mic" /></span><b>말로 설명한 녹음</b></span>
                {voice ? <audio src={voice.url} controls style={{ width: '100%' }} /> : <p className="r-small">녹음 파일을 불러올 수 없어요.</p>}
                {voice?.transcript && <p className="r-small" style={{ whiteSpace: 'pre-wrap' }}>{voice.transcript}</p>}
              </div>
            </>
          )}
          {sources.write && (
            <>
              <h3 className="r-h3" style={{ display: 'flex', justifyContent: 'space-between' }}>직접 쓴 글 <button type="button" style={delStyle} onClick={() => ask('직접 쓴 글', () => removeSource('write'))}>삭제</button></h3>
              <div className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 6, ...hl(focus.includes('글')) }}>
                <span className="r-row">
                  <span className="r-thumb"><Icon name="lines" /></span>
                  <b>질문에 답하며 쓴 글</b>
                </span>
                {writtenText ? (
                  <>
                    {writtenText.servings && <p className="r-small">몇 명 · {writtenText.servings}</p>}
                    {writtenText.ingredients && <p className="r-small" style={{ whiteSpace: 'pre-wrap' }}>재료 · {writtenText.ingredients}</p>}
                    {writtenText.steps && <p className="r-small" style={{ whiteSpace: 'pre-wrap' }}>순서 · {writtenText.steps}</p>}
                  </>
                ) : (
                  <span className="r-small">재료와 조리 순서가 이 글에서 정리됐어요</span>
                )}
              </div>
            </>
          )}
        </div>
      </BottomSheet>
      <Lightbox item={big} onClose={() => setBig(null)} />
    </>
  );
}

/* ---------- 조리 순서 전체 수정: 문장 고치기 · 순서 바꾸기 · 강조 · 추가/삭제를 한 번에 ---------- */
function StepsSheet({ open, onClose, onSave }) {
  const { steps, setSteps } = useRecipe();
  const [draft, setDraft] = useState([]);

  // 열릴 때마다 현재 순서를 복사해 두고, 저장해야만 반영한다.
  useEffect(() => {
    if (open) setDraft(steps.map((x) => ({ ...x })));
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const patch = (i, p) => setDraft((d) => d.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i, dir) =>
    setDraft((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.length) return d;
      const n = [...d];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const save = () => {
    setSteps(draft.filter((x) => x.t.trim()).map((x) => ({ ...x, t: x.t.trim() })));
    onSave();
  };

  return (
    <BottomSheet open={open} onClose={onClose} title="조리 순서 수정">
      <div className="r-steps-editor">
        <div className="r-steps-editor__actions">
          <Btn kind="ghost" small onClick={onClose}>취소</Btn>
          <Btn small onClick={save}>변경사항 저장</Btn>
        </div>
        <div className="r-steps-editor__scroll">
          <ol className="r-steps-editor__list">
            {draft.map((s, i) => (
              <li key={i} className="r-steps-editor__item">
                <span className="r-steps-editor__number" aria-hidden="true">{i + 1}</span>
                <div className="r-steps-editor__content">
                  <textarea
                    rows={2}
                    value={s.t}
                    onChange={(e) => patch(i, { t: e.target.value })}
                    aria-label={`${i + 1}번 단계 내용`}
                    placeholder="조리 방법 입력"
                  />
                  <div className="r-steps-editor__tools">
                    <button type="button" onClick={() => patch(i, { em: !s.em })} aria-pressed={Boolean(s.em)} aria-label={`${i + 1}번 단계 강조`}>{s.em ? '★' : '☆'}</button>
                    <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`${i + 1}번 단계 위로 이동`}>↑</button>
                    <button type="button" onClick={() => move(i, 1)} disabled={i === draft.length - 1} aria-label={`${i + 1}번 단계 아래로 이동`}>↓</button>
                    <button type="button" onClick={() => setDraft((d) => d.filter((_, k) => k !== i))} aria-label={`${i + 1}번 단계 삭제`}>×</button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" className="r-link r-steps-editor__add" onClick={() => setDraft((d) => [...d, { t: '', at: '', em: false }])}>＋ 단계 추가</button>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---------- 재료·조리 순서 수정 (확인 필요가 아닌 항목도 고칠 수 있다) ---------- */
function EditSheet({ edit, onClose }) {
  const { ingredients, setIngredients, steps, setSteps } = useRecipe();
  const isIng = edit?.kind === 'ing';
  const cur = edit ? (isIng ? ingredients : steps)[edit.index] : null;
  const [a, setA] = useState('');
  const [b, setB] = useState('');

  useEffect(() => {
    if (!cur) return;
    setA(isIng ? cur.name : cur.t);
    setB(isIng ? cur.amount ?? '' : '');
  }, [edit]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!edit || !cur) return <BottomSheet open={false} onClose={onClose} />;

  const save = () => {
    if (isIng) setIngredients((l) => l.map((x, i) => (i === edit.index ? { ...x, name: a.trim() || x.name, amount: b.trim(), src: '직접 수정' } : x)));
    else setSteps((l) => l.map((x, i) => (i === edit.index ? { ...x, t: a.trim() || x.t } : x)));
    onClose();
  };
  const remove = () => {
    if (isIng) setIngredients((l) => l.filter((_, i) => i !== edit.index));
    else setSteps((l) => l.filter((_, i) => i !== edit.index));
    onClose();
  };

  return (
    <BottomSheet open onClose={onClose} title={isIng ? '재료 수정' : `${edit.index + 1}번 순서 수정`}>
      <div className="r-sheet">
        {isIng ? (
          <>
            <label className="r-small" htmlFor="ed-name">재료 이름</label>
            <input id="ed-name" className="r-field" value={a} onChange={(e) => setA(e.target.value)} />
            <label className="r-small" htmlFor="ed-amt">양</label>
            <input id="ed-amt" className="r-field" value={b} onChange={(e) => setB(e.target.value)} placeholder="예) 300g, 반 포기" />
          </>
        ) : (
          <textarea className="r-field" rows={4} value={a} onChange={(e) => setA(e.target.value)} aria-label="조리 순서 내용" />
        )}
        <div className="r-foot__row">
          <Btn kind="ghost" onClick={remove}>삭제</Btn>
          <Btn onClick={save}>저장</Btn>
        </div>
      </div>
    </BottomSheet>
  );
}

/* ---------- R-06 · R-19 ---------- */
export function MeasureSheet({ openId, onClose, onGo }) {
  const { measures, pending, approve } = useRecipe();
  const item = measures.find((m) => m.id === openId);
  const [amount, setAmount] = useState(0);
  const [unit, setUnit] = useState('ml');
  const [showOrig, setShowOrig] = useState(true);
  const [pick, setPick] = useState('video');
  const [both, setBoth] = useState(true);
  const [custom, setCustom] = useState(false); // 일반 계량 시트의 직접 입력 칸

  // 다른 항목으로 넘어갈 때 입력값을 초기화한다.
  useEffect(() => {
    if (!item) return;
    setAmount(item.amount);
    setUnit(item.unit);
    setShowOrig(item.showOriginal);
    setPick('video');
    setBoth(true);
    setCustom(false);
  }, [openId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!item) return <BottomSheet open={false} onClose={onClose} />;

  const total = measures.filter((m) => m.status === 'check' || m.id === item.id).length;
  const order = Math.max(1, measures.filter((m) => m.status === 'check').findIndex((m) => m.id === item.id) + 1);

  const next = () => {
    const rest = pending.filter((m) => m.id !== item.id);
    if (rest.length) onGo(rest[0].id);
    else onClose();
  };

  if (item.conflict) {
    const c = item.conflict;
    const chosen = pick === 'memo' ? c.memo : c.video;
    return (
      <BottomSheet open onClose={onClose} title={`${item.name}, 어느 쪽이 맞나요?`}>
        <div className="r-sheet">
          <p className="r-small">확인 필요 {order} / {total} · 자료끼리 달라요</p>
          <div className="r-compare">
            {[['video', c.video], ['memo', c.memo]].map(([k, v]) => (
              <button key={k} type="button" className={pick === k ? 'is-on' : ''} onClick={() => setPick(k)}>
                <span className="r-small">{v.who}</span>
                <b>{v.value}</b>
                <span className="r-small">{v.quote}</span>
              </button>
            ))}
          </div>
          <button type="button" className="r-link" style={{ alignSelf: 'flex-start' }} onClick={() => setPick('custom')}>
            직접 입력
          </button>
          {pick === 'custom' && (
            <input className="r-field" type="number" value={amount} onChange={(e) => setAmount(Number(e.target.value))} aria-label="직접 입력(ml)" />
          )}
          <label className="r-check">
            <input type="checkbox" checked={both} onChange={(e) => setBoth(e.target.checked)} />
            <span><b>책에 “집마다 달라요” 메모로 둘 다 싣기</b><br /><span className="r-small">예) 멸치 육수 500ml (엄마는 두 컵으로 적었어요)</span></span>
          </label>
          <div className="r-foot__row">
            <Btn kind="ghost">가족에게 물어보기</Btn>
            <Btn
              onClick={() => {
                approve(item.id, { amount: pick === 'custom' ? amount : chosen.amount, conflictBoth: both });
                next();
              }}
            >
              이걸로 할게요
            </Btn>
          </div>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet open onClose={onClose} title={`${item.name}, 이만큼 맞나요?`}>
      <div className="r-sheet">
        <p className="r-small">확인 필요 {order} / {total} · {item.numeric === false ? '메모에 적힌 표현이라 양을 직접 정해 주세요' : '할머니 표현을 AI가 숫자로 바꿨어요'}</p>
        <div className="r-card r-card--cream">
          <p className="r-small">{item.kind === 'memo' ? '손글씨 메모' : `영상 ${item.at}`}</p>
          {item.quote ? <p style={{ fontFamily: 'var(--font-serif)' }}>“{item.quote}”</p> : <p className="r-small">말소리가 없어서 장면을 보고 추정했어요</p>}
        </div>
        <div className="r-row">
          <span className="r-chip r-chip--line">{item.original}</span>
          <Icon name="chevron" />
          {item.numeric === false
            ? <Badge tone="warn">AI 추정: {item.estimate || '정확한 양을 알 수 없어요'}</Badge>
            : <Badge tone="warn">AI 추정 약 {item.amount}{item.unit} {item.hint?.startsWith('=') ? `(${item.hint})` : ''}</Badge>}
        </div>
        <div className="r-stepper">
          <button type="button" onClick={() => setAmount((a) => Math.max(0, a - (unit === 'ml' || unit === 'g' ? 5 : 1)))} aria-label="줄이기">−</button>
          <b>{amount}</b>
          <button type="button" onClick={() => setAmount((a) => a + (unit === 'ml' || unit === 'g' ? 5 : 1))} aria-label="늘리기">+</button>
        </div>
        <div className="r-chips" style={{ justifyContent: 'center' }}>
          {(UNITS.includes(item.unit) ? UNITS : [...UNITS, item.unit]).map((u) => (
            <button key={u} type="button" className={`r-chip ${unit === u ? 'is-on' : ''}`} onClick={() => setUnit(u)}>{u}</button>
          ))}
        </div>
        <button type="button" className="r-link" style={{ alignSelf: 'flex-start' }} onClick={() => setCustom((v) => !v)}>
          직접 입력
        </button>
        {custom && (
          <div className="r-row">
            <input
              className="r-field"
              type="number"
              min="0"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value)))}
              aria-label={`직접 입력(${unit})`}
            />
            <b>{unit}</b>
          </div>
        )}
        <label className="r-check">
          <input type="checkbox" checked={showOrig} onChange={(e) => setShowOrig(e.target.checked)} />
          <span><b>책에 원래 표현도 함께 싣기</b><br /><span className="r-small">예) {item.name} {amount}{unit} (할머니 말로 “{item.original}”)</span></span>
        </label>
        <Btn
          disabled={amount <= 0}
          onClick={() => {
            approve(item.id, { amount, unit, showOriginal: showOrig });
            next();
          }}
        >
          맞아요, 승인
        </Btn>
      </div>
    </BottomSheet>
  );
}
