import { client } from './client.js';

export function getHandwritingCapabilities() {
  return client.get('/handwriting-eruku/capabilities');
}

export function generateHandwritingLine(payload) {
  return client.post('/handwriting-eruku/generate', payload, { timeout: 250000 });
}

export function createKaggleHandwritingJob(payload) {
  return client.post('/handwriting-eruku/kaggle-jobs', payload, { timeout: 30000 });
}
export function generateLocalCudaHandwriting(payload) {
  return client.post('/handwriting-eruku/local-generate', payload, { timeout: 20 * 240_000 + 30_000 });
}

export function getKaggleHandwritingJob(jobId) {
  return client.get(`/handwriting-eruku/kaggle-jobs/${encodeURIComponent(jobId)}`);
}

export function downloadKaggleHandwritingResult(jobId) {
  return client.get(`/handwriting-eruku/kaggle-jobs/${encodeURIComponent(jobId)}/result`, { responseType: 'arraybuffer', timeout: 60000 });
}
