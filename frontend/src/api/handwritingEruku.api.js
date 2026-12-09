import { client } from './client.js';

export function getHandwritingCapabilities() {
  return client.get('/handwriting-eruku/capabilities');
}

export function generateHandwritingLine(payload) {
  return client.post('/handwriting-eruku/generate', payload, { timeout: 250000 });
}
