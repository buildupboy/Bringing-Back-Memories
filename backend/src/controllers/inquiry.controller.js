// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as inquiryService from '../services/inquiry.service.js';
import { ok } from '../utils/response.js';

export async function listInquiries(req, res) {
  res.json(ok(await inquiryService.listInquiries(req.user)));
}

export async function getInquiry(req, res) {
  res.json(ok(await inquiryService.getInquiry(req.user, req.params.id)));
}

export async function createInquiry(req, res) {
  res.status(201).json(ok(await inquiryService.createInquiry(req.user, req.body)));
}

export async function demoAnswer(req, res) {
  res.json(ok(await inquiryService.demoAnswer(req.user, req.params.id)));
}
