import { ok } from '../utils/response.js';
import * as service from '../services/letter_gather.service.js';

export async function createInvite(req, res) { res.status(201).json(ok(await service.createInvite(req.user.id, req.body?.bookTitle, req.body?.bookId, req.body?.collectionType))); }
export async function getInvite(req, res) { res.json(ok(await service.getInvite(req.params.token))); }
export async function submitText(req, res) { res.status(201).json(ok(await service.submitText(req.params.token, req.body ?? {}))); }
export async function submitImage(req, res) {
  let input;
  try { input = JSON.parse(Buffer.from(req.get('x-letter-submission') || '', 'base64url').toString('utf8')); }
  catch { input = null; }
  if (!input || typeof input !== 'object') return res.status(400).json({ success: false, error: { code: 'INVALID_INPUT', message: '편지 정보를 확인해 주세요.' } });
  input.contentType = req.get('x-letter-content-type') || input.contentType || 'letter';
  res.status(201).json(ok(await service.submitImage(req.params.token, input, req.body, req.get('x-letter-image-type'))));
}
export async function getInbox(req, res) { res.json(ok(await service.listInbox(req.user.id, req.query.bookId))); }
export async function deleteSubmission(req, res) { res.json(ok(await service.removeSubmission(req.user.id, req.query.bookId, req.params.id))); }
export async function revokeInvite(req, res) { res.json(ok(await service.revokeInvite(req.user.id, req.params.token))); }
