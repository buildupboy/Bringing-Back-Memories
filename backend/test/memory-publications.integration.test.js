import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { supabase } from '../src/lib/supabase.js';

// Opt in: creates and removes two isolated test users and publication objects.
test('publication ownership, immutable books and stable public memory URL', { skip: process.env.RUN_MEMORY_INTEGRATION !== '1' }, async () => {
  const users = [];
  const paths = [];
  const filePaths = [];
  const albumPaths = [];
  const projectIds = [];
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/v1/memory-publications`;
  async function user() {
    const email = `re-test-${randomUUID()}@example.com`;
    const password = `A-${randomUUID()}a1!`;
    const created = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    users.push(created.data.user.id);
    const client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const signed = await client.auth.signInWithPassword({ email, password });
    if (signed.error) throw signed.error;
    return signed.data.session.access_token;
  }
  async function request(path, token, body, method) {
    const response = await fetch(base + path, { method: method || (body ? 'POST' : 'GET'), headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/octet-stream' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: response.status, body: await response.json() };
  }
  try {
    const first = await user();
    const firstUserId = users[0];
    const second = await user();
    const profile = await supabase.from('users').upsert({ id: firstUserId });
    if (profile.error) throw profile.error;
    const createdProject = await supabase.from('projects').insert({ user_id: firstUserId, product_type: 'photobook', title: 'Test album', status: 'completed' }).select('id').single();
    if (createdProject.error) throw createdProject.error;
    const albumId = createdProject.data.id;
    projectIds.push(albumId);
    const album = await supabase.from('photo_albums').insert({ project_id: albumId });
    if (album.error) throw album.error;
    const member = await supabase.from('project_members').insert({ project_id: albumId, display_name: 'Test' }).select('id').single();
    if (member.error) throw member.error;
    const imageBytes = Buffer.from('test-image');
    const imagePath = `${firstUserId}/${randomUUID()}.png`;
    albumPaths.push(imagePath);
    const original = await supabase.storage.from('album-photos').upload(imagePath, imageBytes, { contentType: 'image/png' });
    if (original.error) throw original.error;
    const copiedId = createHash('sha256').update('image/png').update('\0').update(imageBytes).digest('hex');
    filePaths.push(`${firstUserId}/${copiedId}`);
    const photoRows = await supabase.from('photos').insert(['included', 'excluded'].map(selection_status => ({ project_id: albumId, uploaded_by_member_id: member.data.id, original_bucket: 'album-photos', original_path: imagePath, file_name: 'test.png', mime_type: 'image/png', file_size: imageBytes.length, selection_status })));
    if (photoRows.error) throw photoRows.error;
    const listUrl = `http://127.0.0.1:${server.address().port}/api/v1/memory-albums`;
    const ownerAlbums = await fetch(listUrl, { headers: { Authorization: `Bearer ${first}` } });
    assert.equal((await ownerAlbums.json()).data.albums.some(item => item.id === albumId), true);
    const otherAlbums = await fetch(listUrl, { headers: { Authorization: `Bearer ${second}` } });
    assert.equal((await otherAlbums.json()).data.albums.length, 0);
    const albumDraft = { type: '보관함 앨범', title: 'Shared album', album: { id: albumId } };
    assert.equal((await request('/memory', second, albumDraft)).status, 404);
    const publishedAlbum = await request('/memory', first, albumDraft);
    assert.equal(publishedAlbum.status, 200);
    const albumToken = publishedAlbum.body.data.token;
    paths.push(`publications/memory/${albumToken}.json`);
    const albumResult = await request(`/memory/${albumToken}`);
    assert.equal(albumResult.body.data.album.photos.length, 1);
    assert.equal(albumResult.body.data.album.photos[0].data, `data:image/png;base64,${imageBytes.toString('base64')}`);
    const mediaUpload = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/memory-files`, { method: 'POST', headers: { Authorization: `Bearer ${first}`, 'Content-Type': 'application/octet-stream', 'X-Memory-File-Type': 'audio/webm' }, body: Buffer.from('a') });
    assert.equal(mediaUpload.status, 200);
    const mediaRef = (await mediaUpload.json()).data;
    filePaths.push(`${firstUserId}/${mediaRef.__re_media_v1}`);
    const duplicate = await fetch(`http://127.0.0.1:${server.address().port}/api/v1/memory-files`, { method: 'POST', headers: { Authorization: `Bearer ${first}`, 'Content-Type': 'application/octet-stream', 'X-Memory-File-Type': 'audio/webm' }, body: Buffer.from('a') });
    assert.equal(duplicate.status, 200);
    assert.equal((await duplicate.json()).data.__re_media_v1, mediaRef.__re_media_v1);
    const backupUrl = `http://127.0.0.1:${server.address().port}/api/v1/memory-backups/nfc-keyring`;
    const saved = await fetch(backupUrl, { method: 'PUT', headers: { Authorization: `Bearer ${first}`, 'Content-Type': 'application/octet-stream' }, body: JSON.stringify({ version: 1, type: 'nfc-keyring', draft: { file: { data: mediaRef } } }) });
    assert.equal(saved.status, 200);
    const restored = await fetch(backupUrl, { headers: { Authorization: `Bearer ${first}` } });
    assert.equal((await restored.json()).data.draft.file.data, 'data:audio/webm;base64,YQ==');
    const otherBackup = await fetch(backupUrl, { headers: { Authorization: `Bearer ${second}` } });
    assert.equal(otherBackup.status, 404);
    const book = await request('/book', first, { title: 'original', letters: [{ id: 'one', title: 'letter' }] });
    assert.equal(book.status, 200);
    const bookToken = book.body.data.token;
    paths.push(`publications/book/${bookToken}.json`);
    assert.equal((await request(`/book/${bookToken}`, second)).status, 404);
    assert.equal((await request(`/book/${bookToken}`)).status, 401);
    assert.equal((await request(`/book/${bookToken}`, first)).body.data.title, 'original');
    const another = await request('/book', first, { title: 'revised', letters: [{ id: 'one', title: 'letter' }] });
    assert.equal(another.status, 200);
    paths.push(`publications/book/${another.body.data.token}.json`);
    assert.notEqual(another.body.data.token, bookToken);
    assert.equal((await request(`/book/${bookToken}`, first)).body.data.title, 'original');
    const memory = { type: '음성', title: 'first', file: { data: mediaRef } };
    const published = await request('/memory', first, memory);
    assert.equal(published.status, 200);
    const memoryToken = published.body.data.token;
    assert.equal(memoryToken, albumToken);
    assert.equal((await request(`/memory/${memoryToken}`)).body.data.title, 'first');
    assert.equal((await request(`/memory/${memoryToken}`)).body.data.file.data, 'data:audio/webm;base64,YQ==');
    const updated = await request('/memory', first, { ...memory, title: 'second' });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.token, memoryToken);
    assert.equal((await request(`/memory/${memoryToken}`)).body.data.title, 'second');
    assert.equal((await request('/memory', first, null, 'DELETE')).status, 200);
    assert.equal((await request(`/memory/${memoryToken}`)).status, 404);
    const republished = await request('/memory', first, memory);
    assert.equal(republished.body.data.token, memoryToken);
    assert.equal((await request(`/memory/${memoryToken}`)).body.data.title, 'first');
    assert.equal((await request('/memory', null, memory)).status, 401);
    assert.equal((await request('/memory/permanent', second, null, 'DELETE')).status, 404);
    assert.equal((await request('/memory/permanent', first, null, 'DELETE')).status, 200);
    assert.equal((await request(`/memory/${memoryToken}`)).status, 404);
    const recreated = await request('/memory', first, memory);
    assert.equal(recreated.status, 200);
    paths.push(`publications/memory/${recreated.body.data.token}.json`);
    assert.notEqual(recreated.body.data.token, memoryToken);
  } finally {
    server.close();
    if (albumPaths.length) {
      const removed = await supabase.storage.from('album-photos').remove(albumPaths);
      if (removed.error) throw removed.error;
    }
    if (filePaths.length) {
      const removed = await supabase.storage.from('re-memory-files').remove(filePaths);
      if (removed.error) throw removed.error;
    }
    if (users[0]) {
      const removed = await supabase.storage.from('re-memory-backups').remove([`${users[0]}/nfc-keyring.json`]);
      if (removed.error) throw removed.error;
    }
    if (paths.length) {
      const removed = await supabase.storage.from('re-memory-backups').remove(paths);
      if (removed.error) throw removed.error;
    }
    for (const projectId of projectIds) {
      for (const table of ['photos', 'photo_albums', 'project_members']) {
        const removed = await supabase.from(table).delete().eq('project_id', projectId);
        if (removed.error) throw removed.error;
      }
      const removed = await supabase.from('projects').delete().eq('id', projectId);
      if (removed.error) throw removed.error;
    }
    for (const id of users) {
      const profile = await supabase.from('users').delete().eq('id', id);
      if (profile.error) throw profile.error;
      const deleted = await supabase.auth.admin.deleteUser(id);
      if (deleted.error) throw deleted.error;
    }
  }
});
