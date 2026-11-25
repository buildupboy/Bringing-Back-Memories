import { supabase } from '../lib/supabase.js';
import { AppError } from '../utils/AppError.js';
import * as projects from '../repositories/project.repository.js';
import * as photos from '../repositories/photo.repository.js';
import { uploadFile } from './memory_file.service.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

export async function listAlbums(ownerId) {
  if (!supabase) throw new AppError(503, 'STORAGE_UNAVAILABLE', '보관함에 연결할 수 없습니다.');
  const { data, error } = await projects.listCompletedAlbums(ownerId);
  if (error) throw new AppError(503, 'ALBUM_LIST_FAILED', '보관함을 불러오지 못했습니다.');
  return { albums: data.map(item => ({ id: item.id, title: item.title || '제목 없는 앨범' })) };
}

export async function prepareAlbum(ownerId, draft) {
  const id = draft?.album?.id;
  if (typeof id !== 'string' || !uuid.test(id)) throw new AppError(400, 'INVALID_ALBUM', '앨범을 선택해 주세요.');
  const project = await projects.findCompletedAlbum(ownerId, id);
  if (project.error) throw new AppError(503, 'ALBUM_READ_FAILED', '앨범을 확인하지 못했습니다.');
  if (!project.data) throw new AppError(404, 'ALBUM_NOT_FOUND', '완성된 내 앨범을 찾을 수 없습니다.');
  const result = await photos.findIncludedByProject(id);
  if (result.error) throw new AppError(503, 'ALBUM_READ_FAILED', '앨범 사진을 불러오지 못했습니다.');
  if (!result.data.length) throw new AppError(400, 'ALBUM_EMPTY', '수록된 사진이 없는 앨범입니다.');
  if (result.data.length > 100) throw new AppError(400, 'ALBUM_TOO_LARGE', '사진이 100장 이하인 앨범만 공유할 수 있습니다.');
  let total = 0;
  const entries = [];
  for (const photo of result.data) {
    if (photo.original_bucket !== 'album-photos' || !imageTypes.has(photo.mime_type) || !photo.original_path) throw new AppError(400, 'ALBUM_FILE_UNSUPPORTED', '공유할 수 없는 사진 형식이 있습니다.');
    if (Number(photo.file_size) > 50 * 1024 * 1024) throw new AppError(400, 'ALBUM_TOO_LARGE', '사진 한 장의 크기가 50MB를 넘습니다.');
    const downloaded = await photos.downloadOriginal(photo.original_path);
    if (downloaded.error) throw new AppError(503, 'ALBUM_READ_FAILED', '앨범 사진을 불러오지 못했습니다.');
    const data = Buffer.from(await downloaded.data.arrayBuffer());
    total += data.length;
    if (data.length > 50 * 1024 * 1024 || total > 100 * 1024 * 1024) throw new AppError(400, 'ALBUM_TOO_LARGE', '앨범 사진의 총 크기는 100MB 이하여야 합니다.');
    entries.push({ data: await uploadFile(ownerId, data, photo.mime_type), caption: photo.description || photo.title || '' });
  }
  return { type: '보관함 앨범', title: typeof draft.title === 'string' ? draft.title : project.data.title, description: typeof draft.description === 'string' ? draft.description : '', background: draft.background === '차분한' ? '차분한' : '기본', album: { id, title: project.data.title, photos: entries } };
}
