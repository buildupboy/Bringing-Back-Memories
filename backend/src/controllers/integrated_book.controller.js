import { ok } from '../utils/response.js';
import * as service from '../services/integrated_book.service.js';

export async function get(req, res) {
  res.json(ok(await service.get(req.user.id, req.params.projectId)));
}
