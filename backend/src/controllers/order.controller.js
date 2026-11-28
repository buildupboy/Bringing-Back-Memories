// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as orderService from '../services/order.service.js';
import { ok } from '../utils/response.js';

export async function getCheckout(req, res) {
  res.json(ok(await orderService.getCheckout(req.user, req.params.id)));
}

export async function quote(req, res) {
  res.json(ok(await orderService.quote(req.user, req.params.id, req.body)));
}

export async function pay(req, res) {
  res.json(ok(await orderService.pay(req.user, req.params.id, req.body)));
}

export async function getOrder(req, res) {
  res.json(ok(await orderService.getOrder(req.user, req.params.id)));
}

// POST /orders — 만들기 화면(사진첩 · 레시피북 · 서간집 · 키링)에서 주문서 만들기
export async function createOrder(req, res) {
  res.status(201).json(ok(await orderService.createProductOrder(req.user, req.body)));
}

// GET /orders — 주문 내역 (Y-06)
export async function listOrders(req, res) {
  res.json(ok(await orderService.listOrders(req.user)));
}

// POST /orders/from-cart — 장바구니에서 고른 책으로 주문서 만들기
export async function createCartOrder(req, res) {
  res.status(201).json(ok(await orderService.createCartOrder(req.user)));
}
