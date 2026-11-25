import { ok } from '../utils/response.js';
import * as service from '../services/memory_backup.service.js';

export async function get(req, res) {
  res.json(ok(await service.readBackup(req.user.id, req.params.type)));
}
export async function put(req, res) {
  res.json(ok(await service.saveBackup(req.user.id, req.params.type, req.body)));
}
