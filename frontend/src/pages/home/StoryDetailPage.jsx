// H-03 이야기 상세
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Icon, PlayIcon, QueryState, SubHeader, Thumb, formatDuration, productLabel } from './components/HomeUI.jsx';
import { useStory, useStoryLike } from './useHomeQueries.js';
import './HomeSubPages.css';

const MAKE_LABEL = {
  'photo-album': '나도 사진첩 복원하기',
  'recipe-book': '나도 레시피북 만들기',
  'letter-book': '나도 서간집 만들기',
  'nfc-keyring': '나도 NFC 키링 만들기',
};

export default function StoryDetailPage() {
  const { storyId } = useParams();
  const query = useStory(storyId);
  const like = useStoryLike(storyId);
  const [liked, setLiked] = useState(false);
  const story = query.data;

  function toggleLike() {
    const nextLiked = !liked;
    setLiked(nextLiked);
    like.mutate(nextLiked, { onError: () => setLiked(!nextLiked) });
  }

  return (
    <section className="home-subpage">
      <SubHeader title="이야기" fallback="/home/stories" />
      <QueryState query={query} label="이야기" />
      {story && (
        <div className="home-subpage__body">
          <Link to={`/home/stories/${story.id}/watch`} className="story-detail__video" aria-label="영상 보기">
            <Thumb tone={story.tone} className="story-detail__thumb">
              <span className="story-detail__play">
                <PlayIcon size={18} />
              </span>
              <span className="home-rail__time">{formatDuration(story.durationSec)}</span>
            </Thumb>
          </Link>

          <div className="story-detail__head">
            <span className="home-chip">{productLabel(story.category)}</span>
            <h2>{story.title}</h2>
            <p>
              {story.familyLabel} · {story.publishedLabel}
            </p>
          </div>

          <p className="story-detail__summary">{story.summary}</p>

          <blockquote className="story-detail__quote">
            “{story.interview.quote}”<cite>— {story.interview.by}</cite>
          </blockquote>

          {story.showcaseBook && (
            <section>
              <div className="home-section-title">
                <h2>이 가족이 만든 책</h2>
              </div>
              <Link to={`/home/books/${story.showcaseBook.id}`} className="home-card story-detail__book">
                <span className="home-shelf__cover">{story.showcaseBook.title}</span>
                <span className="story-detail__book-text">
                  <strong>{story.showcaseBook.title}</strong>
                  <small>{story.showcaseBook.spec}</small>
                </span>
                <span className="story-detail__book-go">보기 ›</span>
              </Link>
            </section>
          )}
        </div>
      )}

      {story && (
        <div className="home-footer">
          <button
            type="button"
            className={`home-btn home-btn--sub story-detail__like${liked ? ' is-liked' : ''}`}
            aria-pressed={liked}
            aria-label={liked ? '저장 취소' : '이야기 저장'}
            onClick={toggleLike}
          >
            <Icon name="heart" size={20} />
          </button>
          <Link to={`/product/${story.category}`} className="home-btn">
            {MAKE_LABEL[story.category]}
          </Link>
        </div>
      )}
    </section>
  );
}
