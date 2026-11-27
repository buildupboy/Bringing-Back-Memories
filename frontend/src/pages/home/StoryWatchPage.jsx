// H-02 이야기 보기 — 전체 화면 영상. 소리는 꺼진 채 시작하고 자막은 항상 보인다.
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { postStoryView } from '../../api/home.api.js';
import { Icon, formatDuration, productLabel } from './components/HomeUI.jsx';
import { useStories, useStory } from './useHomeQueries.js';
import './HomeSubPages.css';

export default function StoryWatchPage() {
  const { storyId } = useParams();
  const navigate = useNavigate();
  const { data: story, isError } = useStory(storyId);
  const { data: stories = [] } = useStories();
  const videoRef = useRef(null);
  const bgRef = useRef(null);
  const touchY = useRef(null);
  const [muted, setMuted] = useState(true);
  const [time, setTime] = useState(0);
  const [failed, setFailed] = useState(false);

  const index = stories.findIndex((s) => s.id === storyId);
  const next = index >= 0 ? stories[(index + 1) % stories.length] : null;
  const duration = story?.durationSec ?? 0;
  const subtitle = story?.subtitles?.[Math.min(story.subtitles.length - 1, Math.floor((time / Math.max(duration, 1)) * story.subtitles.length))];

  // 화면을 떠날 때 본 시간을 남긴다 (배너 순서 규칙에 쓰임)
  useEffect(() => {
    setTime(0);
    setFailed(false);
    const ref = videoRef;
    return () => {
      const video = ref.current;
      const watched = Math.round(video?.currentTime ?? 0);
      postStoryView(storyId, { watchedSec: watched, isCompleted: !!video?.ended });
    };
  }, [storyId]);

  const close = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/', { replace: true }));
  const goNext = () => next && navigate(`/home/stories/${next.id}/watch`, { replace: true });

  async function share() {
    const url = `${window.location.origin}/home/stories/${storyId}`;
    if (navigator.share) await navigator.share({ title: story?.title, url }).catch(() => {});
    else await navigator.clipboard?.writeText(url);
  }

  if (isError) {
    return (
      <div className="story-watch">
        <p className="story-watch__error">더 이상 볼 수 없는 이야기예요.</p>
        <Link to="/home/stories" className="home-btn">다른 이야기 보기</Link>
      </div>
    );
  }

  return (
    <div
      className={`story-watch story-watch--${story?.tone ?? 'warm'}`}
      onTouchStart={(e) => (touchY.current = e.touches[0].clientY)}
      onTouchEnd={(e) => {
        if (touchY.current != null && touchY.current - e.changedTouches[0].clientY > 70) goNext();
        touchY.current = null;
      }}
    >
      {story?.videoUrl && !failed && (
        <>
          {/* 가로 영상이 잘리지 않게: 영상은 전체가 보이게 두고, 위아래 빈 곳은 같은 영상을 흐리게 깐다 */}
          <video ref={bgRef} className="story-watch__video-bg" src={story.videoUrl} autoPlay muted playsInline aria-hidden="true" tabIndex={-1} />
          <video
            ref={videoRef}
            className="story-watch__video"
            src={story.videoUrl}
            autoPlay
            muted={muted}
            playsInline
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setTime(t);
              const bg = bgRef.current;
              if (bg && Math.abs(bg.currentTime - t) > 0.3) bg.currentTime = t;
            }}
            onError={() => setFailed(true)}
          />
        </>
      )}

      {/* 영상이 없는(또는 못 불러온) 이야기는 대표 사진을 같은 방식으로 보여 준다 */}
      {story && (!story.videoUrl || failed) && story.thumbnailUrl && (
        <>
          <img className="story-watch__video-bg" src={story.thumbnailUrl} alt="" aria-hidden="true" />
          <img className="story-watch__video" src={story.thumbnailUrl} alt="" />
        </>
      )}

      <div className="story-watch__top">
        <button type="button" className="story-watch__icon" aria-label="닫기" onClick={close}>
          <Icon name="close" size={22} />
        </button>
        <div className="story-watch__bars">
          {stories.map((s, i) =>
            // 아직 안 본(회색) 칸을 누르면 그 이야기로 넘어간다
            i > index ? (
              <button
                key={s.id}
                type="button"
                className="story-watch__bar"
                aria-label={`${i + 1}번째 이야기 보기: ${s.title}`}
                onClick={() => navigate(`/home/stories/${s.id}/watch`, { replace: true })}
              >
                <i />
              </button>
            ) : (
              <span key={s.id} className="story-watch__bar" aria-hidden="true">
                <i className={i < index ? 'is-done' : 'is-now'} />
              </span>
            ),
          )}
        </div>
        <button type="button" className="story-watch__icon" aria-label={muted ? '소리 켜기' : '소리 끄기'} onClick={() => setMuted((m) => !m)}>
          <Icon name={muted ? 'mute' : 'sound'} size={20} />
        </button>
      </div>

      {subtitle && <p className="story-watch__subtitle">{subtitle}</p>}
      {failed && <p className="story-watch__subtitle">영상을 불러오지 못했어요</p>}

      {story && (
        <div className="story-watch__info">
          <span className="story-watch__eyebrow">RE 이야기 · {productLabel(story.category)}</span>
          <strong className="story-watch__title">{story.title}</strong>
          <span className="story-watch__meta">{story.familyLabel}</span>
          <div className="story-watch__progress">
            <div style={{ width: `${Math.min(100, (time / Math.max(duration, 1)) * 100)}%` }} />
          </div>
          <div className="story-watch__time">
            <span>{formatDuration(Math.floor(time))}</span>
            <span>{formatDuration(duration)}</span>
          </div>
          <div className="story-watch__actions">
            <Link to={`/home/stories/${story.id}`} className="home-btn story-watch__read">
              이 가족의 이야기 읽기
            </Link>
            <button type="button" className="story-watch__icon story-watch__share" aria-label="공유" onClick={share}>
              <Icon name="share" size={18} />
            </button>
          </div>
          {next && (
            <button type="button" className="story-watch__next" onClick={goNext}>
              위로 밀면 다음 이야기
            </button>
          )}
        </div>
      )}
    </div>
  );
}
