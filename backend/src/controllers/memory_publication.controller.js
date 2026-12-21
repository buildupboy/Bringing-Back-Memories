import { ok } from '../utils/response.js';
import * as service from '../services/memory_publication.service.js';

export async function publish(req, res) { res.json(ok(await service.publish(req.user.id, req.params.kind, req.body))); }
export async function listBooks(req, res) { res.set('Cache-Control', 'no-store'); res.json(ok(await service.listBooks(req.user.id))); }
export async function disableMemory(req, res) { res.json(ok(await service.disableMemory(req.user.id))); }
export async function deleteMemory(req, res) { res.json(ok(await service.deleteMemory(req.user.id))); }
export async function readMemory(req, res) { res.set('Cache-Control', 'no-store'); res.json(ok(await service.read('memory', req.params.token))); }
export async function readQr(req, res) { res.set('Cache-Control', 'no-store'); res.json(ok(await service.read('qr', req.params.token))); }
export async function readBook(req, res) { res.set('Cache-Control', 'no-store'); res.json(ok(await service.read('book', req.params.token, req.user.id))); }
