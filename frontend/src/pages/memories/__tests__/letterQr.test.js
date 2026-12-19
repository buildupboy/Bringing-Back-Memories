import test from 'node:test';
import assert from 'node:assert/strict';
import { albumQrChoices, createLetterQr, isLocalQrUrl } from '../letterQr.js';
import { buildPrintLayout } from '../printLayout.js';

test('only offers already uploaded and linked album media', () => {
  const album = { photos: [{ id: 'p', name: '가족' }], qrLinks: { p: 'r' }, recordings: [{ id: 'r', serverId: 'voice-id' }], videoQrVideos: { p: { serverId: 'video-id' } }, videoQrStatus: { p: 'linked' } };
  assert.deepEqual(albumQrChoices(album).map(x => x.mediaId), ['voice-id', 'video-id']);
  album.videoQrStatus.p = 'video-added'; album.recordings[0].serverId = null;
  assert.deepEqual(albumQrChoices(album), []);
});

test('uses a real photo playback address, never a local address for printing', async () => {
  const mediaId = '12345678-1234-4123-8123-123456789abc';
  const qr = await createLetterQr({ mediaId, kind: 'voice' }, 'https://example.com');
  assert.equal(qr.url, `https://example.com/qr/${mediaId}`);
  assert.match(qr.data, /^data:image\/png;base64,/);
  assert.equal(isLocalQrUrl('http://localhost:5173/qr/x'), true);
  assert.equal(isLocalQrUrl('https://192.168.1.2/qr/x'), true);
  const layout = buildPrintLayout({ letters: [{ type: 'QR', title: '목소리', qr }] }, () => 10);
  assert.equal(layout.pages[0].type, 'qr');
  assert.equal(layout.errors.length, 0);
  const local = buildPrintLayout({ letters: [{ type: 'QR', title: '목소리', qr: { ...qr, url: 'http://localhost/qr/x' } }] }, () => 10);
  assert.ok(local.errors.length);
});
