import { ok } from '../utils/response.js';
import { listAlbums } from '../services/memory_album.service.js';
export async function list(req, res) { res.set('Cache-Control', 'no-store'); res.json(ok(await listAlbums(req.user.id))); }
