// controller: 입력 검증 후 service 를 부르고 ok() 로 응답한다.
import * as aiService from '../services/ai.service.js';
import { AppError } from '../utils/AppError.js';
import { ok } from '../utils/response.js';

const clean = (value, max) => String(value ?? '').trim().slice(0, max);

export async function transcribe(req, res) {
  const audio = req.body;
  if (!Buffer.isBuffer(audio) || !audio.length) {
    throw new AppError(400, 'AUDIO_REQUIRED', '녹음 파일이 필요합니다.');
  }
  const text = await aiService.transcribeAudio(audio, req.headers['content-type']);
  res.json(ok({ text }));
}

export async function createQuestions(req, res) {
  const info = {
    title: clean(req.body?.title, 60),
    date: clean(req.body?.date, 30),
    place: clean(req.body?.place, 60),
    people: clean(req.body?.people, 60),
  };
  const questions = await aiService.generateMemoryQuestions(info);
  res.json(ok({ questions }));
}
