// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
// 사용자 식별은 항상 req.user.id — req.query.userId / req.body.userId 는 쓰지 않는다.
import * as couponService from '../services/coupon.service.js';
import * as paymentMethodService from '../services/paymentMethod.service.js';
import * as pointService from '../services/point.service.js';
import { ok } from '../utils/response.js';

export async function listPaymentMethods(req, res) {
  res.json(ok(await paymentMethodService.listPaymentMethods(req.user.id)));
}

export async function addPaymentMethod(req, res) {
  res.status(201).json(ok(await paymentMethodService.addPaymentMethod(req.user.id, req.body)));
}

export async function setDefaultPaymentMethod(req, res) {
  res.json(ok(await paymentMethodService.setDefaultPaymentMethod(req.user.id, req.params.id)));
}

export async function removePaymentMethod(req, res) {
  res.json(ok(await paymentMethodService.removePaymentMethod(req.user.id, req.params.id)));
}

export async function getAutoPay(req, res) {
  res.json(ok(await paymentMethodService.getAutoPay(req.user.id)));
}

export async function updateAutoPay(req, res) {
  res.json(ok(await paymentMethodService.updateAutoPay(req.user.id, req.body)));
}

export async function listCoupons(req, res) {
  res.json(ok(await couponService.listCoupons(req.user.id, req.query)));
}

export async function registerCoupon(req, res) {
  res.status(201).json(ok(await couponService.registerCoupon(req.user.id, req.body)));
}

export async function getPoints(req, res) {
  res.json(ok(await pointService.getPoints(req.user.id)));
}

export async function updatePointSettings(req, res) {
  res.json(ok(await pointService.updatePointSettings(req.user.id, req.body)));
}

export async function getPointHistory(req, res) {
  res.json(ok(await pointService.getPointHistory(req.user.id, req.query)));
}
