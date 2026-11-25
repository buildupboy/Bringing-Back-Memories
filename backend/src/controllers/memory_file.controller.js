import { ok } from '../utils/response.js';
import { uploadFile } from '../services/memory_file.service.js';
export async function upload(req, res) { res.json(ok(await uploadFile(req.user.id, req.body, req.get('X-Memory-File-Type')))); }
