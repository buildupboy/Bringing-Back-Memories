import cors from 'cors';
import express from 'express';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler, notFound } from './middlewares/errorHandler.js';
import routes from './routes/index.js';

const app = express();

app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: '1mb' }));
// Share tokens grant access, so do not write publication URLs to application logs.
app.use(morgan('dev', { skip: req => req.originalUrl.startsWith('/api/v1/memory-publications/') }));

app.use('/api/v1', routes);

// 반드시 맨 마지막
app.use(notFound);
app.use(errorHandler);

export default app;
