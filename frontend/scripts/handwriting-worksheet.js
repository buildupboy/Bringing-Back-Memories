import { readFile, writeFile } from 'node:fs/promises';

const source = await readFile(new URL('../src/pages/memories/HandwritingSamples.jsx', import.meta.url), 'utf8');
const block = source.match(/const sentences = \[([\s\S]*?)\];/);
if (!block) throw new Error('샘플 문장을 찾지 못했습니다.');
const sentences = [...block[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
if (sentences.length !== 20) throw new Error('샘플 문장 수를 확인해 주세요.');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const pages = Array.from({ length: 4 }, (_, page) => `<section><h1>손글씨 실험 작성지 ${page + 1}/4</h1><p>${page === 0 ? '첫 장은 간편 샘플입니다. 네 장 모두 정밀 샘플입니다.' : '같은 펜과 평소 쓰는 글씨로 작성해 주세요.'}</p>${sentences.slice(page * 5, page * 5 + 5).map((sentence, index) => `<div class="item"><p>${page * 5 + index + 1}. ${escape(sentence)}</p><div class="line"></div><div class="line"></div></div>`).join('')}</section>`).join('');
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>손글씨 실험 작성지</title><style>@page{size:A4;margin:18mm}body{font-family:Arial,sans-serif;color:#111}section{break-after:page}section:last-child{break-after:auto}h1{font-size:18pt}p{font-size:11pt}.item{break-inside:avoid;margin:5mm 0}.line{height:12mm;border-bottom:1px solid #999}@media screen{section{max-width:180mm;margin:1em auto;padding:1em;border:1px solid #ccc}}</style></head><body>${pages}</body></html>`;
await writeFile(new URL('../../docs/handwriting-worksheet.html', import.meta.url), html, 'utf8');
console.log('docs/handwriting-worksheet.html 생성 완료');
