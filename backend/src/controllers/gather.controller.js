// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as gatherService from '../services/gather.service.js';
import { ok } from '../utils/response.js';

// 주문자용 (로그인)
export async function getSummary(req, res) {
  res.json(ok(await gatherService.getSummary(req.user.id, req.params.projectId)));
}

export async function createInvite(req, res) {
  res.status(201).json(ok(await gatherService.createInvite(req.user.id, req.params.projectId, req.body)));
}

export async function revokeInvite(req, res) {
  res.json(ok(await gatherService.revokeInvite(req.user.id, req.params.projectId, req.params.token)));
}

export async function getDuplicates(req, res) {
  res.json(ok(await gatherService.getDuplicates(req.user.id, req.params.projectId)));
}

export async function splitDuplicate(req, res) {
  res.json(ok(await gatherService.splitDuplicate(req.user.id, req.params.projectId, req.params.groupId)));
}

// 가족용 (비로그인 — 초대 토큰 + 기기별 guest key)
export async function getJoinInfo(req, res) {
  res.json(ok(await gatherService.getJoinInfo(req.params.token, req.get('x-guest-key'))));
}

export async function uploadPhoto(req, res) {
  res.status(201).json(ok(await gatherService.uploadPhoto(req.params.token, req.body)));
}

export async function deleteMyPhoto(req, res) {
  res.json(ok(await gatherService.deleteMyPhoto(req.params.token, req.params.photoId, req.get('x-guest-key'))));
}
