// R-07 손글씨 메모 촬영 · R-08 원본·정리본 비교 · R-09 손글씨 수록 방식
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRecipe } from './RecipeContext.jsx';
import { MEMO_LINES } from './mock.js';
import { readMemo } from '../../api/recipe.api.js';
import { fixPhoto, shrinkForAi, useFixedUrls } from './memoFix.js';
import { MeasureSheet } from './ResultPages.jsx';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

/* ---------- R-07 ---------- */
// 들어오면 바로 카메라가 켜지고(휴대폰은 뒷면 카메라), 촬영하거나 앨범·드라이브에서 사진을 골라 담는다.
export function MemoCapturePage() {
  const navigate = useNavigate();
  const { memoPhotos, addMemoPhoto, removeMemoPhoto, memoFix: fix, setMemoFix: setFix } = useRecipe();
  const fixed = useFixedUrls(memoPhotos, fix); // 보정 설정이 바뀔 때마다 사진에 실제로 적용한 결과
  const [view, setView] = useState(null); // 크게 보는 사진 번호
  const [showOrig, setShowOrig] = useState(false); // 크게 볼 때 원본/보정본
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const albumRef = useRef(null);
  const [camOn, setCamOn] = useState(false);
  const [err, setErr] = useState('');

  const toggle = (k) =>
    setFix((f) => (k === '원본 그대로' ? { 테두리: false, 기울기: false, '색상·그림자': false, '원본 그대로': !f['원본 그대로'] } : { ...f, [k]: !f[k], '원본 그대로': false }));

  const stopCam = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamOn(false);
  };
  const startCam = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      if (!videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; } // 그 사이 화면을 나갔다
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
      setErr('');
      setCamOn(true);
    } catch {
      setErr('카메라를 쓸 수 없어요. 주소창의 카메라 권한을 허용하거나, 아래 “앨범”에서 사진을 골라 주세요.');
    }
  };
  useEffect(() => {
    startCam();
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const shoot = () => {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob((b) => b && addMemoPhoto(b, `메모 ${memoPhotos.length + 1}`), 'image/jpeg', 0.92);
  };
  // 앨범: 기기 사진첩·파일·(휴대폰은) 드라이브까지 고를 수 있는 파일 선택 창
  const onAlbum = (e) => {
    Array.from(e.target.files ?? []).forEach((f) => addMemoPhoto(f, f.name));
    e.target.value = '';
  };

  return (
    <Screen>
      <RHeader title="손글씨 메모" left="close" />
      <Body>
        <div className="r-camera" style={{ overflow: 'hidden' }}>
          <video ref={videoRef} playsInline muted style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: camOn ? 'block' : 'none' }} />
          {camOn ? (
            <span className="r-camera__hint">메모가 화면에 꽉 차게 맞춰 주세요</span>
          ) : (
            <div style={{ padding: 20, textAlign: 'center' }}>
              <p className="r-small" style={{ color: '#fff' }}>{err || '카메라를 켜는 중이에요…'}</p>
              {err && <Btn kind="line" small onClick={startCam}>카메라 다시 켜기</Btn>}
            </div>
          )}
        </div>
        {memoPhotos.length > 0 && (
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
            {memoPhotos.map((m, i) => (
              <div key={m.id} style={{ position: 'relative', flex: 'none' }}>
                <button type="button" aria-label={`메모 ${i + 1} 크게 보기`} onClick={() => { setShowOrig(false); setView(i); }} style={{ padding: 0, display: 'block' }}>
                  <img src={fixed[m.id] ?? m.url} alt={`메모 ${i + 1}`} style={{ width: 72, height: 96, objectFit: 'cover', borderRadius: 8, display: 'block' }} />
                </button>
                <button type="button" aria-label={`메모 ${i + 1} 지우기`} onClick={() => removeMemoPhoto(m.id)} style={{ position: 'absolute', top: 2, right: 2, width: 20, height: 20, borderRadius: 10, background: 'rgb(0 0 0 / .6)', color: '#fff', fontSize: 12, lineHeight: '20px' }}>×</button>
              </div>
            ))}
          </div>
        )}
        <div className="r-chips">
          {Object.entries(fix).map(([k, on]) => (
            <button key={k} type="button" className={`r-chip ${on ? 'is-on' : ''}`} onClick={() => toggle(k)}>{k}</button>
          ))}
        </div>
        {memoPhotos.length > 0 && <p className="r-small">위 사진에 보정이 바로 적용돼요. 끄고 켜며 비교해 보세요.</p>}
        <p className="r-small">오래된 메모는 종이 색이 지나치게 하얘지지 않도록 색상 보정은 약하게 적용돼요. 보정 전·후 원본은 모두 보관해요.</p>
      </Body>
      {view !== null && memoPhotos[view] && (() => {
        const cur = memoPhotos[view];
        const go = (d) => { setShowOrig(false); setView((v) => (v + d + memoPhotos.length) % memoPhotos.length); };
        return (
          <div role="dialog" aria-label="메모 사진 크게 보기" style={{ position: 'fixed', inset: 0, zIndex: 1000, background: '#111', color: '#fff', display: 'flex', flexDirection: 'column' }}>
            <div className="r-row r-row--between" style={{ padding: '14px 16px' }}>
              <button type="button" onClick={() => setView(null)} style={{ color: '#fff', fontWeight: 700 }}>닫기</button>
              <b>{view + 1} / {memoPhotos.length}</b>
              <button
                type="button"
                style={{ color: '#ff9b8f', fontWeight: 700 }}
                onClick={() => { removeMemoPhoto(cur.id); setView(memoPhotos.length > 1 ? Math.max(0, view - 1) : null); }}
              >지우기</button>
            </div>
            <div style={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', padding: '0 8px' }}>
              <img src={showOrig ? cur.url : (fixed[cur.id] ?? cur.url)} alt={`메모 ${view + 1}`} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
            </div>
            <div className="r-row r-row--between" style={{ padding: '14px 16px', gap: 8 }}>
              <button type="button" aria-label="이전 사진" disabled={memoPhotos.length < 2} onClick={() => go(-1)} style={{ color: '#fff', fontSize: 22, opacity: memoPhotos.length < 2 ? 0.3 : 1 }}>‹</button>
              <span className="r-chips">
                <button type="button" className={`r-chip ${!showOrig ? 'is-on' : ''}`} onClick={() => setShowOrig(false)}>{fix['원본 그대로'] ? '보정 없음' : '보정본'}</button>
                <button type="button" className={`r-chip ${showOrig ? 'is-on' : ''}`} onClick={() => setShowOrig(true)}>찍은 그대로</button>
              </span>
              <button type="button" aria-label="다음 사진" disabled={memoPhotos.length < 2} onClick={() => go(1)} style={{ color: '#fff', fontSize: 22, opacity: memoPhotos.length < 2 ? 0.3 : 1 }}>›</button>
            </div>
          </div>
        );
      })()}
      <Foot>
        <input ref={albumRef} type="file" accept="image/*" multiple hidden onChange={onAlbum} />
        <div className="r-row r-row--between">
          <button type="button" className="r-btn r-btn--ghost r-btn--sm" onClick={() => albumRef.current?.click()}>앨범</button>
          <button type="button" className="r-shutter" aria-label="촬영" disabled={!camOn} onClick={shoot} style={camOn ? undefined : { opacity: 0.4 }} />
          <Btn small disabled={!memoPhotos.length} onClick={() => navigate('/recipe/memo/compare')}>완료 ({memoPhotos.length})</Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- R-08 ---------- */
export function MemoComparePage() {
  const { recipeTitle, memoPhotos, memoFix, memoReading, setMemoReading, memoReadingValid, memoSig, measures } = useRecipe();
  const [sheetAt, setSheetAt] = useState(null); // 열려 있는 계량 확인 시트 (결과 화면과 같은 시트)
  const navigate = useNavigate();
  const fixed = useFixedUrls(memoPhotos, memoFix);
  const [pi, setPi] = useState(0); // 보고 있는 사진
  const hasPhoto = memoPhotos.length > 0;
  const cur = memoPhotos[Math.min(pi, memoPhotos.length - 1)];
  const [tab, setTab] = useState('side'); // original | side | clean
  const [focus, setFocus] = useState(null);
  const [unread, setUnread] = useState(''); // (샘플 화면일 때) 읽기 어려운 글자
  const [showHl, setShowHl] = useState(true);
  const [fixText, setFixText] = useState(''); // 읽지 못한 글자를 사용자가 적는 칸
  const [skipped, setSkipped] = useState([]); // "그대로 둘게요"를 누른 항목

  // ---- AI 가 사진에서 손글씨를 읽는다 (사진 목록이 바뀌었을 때만 다시 읽는다) ----
  const [rs, setRs] = useState(memoReadingValid ? 'done' : hasPhoto ? 'loading' : 'idle'); // idle | loading | done | error
  const started = useRef(false);
  const [errMsg, setErrMsg] = useState(''); // 읽기에 실패한 이유(서버가 알려 준 문구)
  const [errCode, setErrCode] = useState('');
  const run = async () => {
    setRs('loading');
    const agg = { sig: memoSig, servings: '', ingredients: [], steps: [], tip: '', failed: 0 };
    let lastErr = null;
    for (const p of memoPhotos) {
      try {
        // 보정이 안 되는 사진(예: 아이폰 HEIC)은 원본 그대로, 줄이기가 안 되면 그대로 보낸다
        let src;
        try { src = await fixPhoto(p.id, p.url, memoFix); } catch { src = await (await fetch(p.url)).blob(); }
        let blob;
        try { blob = await shrinkForAi(src); } catch { blob = src; }
        const r = await readMemo(blob);
        agg.ingredients.push(...r.ingredients);
        agg.steps.push(...r.steps);
        agg.servings = agg.servings || r.servings;
        agg.tip = agg.tip || r.tip;
      } catch (e) {
        agg.failed += 1;
        lastErr = e;
      }
    }
    if (agg.failed === memoPhotos.length) { setErrMsg(lastErr?.message || ''); setErrCode(lastErr?.code || ''); setRs('error'); return; }
    setMemoReading(agg);
    setRs('done');
  };
  useEffect(() => {
    if (hasPhoto && !memoReadingValid && !started.current) { started.current = true; run(); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const rd = hasPhoto && memoReadingValid ? memoReading : null;

  // 읽지 못해 ○○ 로 남은 글자: 사용자가 적어 넣는다
  const unclear = (() => {
    if (!rd) return null;
    const si = rd.steps.findIndex((t) => t.includes('○'));
    if (si >= 0) return { kind: 'step', i: si, text: rd.steps[si] };
    const ii = rd.ingredients.findIndex((x) => `${x.raw}${x.name}${x.written}`.includes('○'));
    if (ii >= 0) return { kind: 'ing', i: ii, text: rd.ingredients[ii].raw || rd.ingredients[ii].name };
    if (rd.tip.includes('○')) return { kind: 'tip', i: 0, text: rd.tip };
    return null;
  })();
  const applyFix = () => {
    const v = fixText.trim();
    if (!v || !unclear) return;
    const sub = (t) => String(t ?? '').replace(/○+/, v);
    setMemoReading({
      ...memoReading,
      steps: unclear.kind === 'step' ? memoReading.steps.map((t, k) => (k === unclear.i ? sub(t) : t)) : memoReading.steps,
      tip: unclear.kind === 'tip' ? sub(memoReading.tip) : memoReading.tip,
      ingredients: unclear.kind === 'ing'
        ? memoReading.ingredients.map((x, k) => (k === unclear.i ? { ...x, raw: sub(x.raw), name: sub(x.name), written: sub(x.written) } : x))
        : memoReading.ingredients,
    });
    setFixText('');
  };

  const imgStyle = { width: '100%', borderRadius: 12, display: 'block', background: 'var(--surface)' };
  const PhotoChips = hasPhoto && memoPhotos.length > 1 && (
    <span className="r-chips">
      {memoPhotos.map((m, i) => (
        <button key={m.id} type="button" className={`r-chip ${i === Math.min(pi, memoPhotos.length - 1) ? 'is-on' : ''}`} onClick={() => setPi(i)}>사진 {i + 1}</button>
      ))}
    </span>
  );
  const OrigPhoto = hasPhoto && <img src={cur.url} alt="원본 메모 사진" style={imgStyle} />;
  const FixedPhoto = hasPhoto && (fixed[cur.id]
    ? <img src={fixed[cur.id]} alt="보정한 메모 사진" style={imgStyle} />
    : <div className="r-card"><p className="r-small">사진을 보정하는 중이에요…</p></div>);

  // 샘플 화면(사진 없이 들어온 경우)
  const Paper = (
    <div className="r-paper">
      {MEMO_LINES.map((l) => (
        <div key={l.id}>
          <button type="button" className={`r-hlword ${showHl ? `r-hl--${l.color}` : ''}`} style={focus === l.id ? { outline: '2px solid var(--r-dark)' } : undefined} onClick={() => setFocus(l.id)}>
            {l.raw}
          </button>
        </div>
      ))}
      <div>멸치물 자작하게 붓고 <button type="button" className="r-unread" onClick={() => setUnread(unread || '끓여')}>{unread || '○○'}</button></div>
      <div>김치는 푹 신걸로!!</div>
    </div>
  );

  // 읽은 내용 (재료 줄) — 사진이 있으면 AI 가 읽은 결과, 없으면 샘플
  const Clean = rd ? (
    <div className="r-col" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {rd.ingredients.length === 0 && <p className="r-small">재료로 읽은 줄이 없어요.</p>}
      {rd.ingredients.some((x) => x.check) && <p className="r-small">“확인 필요”인 줄을 누르면 여기서 바로 양을 정할 수 있어요</p>}
      {rd.ingredients.map((x, k) => {
        const m = x.check ? measures.find((y) => y.id === `memo-${k}`) : null;
        const needs = m && m.status === 'check';
        const body = (
          <>
            <b>{x.name || x.raw}</b> <span className="r-small">원문 “{x.raw}”</span>{' '}
            {m ? <Badge tone={needs ? 'warn' : 'ok'}>{needs ? '확인 필요' : '승인됨'}</Badge> : null}{' '}
            <span className={`r-amt ${needs ? 'r-amt--warn' : ''}`}>
              {m && !needs ? `${m.amount}${m.unit}` : x.estimate || x.written}
            </span>
            {needs && <span className="r-small" aria-hidden="true"> ›</span>}
          </>
        );
        return m ? (
          <button key={k} type="button" className="r-link-line r-link-line--g" style={{ textAlign: 'left' }} onClick={() => setSheetAt(m.id)}>{body}</button>
        ) : (
          <div key={k} className="r-link-line r-link-line--g">{body}</div>
        );
      })}
    </div>
  ) : (
    <div className="r-col" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {MEMO_LINES.map((l) => (
        <button key={l.id} type="button" className={`r-link-line r-link-line--${l.color === 'g' ? 'g' : l.color === 'y' ? 'y' : 'o'}`} style={{ textAlign: 'left', background: focus === l.id ? 'var(--r-cream)' : 'transparent' }} onClick={() => setFocus(l.id)}>
          <b>{l.out}</b> <span className="r-small">원문 {l.orig}</span>{' '}
          {l.check ? <Badge tone="warn">확인 필요</Badge> : null} <span className="r-amt">{l.val}</span>
        </button>
      ))}
    </div>
  );

  const Reading = hasPhoto && rs === 'loading' ? (
    <div className="r-card"><p className="r-small">AI가 손글씨를 읽는 중이에요… 사진 {memoPhotos.length}장 · 잠시만 기다려 주세요</p></div>
  ) : hasPhoto && rs === 'error' ? (
    <div className="r-notice">
      <Icon name="warn" size={18} />
      <span className="r-grow">
        손글씨를 읽지 못했어요{errMsg ? ` — ${errMsg}` : ''}
        {errCode === 'NOT_FOUND' || errCode === 'NETWORK_ERROR' ? <><br /><span className="r-small">백엔드 서버를 다시 켜면(코드가 바뀐 뒤에는 꼭 재시작) 해결돼요.</span></> : null}
      </span>
      <Btn small kind="line" onClick={run}>다시 읽기</Btn>
    </div>
  ) : null;

  const Steps = rd && rd.steps.length > 0 && (
    <section>
      <h3 className="r-h3">만드는 법</h3>
      <ol className="r-order" style={{ marginTop: 8 }}>
        {rd.steps.map((t, k) => (
          <li key={k}><span className="r-num">{k + 1}</span><span className="r-grow">{t}</span></li>
        ))}
      </ol>
    </section>
  );

  // 읽지 못한 글자: 어느 줄의 어느 자리인지 보여 주고, 그 자리에 들어갈 글자를 적게 한다
  const unclearKey = unclear ? `${unclear.kind}-${unclear.i}-${unclear.text}` : '';
  const Unclear = rd ? (unclear && !skipped.includes(unclearKey) && (
    <div className="r-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <p className="r-eyebrow">잘 안 보이는 글씨가 있어요</p>
      <p style={{ fontFamily: 'var(--font-serif)', fontSize: 18 }}>
        “{unclear.text.split(/(○+)/).map((part, k) => (/^○+$/.test(part)
          ? <mark key={k} style={{ background: 'var(--r-hl-o)', borderRadius: 4, padding: '0 4px' }}>{part}</mark>
          : part))}”
      </p>
      <p className="r-small">사진에서 이 줄을 찾아 <b>○ 자리에 들어갈 글자</b>를 적어 주세요. 예를 들어 “한○반”이 “한근반”이었다면 “근”만 적으면 돼요.</p>
      <div className="r-row" style={{ gap: 8 }}>
        <input className="r-field" style={{ flex: 1 }} placeholder="예) 근" aria-label="○ 자리에 들어갈 글자" value={fixText} onChange={(e) => setFixText(e.target.value)} />
        <Btn small disabled={!fixText.trim()} onClick={applyFix}>이렇게 고칠게요</Btn>
      </div>
      {fixText.trim() && <p className="r-small">→ “{unclear.text.replace(/○+/, fixText.trim())}”</p>}
      <button type="button" className="r-link" style={{ alignSelf: 'flex-start' }} onClick={() => { setSkipped((l) => [...l, unclearKey]); setFixText(''); }}>
        모르겠어요, 그대로 둘게요
      </button>
    </div>
  )) : !hasPhoto && !unread && (
    <div className="r-notice">
      <Icon name="warn" size={18} />
      <span>글씨를 읽기 어려워요 — “멸치물 자작하게 붓고 ○○”의 마지막 단어를 확인해주세요</span>
    </div>
  );

  return (
    <Screen>
      <RHeader title="원본·정리본 비교" />
      <Body>
        <div className="r-tabs" role="tablist">
          {[['original', '원본'], ['side', '나란히 보기'], ['clean', '정리본']].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>{label}</button>
          ))}
        </div>

        {tab === 'original' && (
          hasPhoto ? (
            <>
              {PhotoChips}
              {OrigPhoto}
            </>
          ) : (
            <>
              <div className="r-row r-row--between">
                <span className="r-chips"><span className="r-chip is-on">앞면</span><span className="r-chip">뒷면</span></span>
                <label className="r-check"><input type="checkbox" checked={showHl} onChange={(e) => setShowHl(e.target.checked)} /> 인식한 줄 표시</label>
              </div>
              {Paper}
            </>
          )
        )}
        {tab === 'side' && (hasPhoto ? (
          <>
            {PhotoChips}
            <p className="r-small">원본 (찍은 그대로)</p>
            {OrigPhoto}
            <p className="r-small">{memoFix['원본 그대로'] ? '보정 없음 (원본 그대로)' : '보정한 사진'}</p>
            {FixedPhoto}
            <p className="r-small">AI가 읽은 내용</p>
            {Reading}
            {rd && Clean}
          </>
        ) : <>{Paper}{Clean}</>)}
        {tab === 'clean' && (
          <>
            <div>
              <p className="r-small">손글씨 메모 {memoPhotos.length || 1}장에서 정리</p>
              <h2 className="r-h2" style={{ margin: '4px 0' }}>{recipeTitle}</h2>
              <p className="r-small">
                {rd ? `${rd.servings || '인분 미표시'} · 재료 ${rd.ingredients.length} · 순서 ${rd.steps.length}` : '4인분(추정) · 재료 7 · 순서 4'}
              </p>
            </div>
            {Reading}
            {(!hasPhoto || rd) && Clean}
            {rd ? Steps : (
              <section>
                <h3 className="r-h3">만드는 법</h3>
                <p style={{ marginTop: 8 }}>
                  1. 멸치물 자작하게 붓고{' '}
                  <button type="button" className="r-unread" onClick={() => setUnread(unread || '끓여')}>{unread || '○○'}</button>
                </p>
              </section>
            )}
            {rd ? (rd.tip && <div className="r-quote">“{rd.tip}” <span className="r-small">— 메모 · 비법</span></div>) : <div className="r-quote">“김치는 푹 신걸로!!” <span className="r-small">— 메모 마지막 줄 · 비법</span></div>}
          </>
        )}

        {Unclear}
      </Body>
      <MeasureSheet openId={sheetAt} onClose={() => setSheetAt(null)} onGo={setSheetAt} />
      <Foot>
        <div className="r-foot__row">
          <Btn disabled={hasPhoto && rs === 'loading'} onClick={() => navigate('/recipe/memo/layout')}>{hasPhoto && rs === 'loading' ? '읽는 중…' : '다음: 책에 싣는 방법'}</Btn>
        </div>
      </Foot>
    </Screen>
  );
}

/* ---------- R-09 ---------- */
const MODES = [
  { id: 'both', t: '원본과 정리본 함께', d: '필체는 감성으로, 정리본은 따라 하기 쉽게', rec: true },
  { id: 'orig', t: '원본 메모 그대로', d: '할머니 손글씨를 한 페이지 가득' },
  { id: 'clean', t: '정리된 레시피만', d: '깔끔한 기본 레시피형' },
];

export function MemoLayoutPage() {
  const { markSource, memoPhotos, memoFix, memoReading, memoReadingValid, recipeTitle } = useRecipe();
  const navigate = useNavigate();
  const [mode, setMode] = useState('both');
  const [pi, setPi] = useState(0);
  const fixed = useFixedUrls(memoPhotos, memoFix);
  const hasPhoto = memoPhotos.length > 0;
  const cur = memoPhotos[Math.min(pi, memoPhotos.length - 1)];
  const rd = hasPhoto && memoReadingValid ? memoReading : null;

  // 책 한 쪽 미리보기에 들어갈 정리 글: 읽은 내용이 있으면 그것, 없으면 샘플
  const lines = rd
    ? rd.ingredients.slice(0, 6).map((x) => ({ n: x.name || x.raw, a: x.estimate || x.written }))
    : MEMO_LINES.map((l) => ({ n: l.out, a: l.val }));
  const stepList = rd ? rd.steps.slice(0, 3) : ['멸치물 자작하게 붓고 끓여요'];

  const Photo = hasPhoto ? (
    <img src={fixed[cur.id] ?? cur.url} alt="메모 사진" style={{ width: '100%', height: '100%', objectFit: 'contain', background: '#efe6d3', display: 'block' }} />
  ) : (
    <div style={{ width: '100%', height: '100%', background: '#f1e3c6', display: 'grid', placeItems: 'center', color: 'var(--r-mute)', fontSize: 12 }}>메모 사진</div>
  );
  // 함께 보기에서는 칸이 작아서 줄 수를 줄이고, 한 줄에 다 안 들어가는 글은 …로 줄인다 (잘려 보이지 않게)
  const Clean = (big) => {
    const rows = big ? lines : lines.slice(0, 3);
    const stepsShown = big ? stepList : stepList.slice(0, 2);
    const one = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 };
    return (
      <div style={{ flex: 1, minHeight: 0, padding: big ? 16 : '8px 10px', display: 'flex', flexDirection: 'column', gap: big ? 4 : 3, fontSize: big ? 14 : 10, lineHeight: 1.35, overflow: 'hidden' }}>
        <b style={{ ...one, fontFamily: 'var(--font-serif)', fontSize: big ? 18 : 12 }}>{recipeTitle}</b>
        {rows.map((l, k) => (
          <span key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, borderBottom: '1px dotted var(--r-line)' }}>
            <span style={one}>{l.n}</span><span style={{ ...one, color: 'var(--r-mute)', flex: 'none', maxWidth: '45%' }}>{l.a}</span>
          </span>
        ))}
        {stepsShown.map((t, k) => <span key={k} style={big ? undefined : one}>{k + 1}. {t}</span>)}
      </div>
    );
  };

  return (
    <Screen>
      <RHeader title="수록 방식" />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>{'손글씨 메모를\n책에 어떻게 실을까요?'}</h2>
          <p className="r-lead">고르면 아래 미리보기가 바뀌어요 · 언제든 편집 화면에서 바꿀 수 있어요</p>
        </div>

        {/* 책 한 쪽 미리보기 */}
        <div aria-label="책 미리보기" style={{ alignSelf: 'center', width: '72%', aspectRatio: '3 / 4', background: '#fffdf8', borderRadius: 6, boxShadow: '0 6px 18px rgb(0 0 0 / .18), 0 0 0 1px var(--r-line)', display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 'none' }}>
          {mode === 'orig' && <div style={{ flex: 1, minHeight: 0 }}>{Photo}</div>}
          {mode === 'clean' && Clean(true)}
          {mode === 'both' && (
            <>
              <div style={{ flex: '0 0 42%', minHeight: 0 }}>{Photo}</div>
              {Clean(false)}
            </>
          )}
        </div>
        {hasPhoto && memoPhotos.length > 1 && (
          <span className="r-chips" style={{ justifyContent: 'center' }}>
            {memoPhotos.map((m, i) => (
              <button key={m.id} type="button" className={`r-chip ${i === Math.min(pi, memoPhotos.length - 1) ? 'is-on' : ''}`} onClick={() => setPi(i)}>사진 {i + 1}</button>
            ))}
          </span>
        )}

        {MODES.map((m) => (
          <button key={m.id} type="button" className={`r-opt ${mode === m.id ? 'is-on' : ''}`} onClick={() => setMode(m.id)}>
            <span className="r-icontile" style={{ width: 56, height: 72, flexDirection: 'column', gap: 4, fontSize: 10, color: 'var(--r-mute)' }}>
              {m.id !== 'clean' && <span style={{ width: 32, height: 26, background: '#f1e3c6', borderRadius: 3 }} />}
              {m.id !== 'orig' && <span style={{ width: 32, height: 22, background: 'var(--surface)', borderRadius: 3, border: '1px solid var(--r-line)' }} />}
            </span>
            <span className="r-grow">
              <span className="r-opt__t">{m.t}{m.rec && <Badge>기본</Badge>}</span>
              <span className="r-small">{m.d}</span>
            </span>
          </button>
        ))}
        <div className="r-notice r-notice--soft">
          <Icon name="check" size={18} /> 메모 사진 해상도가 충분해요 · 한 페이지 크기까지 선명하게 인쇄돼요
        </div>
      </Body>
      <Foot>
        <Btn onClick={() => { markSource('memo'); navigate('/recipe/collect'); }}>다음: 자료 모으기</Btn>
      </Foot>
    </Screen>
  );
}
