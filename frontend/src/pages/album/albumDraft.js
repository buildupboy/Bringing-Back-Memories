import { useSyncExternalStore } from 'react';
import { ALBUM_PAPERS, changePageLayout, changePageTexts, changeSlotBox, changeSlotCrop, createAlbumPages, resetPageBoxes, getAlbumCoverage, getMinimumAlbumPages, matchesAlbumLayoutSpec, moveAlbumPhoto, removeAlbumPhoto, replaceAlbumPhoto } from './albumLayout.js';
import { emptyAlbumApplication, validateAlbumApplication } from './albumApplication.js';
import { clearSavedDraft, loadSavedDraft, saveDraft } from './albumStorage.js';
import { supabase } from '../../lib/supabase.js';
import { COVER_FONTS, defaultCoverCrop, sanitizeCoverField, withCoverDefaults } from './albumCover.js';
import { computeSimilarHash } from './albumSimilarity.js';

const year = new Date().getFullYear();
const HISTORY_LIMIT = 30;
function emptyHistory() { return { past: [], future: [] }; }

// 페이지 구성을 바꿀 때마다 이전 구성을 기록한다. (되돌리기/다시 실행용)
// mergeKey 가 바로 앞 편집과 같으면(같은 글상자에 이어서 입력, 같은 슬라이더를 계속 움직임) 기록을 하나로 묶는다.
let lastMergeKey = null;
function applyPages(current, pages, mergeKey = null) {
  const merge = mergeKey && mergeKey === lastMergeKey && current.pageHistory.past.length;
  lastMergeKey = mergeKey;
  return {
    ...current,
    albumDesign: { ...current.albumDesign, pages, confirmed: false, coverComplete: false },
    pageHistory: merge ? { ...current.pageHistory, future: [] } : { past: [...current.pageHistory.past, current.albumDesign.pages].slice(-HISTORY_LIMIT), future: [] },
  };
}

// 기록 속 구성이 지금 앨범의 사진과 맞는지 확인한다. (사진이 제거된 뒤 되돌리면 없는 사진이 들어올 수 있다)
function isUsableLayout(pages, selectedIds) {
  const coverage = getAlbumCoverage(pages, selectedIds);
  return !coverage.extra.length && !coverage.duplicates.length;
}

function createInitialState() {
  return {
  ready: false,
  pageHistory: emptyHistory(),
  lastPath: '',
  serverProjectId: null,
  pendingServerDeletes: [],
  serverRestoreSignature: '',
  serverSpecSignature: '',
  albumId: globalThis.crypto?.randomUUID?.() || 'local-album',
  mode: null,
  recurring: { name: '', startDate: '', cycle: '매년', firstYear: String(year), notification: true },
  photos: [],
  excludedIds: [],
  selectedIds: [],
  selectionComplete: false,
  inviteCode: '', // 가족 초대 주소의 토큰 (서버가 발급, 원문은 만들 때만 알 수 있어 이 기기에만 보관)
  inviteExpiresAt: '',
  mailRequest: { name: '', contact: '', quantity: '', note: '' },
  photoInfo: {},
  questionChoices: {},
  aiQuestions: {},
  answers: {},
  recordings: [],
  transcripts: {},
  qrLinks: {},
  voiceQrPhotoIds: [], // 목소리 QR 을 달기로 고른 사진
  videoQrPhotoIds: [],
  videoQrVideos: {},
  videoQrStatus: {},
  contentSkipped: false,
  contentComplete: false,
  restoration: { targetIds: [], options: ['color'], confirmed: false, skipped: false, runRequested: false, expert: null, retryCount: 0 },
  albumDesign: { size: 'square', paper: ALBUM_PAPERS[0].id, pageCount: 1, pageCountCustomized: false, pages: [], generatedSpec: null, confirmed: false, cover: { style: 'classic', title: '우리 가족의 사진첩', photoId: null }, coverComplete: false },
  application: { values: { ...emptyAlbumApplication }, revision: 0, reviewedRevision: null, reviewedAlbumSignature: null, submitted: false },
  };
}

let state = createInitialState();
const listeners = new Set();
const subscribe = (listener) => { listeners.add(listener); return () => listeners.delete(listener); };
const getSnapshot = () => state;

// 작업 내용은 로그인한 계정별로 저장한다. owner 는 계정 id, 로그인하지 않았으면 null.
let owner = null;
let loadToken = 0;

let saveTimer = null;
function scheduleSave() {
  clearTimeout(saveTimer);
  const target = owner;
  saveTimer = setTimeout(() => {
    if (state.photos.length) saveDraft(state, target); else clearSavedDraft(target);
  }, 500);
}

function change(update) {
  state = update(state);
  listeners.forEach((listener) => listener());
  if (state.ready) scheduleSave();
}

// 다른 계정 · 지워진 서버 사진첩에 묶여 있던 연결(서버 id)을 모두 끊는다. 사진 파일은 그대로라서 다음 저장 때 새 사진첩에 다시 올라간다.
function detachFromServer(target) {
  return {
    ...target,
    serverProjectId: null, pendingServerDeletes: [], serverRestoreSignature: '', serverSpecSignature: '', inviteCode: '', inviteExpiresAt: '',
    photos: target.photos.map(({ serverId: _photo, ...photo }) => photo),
    recordings: target.recordings.map(({ serverId: _recording, ...item }) => item),
    videoQrVideos: Object.fromEntries(Object.entries(target.videoQrVideos).map(([id, { serverId: _video, ...video }]) => [id, video])),
  };
}

const revokeUrls = (target) => {
  target.photos.forEach((photo) => { if (photo.source !== 'demo' && photo.url) URL.revokeObjectURL(photo.url); });
  target.recordings.forEach((item) => URL.revokeObjectURL(item.url));
  Object.values(target.videoQrVideos).forEach((video) => URL.revokeObjectURL(video.url));
};

// 저장해 둔 작업을 불러온다. 끝나기 전에는 state.ready 가 false 라서 화면은 대기 상태로 둔다.
// 계정이 바뀌면 이전 계정의 작업은 그 계정 칸에 저장해 두고, 새 계정의 작업을 불러온다.
async function loadFor(nextOwner) {
  const token = ++loadToken;
  const previous = state;
  const previousOwner = owner;
  clearTimeout(saveTimer);
  owner = nextOwner;
  state = { ...createInitialState(), ready: false };
  listeners.forEach((listener) => listener());
  if (previous.ready && previous.photos.length) await saveDraft(previous, previousOwner);
  revokeUrls(previous);
  let saved = await loadSavedDraft(nextOwner);
  // 로그인하지 않은 채 모아 둔 사진이 있고 이 계정에 저장된 작업이 없으면 이 계정의 작업으로 가져온다.
  if (!saved && nextOwner && previousOwner === null) {
    const guest = await loadSavedDraft(null);
    if (guest?.photos?.length) { saved = detachFromServer(guest); await saveDraft(saved, nextOwner); await clearSavedDraft(null); } // 다른 계정이 만든 서버 사진첩과는 연결을 끊는다.
  }
  if (token !== loadToken) return; // 그 사이 계정이 또 바뀌었다.
  state = { ...createInitialState(), ...(saved || {}), ready: true };
  listeners.forEach((listener) => listener());
}

if (supabase) {
  supabase.auth.getSession().then(({ data }) => {
    loadFor(data.session?.user?.id ?? null);
    supabase.auth.onAuthStateChange((_event, session) => {
      const next = session?.user?.id ?? null;
      if (next !== owner) loadFor(next);
    });
  });
} else {
  loadFor(null);
}

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
}

function albumOrderSignature(draft) {
  return JSON.stringify({
    albumId: draft.albumId, mode: draft.mode, selectedIds: draft.selectedIds, excludedIds: draft.excludedIds,
    mailRequest: draft.mailRequest,
    photoInfo: draft.photoInfo, design: draft.albumDesign, qrLinks: draft.qrLinks,
    recordingIds: draft.recordings.map((recording) => recording.id),
    videoQrPhotoIds: draft.videoQrPhotoIds, videoQrVideoIds: Object.keys(draft.videoQrVideos), videoQrStatus: draft.videoQrStatus,
    restorationTargets: draft.restoration.targetIds, restorationOptions: draft.restoration.options,
  });
}

function keepRestorationPhotos(restoration, selectedIds) {
  const valid = (id) => selectedIds.includes(id);
  return {
    ...restoration,
    targetIds: restoration.targetIds.filter(valid),
    confirmed: false,
  };
}

function recommendPages(design, photoCount) {
  return design.pageCountCustomized ? design : { ...design, pageCount: getMinimumAlbumPages(photoCount) };
}

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

async function readPhoto(file) {
  if (!allowedTypes.has(file.type)) throw new Error(`${file.name}: 지원하지 않는 이미지 형식이에요.`);
  const bytes = await file.arrayBuffer();
  if (!bytes.byteLength) throw new Error(`${file.name}: 빈 파일은 추가할 수 없어요.`);
  const hash = globalThis.crypto?.subtle
    ? Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes)), (byte) => byte.toString(16).padStart(2, '0')).join('')
    : null;
  let dimensions = {};
  if (globalThis.createImageBitmap) {
    try {
      const bitmap = await createImageBitmap(file);
      dimensions = { width: bitmap.width, height: bitmap.height };
      bitmap.close();
    } catch { /* 미리보기는 기존 이미지 로딩에 맡긴다. */ }
  }
  const url = URL.createObjectURL(file);
  const similarHash = await computeSimilarHash(file);
  return {
    id: makeId(), file, url, name: file.name, similarHash, source: 'local', method: 'upload', participant: '나', ...dimensions,
    duplicateKey: hash ? `sha256:${hash}` : `metadata:${file.name}:${file.size}:${file.lastModified}:${file.type}`,
    duplicateType: hash ? 'same-file' : 'possible-file',
  };
}

export const albumDraft = {
  snapshot: () => state,
  subscribe,
  // 서버 저장 결과(서버 id)를 기록한다. 화면 데이터와 편집 상태는 건드리지 않는다.
  clearServerDeletes(ids) { change((current) => ({ ...current, pendingServerDeletes: current.pendingServerDeletes.filter((id) => !ids.includes(id)) })); },
  markRestoreSynced(signature) { change((current) => ({ ...current, serverRestoreSignature: signature })); },
  // 서버에서 찾을 수 없는 사진첩(다른 계정의 것이거나 지워진 것)에 묶여 있으면 연결을 끊는다.
  detachFromServer() { change((current) => detachFromServer(current)); },
  markSpecSynced(signature) { change((current) => ({ ...current, serverSpecSignature: signature })); },
  setServerProjectId(id) { change((current) => ({ ...current, serverProjectId: id })); },
  markPhotoSynced(photoId, serverId) {
    change((current) => ({ ...current, photos: current.photos.map((photo) => (photo.id === photoId ? { ...photo, serverId } : photo)) }));
  },
  markRecordingSynced(recordingId, serverId) {
    change((current) => ({ ...current, recordings: current.recordings.map((item) => (item.id === recordingId ? { ...item, serverId } : item)) }));
  },
  markVideoSynced(photoId, serverId) {
    change((current) => (current.videoQrVideos[photoId] ? { ...current, videoQrVideos: { ...current.videoQrVideos, [photoId]: { ...current.videoQrVideos[photoId], serverId } } } : current));
  },
  setLastPath(path) {
    if (state.lastPath === path) return;
    change((current) => ({ ...current, lastPath: path }));
  },
  reset() {
    revokeUrls(state);
    clearTimeout(saveTimer);
    clearSavedDraft(owner);
    state = { ...createInitialState(), ready: true };
    listeners.forEach((listener) => listener());
  },
  setMode(mode) { change((current) => ({ ...current, mode })); },
  setRecurring(field, value) {
    change((current) => ({ ...current, recurring: { ...current.recurring, [field]: value } }));
  },
  async addFiles(files) {
    const results = await Promise.allSettled(Array.from(files, readPhoto));
    const added = results.filter((result) => result.status === 'fulfilled').map((result) => result.value);
    const errors = results.filter((result) => result.status === 'rejected').map((result) => result.reason?.message || '사진을 읽지 못했어요.');
    const previous = state.photos;
    const repeated = added.filter((photo, index) => previous.some((item) => item.duplicateKey === photo.duplicateKey)
      || added.slice(0, index).some((item) => item.duplicateKey === photo.duplicateKey)).length;
    if (added.length) change((current) => ({ ...current, photos: [...current.photos, ...added], selectionComplete: false }));
    return { added: added.length, repeated, errors };
  },
  addDemoPhotos() {
    if (state.photos.some((photo) => photo.source === 'demo')) return;
    const base = '/demo';
    const samples = [
      { file: 'photos/01-family-dinner.jpg', name: '명절 가족 식사', participant: '엄마', duplicateKey: 'demo:family-dinner' },
      { file: 'photos/01-family-dinner-copy.jpg', name: '명절 가족 식사 (같은 사진)', participant: '아빠', duplicateKey: 'demo:family-dinner' },
      { file: 'photos/02-beach-trip.jpg', name: '여름 바닷가 여행', participant: '동생', duplicateKey: 'demo:beach' },
      { file: 'photos/03-grandparents.jpg', name: '할머니·할아버지 댁', participant: '나', duplicateKey: 'demo:grandparents' },
      { file: 'photos/04-birthday.jpg', name: '생일 파티', participant: '엄마', duplicateKey: 'demo:birthday' },
      { file: 'photos/05-park.jpg', name: '공원 나들이', participant: '아빠', duplicateKey: 'demo:park' },
      { file: 'photos/06-school-entrance.jpg', name: '입학식', participant: '엄마', duplicateKey: 'demo:school' },
      { file: 'photos/07-old-wedding.jpg', name: '부모님 결혼식', participant: '나', duplicateKey: 'demo:wedding' },
      { file: 'photos/08-family-portrait.jpg', name: '가족사진', participant: '나', duplicateKey: 'demo:portrait' },
      { file: 'restore/before.jpg', name: '오래된 사진 1', participant: '할머니', duplicateKey: 'demo:old-1' },
      { file: 'restore/before2.jpg', name: '오래된 사진 2', participant: '할머니', duplicateKey: 'demo:old-2' },
    ].map(({ file, ...photo }) => ({ ...photo, id: makeId(), url: `${base}/${file}`, source: 'demo', method: 'demo', width: 1448, height: 1086 }));
    change((current) => ({ ...current, photos: [...current.photos, ...samples], selectionComplete: false }));
  },
  removePhoto(id) {
    const photo = state.photos.find((item) => item.id === id);
    if (photo?.url) URL.revokeObjectURL(photo.url);
    state.recordings.filter((item) => item.photoId === id).forEach((item) => URL.revokeObjectURL(item.url));
    if (state.videoQrVideos[id]?.url) URL.revokeObjectURL(state.videoQrVideos[id].url);
    change((current) => ({
      ...current,
      photos: current.photos.filter((item) => item.id !== id),
      pendingServerDeletes: photo?.serverId ? [...current.pendingServerDeletes, photo.serverId] : current.pendingServerDeletes,
      excludedIds: current.excludedIds.filter((item) => item !== id),
      selectedIds: current.selectedIds.filter((item) => item !== id),
      photoInfo: Object.fromEntries(Object.entries(current.photoInfo).filter(([photoId]) => photoId !== id)),
      questionChoices: Object.fromEntries(Object.entries(current.questionChoices).filter(([photoId]) => photoId !== id)),
      aiQuestions: Object.fromEntries(Object.entries(current.aiQuestions).filter(([photoId]) => photoId !== id)),
      answers: Object.fromEntries(Object.entries(current.answers).filter(([photoId]) => photoId !== id)),
      recordings: current.recordings.filter((item) => item.photoId !== id),
      transcripts: Object.fromEntries(Object.entries(current.transcripts).filter(([recordingId]) => !current.recordings.some((item) => item.photoId === id && item.id === recordingId))),
      qrLinks: Object.fromEntries(Object.entries(current.qrLinks).filter(([photoId, recordingId]) => photoId !== id && !current.recordings.some((item) => item.photoId === id && item.id === recordingId))),
      voiceQrPhotoIds: current.voiceQrPhotoIds.filter((photoId) => photoId !== id),
      videoQrPhotoIds: current.videoQrPhotoIds.filter((photoId) => photoId !== id),
      videoQrVideos: Object.fromEntries(Object.entries(current.videoQrVideos).filter(([photoId]) => photoId !== id)),
      videoQrStatus: Object.fromEntries(Object.entries(current.videoQrStatus).filter(([photoId]) => photoId !== id)),
      selectionComplete: false,
      contentComplete: false,
      restoration: keepRestorationPhotos(current.restoration, current.selectedIds.filter((photoId) => photoId !== id)),
      albumDesign: { ...recommendPages(current.albumDesign, current.selectedIds.filter((photoId) => photoId !== id).length), confirmed: false, coverComplete: false, cover: { ...current.albumDesign.cover, photoId: current.albumDesign.cover.photoId === id ? null : current.albumDesign.cover.photoId } },
    }));
  },
  // 모은 사진을 모두 뺀다. 한 장씩 빼는 것과 같은 정리를 사진마다 거친다.
  removeAllPhotos() {
    state.photos.map((photo) => photo.id).forEach((id) => albumDraft.removePhoto(id));
  },
  // 예전에 올린 사진처럼 비슷한 사진 지문이 없는 사진에 지문을 채운다. (사진 목록 자체는 바꾸지 않는다)
  setSimilarHashes(hashes) {
    if (!Object.keys(hashes).length) return;
    change((current) => ({ ...current, photos: current.photos.map((photo) => (hashes[photo.id] ? { ...photo, similarHash: hashes[photo.id] } : photo)) }));
  },
  // 비슷한 사진 그룹에서 남길 사진(keeperKey 의 사진)만 두고, 같은 그룹의 다른 사진(같은 파일 복사본 포함)은 앨범에서 뺀다.
  keepSimilar(memberKeys, keeperKey) {
    change((current) => {
      const groupIds = current.photos.filter((photo) => memberKeys.includes(photo.duplicateKey) && photo.duplicateKey !== keeperKey).map((photo) => photo.id);
      const keeperIds = current.photos.filter((photo) => photo.duplicateKey === keeperKey).map((photo) => photo.id);
      const excludedIds = [...current.excludedIds.filter((id) => !groupIds.includes(id) && !keeperIds.includes(id)), ...groupIds, ...current.excludedIds.filter((id) => keeperIds.includes(id))];
      const selectedIds = current.selectedIds.filter((id) => !excludedIds.includes(id));
      return {
        ...current, excludedIds, selectedIds, selectionComplete: false, contentComplete: false,
        restoration: keepRestorationPhotos(current.restoration, selectedIds),
        albumDesign: { ...recommendPages(current.albumDesign, selectedIds.length), confirmed: false, coverComplete: false, cover: { ...current.albumDesign.cover, photoId: excludedIds.includes(current.albumDesign.cover.photoId) ? null : current.albumDesign.cover.photoId } },
      };
    });
  },
  // 비슷한 사진 그룹을 모두 남기기로 하면, 이전에 뺐던 사진을 다시 앨범 후보로 돌려놓는다.
  keepAllSimilar(memberKeys) {
    change((current) => {
      const ids = current.photos.filter((photo) => memberKeys.includes(photo.duplicateKey)).map((photo) => photo.id);
      return { ...current, excludedIds: current.excludedIds.filter((id) => !ids.includes(id)), selectionComplete: false, contentComplete: false };
    });
  },
  keepDuplicate(groupKey, keeperId) {
    change((current) => {
      const groupIds = current.photos.filter((photo) => photo.duplicateKey === groupKey).map((photo) => photo.id);
      if (!groupIds.includes(keeperId)) return current;
      const excludedIds = [
        ...current.excludedIds.filter((id) => !groupIds.includes(id)),
        ...groupIds.filter((id) => id !== keeperId),
      ];
      return {
        ...current, excludedIds,
        selectedIds: current.selectedIds.filter((id) => !excludedIds.includes(id)),
        selectionComplete: false,
        contentComplete: false,
        restoration: keepRestorationPhotos(current.restoration, current.selectedIds.filter((id) => !excludedIds.includes(id))),
        albumDesign: { ...recommendPages(current.albumDesign, current.selectedIds.filter((id) => !excludedIds.includes(id)).length), confirmed: false, coverComplete: false, cover: { ...current.albumDesign.cover, photoId: excludedIds.includes(current.albumDesign.cover.photoId) ? null : current.albumDesign.cover.photoId } },
      };
    });
  },
  setSelectedIds(ids) {
    change((current) => {
      const selectedIds = [...new Set(ids)].filter((id) => current.photos.some((photo) => photo.id === id) && !current.excludedIds.includes(id));
      return { ...current, selectedIds, selectionComplete: false, contentComplete: false, restoration: keepRestorationPhotos(current.restoration, selectedIds), albumDesign: { ...recommendPages(current.albumDesign, selectedIds.length), confirmed: false, coverComplete: false, cover: { ...current.albumDesign.cover, photoId: selectedIds.includes(current.albumDesign.cover.photoId) ? current.albumDesign.cover.photoId : null } } };
    });
  },
  completeSelection() {
    if (!state.selectedIds.length) return;
    change((current) => ({ ...current, selectionComplete: true }));
  },
  setInvite(token, expiresAt) {
    change((current) => ({ ...current, inviteCode: token, inviteExpiresAt: expiresAt }));
  },
  // 가족이 올린 사진을 내 사진 목록에 넣는다. (서버에 이미 있는 사진이라 다시 올리지 않는다)
  addServerPhotos(list) {
    if (!list.length) return;
    const added = list.map((item) => ({
      id: makeId(), file: item.file, url: URL.createObjectURL(item.file), name: item.name, source: 'local', method: 'shared',
      participant: item.participant, serverId: item.serverId, width: item.width, height: item.height,
      duplicateKey: item.duplicateKey, duplicateType: 'same-file', similarHash: null,
    }));
    change((current) => ({ ...current, photos: [...current.photos, ...added], selectionComplete: false }));
  },
  setMailRequest(field, value) {
    change((current) => ({ ...current, mailRequest: { ...current.mailRequest, [field]: value } }));
  },
  setPhotoInfo(photoId, field, value) {
    if (!state.photos.some((photo) => photo.id === photoId)) return;
    change((current) => ({ ...current, photoInfo: { ...current.photoInfo, [photoId]: { ...current.photoInfo[photoId], [field]: value } } }));
  },
  setAiQuestions(photoId, questions) {
    if (!state.photos.some((photo) => photo.id === photoId)) return;
    change((current) => ({ ...current, aiQuestions: { ...current.aiQuestions, [photoId]: questions.map((text, index) => ({ id: `ai-${index + 1}`, text })) } }));
  },
  chooseQuestion(photoId, questionId) {
    change((current) => ({ ...current, questionChoices: { ...current.questionChoices, [photoId]: questionId } }));
  },
  setAnswer(photoId, questionId, text) {
    change((current) => ({ ...current, answers: { ...current.answers, [photoId]: { ...current.answers[photoId], [questionId]: text } } }));
  },
  saveRecording(photoId, blob, duration, questionId = null) {
    if (!state.photos.some((photo) => photo.id === photoId) || !blob?.size) return null;
    const recording = { id: makeId(), photoId, questionId, blob, url: URL.createObjectURL(blob), duration, type: blob.type, createdAt: Date.now() };
    change((current) => ({ ...current, recordings: [...current.recordings, recording] }));
    return recording.id;
  },
  removeRecording(id) {
    const recording = state.recordings.find((item) => item.id === id);
    if (recording?.url) URL.revokeObjectURL(recording.url);
    change((current) => ({
      ...current,
      recordings: current.recordings.filter((item) => item.id !== id),
      transcripts: Object.fromEntries(Object.entries(current.transcripts).filter(([recordingId]) => recordingId !== id)),
      qrLinks: Object.fromEntries(Object.entries(current.qrLinks).filter(([, recordingId]) => recordingId !== id)),
      contentComplete: false,
    }));
  },
  setTranscript(recordingId, field, value) {
    if (!state.recordings.some((item) => item.id === recordingId)) return;
    change((current) => ({ ...current, transcripts: { ...current.transcripts, [recordingId]: { ...current.transcripts[recordingId], [field]: value } } }));
  },
  setQrLink(photoId, recordingId) {
    if (!state.selectedIds.includes(photoId) || !state.recordings.some((item) => item.id === recordingId)) return;
    change((current) => ({ ...current, qrLinks: { ...current.qrLinks, [photoId]: recordingId }, contentSkipped: false, contentComplete: false }));
  },
  removeQrLink(photoId) {
    change((current) => ({ ...current, qrLinks: Object.fromEntries(Object.entries(current.qrLinks).filter(([id]) => id !== photoId)), contentComplete: false }));
  },
  setVoiceQrPhotoIds(ids) {
    const nextIds = [...new Set(ids)].filter((id) => state.selectedIds.includes(id));
    change((current) => ({ ...current, voiceQrPhotoIds: nextIds, contentComplete: false }));
  },
  setVideoQrPhotoIds(ids) {
    const nextIds = [...new Set(ids)].filter((id) => state.selectedIds.includes(id));
    state.videoQrPhotoIds.filter((id) => !nextIds.includes(id)).forEach((id) => {
      if (state.videoQrVideos[id]?.url) URL.revokeObjectURL(state.videoQrVideos[id].url);
    });
    change((current) => ({
      ...current,
      videoQrPhotoIds: nextIds,
      videoQrVideos: Object.fromEntries(Object.entries(current.videoQrVideos).filter(([id]) => nextIds.includes(id))),
      videoQrStatus: Object.fromEntries(Object.entries(current.videoQrStatus).filter(([id]) => nextIds.includes(id))),
      contentSkipped: false,
      contentComplete: false,
    }));
  },
  setVideoQrVideo(photoId, file) {
    if (!state.selectedIds.includes(photoId)) return;
    const video = { file, url: URL.createObjectURL(file), name: file.name, type: file.type };
    if (state.videoQrVideos[photoId]?.url) URL.revokeObjectURL(state.videoQrVideos[photoId].url);
    change((current) => ({ ...current, videoQrVideos: { ...current.videoQrVideos, [photoId]: video }, videoQrStatus: { ...current.videoQrStatus, [photoId]: 'video-added' }, contentSkipped: false, contentComplete: false }));
  },
  removeVideoQrVideo(photoId) {
    if (state.videoQrVideos[photoId]?.url) URL.revokeObjectURL(state.videoQrVideos[photoId].url);
    change((current) => ({
      ...current,
      videoQrVideos: Object.fromEntries(Object.entries(current.videoQrVideos).filter(([id]) => id !== photoId)),
      videoQrStatus: Object.fromEntries(Object.entries(current.videoQrStatus).filter(([id]) => id !== photoId)),
      contentComplete: false,
    }));
  },
  unlinkVideoQr(photoId) {
    if (state.videoQrVideos[photoId]?.url) URL.revokeObjectURL(state.videoQrVideos[photoId].url);
    change((current) => ({
      ...current,
      videoQrPhotoIds: current.videoQrPhotoIds.filter((id) => id !== photoId),
      videoQrVideos: Object.fromEntries(Object.entries(current.videoQrVideos).filter(([id]) => id !== photoId)),
      videoQrStatus: Object.fromEntries(Object.entries(current.videoQrStatus).filter(([id]) => id !== photoId)),
      contentComplete: false,
    }));
  },
  confirmVideoQr() {
    change((current) => ({
      ...current,
      videoQrStatus: { ...current.videoQrStatus, ...Object.fromEntries(current.videoQrPhotoIds.filter((id) => current.videoQrVideos[id]).map((id) => [id, 'linked'])) },
      contentSkipped: false,
      contentComplete: false,
    }));
  },
  finishContent() { change((current) => ({ ...current, contentComplete: true, contentSkipped: false })); },
  skipContent() { change((current) => ({ ...current, contentComplete: true, contentSkipped: true })); },
  setRestoreTargets(ids) {
    change((current) => {
      const selected = current.selectedIds.filter((id) => !current.excludedIds.includes(id));
      const targetIds = [...new Set(ids)].filter((id) => selected.includes(id));
      return { ...current, restoration: { ...current.restoration, targetIds, confirmed: false, skipped: false } };
    });
  },
  setRestoreOption(option, enabled) {
    change((current) => {
      const options = enabled ? [...new Set([...current.restoration.options, option])] : current.restoration.options.filter((item) => item !== option);
      return { ...current, restoration: { ...current.restoration, options, confirmed: false, skipped: false } };
    });
  },
  confirmRestoration() {
    if (!state.restoration.targetIds.length || !state.restoration.options.length) return false;
    change((current) => ({ ...current, restoration: { ...current.restoration, confirmed: true, skipped: false } }));
    return true;
  },
  skipRestoration() {
    change((current) => ({ ...current, restoration: { ...current.restoration, targetIds: [], confirmed: true, skipped: true, runRequested: false, expert: null } }));
  },
  // 복원 진행 화면이 한 번만 AI 복원을 시작하도록, 시작 요청을 표시했다가 시작할 때 지운다.
  beginRestoreRun() {
    change((current) => ({ ...current, restoration: { ...current.restoration, runRequested: true, expert: null, confirmed: false, skipped: false } }));
  },
  endRestoreRun() {
    change((current) => ({ ...current, restoration: { ...current.restoration, runRequested: false } }));
  },
  setRestoreRetryCount(retryCount) {
    if ((state.restoration.retryCount ?? 0) === retryCount) return;
    change((current) => ({ ...current, restoration: { ...current.restoration, retryCount } }));
  },
  setRestoreExpert(expert) {
    change((current) => ({ ...current, restoration: { ...current.restoration, expert: Boolean(expert) } }));
  },
  setAlbumSize(size) {
    if (!['square', 'portrait', 'landscape'].includes(size)) return;
    change((current) => ({ ...current, albumDesign: { ...current.albumDesign, size, confirmed: false, coverComplete: false } }));
  },
  setAlbumPaper(paper) {
    if (!ALBUM_PAPERS.some((item) => item.id === paper)) return;
    change((current) => ({ ...current, albumDesign: { ...current.albumDesign, paper } }));
  },
  setAlbumPageCount(value) {
    change((current) => ({ ...current, albumDesign: { ...current.albumDesign, pageCount: value === '' ? '' : Number(value), pageCountCustomized: true, confirmed: false, coverComplete: false } }));
  },
  autoArrangeAlbum() {
    const selected = getSelectedPhotos(state);
    const photos = state.selectedIds.map((id) => selected.find((photo) => photo.id === id)).filter(Boolean);
    try {
      const pages = createAlbumPages(photos, state.photoInfo, state.albumDesign.size, state.albumDesign.pageCount);
      change((current) => ({ ...current, albumDesign: {
        ...current.albumDesign, pages, confirmed: false, coverComplete: false,
        cover: { ...current.albumDesign.cover, photoId: photos.some((photo) => photo.id === current.albumDesign.cover.photoId) ? current.albumDesign.cover.photoId : photos[0].id },
        generatedSpec: { size: current.albumDesign.size, pageCount: current.albumDesign.pageCount, photoIds: photos.map((photo) => photo.id) },
      }, pageHistory: emptyHistory() }));
      return { ok: true };
    } catch (error) { return { error: error.message || '자동 배치를 완료하지 못했어요.' }; }
  },
  setAlbumPageLayout(pageIndex, layout) {
    const result = changePageLayout(state.albumDesign.pages, pageIndex, layout);
    if (result.pages) change((current) => applyPages(current, result.pages));
    return result;
  },
  moveAlbumPhoto(source, destination) {
    const result = moveAlbumPhoto(state.albumDesign.pages, source, destination);
    if (result.pages) change((current) => applyPages(current, result.pages));
    return result;
  },
  removeAlbumPhoto(source) {
    const result = removeAlbumPhoto(state.albumDesign.pages, source);
    if (result.pages) change((current) => applyPages(current, result.pages));
    return result;
  },
  replaceAlbumPhoto(source, photoId) {
    if (!state.selectedIds.includes(photoId)) return { error: '앨범에 담은 사진만 넣을 수 있어요.' };
    const result = replaceAlbumPhoto(state.albumDesign.pages, source, photoId);
    if (result.pages) change((current) => applyPages(current, result.pages));
    return result;
  },
  setAlbumCrop(pageIndex, slotIndex, crop) {
    const result = changeSlotCrop(state.albumDesign.pages, pageIndex, slotIndex, crop);
    if (result.pages) change((current) => applyPages(current, result.pages));
    return result;
  },
  // 칸 위치·크기. box 가 null 이면 기본 격자 자리로 되돌린다.
  setAlbumSlotBox(pageIndex, slotIndex, box, { mergeKey = null } = {}) {
    const result = changeSlotBox(state.albumDesign.pages, pageIndex, slotIndex, box);
    if (result.pages) change((current) => applyPages(current, result.pages, mergeKey));
    return result;
  },
  resetAlbumPageBoxes(pageIndex) {
    const result = resetPageBoxes(state.albumDesign.pages, pageIndex);
    if (result.pages) change((current) => applyPages(current, result.pages));
    return result;
  },
  setAlbumPageTexts(pageIndex, texts, { mergeKey = null } = {}) {
    const result = changePageTexts(state.albumDesign.pages, pageIndex, texts, COVER_FONTS.map((font) => font.id));
    if (result.pages) change((current) => applyPages(current, result.pages, mergeKey));
    return result;
  },
  undoAlbumEdit() {
    lastMergeKey = null;
    const { past, future } = state.pageHistory;
    if (!past.length) return { error: '되돌릴 편집이 없어요.' };
    const previous = past[past.length - 1];
    if (!isUsableLayout(previous, state.selectedIds)) { change((current) => ({ ...current, pageHistory: emptyHistory() })); return { error: '사진 목록이 바뀌어 이전 편집으로 돌아갈 수 없어요.' }; }
    change((current) => ({
      ...current,
      albumDesign: { ...current.albumDesign, pages: previous, confirmed: false, coverComplete: false },
      pageHistory: { past: past.slice(0, -1), future: [current.albumDesign.pages, ...future].slice(0, HISTORY_LIMIT) },
    }));
    return { ok: true };
  },
  redoAlbumEdit() {
    lastMergeKey = null;
    const { past, future } = state.pageHistory;
    if (!future.length) return { error: '다시 실행할 편집이 없어요.' };
    const next = future[0];
    if (!isUsableLayout(next, state.selectedIds)) { change((current) => ({ ...current, pageHistory: emptyHistory() })); return { error: '사진 목록이 바뀌어 다시 실행할 수 없어요.' }; }
    change((current) => ({
      ...current,
      albumDesign: { ...current.albumDesign, pages: next, confirmed: false, coverComplete: false },
      pageHistory: { past: [...past, current.albumDesign.pages].slice(-HISTORY_LIMIT), future: future.slice(1) },
    }));
    return { ok: true };
  },
  confirmAlbumLayout() {
    const design = state.albumDesign;
    const ids = getSelectedPhotos(state).map((photo) => photo.id);
    const coverage = getAlbumCoverage(design.pages, ids);
    if (!matchesAlbumLayoutSpec(design, ids) || design.pages.length !== design.pageCount || coverage.duplicates.length || coverage.extra.length) return { error: '현재 사진과 앨범 사양에 맞게 자동 배치를 다시 확인해 주세요.' };
    if (coverage.missing.length) return { error: '트레이에 있는 미사용 사진을 페이지에 배치해 주세요.' };
    change((current) => ({ ...current, albumDesign: { ...current.albumDesign, confirmed: true } }));
    return { ok: true };
  },
  setAlbumCover(field, value) {
    if (!['style', 'title', 'photoId', 'font', 'titleSize', 'photoSize', 'photoWidth', 'photoHeight', 'photoOffset', 'titleOffset', 'titleZoom', 'titleBox', 'texts', 'crop'].includes(field)) return;
    let next = value;
    if (field === 'title') next = String(value ?? '').slice(0, 60);
    else if (field === 'photoId') { if (value && !getSelectedPhotos(state).some((photo) => photo.id === value)) return; }
    else { next = sanitizeCoverField(field, value); if (next === null) return; }
    change((current) => {
      const cover = withCoverDefaults(current.albumDesign.cover);
      // 표지 사진을 바꾸면 이전 사진에 맞춘 확대·위치는 처음 상태로 돌린다.
      const updated = field === 'photoId' && value !== cover.photoId ? { ...cover, photoId: value, crop: { ...defaultCoverCrop } } : { ...cover, [field]: next };
      return { ...current, albumDesign: { ...current.albumDesign, cover: updated, coverComplete: false } };
    });
  },
  completeAlbumCover() {
    if (!state.albumDesign.confirmed) return { error: '앨범 페이지 구성을 먼저 확정해 주세요.' };
    if (!state.albumDesign.cover.title.trim() || !getSelectedPhotos(state).some((photo) => photo.id === state.albumDesign.cover.photoId)) return { error: '앨범 제목과 표지 사진을 선택해 주세요.' };
    change((current) => ({ ...current, albumDesign: { ...current.albumDesign, coverComplete: true } }));
    return { ok: true };
  },
  setApplicationField(field, value) {
    if (!Object.hasOwn(emptyAlbumApplication, field)) return;
    change((current) => ({ ...current, application: {
      ...current.application, values: { ...current.application.values, [field]: value },
      revision: current.application.revision + 1, reviewedRevision: null, reviewedAlbumSignature: null, submitted: false,
    } }));
  },
  beginApplicationReview() {
    const errors = validateAlbumApplication(state.application.values);
    if (Object.keys(errors).length) return { errors };
    if (!state.albumDesign.coverComplete) return { error: '앨범 구성과 표지를 먼저 완료해 주세요.' };
    change((current) => ({ ...current, application: {
      ...current.application, reviewedRevision: current.application.revision,
      reviewedAlbumSignature: albumOrderSignature(current), submitted: false,
    } }));
    return { ok: true };
  },
  submitApplicationDemo() {
    const application = state.application;
    if (application.submitted) return { error: '이미 제작 신청을 완료했어요.' };
    if (Object.keys(validateAlbumApplication(application.values)).length) return { error: '신청 정보를 다시 확인해 주세요.' };
    if (!state.albumDesign.coverComplete || application.reviewedRevision !== application.revision || application.reviewedAlbumSignature !== albumOrderSignature(state)) return { error: '변경된 제작 내용과 신청 정보를 다시 확인해 주세요.' };
    change((current) => ({ ...current, application: { ...current.application, submitted: true } }));
    return { ok: true };
  },
};

export function isAlbumApplicationCurrent(draft) {
  return draft.application.reviewedRevision === draft.application.revision
    && draft.application.reviewedAlbumSignature === albumOrderSignature(draft)
    && draft.albumDesign.coverComplete;
}

export function useAlbumDraft() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function getDuplicateGroups(photos) {
  const groups = new Map();
  photos.forEach((photo) => groups.set(photo.duplicateKey, [...(groups.get(photo.duplicateKey) || []), photo]));
  return [...groups].filter(([, items]) => items.length > 1);
}

export function getSelectedPhotos(draft) {
  return draft.photos.filter((photo) => draft.selectedIds.includes(photo.id) && !draft.excludedIds.includes(photo.id));
}
