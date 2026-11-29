// R-02 촬영 체크리스트 · R-03 영상 정리·장면 태그 · R-03-1 영상 구간 수정
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRecipe } from './RecipeContext.jsx';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import Toast, { useToast } from '../../components/common/Toast.jsx';
import { inviteUrl, shareLink } from '../gather/useGather.js';
import GapClip from './GapClip.jsx';
import { CHECKLIST, GAP, SCENES, SEGMENTS, VIDEOS } from './mock.js';
import { mmss, readAllVideos, toEditableSegs, videoTimeSeconds } from './videoRead.js';
import { Badge, Body, Btn, Foot, Icon, RHeader, Screen } from './ui.jsx';

function VideoSourceButtons({ onRecord, onPick }) {
  const fileRef = useRef(null);

  function pickFiles(event) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = '';
    if (files.length) onPick(files);
  }

  return (
    <>
      <input ref={fileRef} type="file" accept="video/*" multiple hidden onChange={pickFiles} />
      <Btn onClick={onRecord}>앱에서 바로 촬영하기</Btn>
      <Btn kind="line" onClick={() => fileRef.current?.click()}>앨범에서 영상 선택</Btn>
    </>
  );
}

/* ---------- R-02 ---------- */
export function VideoGuidePage() {
  const navigate = useNavigate();
  const { setPickedVideos } = useRecipe();
  const [loadingDemo, setLoadingDemo] = useState(false);
  const [demoError, setDemoError] = useState(false);
  const demoRequest = useRef(null);
  const toast = useToast();

  useEffect(() => () => demoRequest.current?.abort(), []);

  // 마이(가족 수집)의 링크 공유와 같은 방식: 공유창(카톡 등)을 열고, 안 열리면 링크를 복사한다.
  async function shareToFamily() {
    try {
      const result = await shareLink({
        url: inviteUrl('/recipe/video/guide'),
        title: 'RE · 요리 영상 촬영 가이드',
        text: '레시피북에 담을 요리 영상을 같이 찍어요. 이 7장면이 담기면 레시피가 정확해져요.',
      });
      if (result === 'copied') toast.show('링크와 안내 문구를 복사했어요. 카톡에 붙여넣어 주세요');
    } catch {
      toast.show('링크를 공유하지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  }

  const onPick = (files) => {
    demoRequest.current?.abort();
    setPickedVideos(files);
    navigate('/recipe/video/organize');
  };

  async function loadDemo() {
    const request = new AbortController();
    demoRequest.current = request;
    setLoadingDemo(true);
    setDemoError(false);
    try {
      const response = await fetch(`${import.meta.env.BASE_URL}media/recipe-demo.mp4`, { signal: request.signal });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('video/')) throw new Error('Unavailable demo');
      const blob = await response.blob();
      if (!request.signal.aborted) onPick([new File([blob], '인삼 닭고기 마라볶음.mp4', { type: 'video/mp4' })]);
    } catch {
      if (!request.signal.aborted) setDemoError(true);
    } finally {
      if (!request.signal.aborted) setLoadingDemo(false);
    }
  }

  return (
    <Screen>
      <RHeader title="요리 영상 올리기" />
      <Body>
        <div>
          <p className="r-eyebrow">찍기 전에 확인해요</p>
          <h2 className="r-h1" style={{ marginTop: 8 }}>{'이 7장면이 담기면\n레시피가 정확해져요'}</h2>
        </div>
        <ol className="r-steps">
          {CHECKLIST.map((c, i) => (
            <li key={c.t} className="is-on" style={{ alignItems: 'flex-start' }}>
              <span className="r-num">{i + 1}</span>
              <span>
                <b>{c.t}</b> {c.key && <Badge tone="warn">계량에 중요</Badge>}
                <br />
                <span className="r-small">{c.d}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="r-chips">
          {['가로로 세워두기', '조용한 곳에서', '밝은 장소'].map((t) => (
            <span key={t} className="r-chip">{t}</span>
          ))}
        </div>
        <button type="button" className="r-link" style={{ alignSelf: 'flex-start' }} onClick={shareToFamily}>
          가족에게 공유
        </button>
        <div className="r-card">
          <Btn kind="line" disabled={loadingDemo} onClick={loadDemo}>{loadingDemo ? '예시 영상 불러오는 중…' : '한국어 예시 영상으로 시작하기'}</Btn>
          <p className="r-small" style={{ marginTop: 8 }}>인삼 닭고기 마라볶음 · 1분 10초</p>
          {demoError && <p role="alert" className="r-small">예시 영상을 불러오지 못했어요. 다시 눌러주세요.</p>}
          <p className="r-small" style={{ marginTop: 8 }}>
            충청남도 금산군 · <a href="https://www.kogl.or.kr/recommend/recommendDivView.do?division=video&oc=&recommendIdx=54800" target="_blank" rel="noreferrer">삼계요리 레시피(오세득셰프)</a> (2021) · <a href="https://www.kogl.or.kr/info/licenseType1.do" target="_blank" rel="noreferrer">공공누리 제1유형</a> · 영상 일부 편집
          </p>
        </div>
      </Body>
      <Foot note="이미 찍어둔 영상도 괜찮아요 · 여러 개 선택 가능">
        <VideoSourceButtons onRecord={() => navigate('/recipe/video/record')} onPick={onPick} />
      </Foot>
      <Toast state={toast} />
    </Screen>
  );
}

/* ---------- R-03 ---------- */
export function VideoOrganizePage() {
  const navigate = useNavigate();
  const { pickedVideos, addPickedVideos, setGapScene, gapDone, markSource, videoReading, videoReadingValid, setVideoReading, videoSegs, gapInfo } = useRecipe();

  const realVideo = pickedVideos.length > 0; // 고른 영상이 있으면 실제 영상 (자료로 담기 전이라 sources.video 는 아직 false)
  const [addingVideo, setAddingVideo] = useState(false);
  const [failedVideos, setFailedVideos] = useState(null);
  const [retryCount, setRetryCount] = useState(0);
  const [progress, setProgress] = useState('');
  const [analysisError, setAnalysisError] = useState('');
  const rs = !realVideo || videoReadingValid ? 'idle' : failedVideos === pickedVideos ? 'error' : 'loading';

  // 영상 목록이 바뀌면 다시 분석하고 이전 목록의 결과는 적용하지 않는다.
  useEffect(() => {
    if (!pickedVideos.length || videoReadingValid) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      setProgress('');
      setAnalysisError('');
      const result = await readAllVideos(pickedVideos, (message) => {
        if (active) setProgress(message);
      }, (error) => {
        if (active && error.code) setAnalysisError(error.message);
      });
      if (!active) return;
      if (result) setVideoReading(result);
      else setFailedVideos(pickedVideos);
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [pickedVideos, retryCount, setVideoReading, videoReadingValid]);

  function retryReading() {
    setFailedVideos(null);
    setRetryCount((count) => count + 1);
  }

  const videos = pickedVideos.map((f) => {
    const result = videoReadingValid ? videoReading.videos?.find((x) => x.id === f.id) : null;
    const segments = videoSegs[f.id] ?? toEditableSegs(result?.segments);
    const durationOf = (segment) => videoTimeSeconds(segment.to) - videoTimeSeconds(segment.from);
    const total = segments.reduce((sum, segment) => sum + durationOf(segment), 0);
    return {
      id: f.id,
      name: f.name,
      len: result ? mmss(result.durationSec) : `${(f.size / 1024 / 1024).toFixed(1)}MB`,
      segs: total > 0 ? segments.map((segment) => [segment.scene, (durationOf(segment) / total) * 100]) : [],
    };
  });
  const [check, setCheck] = useState(false);
  const checkVideo = pickedVideos[gapInfo?.videoIndex ?? 0];
  if (!realVideo) return (
    <Screen>
      <RHeader title="영상 정리" />
      <Body><p className="r-lead">정리할 요리 영상을 먼저 올려주세요.</p></Body>
      <Foot><Btn onClick={() => navigate('/recipe/video/guide', { replace: true })}>요리 영상 올리기</Btn></Foot>
    </Screen>
  );
  return (
    <Screen>
      <RHeader title="영상 정리" />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>{`영상 ${videos.length}개를\n한 레시피로 묶었어요`}</h2>
          <p className="r-lead">{rs === 'loading' ? (progress || 'AI가 영상을 보고 있어요') : rs === 'error' ? '영상 분석을 마치지 못했어요.' : videos.some((v) => v.segs.length) ? 'AI가 영상 안의 장면을 구간별로 나눴어요. 틀린 곳만 고쳐주세요.' : '영상에서 요리 장면을 찾지 못했어요.'}</p>
        </div>
        <div className="r-legend">
          {Object.entries(SCENES).map(([k, v]) => (
            <span key={k}><i className={`sc-${k}`} />{v.label}</span>
          ))}
        </div>
        {videos.map((v) => (
          <div key={v.id} className="r-card r-vcard">
            <div className="r-row">
              <span className="r-thumb"><Icon name="play" /></span>
              <span className="r-grow">
                <b>{v.name}</b>
                <br />
                <span className="r-small">{v.len}</span>
              </span>
              {v.segs.length > 0 && <button type="button" className="r-link" onClick={() => navigate('/recipe/video/segments', { state: { videoId: v.id } })}>구간 수정 ›</button>}
            </div>
            <div className="r-seg">
              {v.segs.map(([scene, w], i) => (
                <i key={i} className={`sc-${scene}`} style={{ width: `${w}%` }} />
              ))}
            </div>
          </div>
        ))}
        {rs === 'loading' && <div className="r-card"><p className="r-small">영상을 읽는 중이에요… 길이에 따라 몇 분 걸릴 수 있어요</p></div>}
        {rs === 'error' && (
          <div className="r-notice">
            <Icon name="warn" size={18} />
            <span className="r-grow">{analysisError || '영상을 읽지 못했어요. 영상 형식과 서버 연결을 확인해 주세요.'}</span>
            <Btn small kind="line" onClick={retryReading}>다시 읽기</Btn>
          </div>
        )}
        {Boolean(videoReadingValid && videoReading.failed) && <p className="r-small">영상 {videoReading.failed}개를 읽지 못했어요. 분석된 영상만 레시피에 사용해요.</p>}
        {!gapDone && gapInfo && (
        <div className="r-notice">
          <Icon name="warn" size={18} />
          <span>{videos[gapInfo.videoIndex]?.name} {mmss(gapInfo.fromSec)}~{mmss(gapInfo.toSec)} 소리가 작아요 · <button type="button" className="r-link" onClick={() => { setGapScene(null); setCheck(true); }}>이 부분 다시 보기</button></span>
        </div>
        )}
        <Btn kind="line" onClick={() => setAddingVideo(true)}>+ 영상 추가하기</Btn>
      </Body>
      <Foot note="원본 영상은 그대로 보관돼요 · QR에 넣을 부분은 나중에 골라요">
        <Btn disabled={rs !== 'idle'} onClick={() => { markSource('video'); navigate('/recipe/collect'); }}>{rs === 'loading' ? 'AI가 읽는 중…' : '다음: 자료 모으기'}</Btn>
      </Foot>

      <BottomSheet open={addingVideo} onClose={() => setAddingVideo(false)} title="영상 추가하기">
        <div className="r-sheet">
          <VideoSourceButtons
            onRecord={() => {
              setAddingVideo(false);
              navigate('/recipe/video/record', { state: { fromOrganize: true } });
            }}
            onPick={(files) => {
              addPickedVideos(files);
              setAddingVideo(false);
            }}
          />
        </div>
      </BottomSheet>

      <BottomSheet open={check} onClose={() => setCheck(false)} title={`소리가 작은 부분 (${mmss(gapInfo?.fromSec)}~${mmss(gapInfo?.toSec)})`}>
        <div className="r-sheet">
          {checkVideo && gapInfo && <video key={checkVideo.url} src={`${checkVideo.url}#t=${gapInfo.fromSec},${gapInfo.toSec}`} controls playsInline preload="metadata" style={{ width: '100%', borderRadius: 12, background: '#000' }} />}
          <p className="r-small">어떤 말씀이었는지 확인하고, 아래 방법 중 하나로 보충해 주세요.</p>
          <Btn onClick={() => { setCheck(false); navigate('/recipe/voice', { state: { gap: true } }); }}>말로 보충하기</Btn>
          <Btn kind="line" onClick={() => { setCheck(false); navigate('/recipe/write', { state: { gap: true } }); }}>글로 보충하기</Btn>
          <Btn kind="line" onClick={() => { setCheck(false); navigate('/recipe/video/segments', { state: { gap: true, videoId: checkVideo?.id } }); }}>구간 수정으로 고치기</Btn>
        </div>
      </BottomSheet>
    </Screen>
  );
}

/* ---------- R-03-1 ---------- */
export function VideoSegmentsPage() {
  const navigate = useNavigate();
  const { pickedVideos, setGapDone, videoReading, videoReadingValid, videoSegs, setVideoSegs } = useRecipe();
  const { videoId, gap } = useLocation().state ?? {};
  // 고른 영상이 있으면 그 파일을 재생한다. 샘플(목업)이면 재생할 실제 파일이 없다.
  const video = pickedVideos.find((v) => v.id === videoId) ?? pickedVideos[0];
  const realVideo = pickedVideos.length > 0;
  // 실제 영상: 사용자가 이전에 고친 구간 → 없으면 AI 가 나눈 구간. 샘플은 목업 구간.
  const initial = (() => {
    if (!(realVideo && video)) return SEGMENTS;
    const r = videoReadingValid ? videoReading.videos?.find((x) => x.id === video.id) : null;
    return videoSegs[video.id] ?? toEditableSegs(r?.segments);
  })();
  const [segs, setSegs] = useState(initial);
  // 처음 선택: 보충하러 왔으면 소리가 작은 구간이 들어 있는 구간, 아니면 첫 구간 (샘플은 3번)
  const [sel, setSel] = useState(() => {
    if (initial === SEGMENTS) return 3; // 3번 구간(05:20~07:30)이 보충 구간 07:00 을 포함한다
    return (gap ? initial.find((x) => GAP.fromSec >= videoTimeSeconds(x.from) && GAP.fromSec < videoTimeSeconds(x.to)) : null)?.id ?? initial[0]?.id;
  });
  const [sheet, setSheet] = useState(false);
  const [history, setHistory] = useState([]);
  const vref = useRef(null);
  const [pos, setPos] = useState(0); // 현재 재생 위치(초)

  const toSec = videoTimeSeconds;
  const total = Math.max(1, ...segs.map((s) => toSec(s.to)));
  // 구간을 고르면 영상도 그 구간 시작으로 옮긴다.
  const pick = (s) => {
    setSel(s.id);
    if (vref.current) vref.current.currentTime = toSec(s.from);
    setPos(toSec(s.from));
  };
  // 타임라인을 누르거나 끌면 그 위치로 영상(있으면)과 재생 표시를 옮긴다. 영상이 없는 샘플 모드에서도 표시·구간 선택은 움직인다.
  const tlRef = useRef(null);
  const dragging = useRef(false);
  const seekAt = (clientX) => {
    const r = tlRef.current.getBoundingClientRect();
    const t = Math.min(Math.max((clientX - r.left) / r.width, 0), 1) * total;
    if (vref.current) vref.current.currentTime = t;
    setPos(t);
    const hit = segs.find((s) => t >= toSec(s.from) && t < toSec(s.to));
    if (hit) setSel(hit.id);
  };
  // 재생 중 위치가 바뀌면 그 시간이 속한 구간을 자동 선택한다. (편집 창이 열려 있을 땐 그대로)
  const onTime = (e) => {
    const t = e.currentTarget.currentTime;
    setPos(t);
    if (sheet) return;
    const cur = segs.find((s) => s.id === sel);
    if (cur && t >= toSec(cur.from) && t < toSec(cur.to)) return;
    const hit = segs.find((s) => t >= toSec(s.from) && t < toSec(s.to));
    if (hit) setSel(hit.id);
  };

  const commit = (next) => {
    setHistory((h) => [...h, segs]);
    setSegs(next);
  };
  const idx = segs.findIndex((s) => s.id === sel);
  const current = segs[idx];

  const merge = () => {
    if (idx < 1) return;
    const next = [...segs];
    next.splice(idx - 1, 2, { ...segs[idx - 1], to: current.to, len: '합쳐짐' });
    commit(next);
    setSel(segs[idx - 1].id);
  };
  const split = () => {
    if (!current) return;
    const at = Math.round(pos);
    const start = toSec(current.from);
    const end = toSec(current.to);
    if (at <= start || at >= end) return;
    const nid = Math.max(...segs.map((s) => s.id)) + 1;
    const next = [...segs];
    next.splice(idx, 1, { ...current, to: mmss(at), len: `${at - start}초` }, { ...current, id: nid, from: mmss(at), len: `${end - at}초` });
    commit(next);
  };
  const remove = () => {
    if (segs.length <= 1) return;
    commit(segs.filter((s) => s.id !== sel));
    setSel(segs[idx === 0 ? 1 : idx - 1].id);
    setSheet(false);
  };
  // 설명은 타이핑마다 되돌리기 기록을 쌓지 않고 바로 반영한다.
  const setNote = (note) => setSegs((list) => list.map((s) => (s.id === sel ? { ...s, note } : s)));
  const setScene = (scene) => {
    commit(segs.map((s) => (s.id === sel ? { ...s, scene } : s)));
    setSheet(false);
  };

  return (
    <Screen>
      <RHeader
        title="구간 수정"
        left="close"
        right="되돌리기"
        onRight={() => {
          if (!history.length) return;
          setSegs(history.at(-1));
          setHistory((h) => h.slice(0, -1));
        }}
      />
      <Body>
        <div className="r-player">
          {video ? (
            <video ref={vref} onTimeUpdate={onTime} key={`${video.url}${gap}`} src={gap ? `${video.url}#t=${GAP.fromSec}` : video.url} controls playsInline preload="metadata" style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'contain' }} />
          ) : (
            <>
              <Icon name="play" size={40} />
              <div className="r-player__cap"><span>샘플 영상 · 재생할 파일이 없어요</span><span>07:02 / 12:06</span></div>
            </>
          )}
        </div>
        {gap && (
          <div className="r-notice">
            <Icon name="warn" size={18} />
            <span>{GAP.from}~{GAP.to}가 소리가 작아 AI가 잘 못 알아들었어요. 영상을 보고 장면 이름과 설명을 고쳐주세요</span>
          </div>
        )}
        <div
          ref={tlRef}
          className="r-timeline"
          role="group"
          aria-label="구간 타임라인 (끌어서 이동)"
          style={{ touchAction: 'none', cursor: 'pointer' }}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dragging.current = true; seekAt(e.clientX); }}
          onPointerMove={(e) => dragging.current && seekAt(e.clientX)}
          onPointerUp={() => { dragging.current = false; }}
          onPointerCancel={() => { dragging.current = false; }}
        >
          {segs.map((s, i) => (
            <button key={s.id} type="button" className={`sc-${s.scene} ${s.id === sel ? 'is-on' : ''}`} style={{ flex: Math.max(toSec(s.to) - toSec(s.from), 1) }} onClick={(e) => e.detail === 0 && pick(s)} aria-label={`${i + 1}번 구간 ${SCENES[s.scene].label} ${s.from}로 이동`}>
              {i + 1}
            </button>
          ))}
          <i className="r-timeline__head" style={{ left: `${Math.min(pos / total, 1) * 100}%` }} />
        </div>
        {current && (
          <p className="r-small" aria-live="polite">
            <b>{idx + 1}번 구간</b> · {SCENES[current.scene].label} · {current.from} – {current.to} ({current.len}) · 현재 {String(Math.floor(pos / 60)).padStart(2, '0')}:{String(Math.floor(pos % 60)).padStart(2, '0')}
          </p>
        )}
        <div className="r-tools">
          <button type="button" onClick={split} disabled={!current || Math.round(pos) <= toSec(current.from) || Math.round(pos) >= toSec(current.to)}>여기서 나누기</button>
          <button type="button" onClick={merge} disabled={idx < 1}>앞 구간과 합치기</button>
          <button type="button" onClick={remove} disabled={segs.length <= 1}>구간 삭제</button>        </div>
        <div className="r-col" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {segs.map((s, n) => (
            <button key={s.id} type="button" className={`r-seglist__item ${s.id === sel ? 'is-on' : ''}`} onClick={() => pick(s)} onDoubleClick={() => setSheet(true)}>
              <span className="r-row">
                <b>{n + 1}</b>
                <span
                  role="button"
                  tabIndex={0}
                  className={`r-tag sc-${s.scene}`}
                  onClick={(e) => { e.stopPropagation(); pick(s); setSheet(true); }}
                  onKeyDown={(e) => e.key === 'Enter' && (pick(s), setSheet(true))}
                >
                  {SCENES[s.scene].label}
                </span>
                <span className="r-small r-grow">{s.from} – {s.to} · {s.len}</span>
                <span
                  role="button"
                  tabIndex={0}
                  className="r-link"
                  onClick={(e) => { e.stopPropagation(); pick(s); setSheet(true); }}
                  onKeyDown={(e) => e.key === 'Enter' && (e.stopPropagation(), pick(s), setSheet(true))}
                >
                  수정 ✎
                </span>
              </span>
              <span className="r-small">{s.note || '설명을 입력해 주세요'}</span>
            </button>
          ))}
        </div>
      </Body>
      <Foot>
        <Btn onClick={() => { if (realVideo && video) setVideoSegs(video.id, segs); if (gap) setGapDone(true); navigate('/recipe/video/organize'); }}>저장</Btn>
      </Foot>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} title="이 구간은 어떤 장면인가요?">
        {current && (
          <div className="r-sheet">
            <p className="r-small">{current.from} – {current.to} · {current.len}</p>
            <p className="r-lead">현재 장면은 ‘{SCENES[current.scene].label}’으로 분류돼 있어요. 여기서 장면 종류와 설명을 바꿀 수 있어요.</p>
            <div className="r-compare">
              {Object.entries(SCENES).map(([k, v]) => (
                <button key={k} type="button" className={current.scene === k ? 'is-on' : ''} onClick={() => setScene(k)}>
                  <span className={`r-tag sc-${k}`} style={{ alignSelf: 'flex-start' }}>{v.label}</span>
                  <span className="r-small">{v.desc}</span>
                </button>
              ))}
            </div>
            <input className="r-field" placeholder="장면 설명 예) 돼지고기와 김치 볶기" value={current.note} onChange={(e) => setNote(e.target.value)} />
            <div className="r-foot__row">
              <Btn kind="ghost" onClick={remove}>구간 삭제</Btn>
              <Btn onClick={() => setSheet(false)}>확인</Btn>
            </div>
          </div>
        )}
      </BottomSheet>
    </Screen>
  );
}
