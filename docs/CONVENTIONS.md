# CONVENTIONS

5명이 동시에 작업한다. 이 문서의 규칙은 **충돌을 막기 위한 것**이다. 지키기 어려운 규칙이 있으면 코드부터 바꾸지 말고 팀에 먼저 말한다.

- JavaScript 만 쓴다. **TypeScript 금지.**
- 패키지 매니저는 **npm**. (yarn / pnpm 쓰지 않는다 — lock 파일이 섞인다)
- `npm audit fix --force` 를 **실행하지 마라.** nodemon 이 1.x 로 내려가서 서버가 깨진다.

---

## 백엔드 규칙

1. 계층은 **routes → controllers → services → repositories** 네 단계. 건너뛰지 않는다.
   | 계층 | 하는 일 | 하면 안 되는 일 |
   | --- | --- | --- |
   | routes | URL·메서드·미들웨어 연결 | 로직 작성 |
   | controllers | `req` 에서 값 꺼내기 → service 호출 → `res.json(ok(...))` | supabase 호출, 비즈니스 판단 |
   | services | 비즈니스 로직, 여러 repository 조합, `AppError` throw | `req`/`res` 접근, supabase 직접 호출 |
   | repositories | supabase 쿼리 | 비즈니스 판단 |
2. repository 는 **테이블 1개당 파일 1개** (`repositories/<테이블 단수형>.repository.js`). supabase 쿼리는 repository 에서만 쓴다.
   - 예외: `middlewares/requireAuth.js` 의 토큰 검증(`supabase.auth.getUser`).
3. Express 5 는 async 핸들러의 에러를 자동으로 `next()` 로 넘긴다. **controller 에 try/catch 를 쓰지 마라.**
   의도된 에러는 `throw new AppError(status, code, message)` 로 던진다.
4. 모든 응답은 `utils/response.js` 를 거친다.
   - `ok(data)` → `{ success: true, data }`
   - `fail(code, message)` → `{ success: false, error: { code, message } }`
   - **code 가 첫 번째 인자다. 순서 헷갈리지 마라.**
   - `code` 는 대문자 스네이크 케이스: `PROJECT_NOT_FOUND`, `INVALID_INPUT`
5. 인증이 필요한 라우트는 `requireAuth` 미들웨어를 쓴다. 이 미들웨어가 `req.user` 를 넣어준다.
   **절대 `req.query.userId` / `req.body.userId` 를 신뢰하지 마라.** 항상 `req.user.id` 를 쓴다.
6. API prefix 는 `/api/v1`.
7. errorHandler 는 `app.js` 맨 마지막에 등록한다.

### 예시 수직 슬라이스 — `GET /api/v1/home/summary`

새 API 를 만들 때 이 네 파일을 복사해서 시작한다.

```
routes/home.routes.js           router.get('/summary', homeController.getSummary)
controllers/home.controller.js  res.json(ok(await homeService.getSummary()))
services/home.service.js        productOptionRepository.findActiveBase() 조합
repositories/product_option.repository.js   product_options 테이블 쿼리
```

### 파일 이름

| 종류 | 이름 |
| --- | --- |
| 라우터 | `<도메인>.routes.js` |
| 컨트롤러 | `<도메인>.controller.js` |
| 서비스 | `<도메인>.service.js` |
| 리포지토리 | `<테이블 단수형>.repository.js` (예: `project.repository.js`, `photo.repository.js`) |

함수 이름: repository 는 `findById`, `findAllByOwner`, `insert`, `updateStatus` 처럼 DB 동작으로, service 는 `createProject`, `getSummary` 처럼 업무 동작으로.

---

## 프론트 규칙

1. 서버 데이터는 전부 `@tanstack/react-query` 로 가져온다. **useEffect + useState 로 fetch 하지 마라.**
2. 모든 HTTP 호출은 `api/<도메인>.api.js` 를 거친다. **컴포넌트에서 axios 를 직접 부르지 마라.**
   - query key 도 같은 파일에서 `<도메인>Keys` 로 관리한다. (`homeKeys.summary()`)
3. `api/client.js` 는 axios 인스턴스 하나 + Supabase 세션 토큰을 Authorization 헤더에 붙이는 인터셉터.
   - 성공 응답은 `data` 만 돌려준다. api 함수는 `return client.get(...)` 만 하면 된다.
   - 실패 응답은 `ApiError` (`code`, `message`, `status`) 로 reject 된다.
4. 색과 타이포는 `styles/tokens.css` 의 CSS 변수만 쓴다. **컴포넌트에 hex 를 직접 박지 마라.**
   ```
   --bg:#FAF7F1  --surface:#FFFFFF  --ink:#231F1C  --sub:#5F5751
   --border:#E6DDD1  --primary:#A8502E  --primary-soft:#F6E9E0
   --ok:#3F6B46  --warn:#9A6B14  --danger:#9E3A2E
   ```
   본문은 Pretendard 계열 sans(`--font-sans`), 제목은 명조 계열 serif(`--font-serif`).
5. 스타일은 컴포넌트 옆에 같은 이름의 `.css` 파일을 두고 import 한다. 클래스는 `블록__요소` 형태(`home__card`).
   `global.css` 에는 리셋·전역 기본값만.
6. 페이지 전용 hook·컴포넌트는 그 페이지 폴더 안에 둔다 (`pages/home/useHomeSummary.js`).
   두 군데 이상에서 쓰이게 되면 그때 `components/common`, `hooks/` 로 올린다.

### 예시 수직 슬라이스 (프론트)

```
pages/home/HomePage.jsx       → useHomeSummary()
pages/home/useHomeSummary.js  → useQuery({ queryKey: homeKeys.summary(), queryFn: fetchHomeSummary })
api/home.api.js               → client.get('/home/summary')
api/client.js                 → axios 인스턴스 (dev 에서는 vite 프록시 경유)
```

### 하단 탭 (확정)

`홈 / ＋만들기 / 내 기록 / MY`

- `＋만들기` 는 화면이 아니라 **버튼 + 바텀시트**(`pages/create/CreateSheet.jsx`)다. 라우트를 만들지 않는다.
- 상품 4종은 탭이 아니라 공용 하위 화면 `/product/:type` 이다. 홈 상품 카드와 만들기 시트 양쪽에서 들어온다.
  - `type`: `photo-album` · `recipe-book` · `letter-book` · `nfc-keyring` (DB `projects.product_type` 과 같은 값)
- `내 기록` 안의 `진행 중 / 책장` 은 세그먼트다. 별도 탭이 아니다.

---

## Git

- `main` — 발표·제출용. 직접 push 금지.
- `develop` — 통합 브랜치. 모든 PR 은 여기로.
- 작업 브랜치는 `develop` 에서 딴다: `feat/<영역>-<내용>`, `fix/<영역>-<내용>` (예: `feat/home-banner`)
- 커밋 메시지: `feat: …`, `fix: …`, `chore: …`, `docs: …`, `refactor: …`, `style: …`
- PR 올리기 전에 `develop` 을 받아 와서(`git pull origin develop`) 충돌을 본인 브랜치에서 해결한다.
- ★ 공용 파일(→ [OWNERS.md](./OWNERS.md))을 건드린 PR 은 제목에 `[공용]` 을 붙인다.
- `.env` 는 절대 커밋하지 않는다.
