# OWNERS

> **아래 ★ 공용 파일 7개는 충돌 1순위다. 본인이 쓸 줄만 추가하고 남의 줄은 건드리지 마라.**
> **구조를 바꿔야 하면 코드부터 고치지 말고 팀에 먼저 말할 것.**
> **★ backend/src/routes/index.js**
> **★ frontend/src/App.jsx**
> **★ frontend/src/routes.jsx**
> **★ frontend/src/api/client.js**
> **★ frontend/src/components/layout/BottomNav.jsx**
> **★ frontend/src/components/layout/AppLayout.jsx**
> **★ frontend/src/styles/tokens.css, global.css**

## 영역별 담당

| 영역 | 폴더 | 담당 |
| --- | --- | --- |
| 홈 | pages/home, api/home.api.js, routes/home.routes.js | |
| 만들기·제작 플로우 | pages/create, pages/product, api/project.api.js | |
| 내 기록 + 가족 공동 수집 | pages/records, pages/gather, api/gather.api.js | |
| MY + 인증 | pages/my, api/my.api.js, middlewares/requireAuth.js | |
| 주문·결제 + 기념일 | pages/order, pages/anniversary | |

- 프론트 폴더는 `frontend/src/` 기준, 백엔드 폴더는 `backend/src/` 기준.
- 각 영역의 백엔드 파일(`routes/<도메인>.routes.js`, `controllers/`, `services/`, `repositories/`)도 같은 담당자가 맡는다.
- 공용 컴포넌트(`components/common`)를 새로 만들거나 바꿀 때는 팀 채널에 한 줄 남긴다.
- `backend/supabase/schema.sql` 변경은 PR 에 반드시 적고 팀에 먼저 공유한다.
