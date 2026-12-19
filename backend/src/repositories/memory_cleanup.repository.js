import { supabase } from '../lib/supabase.js';

const PAGE_SIZE = 100;
const MAX_DEPTH = 8;

export async function listObjects(bucket, client = supabase) {
  const files = [];
  async function visit(prefix, depth) {
    if (depth > MAX_DEPTH) throw new Error('STORAGE_DEPTH_EXCEEDED');
    let offset = 0;
    for (;;) {
      const { data, error } = await client.storage.from(bucket).list(prefix, { limit: PAGE_SIZE, offset, sortBy: { column: 'name', order: 'asc' } });
      if (error || !Array.isArray(data)) throw new Error('STORAGE_LIST_FAILED');
      for (const item of data) {
        if (typeof item.name !== 'string' || !item.name || item.name.includes('/') || item.name === '.' || item.name === '..') throw new Error('STORAGE_ENTRY_INVALID');
        const path = prefix ? `${prefix}/${item.name}` : item.name;
        if (item.id === null) await visit(path, depth + 1);
        else if (typeof item.id === 'string' && item.id) files.push({ path, id: item.id, createdAt: item.created_at, updatedAt: item.updated_at, size: item.metadata?.size });
        else throw new Error('STORAGE_ENTRY_INVALID');
      }
      if (data.length < PAGE_SIZE) break;
      offset += data.length;
    }
  }
  await visit('', 0);
  return files;
}

export async function listPublications(client = supabase) {
  const rows = [];
  for (let start = 0;; start += PAGE_SIZE) {
    const { data, error } = await client.from('re_memory_publications').select('id,owner_id,kind,token,active').order('id', { ascending: true }).range(start, start + PAGE_SIZE - 1);
    if (error || !Array.isArray(data)) throw new Error('PUBLICATION_LIST_FAILED');
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}

export async function listLetterGatherReferences(client = supabase) {
  const rows = [];
  for (let start = 0;; start += PAGE_SIZE) {
    const { data, error } = await client.from('re_letter_gather_submissions')
      .select('image_ref,re_letter_gather_invites!inner(owner_id)').not('image_ref', 'is', null)
      .order('id', { ascending: true }).range(start, start + PAGE_SIZE - 1);
    if (error || !Array.isArray(data)) throw new Error('LETTER_GATHER_REFERENCE_LIST_FAILED');
    rows.push(...data.map(row => ({ owner_id: row.re_letter_gather_invites?.owner_id, image_ref: row.image_ref })));
    if (data.length < PAGE_SIZE) return rows;
  }
}

export async function readManifest(path, client = supabase) {
  const { data, error } = await client.storage.from('re-memory-backups').download(path);
  if (error || !data || data.size > 50 * 1024 * 1024) throw new Error('MANIFEST_READ_FAILED');
  return data.text();
}

export async function listOperations(client = supabase) {
  const rows = [];
  for (let start = 0;; start += PAGE_SIZE) {
    const { data, error } = await client.from('re_memory_file_operations')
      .select('id,owner_id,kind,file_ids,status,started_at,finished_at')
      .order('id', { ascending: true }).range(start, start + PAGE_SIZE - 1);
    if (error || !Array.isArray(data)) throw new Error('OPERATION_LIST_FAILED');
    rows.push(...data);
    if (data.length < PAGE_SIZE) return rows;
  }
}
