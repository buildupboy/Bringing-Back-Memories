import test from 'node:test';
import assert from 'node:assert/strict';
import { selectableAlbums } from '../albumSelection.js';

test('앨범 목록에서 유효한 식별자와 제목을 가진 항목만 선택한다', () => {
  const album = { id: 'album-1', title: '가족 앨범' };
  assert.deepEqual(selectableAlbums({ albums: [album, null, { id: 1, title: '잘못된 항목' }] }), [album]);
  assert.deepEqual(selectableAlbums({}), []);
});
