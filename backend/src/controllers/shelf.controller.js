// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as shelfService from '../services/shelf.service.js';
import * as vaultService from '../services/vault.service.js';
import * as voiceService from '../services/voice.service.js';
import { ok } from '../utils/response.js';

export async function getShelf(req, res) {
  res.json(ok(await shelfService.getShelf(req.user.id)));
}

export async function getRestoredPhotos(req, res) {
  res.json(ok(await shelfService.getRestoredPhotos(req.user.id)));
}

export async function getViewer(req, res) {
  res.json(ok(await shelfService.getViewer(req.user.id, req.params.projectId)));
}

export async function getReorderOptions(req, res) {
  res.json(ok(await shelfService.getReorderOptions(req.user.id, req.params.projectId)));
}

export async function reorder(req, res) {
  res.status(201).json(ok(await shelfService.reorder(req.user.id, req.params.projectId, req.body)));
}

// N-06 가족 공동 보관함
export async function getVault(req, res) {
  res.json(ok(await vaultService.getVault(req.user.id)));
}

export async function createVaultInvite(req, res) {
  res.status(201).json(ok(await vaultService.createVaultInvite(req.user.id, req.body)));
}

// N-06 목소리 모음
export async function listVoices(req, res) {
  res.json(ok(await voiceService.listVoices(req.user.id)));
}
