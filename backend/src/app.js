import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import routes from './routes/index.js';

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
// 영상 분석은 사진(프레임)을 여러 장 JSON 으로 받아서 본문이 크다. 이 경로만 먼저 큰 한도로 읽는다.
app.use('/api/v1/recipes/analyze-video', express.json({ limit: '25mb' }));
app.use('/api/v1/handwriting-eruku', express.json({ limit: '14mb' }));
app.use('/api/v1/labs/font', express.json({ limit: '14mb' }));
app.use('/api/v1/cart/items', express.json({ limit: '30mb' }));
app.use(express.json({ limit: '1mb' }));
// Share tokens grant access, so do not write publication URLs to application logs.
app.use(morgan('dev', { skip: req => req.originalUrl.startsWith('/api/v1/memory-publications/') || req.originalUrl.startsWith('/api/v1/letter-invites/') || req.originalUrl.startsWith('/api/v1/letter-gather/') }));

app.use('/api/v1', routes);

// 반드시 맨 마지막
app.use(notFound);
app.use(errorHandler);

export default app;
