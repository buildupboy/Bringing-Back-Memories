// N-06 목소리 모음 — 모든 책 · 키링에 담긴 목소리를 한곳에서 듣는다.
//   노션 3차 발표: 조부모님의 목소리는 시간이 지나면 다시 얻을 수 없는 기록 → 바로 듣고 따로 내려받을 수 있게.
//   재생 주소는 1시간짜리라 저장하지 않고 볼 때마다 만든다. 시연 데이터에는 소리 파일이 없다 (url = null).
import { PRODUCT_LABEL } from '../constants/records.js';
import { toAppProductType } from '../constants/products.js';
import * as projectMediaRepository from '../repositories/projectMedia.repository.js';
import * as projectRepository from '../repositories/project.repository.js';
import * as voiceMediaRepository from '../repositories/voiceMedia.repository.js';

const UNKNOWN_SPEAKER = '가족';

// GET /shelf/voices
export async function listVoices(userId) {
  const projects = await projectRepository.findAllByOwner(userId);
  const byId = new Map(projects.map((p) => [p.id, p]));

  // 시연 데이터 (project_media)
  const demo = (await projectMediaRepository.findAllByProjects([...byId.keys()]))
    .filter((m) => m.kind === 'voice')
    .map((m) => {
      const book = byId.get(m.project_id);
      return {
        id: m.id,
        title: m.title,
        durationSec: m.duration_sec,
        speaker: m.speaker ?? UNKNOWN_SPEAKER,
        transcript: m.transcript ?? null,
        bookId: book.id,
        bookTitle: book.title,
        productLabel: PRODUCT_LABEL[book.product_type],
        pageNo: m.page_no ?? null,
        viewerTo: book.status === 'completed' ? `/records/${book.id}/viewer` : `/records/${book.id}`,
        url: null,
        createdAt: m.created_at,
      };
    });

  // 사진첩 목소리 QR (DB)
  const rows = await voiceMediaRepository.findAlbumVoicesByUser(userId);
  const album = await Promise.all(
    rows.map(async (r) => ({
      id: r.id,
      title: r.photo?.title || '사진에 담은 목소리',
      durationSec: Math.round(Number(r.duration_seconds ?? 0)),
      speaker: r.photo?.people_text?.split(/[,·]/)[0]?.trim() || UNKNOWN_SPEAKER,
      transcript: r.transcript_text ?? null,
      bookId: r.photo.project.id,
      bookTitle: r.photo.project.title,
      productLabel: PRODUCT_LABEL[toAppProductType(r.photo.project.product_type)],
      pageNo: null,
      viewerTo: `/records/${r.photo.project.id}`,
      url: await voiceMediaRepository.signedUrl(r.bucket, r.path),
      createdAt: r.created_at,
    })),
  );

  const voices = [...album, ...demo];
  return {
    count: voices.length,
    totalSec: voices.reduce((sum, v) => sum + (v.durationSec ?? 0), 0),
    voices,
  };
}
