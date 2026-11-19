// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. 그 이상 하지 않는다.
// try/catch 금지 — Express 5 가 async 에러를 자동으로 errorHandler 로 넘긴다.
import * as homeService from '../services/home.service.js';
import { ok } from '../utils/response.js';

export async function getSummary(req, res) {
  const summary = await homeService.getSummary();
  res.json(ok(summary));
}
