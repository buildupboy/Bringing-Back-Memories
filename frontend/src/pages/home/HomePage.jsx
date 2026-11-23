// H-01 홈 — 브랜드 스토리텔링 × 개인화 큐레이션
// 상태(A 처음 온 사용자 · B 책을 만드는 중 · C 보관함이 큰 사용자 · D 책을 다 만든 사용자)는 서버가 판정한다.
// 순서 고정: RE 이야기 배너는 항상 맨 위, 다른 가족의 이야기는 항상 맨 아래. 빈 영역은 통째로 숨긴다.
import { useState } from 'react';
import {
  DdayCard,
  HomeTopBar,
  ProjectLine,
  PromptList,
  RecoCard,
  RecoShowcase,
  SeasonCard,
  ShelfCard,
  StoryBanner,
  StoryRail,
  TodoBox,
} from './components/HomeSections.jsx';
import { QueryState } from './components/HomeUI.jsx';
import PromptSheet from './PromptSheet.jsx';
import { getPreviewState } from './previewState.js';
import { useHome, useUnreadCount } from './useHomeQueries.js';
import './HomePage.css';

export default function HomePage() {
  // 목업 시연용: 알림 화면에서 고른 상태(A~D)로 본다. 실제 API 에서는 무시된다.
  const previewState = import.meta.env.DEV ? getPreviewState() : undefined;
  const homeQuery = useHome(previewState);
  const { data: unreadCount = 0 } = useUnreadCount();
  const [openPromptId, setOpenPromptId] = useState(null);
  const home = homeQuery.data;

  return (
    <section className="page home">
      <HomeTopBar unreadCount={unreadCount} />

      <QueryState query={homeQuery} label="홈" />

      {home && (
        <>
          <StoryBanner stories={home.banners} large={home.state === 'A'} />

          {home.state === 'A' && (
            <>
              <PromptList prompts={home.prompts} onOpen={setOpenPromptId} />
              <SeasonCard guide={home.seasonGuide} />
            </>
          )}

          {home.state === 'B' && (
            <>
              <TodoBox todos={home.todos} />
              <ProjectLine project={home.activeProject} />
              <DdayCard anniversary={home.anniversary} />
              <RecoCard reco={home.recommendations[0]} title={`${home.userName} 님도 만들 수 있어요`} />
            </>
          )}

          {home.state === 'C' && (
            <>
              <RecoShowcase recos={home.recommendations} photoCount={home.archivePhotoCount} userName={home.userName} />
              <DdayCard anniversary={home.anniversary} />
            </>
          )}

          {home.state === 'D' && (
            <>
              <ShelfCard book={home.shelfBook} />
              <DdayCard anniversary={home.anniversary} />
              <RecoCard reco={home.recommendations[0]} title="다음 기록은 이건 어때요?" />
            </>
          )}

          <StoryRail stories={home.stories} />
        </>
      )}

      <PromptSheet promptId={openPromptId} onClose={() => setOpenPromptId(null)} />
    </section>
  );
}
