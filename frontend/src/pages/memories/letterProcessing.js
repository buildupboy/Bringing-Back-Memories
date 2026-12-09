import { recognizeLetterImage } from '../../api/letterOcr.api.js';

export async function requestLetterOcr(files) {
  if (!files?.length) throw new Error('인식할 이미지를 선택해 주세요.');
  const pages = [];
  const details = [];
  for (const file of files) {
    const response = await fetch(file.data);
    if (!response.ok) throw new Error('이미지를 읽지 못했어요.');
    const image = await response.blob();
    if (!['image/jpeg', 'image/png'].includes(image.type)) throw new Error('글자 인식에는 JPG 또는 PNG 이미지를 사용해 주세요.');
    if (image.size > 10 * 1024 * 1024) throw new Error('글자 인식 이미지는 한 장당 10MB 이하여야 해요.');
    const result = await recognizeLetterImage(image);
    pages.push(result.text || '');
    details.push(result);
  }
  return { text: pages.join('\n\n').trim(), pages: details };
}
