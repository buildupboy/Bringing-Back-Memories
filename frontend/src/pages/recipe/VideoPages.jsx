// R-02 촬영 체크리스트 · R-03 영상 정리·장면 태그 · R-03-1 영상 구간 수정
import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useRecipe } from './RecipeContext.jsx';
import BottomSheet from '../../components/common/BottomSheet.jsx';
import GapClip from './GapClip.jsx';
import { CHECKLIST, GAP, SCENES, SEGMENTS, VIDEOS } from './mock.js';
import { mmss, readAllVideos, toEditableSegs } from './videoRead.js';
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

  const onPick = (files) => {
    setPickedVideos(files);
    navigate('/recipe/video/organize');
  };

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
        <button type="button" className="r-link" style={{ alignSelf: 'flex-start' }}>
          가족에게 공유
        </button>
      </Body>
      <Foot note="이미 찍어둔 영상도 괜찮아요 · 여러 개 선택 가능">
        <VideoSourceButtons onRecord={() => navigate('/recipe/video/record')} onPick={onPick} />
        {/* 테스트용 영상이 없을 때: 개발 서버에서만 보인다. 목업 영상 3개로 바로 다음 화면. */}
        {import.meta.env.DEV && (
          <Btn kind="line" onClick={() => { setPickedVideos([]); navigate('/recipe/video/organize'); }}>샘플 영상으로 테스트 (개발용)</Btn>
        )}
      </Foot>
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
  const rs = !realVideo || videoReadingValid ? 'idle' : failedVideos === pickedVideos ? 'error' : 'loading';

  // 영상 목록이 바뀌면 다시 분석하고 이전 목록의 결과는 적용하지 않는다.
  useEffect(() => {
    if (!pickedVideos.length || videoReadingValid) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      setProgress('');
      const result = await readAllVideos(pickedVideos, (message) => {
        if (active) setProgress(message);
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

  // 영상 목록: 실제 영상은 AI(또는 사용자가 고친) 구간으로 막대를 그리고, 샘플은 목업 그대로
  const videos = realVideo
    ? pickedVideos.map((f) => {
        const r = videoReadingValid ? videoReading.videos?.find((x) => x.id === f.id) : null;
        const segs = videoSegs[f.id] ?? (r ? toEditableSegs(r.segments) : null);
        const total = r?.durationSec || 0;
        const toSec = (t) => t.split(':').reduce((acc, n) => acc * 60 + Number(n), 0);
        return {
          id: f.id,
          name: f.name,
          len: total ? mmss(total) : `${(f.size / 1024 / 1024).toFixed(1)}MB`,
          segs: segs ? segs.map((x) => [x.scene, ((toSec(x.to) - toSec(x.from)) / Math.max(1, segs.reduce((a2, y) => a2 + toSec(y.to) - toSec(y.from), 0))) * 100]) : [],
        };
      })
    : pickedVideos.length
      ? pickedVideos.map((f, i) => ({ ...VIDEOS[i % VIDEOS.length], id: f.id, name: f.name, len: `${(f.size / 1024 / 1024).toFixed(1)}MB` }))
      : VIDEOS;
  const [check, setCheck] = useState(false);
  const checkVideo = realVideo ? pickedVideos[gapInfo?.videoIndex ?? 0] : (pickedVideos[1] ?? pickedVideos[0]);
  return (
    <Screen>
      <RHeader title="영상 정리" />
      <Body>
        <div>
          <h2 className="r-h1" style={{ marginBottom: 8 }}>{`영상 ${videos.length}개를\n한 레시피로 묶었어요`}</h2>
          <p className="r-lead">{rs === 'loading' ? (progress || 'AI가 영상을 보고 있어요') : 'AI가 영상 안의 장면을 구간별로 나눴어요. 틀린 곳만 고쳐주세요'}</p>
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
              <button type="button" className="r-link" onClick={() => navigate('/recipe/video/segments', { state: { videoId: v.id } })}>구간 수정 ›</button>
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
            <span className="r-grow">영상을 읽지 못했어요. 영상 형식이 열리지 않거나 서버에 연결되지 않았어요.</span>
            <Btn small kind="line" onClick={retryReading}>다시 읽기</Btn>
          </div>
        )}
        {!gapDone && (realVideo ? Boolean(gapInfo) : true) && (
        <div className="r-notice">
          <Icon name="warn" size={18} />
          <span>{realVideo ? videos[gapInfo.videoIndex]?.name : (videos[1]?.name ?? videos[0].name)} {GAP.from}~{GAP.to} 소리가 작아요 · <button type="button" className="r-link" onClick={() => { setGapScene(null); setCheck(true); }}>이 부분 다시 보기</button></span>
        </div>
        )}
        <Btn kind="line" onClick={() => setAddingVideo(true)}>+ 영상 추가하기</Btn>
      </Body>
      <Foot note="원본 영상은 그대로 보관돼요 · QR에 넣을 부분은 나중에 골라요">
        <Btn disabled={rs === 'loading'} onClick={() => { markSource('video'); navigate('/recipe/collect'); }}>{rs === 'loading' ? 'AI가 읽는 중…' : '다음: 자료 모으기'}</Btn>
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

      <BottomSheet open={check} onClose={() => setCheck(false)} title={`소리가 작은 부분 (${GAP.from}~${GAP.to})`}>
        <div className="r-sheet">
          {checkVideo ? (
            // #t=시작,끝 : 해당 구간만 재생된다. 영상이 더 짧으면 처음부터 재생된다.
            <video key={checkVideo.url} src={`${checkVideo.url}#t=${GAP.fromSec},${GAP.toSec}`} controls playsInline preload="metadata" style={{ width: '100%', borderRadius: 12, background: '#000' }} />
          ) : (
            <p className="r-lead">샘플 영상이라 재생할 파일이 없어요. 앨범에서 영상을 고르면 이 구간을 바로 볼 수 있어요.</p>
          )}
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
    return videoSegs[video.id] ?? (r ? toEditableSegs(r.segments) : SEGMENTS);
  })();
  const [segs, setSegs] = useState(initial);
  // 처음 선택: 보충하러 왔으면 소리가 작은 구간이 들어 있는 구간, 아니면 첫 구간 (샘플은 3번)
  const [sel, setSel] = useState(() => {
    if (initial === SEGMENTS) return 3; // 3번 구간(05:20~07:30)이 보충 구간 07:00 을 포함한다
    const toS = (t) => t.split(':').reduce((acc, n) => acc * 60 + Number(n), 0);
    return (gap ? initial.find((x) => GAP.fromSec >= toS(x.from) && GAP.fromSec < toS(x.to)) : null)?.id ?? initial[0].id;
  });
  const [sheet, setSheet] = useState(false);
  const [history, setHistory] = useState([]);
  const vref = useRef(null);
  const [pos, setPos] = useState(0); // 현재 재생 위치(초)

  const toSec = (t) => t.split(':').reduce((a, n) => a * 60 + Number(n), 0);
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
    const nid = Math.max(...segs.map((s) => s.id)) + 1;
    const next = [...segs];
    next.splice(idx + 1, 0, { ...current, id: nid, len: '분할됨' });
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
          <button type="button" onClick={split}>여기서 나누기</button>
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
            <p className="r-lead">AI는 ‘조리 과정’으로 봤어요. 장면 이름은 레시피 단계와 QR 추천에 쓰여요</p>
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
