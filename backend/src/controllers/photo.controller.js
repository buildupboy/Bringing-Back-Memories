// controller: 입력 검증 후 service 를 부르고 ok() 로 응답한다.
import * as aiService from '../services/ai.service.js';
import * as albumService from '../services/album.service.js';
import * as albumEstimateService from '../services/albumEstimate.service.js';
import { AppError } from '../utils/AppError.js';
import { ok } from '../utils/response.js';

const clean = (value, max) => String(value ?? '').trim().slice(0, max);

export async function transcribe(req, res) {
  const audio = req.body;
  if (!Buffer.isBuffer(audio) || !audio.length) {
    throw new AppError(400, 'AUDIO_REQUIRED', '녹음 파일이 필요합니다.');
  }
  const text = await aiService.transcribeAudio(audio, req.headers['content-type']);
  res.json(ok({ text }));
}

export async function createQuestions(req, res) {
  const info = {
    title: clean(req.body?.title, 60),
    date: clean(req.body?.date, 30),
    place: clean(req.body?.place, 60),
    people: clean(req.body?.people, 60),
  };
  const questions = await aiService.generateMemoryQuestions(info);
  res.json(ok({ questions }));
}

// ── 사진첩 저장 ───────────────────────────────────────────────────────────────
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function id(value, label) {
  if (!UUID.test(value)) throw new AppError(400, 'INVALID_ID', `${label} 값이 올바르지 않아요.`);
  return value;
}
const header = (req, name) => {
  const value = req.headers[name];
  if (!value) return undefined;
  try { return decodeURIComponent(String(value)); } catch { return String(value); }
};

export async function createAlbum(req, res) {
  res.status(201).json(ok(await albumService.createAlbum(req.user, req.body ?? {})));
}

export async function saveSpec(req, res) {
  res.json(ok(await albumService.saveSpec(req.user, id(req.params.projectId, '사진첩'), req.body ?? {})));
}

// 화면에서 미리 보는 견적. 청구 금액은 장바구니·결제에서 서버가 저장된 사양으로 다시 계산한다.
export async function estimateAlbum(req, res) {
  res.json(ok(await albumEstimateService.estimateAlbum(req.body ?? {})));
}

export async function deleteAlbum(req, res) {
  await albumService.deleteAlbum(req.user, id(req.params.projectId, '사진첩'), { keepVaultPhotos: req.query.keepVaultPhotos === 'true' });
  res.json(ok({ removed: true }));
}

export async function listAlbums(req, res) {
  res.json(ok(await albumService.listAlbums(req.user)));
}

export async function getAlbum(req, res) {
  res.json(ok(await albumService.getAlbum(req.user, id(req.params.projectId, '사진첩'))));
}

// 본문은 이미지 원본. 파일명은 x-file-name(encodeURIComponent), 크기는 x-width / x-height 헤더
export async function uploadPhoto(req, res) {
  const photo = await albumService.uploadPhoto(req.user, id(req.params.projectId, '사진첩'), req.body, req.headers['content-type'], {
    fileName: header(req, 'x-file-name'), width: req.headers['x-width'], height: req.headers['x-height'],
  });
  res.status(201).json(ok({ photo }));
}

export async function updatePhoto(req, res) {
  res.json(ok({ photo: await albumService.updatePhoto(req.user, id(req.params.photoId, '사진'), req.body ?? {}) }));
}

// 본문은 파일 원본. x-media-kind: voice | video, x-duration, x-question-key, x-file-name
export async function addMedia(req, res) {
  const media = await albumService.addMedia(req.user, id(req.params.photoId, '사진'), req.headers['x-media-kind'], req.body, req.headers['content-type'], {
    fileName: header(req, 'x-file-name'), duration: req.headers['x-duration'], questionKey: header(req, 'x-question-key'),
  });
  res.status(201).json(ok({ media }));
}

// 로그인 없이 호출한다. 미디어 id 가 열쇠다.
export async function getPlayMedia(req, res) {
  res.json(ok(await albumService.getPlayMedia(id(req.params.mediaId, '파일'))));
}

export async function requestRestore(req, res) {
  res.status(201).json(ok(await albumService.requestRestore(req.user, id(req.params.projectId, '사진첩'), req.body ?? {})));
}

export async function startRestore(req, res) {
  res.status(202).json(ok(await albumService.startRestore(req.user, id(req.params.projectId, '사진첩'), req.body ?? {})));
}

export async function getRestoreState(req, res) {
  res.json(ok(await albumService.getRestoreState(req.user, id(req.params.projectId, '사진첩'))));
}

export async function setExpertRestore(req, res) {
  res.json(ok(await albumService.setExpertRestore(req.user, id(req.params.projectId, '사진첩'), req.body ?? {})));
}

export async function deletePhoto(req, res) {
  await albumService.deletePhoto(req.user, id(req.params.photoId, '사진'));
  res.json(ok({ removed: true }));
}

export async function removeMedia(req, res) {
  await albumService.removeMedia(req.user, id(req.params.mediaId, '파일'));
  res.json(ok({ removed: true }));
}

// ── 가족 초대 ────────────────────────────────────────────────────────────────
export async function createInvite(req, res) {
  res.status(201).json(ok(await albumService.createInvite(req.user, id(req.params.projectId, '사진첩'))));
}

export async function getContributors(req, res) {
  res.json(ok(await albumService.getContributors(req.user, id(req.params.projectId, '사진첩'))));
}

// 로그인 없이 호출한다. 토큰이 열쇠다.
export async function getInviteInfo(req, res) {
  res.json(ok(await albumService.getInviteInfo(req.params.token)));
}

// 본문은 이미지 원본. 이름은 x-guest-name(encodeURIComponent), 이어서 올릴 때는 x-member-id
export async function guestUpload(req, res) {
  const memberId = req.headers['x-member-id'] ? id(String(req.headers['x-member-id']), '참여자') : undefined;
  const result = await albumService.guestUpload(req.params.token, req.body, req.headers['content-type'], {
    fileName: header(req, 'x-file-name'), width: req.headers['x-width'], height: req.headers['x-height'],
    guestName: header(req, 'x-guest-name'), memberId,
  });
  res.status(201).json(ok(result));
}
