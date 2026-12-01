// controller: req 에서 값을 꺼내 service 를 부르고 ok() 로 응답한다. 그 이상 하지 않는다.
import * as cartService from '../services/cart.service.js';
import { ok } from '../utils/response.js';
import { estimateRecipeBook } from '../services/recipeBookPricing.js';

export function getRecipeBookEstimate(req, res) {
  res.json(ok(estimateRecipeBook(req.body)));
}

export async function getCart(req, res) {
  res.json(ok(await cartService.getCart(req.user)));
}

export async function getOptions(req, res) {
  res.json(ok(await cartService.getOptions(req.query.productType)));
}

export async function addItem(req, res) {
  res.status(201).json(ok(await cartService.addItem(req.user, req.body ?? {})));
}

export async function updateItem(req, res) {
  res.json(ok(await cartService.updateItem(req.user, req.params.itemId, req.body ?? {})));
}

export async function removeItem(req, res) {
  res.json(ok(await cartService.removeItem(req.user, req.params.itemId)));
}
