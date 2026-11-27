import { AppError } from '../utils/AppError.js';
import { transcribe as sttTranscribe } from '../services/ai/stt.js';
import * as recipeService from '../services/recipe.service.js';
import { ok } from '../utils/response.js';

export async function analyzeWritten(req, res) {
  const { servings, ingredients, steps } = req.body ?? {};
  const result = await recipeService.analyzeWritten({ servings, ingredients, steps });
  res.json(ok(result));
}

export async function mergeSources(req, res) {
  const { extracted, written, spoken, memo } = req.body ?? {};
  const result = await recipeService.mergeSources({ extracted, written, spoken, memo });
  res.json(ok(result));
}

// 녹음 파일(요청 본문 = 오디오 바이트) → 받아 적은 글
export async function transcribe(req, res) {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new AppError(400, 'EMPTY_AUDIO', '녹음 파일이 비어 있습니다.');
  }
  const timestamps = req.query.segments === '1';
  const out = await sttTranscribe(req.body, req.headers['content-type'], { timestamps });
  res.json(ok(timestamps ? out : { text: out }));
}

// 손글씨 메모 사진(요청 본문 = 이미지 바이트) → 읽어서 정리한 재료·순서·비법
export async function readMemo(req, res) {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
    throw new AppError(400, 'EMPTY_IMAGE', '사진이 비어 있습니다.');
  }
  const result = await recipeService.readMemo(req.body, req.headers['content-type']);
  res.json(ok(result));
}

// 영상 한 편(프레임 사진 + 받아 쓴 말) → 재료·순서·한마디
export async function analyzeVideo(req, res) {
  const { name, durationSec, frames, transcript } = req.body ?? {};
  const result = await recipeService.analyzeVideo({ name, durationSec, frames, transcript });
  res.json(ok(result));
}

// 말로 들려준 이야기(받아 쓴 글) → 책에 실을 이야기 제목·본문
export async function draftStory(req, res) {
  const { recipeTitle, spoken, tone } = req.body ?? {};
  const result = await recipeService.draftStory({ recipeTitle, spoken, tone });
  res.json(ok(result));
}
