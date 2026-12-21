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

// 앱에서 새로 가입한 사용자는 public.users 행이 아직 없을 수 있다. (projects.user_id 가 이 표를 참조한다) 없으면 만든다.
export async function ensureAppUser(userId, email) {
  const { data, error } = await supabase.from('users').select('id').eq('id', userId).maybeSingle();
  if (error) check({ error }, 'DB_ERROR');
  if (!data) check(await supabase.from('users').insert({ id: userId, email }), 'USER_CREATE_FAILED');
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

// 내 사진첩 목록(최근 순). 사진 수를 함께 센다.
export async function listOwnedAlbums(userId) {
  return check(await supabase.from('projects').select('id, title, status, created_at, photo_albums(album_type), photos(count)')
    .eq('user_id', userId).eq('product_type', 'photobook').order('created_at', { ascending: false }).limit(30));
}

export async function findOwnedProject(userId, projectId) {
  const data = check(await supabase.from('projects').select('*, photo_albums(*)')
    .eq('id', projectId).eq('user_id', userId).eq('product_type', 'photobook').maybeSingle());
  return data;
}

// 사진첩 삭제: photo_albums·photos·photo_media·project_members 등은 cascade 로 함께 지워진다. (주문이 있으면 FK 로 막힌다)
export async function deleteProject(projectId) {
  check(await supabase.from('projects').delete().eq('id', projectId), 'PROJECT_DELETE_FAILED');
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
  const data = check(await supabase.from('photos').select('*, projects!photos_project_id_fkey!inner(user_id)')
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
  const data = check(await supabase.from('photo_media').select('*, photos!inner(project_id, projects!photos_project_id_fkey!inner(user_id))')
    .eq('id', mediaId).eq('photos.projects.user_id', userId).maybeSingle());
  return data;
}

// QR 재생용: 로그인 없이 미디어 id(추측할 수 없는 UUID)로 찾는다.
export async function findMediaForPlay(mediaId) {
  return check(await supabase.from('photo_media').select('id, kind, bucket, path, duration_seconds, photos!inner(title, file_name)')
    .eq('id', mediaId).maybeSingle());
}

// 사진 삭제: 연결된 photo_media 행은 cascade 로 지워지므로, 파일 경로는 먼저 읽어 둔다.
export async function deletePhoto(photoId) {
  check(await supabase.from('photos').delete().eq('id', photoId));
}

export async function listMediaPaths(photoId) {
  return check(await supabase.from('photo_media').select('bucket, path').eq('photo_id', photoId));
}

export async function findPhotosInProject(projectId, photoIds) {
  return check(await supabase.from('photos').select('id').eq('project_id', projectId).in('id', photoIds));
}

// 복원 요청: 같은 프로젝트의 아직 처리 전(queued) 요청은 새 요청으로 교체한다.
export async function replaceRestoreRequest(projectId, photoIds, options) {
  check(await supabase.from('processing_jobs').delete().eq('project_id', projectId).eq('job_type', 'restore').eq('status', 'queued'));
  const job = check(await supabase.from('processing_jobs')
    .insert({ project_id: projectId, job_type: 'restore', status: 'queued', options, total_count: photoIds.length }).select().single(), 'RESTORE_CREATE_FAILED');
  try {
    check(await supabase.from('restoration_results').insert(photoIds.map((photoId) => ({ job_id: job.id, photo_id: photoId, status: 'requested' }))));
    return job;
  } catch (error) {
    await supabase.from('processing_jobs').delete().eq('id', job.id);
    throw error;
  }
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

// ── 가족 초대(로그인 없이 사진 올리기) ───────────────────────────────────────
// invite_links: 초대 주소 하나. 토큰 원문은 저장하지 않고 해시만 저장한다.
export async function revokeActiveInvites(projectId) {
  check(await supabase.from('invite_links').update({ status: 'revoked', revoked_at: new Date().toISOString() })
    .eq('project_id', projectId).eq('purpose', 'collect').eq('status', 'active'));
}

export async function insertInvite(row) {
  return check(await supabase.from('invite_links').insert(row).select().single(), 'INVITE_CREATE_FAILED');
}

export async function findInviteByHash(tokenHash) {
  return check(await supabase.from('invite_links').select('*, projects(id, title, user_id)')
    .eq('token_hash', tokenHash).eq('purpose', 'collect').maybeSingle());
}

export async function findActiveInvite(projectId) {
  return check(await supabase.from('invite_links').select('id, status, expires_at, max_uploads, created_at')
    .eq('project_id', projectId).eq('purpose', 'collect').eq('status', 'active')
    .order('created_at', { ascending: false }).limit(1).maybeSingle());
}

// project_members: 로그인하지 않은 참여자는 user_id 가 비어 있는 contributor 로 만든다.
export async function insertGuestMember({ projectId, inviteLinkId, displayName }) {
  return check(await supabase.from('project_members').insert({
    project_id: projectId, invite_link_id: inviteLinkId, display_name: displayName, role: 'contributor', invite_status: 'joined', joined_at: new Date().toISOString(),
  }).select().single(), 'MEMBER_CREATE_FAILED');
}

export async function findGuestMember(memberId, inviteLinkId) {
  return check(await supabase.from('project_members').select('*')
    .eq('id', memberId).eq('invite_link_id', inviteLinkId).eq('role', 'contributor').maybeSingle());
}

export async function countMemberPhotos(memberId) {
  const { count, error } = await supabase.from('photos').select('id', { count: 'exact', head: true }).eq('uploaded_by_member_id', memberId);
  check({ data: null, error });
  return count ?? 0;
}

export async function setMemberPhotoCount(memberId, count) {
  check(await supabase.from('project_members').update({ photo_count: count }).eq('id', memberId));
}

// 공동 보관함용 — 내 모든 사진첩의 사진 (내가 올린 사진 + 초대 링크(/join)로 가족이 올린 사진). 최신순.
export async function listAlbumPhotosByUser(userId) {
  if (!supabase) return [];
  return check(await supabase.from('photos')
    .select('id, original_bucket, original_path, contributor_name, created_at, project_id, projects!photos_project_id_fkey!inner(user_id, title, product_type), photo_media(id, kind, bucket, path, duration_seconds)')
    .eq('projects.user_id', userId).eq('projects.product_type', 'photobook')
    .order('created_at', { ascending: false }));
}

// 사진첩을 지울 때 남겨 둔 사진 (album_vault_photos). contributor_name 이 비어 있으면 내가 올린 사진
export async function insertVaultPhotos(rows) {
  if (rows.length === 0) return [];
  return check(await supabase.from('album_vault_photos').insert(rows).select('id'), 'VAULT_SAVE_FAILED');
}

export async function insertVaultMedia(rows) {
  if (rows.length === 0) return;
  check(await supabase.from('album_vault_media').insert(rows), 'VAULT_SAVE_FAILED');
}

export async function deleteVaultPhotos(ids) {
  if (ids.length === 0) return;
  check(await supabase.from('album_vault_photos').delete().in('id', ids));
}

export async function listVaultPhotosByUser(userId) {
  if (!supabase) return [];
  return check(await supabase.from('album_vault_photos').select('*, album_vault_media(id, kind, bucket, path, duration_seconds)').eq('user_id', userId).order('uploaded_at', { ascending: false }));
}

export async function listContributors(projectId) {
  return check(await supabase.from('project_members').select('id, display_name, photo_count, joined_at')
    .eq('project_id', projectId).eq('role', 'contributor').order('joined_at'));
}

// 요금 계산용: 책에 들어간 AI 복원 장수(실패 제외, 사진 중복 제외) · 전문가 복원 장수 · 목소리/동영상이 연결된 사진 수
export async function countAddOns(projectId) {
  const [results, expert, media] = await Promise.all([
    supabase.from('restoration_results').select('photo_id, status, processing_jobs!inner(project_id, job_type)')
      .eq('processing_jobs.project_id', projectId).eq('processing_jobs.job_type', 'restore').neq('status', 'failed'),
    supabase.from('photos').select('expert_restore, restore_extra_attempts').eq('project_id', projectId),
    supabase.from('photo_media').select('photo_id, kind, photos!inner(project_id)').eq('photos.project_id', projectId),
  ]);
  const restoreCount = new Set((check(results) ?? []).map((row) => row.photo_id)).size;
  const photoRows = check(expert) ?? [];
  const rows = check(media) ?? [];
  const photosWith = (kind) => new Set(rows.filter((row) => row.kind === kind).map((row) => row.photo_id)).size;
  return {
    restoreCount, expertCount: photoRows.filter((row) => row.expert_restore).length,
    retryCount: photoRows.reduce((sum, row) => sum + (row.restore_extra_attempts ?? 0), 0), voiceCount: photosWith('voice'), videoCount: photosWith('video') };
}

// ── AI 복원 실행 ─────────────────────────────────────────────────────────────
export async function downloadObject(bucket, path) {
  const { data, error } = await supabase.storage.from(bucket).download(path);
  if (error || !data) {
    console.error('[album.repository] download', error?.message);
    throw new AppError(500, 'DOWNLOAD_FAILED', '사진 파일을 읽지 못했어요.');
  }
  return Buffer.from(await data.arrayBuffer());
}

export async function findPhotosForRestore(projectId, photoIds) {
  return check(await supabase.from('photos')
    .select('id, original_bucket, original_path, mime_type, restore_attempts, restore_extra_attempts')
    .eq('project_id', projectId).in('id', photoIds));
}

export async function findActiveRestoreJob(projectId) {
  return check(await supabase.from('processing_jobs').select('id, status').eq('project_id', projectId).eq('job_type', 'restore')
    .in('status', ['queued', 'running']).order('created_at', { ascending: false }).limit(1).maybeSingle());
}

// 복원 실행 작업 하나와 사진별 결과 행을 만든다. 이전 작업과 결과는 남겨 둔다(재생성 이력).
export async function createRestoreRun(projectId, photoIds, options) {
  const job = check(await supabase.from('processing_jobs')
    .insert({ project_id: projectId, job_type: 'restore', status: 'queued', options, total_count: photoIds.length }).select().single(), 'RESTORE_CREATE_FAILED');
  try {
    const results = check(await supabase.from('restoration_results')
      .insert(photoIds.map((photoId) => ({ job_id: job.id, photo_id: photoId, status: 'requested' }))).select('id, photo_id'));
    return { job, results };
  } catch (error) {
    await supabase.from('processing_jobs').delete().eq('id', job.id);
    throw error;
  }
}

export async function updateRestoreJob(jobId, patch) {
  check(await supabase.from('processing_jobs').update(patch).eq('id', jobId));
}

export async function updateRestoreResult(resultId, patch) {
  check(await supabase.from('restoration_results').update(patch).eq('id', resultId));
}

export async function setPhotoExtraAttempts(photoId, value) {
  check(await supabase.from('photos').update({ restore_extra_attempts: value }).eq('id', photoId));
}

export async function setPhotoAttempts(photoId, attempts) {
  check(await supabase.from('photos').update({ restore_attempts: attempts }).eq('id', photoId));
}

// 사진별 가장 최근 결과(최신 작업 순) + 횟수 정보. 화면이 진행률 · 결과 · 남은 횟수를 그리는 데 쓴다.
export async function listRestoreState(projectId) {
  const results = check(await supabase.from('restoration_results')
    .select('id, photo_id, status, restored_bucket, restored_path, error_code, created_at, completed_at, processing_jobs!inner(id, project_id, job_type, status)')
    .eq('processing_jobs.project_id', projectId).eq('processing_jobs.job_type', 'restore').order('created_at', { ascending: false }));
  const photos = check(await supabase.from('photos').select('id, restore_attempts, restore_extra_attempts, expert_restore').eq('project_id', projectId));
  return { results: results ?? [], photos: photos ?? [] };
}

export async function setExpertRestore(projectId, photoIds, value) {
  let query = supabase.from('photos').update({ expert_restore: value }).eq('project_id', projectId);
  if (photoIds) query = query.in('id', photoIds);
  check(await query);
}

export async function setRestoreScope(projectId, scope) {
  check(await supabase.from('photo_albums').update({ restore_scope: scope }).eq('project_id', projectId));
}
