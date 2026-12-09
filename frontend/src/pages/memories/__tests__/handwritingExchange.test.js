import test from 'node:test';
import assert from 'node:assert/strict';
import { zipSync, strToU8, unzipSync, strFromU8 } from 'fflate';
import { approveCandidate, makeRequestZip, readResultZip } from '../handwritingExchange.js';

const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aXQAAAAASUVORK5CYII=', 'base64'));
const result = (profileId = 'profile-a', characters = ['나']) => zipSync({ 'manifest.json': strToU8(JSON.stringify({ version: 1, type: 're-dmfont-result', profileId, characters })), 'images/b098.png': png });

test('request includes original reference and unique missing characters', () => {
  const zip = makeRequestZip('profile-a', [{ label: '가', data: 'original' }, { label: '다', data: 'ai', source: 'ai' }], '가나 나 다!', { 가: png });
  const files = unzipSync(zip); const manifest = JSON.parse(strFromU8(files['manifest.json']));
  assert.deepEqual(manifest.references, ['가']); assert.deepEqual(manifest.targets, ['나']);
  assert.ok(files['images/ac00.png']);
});

test('result validates profile, archive contents and PNG', () => {
  assert.equal(readResultZip(result(), 'profile-a')[0].character, '나');
  assert.throws(() => readResultZip(result(), 'profile-b'), /프로필/);
  assert.throws(() => readResultZip(new Uint8Array([1, 2]), 'profile-a'), /ZIP/);
  assert.throws(() => readResultZip(result('profile-a', ['나', '나']), 'profile-a'), /형식/);
  const invalid = zipSync({ 'manifest.json': strToU8(JSON.stringify({ version: 1, type: 're-dmfont-result', profileId: 'profile-a', characters: ['나'] })), 'images/b098.png': strToU8('wrong') });
  assert.throws(() => readResultZip(invalid, 'profile-a'), /PNG/);
});

test('approval saves only the selected candidate and prevents duplicates', () => {
  const sample = { glyphs: [{ label: '가', data: 'original' }] };
  const candidate = { character: '나', data: 'data:image/png;base64,AA==' };
  const approved = approveCandidate(sample, candidate, 'id');
  assert.equal(sample.glyphs.length, 1);
  assert.equal(approved.glyphs[1].provider, 'dmfont');
  assert.throws(() => approveCandidate(approved, candidate, 'id2'), /이미 저장/);
});
