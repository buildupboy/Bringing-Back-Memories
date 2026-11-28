// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as proofService from '../services/proof.service.js';
import * as recordService from '../services/record.service.js';
import { ok } from '../utils/response.js';

export async function listProjects(req, res) {
  res.json(ok(await recordService.listProjects(req.user.id, req.query)));
}

export async function getProject(req, res) {
  res.json(ok(await recordService.getProject(req.user.id, req.params.projectId)));
}

export async function getTodos(req, res) {
  res.json(ok(await recordService.getTodos(req.user.id, req.params.projectId)));
}

export async function getIntake(req, res) {
  res.json(ok(await recordService.getIntake(req.user.id, req.params.projectId)));
}

export async function getProof(req, res) {
  res.json(ok(await proofService.getProof(req.user.id, req.params.projectId)));
}

export async function approveProof(req, res) {
  res.json(ok(await proofService.approve(req.user.id, req.params.projectId)));
}

export async function cancelProofApproval(req, res) {
  res.json(ok(await proofService.cancelApproval(req.user.id, req.params.projectId)));
}

export async function requestRevision(req, res) {
  res.status(201).json(ok(await proofService.requestRevision(req.user.id, req.params.projectId, req.body)));
}

export async function demoRedeliverProof(req, res) {
  res.json(ok(await proofService.demoRedeliver(req.user.id, req.params.projectId)));
}

// [시연 전용] POST /projects/:projectId/_demo/advance — 제작 단계 하나 진행
export async function demoAdvance(req, res) {
  res.json(ok(await recordService.demoAdvance(req.user.id, req.params.projectId)));
}

// POST /projects/:projectId/measure-check/complete — 레시피 계량 확인 끝 → 단계 넘기기
export async function completeMeasureCheck(req, res) {
  res.json(ok(await recordService.completeMeasureCheck(req.user.id, req.params.projectId)));
}
