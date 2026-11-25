import { ok } from '../utils/response.js';
import { recognizeLetter } from '../services/letter_ocr.service.js';
export async function recognize(req, res) { res.json(ok(await recognizeLetter(req.body, req.get('X-Letter-Image-Type')))); }
