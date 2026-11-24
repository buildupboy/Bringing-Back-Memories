// 사진첩 테이블 쿼리는 이 파일에서만 한다. (projects, photo_albums, project_members, photos, photo_media)
import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';

function check({ data, error }, code = 'DB_ERROR') {
  if (error) {
    console.error('[album.repository]', error.code, error.message);
    throw new AppError(500, code, '데이터를 처리하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
  return data;
}

export async function createAlbumProject({ userId, title, albumType, intakeType, restoreScope, displayName }) {
  const project = check(await supabase.from('projects')
    .insert({ user_id: userId, product_type: 'photobook', title, status: 'draft' }).select().single(), 'PROJECT_CREATE_FAILED');
  try {
    check(await supabase.from('photo_albums')
      .insert({ project_id: project.id, album_type: albumType, intake_type: intakeType, restore_scope: restoreScope }));
    const member = check(await supabase.from('project_members')
      .insert({ project_id: project.id, user_id: userId, display_name: displayName, role: 'owner', invite_status: 'joined' }).select().single());
    return { project, memberId: member.id };
  } catch (error) {
    await supabase.from('projects').delete().eq('id', project.id); // 부분 생성된 프로젝트 정리
    throw error;
  }
}

export async function findOwnedProject(userId, projectId) {
  const data = check(await supabase.from('projects').select('*, photo_albums(*)')
    .eq('id', projectId).eq('user_id', userId).eq('product_type', 'photobook').maybeSingle());
  return data;
}

export async function findOwnerMemberId(projectId, userId) {
  const data = check(await supabase.from('project_members').select('id')
    .eq('project_id', projectId).eq('user_id', userId).eq('role', 'owner').maybeSingle());
  return data?.id ?? null;
}

export async function insertPhoto(row) {
  return check(await supabase.from('photos').insert(row).select().single(), 'PHOTO_CREATE_FAILED');
}

export async function listPhotos(projectId) {
  return check(await supabase.from('photos').select('*, photo_media(*)')
    .eq('project_id', projectId).order('sort_order', { nullsFirst: false }).order('created_at'));
}

// 로그인 사용자의 사진인지 확인하면서 가져온다.
export async function findOwnedPhoto(userId, photoId) {
  const data = check(await supabase.from('photos').select('*, projects!inner(user_id)')
    .eq('id', photoId).eq('projects.user_id', userId).maybeSingle());
  return data;
}

export async function updatePhoto(photoId, patch) {
  return check(await supabase.from('photos').update(patch).eq('id', photoId).select().single());
}

export async function insertPhotoMedia(row) {
  return check(await supabase.from('photo_media').insert(row).select().single(), 'MEDIA_CREATE_FAILED');
}

export async function deletePhotoMedia(mediaId) {
  check(await supabase.from('photo_media').delete().eq('id', mediaId));
}

export async function findPhotoMedia(photoId, kind) {
  return check(await supabase.from('photo_media').select('*').eq('photo_id', photoId).eq('kind', kind));
}

export async function findOwnedMedia(userId, mediaId) {
  const data = check(await supabase.from('photo_media').select('*, photos!inner(project_id, projects!inner(user_id))')
    .eq('id', mediaId).eq('photos.projects.user_id', userId).maybeSingle());
  return data;
}

export async function uploadObject(bucket, path, body, contentType) {
  const { error } = await supabase.storage.from(bucket).upload(path, body, { contentType, upsert: false });
  if (error) {
    console.error('[album.repository] storage', error.message);
    throw new AppError(500, 'UPLOAD_FAILED', '파일을 저장하지 못했어요. 잠시 후 다시 시도해 주세요.');
  }
}

export async function removeObject(bucket, path) {
  await supabase.storage.from(bucket).remove([path]);
}

export async function signedUrl(bucket, path, seconds = 3600) {
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}
