// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as authService from '../services/auth.service.js';
import { ok } from '../utils/response.js';

export async function signup(req, res) {
  res.status(201).json(ok(await authService.signup(req.body, { ip: req.ip })));
}
