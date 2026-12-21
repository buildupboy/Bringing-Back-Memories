import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeNfcUrlRecord, nfcUrlMatches } from '../nfc.js';

const urlRecord = (prefix, remainder) => {
  const bytes = Uint8Array.from([prefix, ...new TextEncoder().encode(remainder)]);
  return { recordType: 'url', data: new DataView(bytes.buffer) };
};

test('decodes Web NFC URL payload bytes and matches the exact address', () => {
  const record = urlRecord(4, 'example.com/memory/abc?x=1');
  assert.equal(decodeNfcUrlRecord(record), 'https://example.com/memory/abc?x=1');
  assert.equal(nfcUrlMatches([record], 'https://example.com/memory/abc?x=1'), true);
  assert.equal(nfcUrlMatches([record], 'https://example.com/memory/other'), false);
});

test('ignores non URL records, malformed payloads, and invalid URL values', () => {
  assert.equal(decodeNfcUrlRecord({ recordType: 'text', data: new DataView(new ArrayBuffer(0)) }), null);
  assert.equal(decodeNfcUrlRecord(urlRecord(255, 'example.com')), null);
  assert.equal(nfcUrlMatches([{ recordType: 'url', data: new DataView(new ArrayBuffer(0)) }], 'not a url'), false);
});
