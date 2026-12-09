import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { glyphMap, handwritingCoverageForText } from './handwritingText.js';

const MAX_ZIP = 12 * 1024 * 1024;
const MAX_UNPACKED = 24 * 1024 * 1024;
const validChar = c => typeof c === 'string' && /^[가-힣]$/u.test(c) && c === c.normalize('NFC');
const fileName = c => `images/${c.codePointAt(0).toString(16)}.png`;

export function approveCandidate(sample, candidate, id) {
  if (!sample || !validChar(candidate?.character) || typeof candidate.data !== 'string' || !candidate.data.startsWith('data:image/png;base64,')) throw new Error('저장할 후보가 올바르지 않아요.');
  if ((sample.glyphs || []).some(g => g.label?.normalize('NFC') === candidate.character)) throw new Error('이미 저장된 글자예요. 기존 글자를 삭제한 후 다시 승인해 주세요.');
  return { ...sample, glyphs: [...(sample.glyphs || []), { id, label: candidate.character, data: candidate.data, source: 'ai', provider: 'dmfont' }] };
}

// Check central directory sizes before decompression, including paths and duplicates.
function inspectZip(bytes) {
  if (bytes.length > MAX_ZIP || bytes.length < 22) throw new Error('ZIP 파일 크기 또는 형식이 올바르지 않아요.');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) if (view.getUint32(i, true) === 0x06054b50 && i + 22 + view.getUint16(i + 20, true) === bytes.length) { end = i; break; }
  if (end < 0 || view.getUint16(end + 4, true) || view.getUint16(end + 6, true)) throw new Error('지원하지 않는 ZIP 파일이에요.');
  const count = view.getUint16(end + 10, true), size = view.getUint32(end + 12, true), offset = view.getUint32(end + 16, true);
  if (!count || count > 1001 || offset + size !== end || view.getUint16(end + 8, true) !== count) throw new Error('ZIP 목록이 올바르지 않아요.');
  const names = new Set(); let pos = offset, total = 0;
  for (let i = 0; i < count; i++) {
    if (pos + 46 > end || view.getUint32(pos, true) !== 0x02014b50) throw new Error('ZIP 목록이 손상됐어요.');
    const flags = view.getUint16(pos + 8, true), method = view.getUint16(pos + 10, true), compressed = view.getUint32(pos + 20, true), uncompressed = view.getUint32(pos + 24, true);
    const n = view.getUint16(pos + 28, true), e = view.getUint16(pos + 30, true), c = view.getUint16(pos + 32, true);
    if (pos + 46 + n + e + c > end || flags & 1 || ![0, 8].includes(method) || uncompressed > 1024 * 1024 || compressed > MAX_ZIP) throw new Error('ZIP 항목이 너무 크거나 지원하지 않는 형식이에요.');
    const name = strFromU8(bytes.subarray(pos + 46, pos + 46 + n));
    if (!/^(manifest\.json|images\/[0-9a-f]{4,6}\.png)$/.test(name) || names.has(name)) throw new Error('ZIP에 예상하지 못한 파일이나 중복 파일이 있어요.');
    names.add(name); total += uncompressed; pos += 46 + n + e + c;
  }
  if (pos !== end || total > MAX_UNPACKED) throw new Error('ZIP 압축 해제 크기가 너무 커요.');
}

export function makeRequestZip(profileId, glyphs, text, images) {
  const refs = [...glyphMap(glyphs).values()].filter(g => g.source !== 'ai' && validChar(g.label));
  const targets = handwritingCoverageForText(text, glyphs).missing;
  if (!refs.length || !targets.length) throw new Error('원본 한글과 부족한 한글이 각각 하나 이상 필요해요.');
  if (refs.length > 300 || targets.length > 300) throw new Error('한 번에 참조 글자와 생성할 글자를 각각 300개 이하로 준비해 주세요.');
  const manifest = { version: 1, type: 're-dmfont-request', profileId, references: refs.map(g => g.label), targets };
  const files = { 'manifest.json': strToU8(JSON.stringify(manifest)) };
  for (const glyph of refs) { if (!images[glyph.label]) throw new Error('참조 이미지를 준비하지 못했어요.'); files[fileName(glyph.label)] = images[glyph.label]; }
  return zipSync(files, { level: 0 });
}

export function readResultZip(bytes, profileId) {
  inspectZip(bytes);
  let files, manifest;
  try { files = unzipSync(bytes); manifest = JSON.parse(strFromU8(files['manifest.json'])); } catch { throw new Error('결과 ZIP을 읽을 수 없어요.'); }
  if (manifest?.version !== 1 || manifest.type !== 're-dmfont-result' || manifest.profileId !== profileId || !Array.isArray(manifest.characters) || !manifest.characters.length || manifest.characters.length > 1000 || manifest.characters.some(c => !validChar(c)) || new Set(manifest.characters).size !== manifest.characters.length) throw new Error('결과 형식이나 손글씨 프로필이 일치하지 않아요.');
  const expected = new Set(['manifest.json', ...manifest.characters.map(fileName)]);
  if (Object.keys(files).some(name => !expected.has(name)) || Object.keys(files).length !== expected.size) throw new Error('결과 이미지가 없거나 예상하지 못한 파일이 있어요.');
  return manifest.characters.map(character => {
    const data = files[fileName(character)];
    if (!data || data.length < 24 || ![137,80,78,71,13,10,26,10].every((b, i) => data[i] === b)) throw new Error(`${character} 이미지가 올바른 PNG가 아니에요.`);
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    if (view.getUint32(12) !== 0x49484452 || !view.getUint32(16) || !view.getUint32(20) || view.getUint32(16) > 2048 || view.getUint32(20) > 2048) throw new Error(`${character} 이미지 크기가 올바르지 않아요.`);
    return { character, bytes: data };
  });
}
