// controller: 입력을 꺼내 service 를 부르고 ok() 로 응답한다.
import * as service from '../services/recipeCollect.service.js';
import { ok } from '../utils/response.js';

const header = (req, name) => {
  const value = req.headers[name];
  if (!value) return undefined;
  try { return decodeURIComponent(String(value)); } catch { return String(value); }
};

// ── 소유자 (로그인) ──
export async function getStatus(req, res) {
  res.json(ok(await service.getStatus(req.user, req.query.recipe)));
}

export async function createInvite(req, res) {
  res.status(201).json(ok(await service.createInvite(req.user, req.body?.recipe)));
}

export async function removeItem(req, res) {
  await service.removeItem(req.user, req.params.itemId);
  res.json(ok({ removed: true }));
}

export async function markImported(req, res) {
  res.json(ok(await service.markImported(req.user, req.body?.ids)));
}

// 시연 모드에서 올라온 파일을 내려준다.
export async function getDemoFile(req, res) {
  const file = await service.readDemoFile(req.user, req.params.itemId);
  res.setHeader('Content-Type', file.contentType);
  res.send(file.body);
}

// ── 가족 (로그인 없음, 토큰이 열쇠) ──
export async function getInviteInfo(req, res) {
  res.json(ok(await service.getInviteInfo(req.params.token, header(req, 'x-guest-id'))));
}

// 본문은 파일 원본. 종류는 x-kind(video|voice|memo), 이름은 x-guest-name, 이어서 올릴 때는 x-guest-id
export async function guestUpload(req, res) {
  const result = await service.guestUpload(req.params.token, req.body, req.headers['content-type'], {
    kind: header(req, 'x-kind'), guestName: header(req, 'x-guest-name'), guestId: header(req, 'x-guest-id'),
    fileName: header(req, 'x-file-name'), duration: req.headers['x-duration'],
  });
  res.status(201).json(ok(result));
}
