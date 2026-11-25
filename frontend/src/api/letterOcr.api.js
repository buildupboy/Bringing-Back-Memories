import { client } from './client.js';
export function recognizeLetterImage(image) {
  return client.post('/letter-ocr', image, { headers: { 'Content-Type': 'application/octet-stream', 'X-Letter-Image-Type': image.type }, timeout: 45000 });
}
