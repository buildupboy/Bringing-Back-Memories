// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. try/catch 금지.
import * as addressService from '../services/address.service.js';
import * as myService from '../services/my.service.js';
import { ok } from '../utils/response.js';

export async function getMe(req, res) {
  res.json(ok(await myService.getMe(req.user)));
}

export async function listFamily(req, res) {
  res.json(ok(await myService.listFamily(req.user.id)));
}

export async function addFamily(req, res) {
  res.status(201).json(ok(await myService.addFamily(req.user.id, req.body)));
}

export async function updateFamily(req, res) {
  res.json(ok(await myService.updateFamily(req.user.id, req.params.id, req.body)));
}

export async function removeFamily(req, res) {
  res.json(ok(await myService.removeFamily(req.user.id, req.params.id, req.query)));
}

export async function listAnniversaries(req, res) {
  res.json(ok(await myService.listAnniversaries(req.user.id)));
}

export async function addAnniversary(req, res) {
  res.status(201).json(ok(await myService.addAnniversary(req.user.id, req.body)));
}

export async function updateAnniversary(req, res) {
  res.json(ok(await myService.updateAnniversary(req.user.id, req.params.id, req.body)));
}

export async function removeAnniversary(req, res) {
  res.json(ok(await myService.removeAnniversary(req.user.id, req.params.id)));
}

export async function getStorage(req, res) {
  res.json(ok(await myService.getStorage(req.user.id)));
}

export async function updateStorage(req, res) {
  res.json(ok(await myService.updateStorage(req.user.id, req.body)));
}

export async function requestDeletion(req, res) {
  res.json(ok(await myService.requestDeletion(req.user.id)));
}

export async function cancelDeletion(req, res) {
  res.json(ok(await myService.cancelDeletion(req.user.id)));
}

export async function requestExport(req, res) {
  res.status(202).json(ok(await myService.requestExport(req.user.id)));
}

export async function getNotifications(req, res) {
  res.json(ok(await myService.getNotifications(req.user.id)));
}

export async function updateNotifications(req, res) {
  res.json(ok(await myService.updateNotifications(req.user.id, req.body)));
}

export async function resetDemo(req, res) {
  res.json(ok(await myService.resetDemo(req.user.id)));
}

export async function completeProfile(req, res) {
  res.json(ok(await myService.completeProfile(req.user, req.body)));
}

export async function updateProfile(req, res) {
  res.json(ok(await myService.updateProfile(req.user, req.body)));
}

export async function listAddresses(req, res) {
  res.json(ok(await addressService.listAddresses(req.user.id)));
}

export async function addAddress(req, res) {
  res.status(201).json(ok(await addressService.addAddress(req.user.id, req.body, { email: req.user.email })));
}

export async function updateAddress(req, res) {
  res.json(ok(await addressService.updateAddress(req.user.id, req.params.id, req.body)));
}

export async function setDefaultAddress(req, res) {
  res.json(ok(await addressService.setDefaultAddress(req.user.id, req.params.id)));
}

export async function removeAddress(req, res) {
  res.json(ok(await addressService.removeAddress(req.user.id, req.params.id)));
}
