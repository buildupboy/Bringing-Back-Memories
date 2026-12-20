import { Buffer } from 'node:buffer';
import { supabase } from '../lib/supabase.js';
import { unwrap } from '../utils/db.js';

export async function save(userId, projectId, composition, pageCount) {
  const compositionPath = `${userId}/${projectId}/composition.json`;
  const { error: storageError } = await supabase.storage.from('integrated-book-files').upload(
    compositionPath, Buffer.from(JSON.stringify(composition), 'utf8'), { contentType: 'application/json', upsert: true },
  );
  if (storageError) throw storageError;
  try {
    return unwrap(await supabase.from('integrated_books').upsert({
      project_id: projectId,
      composition_path: compositionPath,
      page_count: pageCount,
      updated_at: new Date().toISOString(),
    }, { onConflict: 'project_id' }).select('project_id,page_count,composition_path').single());
  } catch (error) {
    await supabase.storage.from('integrated-book-files').remove([compositionPath]).catch(() => {});
    throw error;
  }
}

export async function findByProjects(projectIds) {
  if (!projectIds.length) return [];
  return unwrap(await supabase.from('integrated_books').select('project_id,composition_path,page_count').in('project_id', projectIds));
}

export async function download(compositionPath) {
  return supabase.storage.from('integrated-book-files').download(compositionPath);
}
