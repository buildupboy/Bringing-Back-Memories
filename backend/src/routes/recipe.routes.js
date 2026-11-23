// 레시피 파트(AI 정리). 설계: RE_레시피파트_DB_API.md §4
import express, { Router } from 'express';
import * as recipeController from '../controllers/recipe.controller.js';

const router = Router();

// POST /api/v1/recipes/analyze-written — 질문에 답해 쓴 글 → 재료·조리 순서
//   body { servings, ingredients, steps }  (전부 문자열)
router.post('/analyze-written', recipeController.analyzeWritten);

// POST /api/v1/recipes/merge-sources — 영상·메모·녹음에서 뽑은 결과 + 직접 쓴 글 → 하나로 합친 재료·순서
//   body { extracted:{ingredients,steps}, written:{servings,ingredients,steps} }
router.post('/merge-sources', recipeController.mergeSources);

// POST /api/v1/recipes/transcribe — 녹음(요청 본문이 오디오 바이트, Content-Type: audio/*) → { text }
router.post('/transcribe', express.raw({ type: 'audio/*', limit: '25mb' }), recipeController.transcribe);

// POST /api/v1/recipes/read-memo — 손글씨 메모 사진 한 장(요청 본문이 이미지 바이트, Content-Type: image/*) → 읽은 재료·순서·비법
router.post('/read-memo', express.raw({ type: 'image/*', limit: '10mb' }), recipeController.readMemo);

// POST /api/v1/recipes/analyze-video — 영상 한 편에서 뽑은 프레임 사진들 + 받아 쓴 말 → 재료·순서·한마디
//   body { name, durationSec, frames:[{ t(초), jpeg(base64) }], transcript:[{ start(초), text }] }
router.post('/analyze-video', recipeController.analyzeVideo);

// POST /api/v1/recipes/story-draft — 말로 들려준 이야기(받아 쓴 글) → 책에 실을 이야기 { title, body }
//   body { recipeTitle, spoken, tone? }
router.post('/story-draft', recipeController.draftStory);

export default router;
