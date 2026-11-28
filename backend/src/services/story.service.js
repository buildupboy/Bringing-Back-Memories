// 다른 가족의 이야기 (H-02 영상 · H-03 상세 · H-04 목록 · H-05 이야기 속 책)
// 이야기는 slug 를 id 로 내보낸다. 프론트 주소: /home/stories/:slug
import * as showcaseBookPageRepository from '../repositories/showcase_book_page.repository.js';
import * as showcaseBookRepository from '../repositories/showcase_book.repository.js';
import * as showcaseStoryRepository from '../repositories/showcase_story.repository.js';
import * as storyLikeRepository from '../repositories/story_like.repository.js';
import * as storyViewRepository from '../repositories/story_view.repository.js';
import { AppError } from '../utils/AppError.js';
import { yearMonthLabel } from '../utils/date.js';
import { toMediaUrl } from '../utils/media.js';
import { toClientType, toDbType } from '../utils/productType.js';
import { assertUuid } from '../utils/validate.js';

// 썸네일이 없을 때 자리표시 색 (프론트 Thumb tone)
const TONE = { recipebook: 'warm', photobook: 'sepia', letterbook: 'paper', keyring: 'warm' };

const ITEM_LABEL = {
  recipebook: (n) => `레시피 ${n}개`,
  photobook: (n) => `복원 사진 ${n}장`,
  letterbook: (n) => `편지 ${n}통`,
  keyring: (n) => `음성 ${n}개`,
};

// 배너 · 목록 카드
export function toStoryCard(s) {
  return {
    id: s.slug,
    title: s.title,
    familyLabel: s.family_label,
    durationSec: s.duration_sec,
    category: toClientType(s.product_type),
    tone: TONE[s.product_type] ?? 'warm',
    thumbnailUrl: toMediaUrl(s.thumbnail_path),
  };
}

function toStory(s) {
  return {
    ...toStoryCard(s),
    publishedLabel: yearMonthLabel(s.created_at),
    videoUrl: toMediaUrl(s.video_path),
    summary: s.summary,
    // 자막 파일(subtitle_path)은 아직 읽지 않는다. 영상 위 자막은 비워 둔다.
    subtitles: [],
    interview: s.interview_quote ? { quote: s.interview_quote, by: s.interview_by } : null,
  };
}

async function findStoryOr404(slug) {
  const story = await showcaseStoryRepository.findPublishedBySlug(slug);
  if (!story) throw new AppError(404, 'STORY_NOT_FOUND', '이야기를 찾을 수 없어요.');
  return story;
}

export async function getStories(category) {
  const productType = category && category !== 'all' ? toDbType(category) : null;
  if (category && category !== 'all' && !productType) throw new AppError(400, 'INVALID_CATEGORY', '알 수 없는 분류예요.');
  const stories = await showcaseStoryRepository.findPublished(productType);
  return stories.map(toStory);
}

export async function getStory(slug) {
  const story = await findStoryOr404(slug);
  const book = await showcaseBookRepository.findByStory(story.id);
  const specs = book?.spec_chips ?? [];
  return {
    ...toStory(story),
    showcaseBook: book && {
      id: book.id,
      title: book.title,
      spec: [specs[0]?.split(' ')[0], book.page_count && `${book.page_count}쪽`, specs.at(-1)].filter(Boolean).join(' · '),
    },
  };
}

// 로그인하지 않았으면 기록하지 않는다
export async function recordView(user, slug, { watchedSec, isCompleted }) {
  if (!user) return null;
  const story = await findStoryOr404(slug);
  const sec = Math.max(0, Math.min(60 * 60, Math.round(Number(watchedSec) || 0)));
  await storyViewRepository.insert({ userId: user.id, storyId: story.id, watchedSec: sec, isCompleted: !!isCompleted });
  return null;
}

export async function setLike(user, slug, liked) {
  const story = await findStoryOr404(slug);
  if (liked) await storyLikeRepository.insert(user.id, story.id);
  else await storyLikeRepository.remove(user.id, story.id);
  return { liked };
}

export async function getShowcaseBook(id) {
  assertUuid(id, 'BOOK_NOT_FOUND', '책을 찾을 수 없어요.');
  const book = await showcaseBookRepository.findById(id);
  if (!book) throw new AppError(404, 'BOOK_NOT_FOUND', '책을 찾을 수 없어요.');
  const [pages, story] = await Promise.all([
    showcaseBookPageRepository.findPublicByBook(book.id),
    book.story_id ? showcaseStoryRepository.findPublishedById(book.story_id) : null,
  ]);
  return {
    id: book.id,
    storyId: story?.slug ?? null,
    productType: toClientType(book.product_type),
    title: book.title,
    familyLabel: story?.family_label ?? '',
    itemLabel: book.item_count ? ITEM_LABEL[book.product_type]?.(book.item_count) ?? '' : '',
    pageCount: book.page_count,
    specs: book.spec_chips ?? [],
    materials: book.material_counts ?? [],
    previewPages: pages.map((p) => ({
      pages: p.page_label,
      title: book.title,
      meta: p.page_label ? `${p.page_label}쪽` : '',
      note: null,
      imageUrl: toMediaUrl(p.image_path),
    })),
  };
}
