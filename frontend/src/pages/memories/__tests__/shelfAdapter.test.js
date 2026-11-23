import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchSelectableAlbums, shelfKeys } from '../../../api/shelf.api.js';

test('보관함 미연결 상태에서 임의의 앨범을 반환하지 않는다', async () => {
  await assert.rejects(fetchSelectableAlbums(), error => error.code === 'SHELF_NOT_CONNECTED');
  assert.deepEqual(shelfKeys.selectableAlbums(), ['shelf','selectable-albums']);
});
