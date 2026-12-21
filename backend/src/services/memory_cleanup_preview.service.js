import { createHash } from 'node:crypto';

const DAY = 24 * 60 * 60 * 1000;
const MAX_OBSERVATION_GAP = 36 * 60 * 60 * 1000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FILE_ID = /^(?:[0-9a-f]{64}|[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i;
const TOKEN = /^[A-Za-z0-9_-]{43}$/;
const MIME = /^(image|audio|video)\/[a-z0-9.+-]+$|^application\/octet-stream$/i;
const digest = text => createHash('sha256').update(text).digest('hex');

function inventory(items) {
  const map = new Map();
  for (const item of items) {
    if (typeof item.path !== 'string' || !item.path || typeof item.id !== 'string' || !item.id || map.has(item.path)) throw new Error('INVENTORY_INVALID');
    map.set(item.path, item);
  }
  return map;
}

function signature(items, fields) {
  return JSON.stringify([...items].map(item => fields.map(field => item[field] ?? null)).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
}

function publicationMap(rows) {
  const map = new Map();
  for (const row of rows) {
    if (!UUID.test(row.id || '') || !UUID.test(row.owner_id || '') || !['book', 'memory', 'qr'].includes(row.kind) || !TOKEN.test(row.token || '') || typeof row.active !== 'boolean') throw new Error('PUBLICATION_INVALID');
    const path = `publications/${row.kind}/${row.token}.json`;
    if (map.has(path)) throw new Error('PUBLICATION_DUPLICATE');
    map.set(path, row.owner_id);
  }
  return map;
}

function ownerForManifest(path, publications) {
  const parts = path.split('/');
  if (parts.length === 2 && UUID.test(parts[0]) && ['letter-book.json', 'nfc-keyring.json', 'handwriting-samples.json'].includes(parts[1])) return parts[0];
  if (publications.has(path)) return publications.get(path);
  throw new Error('UNKNOWN_MANIFEST');
}

function collectReferences(value, owner, output, depth = 0) {
  if (depth > 100) throw new Error('MANIFEST_TOO_DEEP');
  if (Array.isArray(value)) { for (const item of value) collectReferences(item, owner, output, depth + 1); return; }
  if (!value || typeof value !== 'object') return;
  if ('__re_media_v1' in value) {
    if (typeof value.__re_media_v1 !== 'string' || !FILE_ID.test(value.__re_media_v1) || typeof value.mime !== 'string' || !MIME.test(value.mime) || Object.keys(value).length !== 2) throw new Error('REFERENCE_INVALID');
    output.add(`${owner}/${value.__re_media_v1}`);
    return;
  }
  for (const item of Object.values(value)) collectReferences(item, owner, output, depth + 1);
}

function validateState(state, scope, now) {
  if (!state || state.version !== 1 || state.scope !== scope || !state.entries || typeof state.entries !== 'object' || Array.isArray(state.entries)) throw new Error('STATE_INVALID');
  if (state.lastRunAt && (!Number.isFinite(Date.parse(state.lastRunAt)) || Date.parse(state.lastRunAt) > now)) throw new Error('STATE_TIME_INVALID');
  for (const [key, entry] of Object.entries(state.entries)) {
    if (!/^[0-9a-f]{64}$/.test(key) || !entry || !Number.isFinite(Date.parse(entry.firstSeenAt)) || !Number.isFinite(Date.parse(entry.lastSeenAt)) || !Number.isInteger(entry.observedDays) || entry.observedDays < 1 || !Number.isFinite(Date.parse(entry.updatedAt)) || !Number.isFinite(Date.parse(entry.createdAt)) || !Number.isSafeInteger(entry.size) || entry.size < 0 || Date.parse(entry.firstSeenAt) > Date.parse(entry.lastSeenAt) || Date.parse(entry.lastSeenAt) > now) throw new Error('STATE_INVALID');
  }
}

// Preview only: no function in this module can delete or alter Storage objects.
export async function scanMemoryCleanup({ repository, projectUrl, state, now = Date.now() }) {
  if (!projectUrl || !Number.isFinite(now)) throw new Error('CONFIG_INVALID');
  const scope = digest(projectUrl);
  const previous = state ?? { version: 1, scope, entries: {} };
  validateState(previous, scope, now);
  const listGatherReferences = repository.listLetterGatherReferences?.() ?? Promise.resolve([]);
  const [manifests, media, publications, operations, letterGatherReferences] = await Promise.all([
    repository.listObjects('re-memory-backups'), repository.listObjects('re-memory-files'), repository.listPublications(),
    repository.listOperations(), listGatherReferences,
  ]);
  const manifestMap = inventory(manifests);
  const mediaMap = inventory(media);
  const publicationsByPath = publicationMap(publications);
  for (const path of publicationsByPath.keys()) if (!manifestMap.has(path)) throw new Error('PUBLICATION_MANIFEST_MISSING');
  for (const item of media) {
    const parts = item.path.split('/');
    if (parts.length !== 2 || !UUID.test(parts[0]) || !FILE_ID.test(parts[1])) throw new Error('UNKNOWN_MEDIA_PATH');
  }
  const references = new Set();
  const pending = new Set();
  const touched = new Map();
  for (const operation of operations) {
    if (!UUID.test(operation.id || '') || !UUID.test(operation.owner_id || '') || !['upload', 'backup', 'publication'].includes(operation.kind) || !['pending', 'succeeded', 'failed'].includes(operation.status) || !Array.isArray(operation.file_ids) || !Number.isFinite(Date.parse(operation.started_at))) throw new Error('OPERATION_INVALID');
    const time = operation.status === 'pending' ? Date.parse(operation.started_at) : Date.parse(operation.finished_at);
    if (!Number.isFinite(time) || (operation.status === 'pending' && operation.finished_at !== null) || time < Date.parse(operation.started_at)) throw new Error('OPERATION_INVALID');
    for (const id of operation.file_ids) {
      if (typeof id !== 'string' || !FILE_ID.test(id)) throw new Error('OPERATION_INVALID');
      const path = `${operation.owner_id}/${id}`;
      if (operation.status === 'pending') pending.add(path);
      touched.set(path, Math.max(time, touched.get(path) || 0));
    }
  }
  const manifestDigests = new Map();
  for (const item of manifests) {
    const owner = ownerForManifest(item.path, publicationsByPath);
    const content = await repository.readManifest(item.path);
    let value;
    try { value = JSON.parse(content); } catch { throw new Error('MANIFEST_INVALID'); }
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('MANIFEST_INVALID');
    collectReferences(value, owner, references);
    manifestDigests.set(item.path, digest(content));
  }
  for (const row of letterGatherReferences) {
    if (!UUID.test(row.owner_id || '')) throw new Error('LETTER_GATHER_REFERENCE_INVALID');
    collectReferences(row.image_ref, row.owner_id, references);
  }
  for (const path of references) if (!mediaMap.has(path)) throw new Error('REFERENCED_FILE_MISSING');
  const listLaterGatherReferences = repository.listLetterGatherReferences?.() ?? Promise.resolve([]);
  const [laterManifests, laterMedia, laterPublications, laterOperations, laterLetterGatherReferences] = await Promise.all([
    repository.listObjects('re-memory-backups'), repository.listObjects('re-memory-files'), repository.listPublications(),
    repository.listOperations(), listLaterGatherReferences,
  ]);
  const fileFields = ['path', 'id', 'createdAt', 'updatedAt', 'size'];
  if (signature(manifests, fileFields) !== signature(laterManifests, fileFields) || signature(media, fileFields) !== signature(laterMedia, fileFields) || signature(publications, ['id', 'owner_id', 'kind', 'token', 'active']) !== signature(laterPublications, ['id', 'owner_id', 'kind', 'token', 'active'])) throw new Error('INVENTORY_CHANGED');
  const operationFields = ['id', 'owner_id', 'kind', 'file_ids', 'status', 'started_at', 'finished_at'];
  if (signature(operations, operationFields) !== signature(laterOperations, operationFields)) throw new Error('OPERATIONS_CHANGED');
  if (signature(letterGatherReferences, ['owner_id', 'image_ref']) !== signature(laterLetterGatherReferences, ['owner_id', 'image_ref'])) throw new Error('LETTER_GATHER_REFERENCES_CHANGED');
  for (const item of laterManifests) if (digest(await repository.readManifest(item.path)) !== manifestDigests.get(item.path)) throw new Error('MANIFEST_CHANGED');

  const entries = {};
  let recent = 0, provisional = 0, reviewable = 0, unknown = 0, bytes = 0, protectedPending = 0;
  for (const item of media) {
    if (references.has(item.path)) continue;
    if (pending.has(item.path)) { protectedPending++; continue; }
    const created = Date.parse(item.createdAt), updated = Date.parse(item.updatedAt);
    if (!Number.isFinite(created) || !Number.isFinite(updated) || created > now || updated > now || !Number.isSafeInteger(item.size) || item.size < 0) { unknown++; continue; }
    const lastTouchedAt = touched.has(item.path) ? new Date(touched.get(item.path)).toISOString() : null;
    const isRecent = Math.max(created, updated, touched.get(item.path) || 0) > now - 7 * DAY;
    const key = digest(`${scope}\0${item.path}`);
    const old = previous.entries[key];
    const keep = old && old.createdAt === item.createdAt && old.updatedAt === item.updatedAt && (old.lastTouchedAt ?? null) === lastTouchedAt && old.size === item.size && now - Date.parse(old.lastSeenAt) <= MAX_OBSERVATION_GAP;
    const first = keep ? old.firstSeenAt : new Date(now).toISOString();
    const day = Math.floor(now / DAY);
    const observedDays = keep ? old.observedDays + (Math.floor(Date.parse(old.lastSeenAt) / DAY) < day ? 1 : 0) : 1;
    entries[key] = { firstSeenAt: first, lastSeenAt: new Date(now).toISOString(), observedDays, createdAt: item.createdAt, updatedAt: item.updatedAt, lastTouchedAt, size: item.size };
    if (isRecent) { recent++; continue; }
    provisional++; bytes += item.size;
    if (now - Date.parse(first) >= 7 * DAY && observedDays >= 8) reviewable++;
  }
  return {
    state: { version: 1, scope, lastRunAt: new Date(now).toISOString(), entries },
    report: { dryRun: true, deletionEnabled: false, inFlightUploadsTracked: true, safeToDelete: false, pendingOperations: operations.filter(item => item.status === 'pending').length, pendingProtectedFiles: protectedPending, scannedFiles: media.length, referencedFiles: references.size, recentUnreferenced: recent, insufficientMetadata: unknown, provisionalCandidates: provisional, reviewableAfterGrace: reviewable, candidateBytes: bytes },
  };
}
