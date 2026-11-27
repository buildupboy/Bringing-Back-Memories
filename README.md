# RE

오래된 사진·손편지·가족 레시피를 복원해서 맞춤형 실물 책/앨범으로 만드는 서비스.

> 대학 수업 팀 프로젝트 (5인). 작업 전에 **[docs/CONVENTIONS.md](docs/CONVENTIONS.md)** 와 **[docs/OWNERS.md](docs/OWNERS.md)** 를 꼭 읽는다.

## ⚠ 반드시 지킬 것

- **`.env` 는 절대 커밋하지 않는다.** (`.gitignore` 에 들어 있다. `git add -f` 로 억지로 넣지 마라.)
- **`service_role` 키는 `backend/.env` 에만 둔다. 프론트에 넣으면 DB 전체가 털린다.**
- 프론트는 **anon(publishable) 키만** 쓴다.
- `SUPABASE_URL` 뒤에 `/rest/v1/` 를 붙이지 마라. **도메인까지만** 적는다. (`https://<ref>.supabase.co`)
- **`npm audit fix --force` 를 실행하지 마라.** nodemon 이 1.x 로 내려가서 서버가 깨진다.
- JavaScript 만 쓴다. TypeScript 금지. 패키지 매니저는 npm.

## 스택

| | |
| --- | --- |
| backend | Node 20+, Express 5 (ESM), @supabase/supabase-js, cors, dotenv, morgan, nodemon |
| frontend | React 19, Vite, react-router-dom 7, @tanstack/react-query 5, axios, @supabase/supabase-js |
| DB / Auth / Storage | Supabase |

Node 는 **20.19 이상**(또는 22.12 이상)이 필요하다 (Vite 요구사항). `node -v` 로 확인.

## 클론 후 실행 순서

```bash
git clone <repo-url> re
cd re
git checkout develop
```

### backend (터미널 1)

```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

`cp` 다. **`mv` 가 아니다.** `.env.example` 은 다른 사람을 위해 남겨 둬야 한다.
복사한 `.env` 에 Supabase 값을 채운다. (값이 비어 있어도 서버는 뜨고, `/health` 와 `/home/summary` 는 동작한다.)

확인: <http://localhost:4000/api/v1/health> → `{"success":true,"data":{"status":"up"}}`

### frontend (터미널 2)

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

여기서도 **`cp`** 다. `.env` 에는 anon 키만 넣는다.

확인: <http://localhost:5173> → 하단 4탭이 보이고 홈에 상품 카드 4개가 뜨면 성공.

- dev 에서 프론트의 `/api` 요청은 Vite 프록시가 `VITE_API_BASE_URL` 의 origin(기본 `http://localhost:4000`)으로 넘긴다.
- 백엔드 포트를 바꿨다면 `backend/.env` 의 `PORT` 와 `frontend/.env` 의 `VITE_API_BASE_URL` 을 같이 바꾼다.

## 폴더 구조

```
re/
├─ docs/            CONVENTIONS.md · OWNERS.md · API.md
├─ backend/
│  ├─ src/
│  │  ├─ server.js · app.js
│  │  ├─ config/env.js            환경변수는 여기서만 읽는다
│  │  ├─ lib/supabase.js          service_role 클라이언트 (서버 전용)
│  │  ├─ middlewares/             requireAuth · errorHandler
│  │  ├─ utils/                   response(ok/fail) · AppError
│  │  ├─ routes/ → controllers/ → services/ → repositories/
│  └─ supabase/                   schema.sql · seed.sql · functions/
└─ frontend/
   └─ src/
      ├─ main.jsx · App.jsx · routes.jsx
      ├─ lib/supabase.js          anon 클라이언트 (로그인용)
      ├─ api/                     client.js + <도메인>.api.js
      ├─ components/layout/       AppLayout · BottomNav
      ├─ components/common/       BottomSheet · SegmentedTabs · …
      ├─ constants/               상품 타입 등 상수
      ├─ pages/                   home · create · product · records · gather · anniversary · my · order
      ├─ hooks/                   여러 화면이 같이 쓰는 hook
      └─ styles/                  tokens.css · global.css
```

## 화면 / 라우트

| 경로 | 화면 |
| --- | --- |
| `/` | 홈 |
| `/product/:type` | 상품 상세 (홈 카드 · 만들기 시트 공용) |
| `/records` | 내 기록 — 진행 중 |
| `/records/shelf` | 내 기록 — 책장 |
| `/records/:projectId` | 프로젝트 상세 · 주문 추적 |
| `/records/:projectId/proof` · `/proof/revise` | 시안 확인 · 수정 요청 |
| `/records/:projectId/intake` · `/viewer` · `/reorder` | 원본 인수 확인서 · 디지털 앨범 · 다시 만들기 |
| `/records/shelf/photos` | 복원 사진 모음 |
| `/gather/:projectId` · `/invite` · `/duplicates` | 가족 공동 수집 · 초대 링크 · 중복 합침 |
| `/gather/join/:token` | 가족 업로드 (비로그인 웹, 하단 탭 없음) — `/join/:token` 은 사진첩 초대 |
| `/anniversary` | 기념일 준비 |
| `/my` | MY |
| `/my/family` · `/anniversaries` · `/storage` · `/notifications` · `/support` | 우리 가족 · 기념일 · 내 자료 관리 · 알림 설정 · 고객센터 |
| `/my/login` | 로그인 · 회원가입 |

### 시연 모드 (Supabase 없이)

`backend/.env` 의 Supabase 값이 비어 있으면 로그인 없이 시연용 계정으로 동작한다. 내 기록 · MY 데이터는 서버 메모리에 있고 노션 시안 숫자대로 자동으로 채워진다 (재시작하면 처음 상태).
가족 업로드 시연: <http://localhost:5173/gather/join/demo-family> · MY 맨 아래 「시연 데이터 초기화」로 리허설 반복.

하단 탭: **홈 / ＋만들기 / 내 기록 / MY** — `＋만들기` 는 라우트가 아니라 바텀시트.

## 브랜치

`main`(제출용) ← `develop`(통합) ← `feat/<영역>-<내용>`. 자세한 규칙은 [CONVENTIONS.md](docs/CONVENTIONS.md#git).
