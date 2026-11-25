import test from 'node:test';
import assert from 'node:assert/strict';
import { scanMemoryCleanup } from '../src/services/memory_cleanup_preview.service.js';
import { listObjects, listPublications } from '../src/repositories/memory_cleanup.repository.js';

const DAY = 86400000;
const NOW = Date.parse('2026-11-25T00:00:00Z');
const OWNER = '11111111-1111-4111-8111-111111111111';
const PUBLICATION = '22222222-2222-4222-8222-222222222222';
const TOKEN = 'a'.repeat(43);
const OLD = '2026-11-01T00:00:00.000Z';
const RECENT = '2026-11-24T00:00:00.000Z';
const ids = ['a', 'b', 'c', 'd'].map(c => c.repeat(64));
const ref = id => ({ __re_media_v1: id, mime: 'image/png' });
const item = (path, id, updatedAt = OLD, size = 10) => ({ path, id, createdAt: OLD, updatedAt, size });

function fixture() {
  const backup = `${OWNER}/letter-book.json`;
  const published = `publications/memory/${TOKEN}.json`;
  const contents = new Map([
    [backup, JSON.stringify({ version: 1, draft: { file: ref(ids[0]) } })],
    [published, JSON.stringify({ type: '음성', nested: [ref(ids[1])] })],
  ]);
  const data = {
    manifests: [item(backup, 'manifest-1'), item(published, 'manifest-2')],
    media: [item(`${OWNER}/${ids[0]}`, 'file-1'), item(`${OWNER}/${ids[1]}`, 'file-2'), item(`${OWNER}/${ids[2]}`, 'file-3'), item(`${OWNER}/${ids[3]}`, 'file-4', RECENT)],
    publications: [{ id: PUBLICATION, owner_id: OWNER, kind: 'memory', token: TOKEN, active: false }],
    contents,
    operations: [],
  };
  const repository = {
    async listObjects(bucket) { return structuredClone(bucket === 're-memory-backups' ? data.manifests : data.media); },
    async listPublications() { return structuredClone(data.publications); },
    async listOperations() { return structuredClone(data.operations); },
    async readManifest(path) { if (!data.contents.has(path)) throw new Error('MANIFEST_READ_FAILED'); return data.contents.get(path); },
  };
  return { data, repository, backup, published };
}

test('disabled publications protect references and old unused files remain preview-only', async () => {
  const { repository } = fixture();
  const { state, report } = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW });
  assert.equal(report.referencedFiles, 2);
  assert.equal(report.recentUnreferenced, 1);
  assert.equal(report.provisionalCandidates, 1);
  assert.equal(report.reviewableAfterGrace, 0);
  assert.equal(report.deletionEnabled, false);
  assert.equal(report.safeToDelete, false);
  assert.equal(report.inFlightUploadsTracked, true);
  assert.equal(Object.keys(state.entries).length, 2);
  assert.equal(JSON.stringify(state).includes(OWNER), false);
  assert.equal(JSON.stringify(state).includes(ids[2]), false);
});

test('handwriting sample backups protect their uploaded images', async () => {
  const { data, repository } = fixture();
  const path = `${OWNER}/handwriting-samples.json`;
  data.manifests.push(item(path, 'handwriting-manifest'));
  data.contents.set(path, JSON.stringify({ version: 1, type: 'handwriting-samples', draft: { samples: [{ value: { files: [{ data: ref(ids[2]) }] } }] } }));
  const { report } = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW });
  assert.equal(report.referencedFiles, 3);
  assert.equal(report.provisionalCandidates, 0);
});

test('review requires at least seven days and daily observations, and gaps reset the clock', async () => {
  const { repository } = fixture();
  let state;
  for (let day = 0; day <= 7; day++) {
    const result = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW + day * DAY, state });
    state = result.state;
    if (day < 7) assert.equal(result.report.reviewableAfterGrace, 0);
    else assert.equal(result.report.reviewableAfterGrace, 2);
  }
  const afterGap = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW + 10 * DAY, state });
  assert.equal(afterGap.report.reviewableAfterGrace, 0);
});

test('a newly referenced candidate loses its observation history', async () => {
  const { repository, data, backup } = fixture();
  const first = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW });
  data.contents.set(backup, JSON.stringify({ draft: [ref(ids[0]), ref(ids[2])] }));
  const second = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW + DAY, state: first.state });
  assert.equal(second.report.provisionalCandidates, 0);
  assert.equal(Object.keys(second.state.entries).length, 1);
});

test('unknown manifests, missing references and damaged JSON abort the whole scan', async () => {
  const first = fixture();
  first.data.manifests.push(item('unexpected.json', 'unknown'));
  await assert.rejects(scanMemoryCleanup({ repository: first.repository, projectUrl: 'https://example.supabase.co', now: NOW }), /UNKNOWN_MANIFEST/);
  const second = fixture();
  second.data.media.shift();
  await assert.rejects(scanMemoryCleanup({ repository: second.repository, projectUrl: 'https://example.supabase.co', now: NOW }), /REFERENCED_FILE_MISSING/);
  const third = fixture();
  third.data.contents.set(third.backup, '{broken');
  await assert.rejects(scanMemoryCleanup({ repository: third.repository, projectUrl: 'https://example.supabase.co', now: NOW }), /MANIFEST_INVALID/);
});

test('concurrent changes or incomplete publication records abort the scan', async () => {
  const { repository, data } = fixture();
  const original = repository.listObjects;
  let calls = 0;
  repository.listObjects = async bucket => {
    const result = await original(bucket);
    if (bucket === 're-memory-files' && ++calls === 2) result.pop();
    return result;
  };
  await assert.rejects(scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW }), /INVENTORY_CHANGED/);
  const other = fixture();
  other.data.manifests = other.data.manifests.filter(row => !row.path.startsWith('publications/'));
  await assert.rejects(scanMemoryCleanup({ repository: other.repository, projectUrl: 'https://example.supabase.co', now: NOW }), /PUBLICATION_MANIFEST_MISSING/);
  assert.equal(data.publications[0].active, false);
});

test('state from another project cannot be reused', async () => {
  const { repository } = fixture();
  const first = await scanMemoryCleanup({ repository, projectUrl: 'https://one.supabase.co', now: NOW });
  await assert.rejects(scanMemoryCleanup({ repository, projectUrl: 'https://two.supabase.co', now: NOW + DAY, state: first.state }), /STATE_INVALID/);
});

test('unfinished operations protect old files indefinitely and finished retries restart grace', async () => {
  const { repository, data } = fixture();
  const op = { id: PUBLICATION, owner_id: OWNER, kind: 'upload', file_ids: [ids[2]], status: 'pending', started_at: OLD, finished_at: null };
  data.operations.push(op);
  const pending = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW });
  assert.equal(pending.report.pendingProtectedFiles, 1);
  assert.equal(pending.report.provisionalCandidates, 0);
  op.status = 'failed';
  op.finished_at = new Date(NOW).toISOString();
  const finished = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW, state: pending.state });
  assert.equal(finished.report.recentUnreferenced, 2);
  assert.equal(finished.report.provisionalCandidates, 0);
});

test('a duplicate upload resets observation even when Storage timestamps do not change', async () => {
  const { repository, data } = fixture();
  let result = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW });
  data.operations.push({ id: PUBLICATION, owner_id: OWNER, kind: 'upload', file_ids: [ids[2]], status: 'succeeded', started_at: new Date(NOW).toISOString(), finished_at: new Date(NOW).toISOString() });
  result = await scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW + DAY, state: result.state });
  assert.equal(result.report.provisionalCandidates, 0);
  assert.equal(Object.values(result.state.entries).every(entry => entry.observedDays <= 2), true);
});

test('operation changes and unreadable journal abort instead of producing candidates', async () => {
  const { repository } = fixture();
  let reads = 0;
  repository.listOperations = async () => ++reads === 1 ? [] : [{ id: PUBLICATION }];
  await assert.rejects(scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW }), /OPERATIONS_CHANGED/);
  repository.listOperations = async () => { throw new Error('OPERATION_LIST_FAILED'); };
  await assert.rejects(scanMemoryCleanup({ repository, projectUrl: 'https://example.supabase.co', now: NOW }), /OPERATION_LIST_FAILED/);
});

test('Storage listing follows folders and all pages', async () => {
  const entries = Array.from({ length: 101 }, (_, index) => ({ name: `file-${String(index).padStart(3, '0')}`, id: `id-${index}`, created_at: OLD, updated_at: OLD, metadata: { size: 1 } }));
  const client = { storage: { from: () => ({ list: async (prefix, { limit, offset }) => ({ data: prefix === '' ? [{ name: 'folder', id: null }].slice(offset, offset + limit) : entries.slice(offset, offset + limit), error: null }) }) } };
  const files = await listObjects('test', client);
  assert.equal(files.length, 101);
  assert.equal(files[100].path, 'folder/file-100');
});

test('publication listing fetches every result page', async () => {
  const entries = Array.from({ length: 101 }, (_, index) => ({ id: `id-${index}` }));
  const client = { from: () => ({ select: () => ({ order: () => ({ range: async (start, end) => ({ data: entries.slice(start, end + 1), error: null }) }) }) }) };
  assert.equal((await listPublications(client)).length, 101);
});
