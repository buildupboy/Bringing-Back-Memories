// 영상 한 편을 AI 가 읽을 수 있게 준비해서 서버에 보낸다.
//   1) 일정 간격으로 장면 사진(프레임)을 뽑는다
//   2) 영상의 말소리를 16kHz 모노 WAV 로 줄여 서버 음성 인식으로 받아 쓴다 (키가 없으면 건너뜀)
//   3) 장면 사진 + 받아 쓴 말을 서버 AI 에 보내 재료·순서·한마디를 받는다
// 영상 파일 자체는 서버로 올리지 않는다. 브라우저에서 필요한 부분만 뽑아 보낸다.
import { analyzeVideo, transcribeSegments } from '../../api/recipe.api.js';

const CHUNK_SEC = 600; // 한 번에 받아 쓸 음성 길이(10분 ≈ 19MB, 음성 인식 25MB 제한 안)
const MAX_AUDIO_FILE = 300 * 1024 * 1024; // 이보다 큰 영상은 말소리 추출을 건너뛴다(브라우저 메모리)

const clamp = (n, a, b) => Math.min(b, Math.max(a, n));

function waitFor(el, ok, ms = 20000) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => { cleanup(); reject(new Error('timeout')); }, ms);
    const cleanup = () => { clearTimeout(t); el.removeEventListener(ok, done); el.removeEventListener('error', fail); };
    const done = () => { cleanup(); resolve(); };
    const fail = () => { cleanup(); reject(new Error('video error')); };
    el.addEventListener(ok, done);
    el.addEventListener('error', fail);
  });
}

async function withVideo(url, maxEdge, run) {
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';
  const metadata = waitFor(video, 'loadedmetadata');
  video.src = url;
  try {
    await metadata;
    if (!Number.isFinite(video.duration)) {
      const known = waitFor(video, 'durationchange', 8000);
      video.currentTime = 1e101;
      await known;
    }
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0 || !video.videoWidth) throw new Error('영상 길이와 화면을 읽을 수 없어요.');
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, maxEdge / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    const capture = async (at) => {
      const time = clamp(at, 0, Math.max(0, duration - 0.05));
      if (video.seeking || Math.abs(video.currentTime - time) > 0.001) {
        const seeked = waitFor(video, 'seeked', 15000);
        video.currentTime = time;
        await seeked;
      }
      if (video.readyState < 2) await waitFor(video, 'loadeddata', 15000);
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      return canvas;
    };
    return await run(duration, capture);
  } finally {
    video.removeAttribute('src');
    video.load();
  }
}

function extractFrames(url) {
  return withVideo(url, 768, async (duration, capture) => {
    // 잠깐 들어가는 재료도 놓치지 않도록 3초 간격 정도로 촘촘히 뽑는다 (서버는 30장까지 받는다)
    const count = clamp(Math.ceil(duration / 3), 16, 30);
    const frames = [];
    for (let i = 0; i < count; i += 1) {
      const time = (i + 0.5) * duration / count;
      const canvas = await capture(time);
      frames.push({ t: Math.round(time), jpeg: canvas.toDataURL('image/jpeg', 0.78).split(',')[1] });
    }
    return { durationSec: Math.max(1, Math.round(duration)), frames };
  });
}

export const videoTimeSeconds = (time) => String(time ?? '').split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0);
export function videoScenePhotos(video, reading, edits = []) {
  const scenes = edits.length ? edits.map((s) => ({ ...s, fromSec: videoTimeSeconds(s.from), toSec: videoTimeSeconds(s.to) })) : reading?.segments ?? [];
  return scenes.filter(({ fromSec, toSec }) => Number.isFinite(fromSec) && toSec > fromSec).map(({ scene, fromSec, toSec, note }) => ({
    id: `frame-${video.id}-${scene}-${fromSec}-${toSec}`,
    note, scene, at: (fromSec + toSec) / 2,
  }));
}

export function captureScenePhotos(video, candidates, signal) {
  return withVideo(video.url, 1280, async (_duration, capture) => {
    const photos = [];
    for (const candidate of candidates) {
      if (signal?.aborted) break;
      const canvas = await capture(candidate.at);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (blob) photos.push({ ...candidate, blob });
    }
    return photos;
  });
}

export function videoHighlightOptions(reading) {
  const highlights = reading?.highlights?.length ? reading.highlights : reading?.segments?.filter(({ scene }) => scene === 'cook' || scene === 'done').slice(0, 3) ?? [];
  return highlights.filter(({ fromSec, toSec }) => toSec > fromSec).map(({ title, note, fromSec, toSec }, i) => {
    const end = Math.min(toSec, fromSec + 60);
    return { id: i + 1, t: title || note || `추천 장면 ${i + 1}`, from: mmss(fromSec), to: mmss(end), sec: end - fromSec, rec: true, on: i === 0 };
  });
}

export function videoStorySuggestion(reading) {
  const source = reading?.videos?.find((video) => video.story?.body);
  return source ? { ...source.story, source: `${source.name} · ${mmss(source.story.atSec)}` } : null;
}

function wavOf(samples) {
  const buf = new ArrayBuffer(44 + samples.length * 2);
  const dv = new DataView(buf);
  const str = (o, s) => [...s].forEach((ch, i) => dv.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); dv.setUint32(4, 36 + samples.length * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, 16000, true); dv.setUint32(28, 32000, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) dv.setInt16(44 + i * 2, clamp(samples[i], -1, 1) * 0x7fff, true);
  return new Blob([buf], { type: 'audio/wav' });
}

// 말소리가 작거나 없는 구간 찾기: 2초 단위 소리 크기(RMS)를 보고, 영상 전체 중간값의 1/4 보다 작은 구간이 12초 이상 이어지면 "소리가 작은 부분"
function findQuiet(data) {
  const W = 2; // 창 길이(초)
  const win = 16000 * W;
  const rms = [];
  for (let s = 0; s + win / 2 < data.length; s += win) {
    let sum = 0;
    const end = Math.min(data.length, s + win);
    for (let i = s; i < end; i += 1) sum += data[i] * data[i];
    rms.push(Math.sqrt(sum / (end - s)));
  }
  if (rms.length < 8) return [];
  const sorted = [...rms].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  if (median < 0.01) return []; // 영상 전체가 조용하면 "일부만 작다"고 말할 수 없다
  const limit = median * 0.25;
  const total = Math.round(data.length / 16000);
  const out = [];
  let start = -1;
  for (let i = 0; i <= rms.length; i += 1) {
    const low = i < rms.length && rms[i] < limit;
    if (low && start < 0) start = i;
    if (!low && start >= 0) {
      if ((i - start) * W >= 12) out.push({ from: start * W, to: Math.min(i * W, total) });
      start = -1;
    }
  }
  return out.slice(0, 3);
}

// 영상의 소리를 10분씩 끊은 WAV 조각들 [{ start(초), wav }] 과 소리가 작은 구간. 소리가 없거나 풀 수 없으면 { chunks: [], quiet: null }.
async function audioChunks(blob) {
  if (blob.size > MAX_AUDIO_FILE) return { chunks: [], quiet: null };
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  let decoded;
  try {
    decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  } catch {
    return { chunks: [], quiet: null };
  } finally {
    ctx.close().catch(() => {});
  }
  const off = new OfflineAudioContext(1, Math.max(1, Math.ceil(decoded.duration * 16000)), 16000);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const data = (await off.startRendering()).getChannelData(0);
  const per = CHUNK_SEC * 16000;
  const out = [];
  for (let s = 0; s < data.length; s += per) out.push({ start: Math.round(s / 16000), wav: wavOf(data.subarray(s, Math.min(data.length, s + per))) });
  return { chunks: out, quiet: findQuiet(data) };
}

// 영상 한 편 → { servings, ingredients, steps, tip, tipAt, hadSpeech }
// video: { name, url } (url 은 브라우저에 보관된 영상의 blob 주소). onStep(문구)로 진행 상황을 알린다.
export async function readVideo(video, onStep = () => {}) {
  onStep('장면을 고르는 중');
  const blob = await (await fetch(video.url)).blob();
  const { durationSec, frames } = await extractFrames(video.url);

  let transcript = [];
  let quiet = null;
  try {
    const audio = await audioChunks(blob);
    const chunks = audio.chunks;
    quiet = audio.quiet;
    for (let i = 0; i < chunks.length; i += 1) {
      onStep(chunks.length > 1 ? `말소리를 글로 옮기는 중 (${i + 1}/${chunks.length})` : '말소리를 글로 옮기는 중');
      const { segments } = await transcribeSegments(chunks[i].wav);
      transcript.push(...segments.map((s) => ({ start: s.start + chunks[i].start, text: s.text })));
    }
  } catch {
    transcript = []; // 음성 인식 키가 없거나 실패 → 장면만으로 읽는다
  }

  onStep('AI가 영상을 읽는 중');
  const r = await analyzeVideo({ name: video.name, durationSec, frames, transcript });
  return { ...r, durationSec, quiet, hadSpeech: transcript.length > 0 };
}

// 고른 영상 전부를 읽어 영상별 결과(구간·소리 작은 부분·재료·순서)와 합친 결과를 만든다.
// videos: [{ id, name, url }]. 일부만 실패해도 나머지로 진행하고, 전부 실패하면 null.
export async function readAllVideos(videos, onStep = () => {}, onError = () => {}) {
  const agg = { sig: videos.map((v) => v.id).join(','), videos: [], servings: '', ingredients: [], steps: [], tip: '', tipAt: '', failed: 0, hadSpeech: false };
  let failure;
  for (let k = 0; k < videos.length; k += 1) {
    const v = videos[k];
    const tag = videos.length > 1 ? `영상 ${k + 1}/${videos.length} · ` : '';
    try {
      const r = await readVideo({ name: v.name, url: v.url }, (t) => onStep(`${tag}${t}`));
      agg.videos.push({ id: v.id, name: v.name, durationSec: r.durationSec, segments: r.segments, highlights: r.highlights, story: r.story, quiet: r.quiet, hadSpeech: r.hadSpeech });
      agg.ingredients.push(...r.ingredients);
      agg.steps.push(...r.steps);
      agg.servings = agg.servings || r.servings;
      if (!agg.tip && r.tip) { agg.tip = r.tip; agg.tipAt = r.tipAt; }
      agg.hadSpeech = agg.hadSpeech || r.hadSpeech;
    } catch (error) {
      agg.failed += 1;
      failure = error;
    }
  }
  if (agg.failed !== videos.length) return agg;
  if (failure) onError(failure);
  return null;
}

export const mmss = (sec) => {
  const t = Math.max(0, Math.round(Number(sec) || 0));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
};
const lenText = (sec) => (sec >= 60 ? `${Math.floor(sec / 60)}분 ${sec % 60}초` : `${sec}초`);

// AI 가 나눈 장면 구간(초) → 구간 수정 화면이 쓰는 모양
export function toEditableSegs(list = []) {
  return list.map((s, i) => ({ id: i + 1, scene: s.scene, from: mmss(s.fromSec), to: mmss(s.toSec), len: lenText(s.toSec - s.fromSec), note: s.note ?? '' }));
}
