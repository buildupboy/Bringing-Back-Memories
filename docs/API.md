# API

- Base URL: `/api/v1`
- 인증: `Authorization: Bearer <Supabase access_token>` (프론트 `api/client.js` 가 자동으로 붙인다)
- 🔒 표시가 있는 API 는 `requireAuth` 를 거친다. 사용자 식별은 항상 서버의 `req.user.id` 로 한다.

## 응답 형식

성공

```json
{ "success": true, "data": { } }
```

실패

```json
{ "success": false, "error": { "code": "PROJECT_NOT_FOUND", "message": "프로젝트를 찾을 수 없습니다." } }
```

| HTTP | code | 상황 |
| --- | --- | --- |
| 400 | `INVALID_JSON` | 요청 본문 JSON 파싱 실패 |
| 401 | `UNAUTHORIZED` | Authorization 헤더 없음 |
| 401 | `INVALID_TOKEN` | 토큰 만료·위조 |
| 400 | `INVALID_INPUT` | 쿼리·바디 값이 규칙에 맞지 않음 |
| 404 | `NOT_FOUND` | 없는 경로 |
| 404 | `STORY_NOT_FOUND` · `BOOK_NOT_FOUND` · `PROMPT_NOT_FOUND` · `GUIDE_NOT_FOUND` · `RECOMMENDATION_NOT_FOUND` · `NOTIFICATION_NOT_FOUND` | 홈 — 없거나 내 것이 아님 |
| 404 | `CART_ITEM_NOT_FOUND` · `PROJECT_NOT_FOUND` · `OPTIONS_NOT_FOUND` | 장바구니 — 없거나 내 것이 아님 |
| 409 | `PROJECT_NOT_ADDABLE` | 초안·인쇄 이후·취소된 프로젝트를 장바구니에 담으려 함 |
| 500 | `DB_ERROR` | Supabase 쿼리 실패 |
| 500 | `SUPABASE_NOT_CONFIGURED` | 서버 .env 에 Supabase 설정 없음 |
| 500 | `INTERNAL_ERROR` | 예상하지 못한 서버 오류 |

새 에러 code 를 만들면 이 표에 추가한다.

---

## 구현됨

### `GET /api/v1/health`

서버 상태 확인.

```json
{ "success": true, "data": { "status": "up" } }
```

### `GET /api/v1/home/summary`

홈 화면 요약. 로그인 불필요. 상품 4종과 기본가(`product_options` 의 `kind = base` 행).

```json
{
  "success": true,
  "data": {
    "headline": "잊고 지낸 기억을, 다시 손에 잡히는 책으로.",
    "products": [
      { "type": "photo-album", "name": "사진첩 복원", "description": "바랜 사진을 복원해 한 권의 앨범으로", "startPrice": 39000 }
    ]
  }
}
```

`startPrice` 단위는 원(integer).

### 홈 — `routes/home.routes.js` (전부 `/api/v1/home` 아래)

상품 값은 프론트 값(`photo-album` · `recipe-book` · `letter-book` · `nfc-keyring`)으로 주고받는다. DB 값(`photobook` 등)과의 변환은 `utils/productType.js` 에서만 한다.
👤 = 로그인 선택 (`optionalAuth` — 비로그인도 되지만, 로그인하면 내 데이터가 섞인다)

| 메서드 · 경로 | 인증 | 화면 | 설명 |
| --- | --- | --- | --- |
| `GET /` | 👤 | H-01 | 홈 메인. `state`(A·B·C·D)와 섹션을 한 번에. 판정 순서 B → D → C → A |
| `GET /stories?category=` | | H-04 | 공개된 이야기 목록. `category` 는 상품 값 또는 `all` |
| `GET /stories/:storyId` | | H-03 | 이야기 상세 + 이야기 속 책 요약. `storyId` 는 slug |
| `POST /stories/:storyId/views` | 👤 | H-02 | `{ watchedSec, isCompleted }`. 비로그인이면 기록하지 않고 `null` |
| `POST · DELETE /stories/:storyId/like` | 🔒 | H-03 | `{ liked }` |
| `GET /showcase-books/:bookId` | | H-05 | 이야기 속 책 (사양 · 자료 · 미리보기 페이지) |
| `GET /prompts/:promptId` | | H-07 | 질문 시트 |
| `GET /recommendations/:recoId` | 🔒 | H-06 | 추천 상세 |
| `POST /recommendations/:recoId/dismiss` | 🔒 | H-06 | 관심 없음 — 30일 숨김 |
| `GET /season-guides/:guideId` | 👤 | H-08 | 시기 가이드 + 내 체크 상태(`checkedItems`) |
| `PUT /season-guides/:guideId/progress` | 🔒 | H-08 | `{ checkedItems: ["c1","c3"] }` |
| `GET /notifications?type=` | 🔒 | H-09 | `type`: `my_book` · `family` · `re_news` |
| `GET /notifications/unread-count` | 👤 | 상단 종 | 비로그인이면 0 |
| `PATCH /notifications/:id/read` · `POST /notifications/read-all` | 🔒 | H-09 | 읽음 처리 |
| `GET /search?q=&scope=` | 👤 | H-10 | `scope`: `all` · `mine` · `stories`. 2글자 미만이면 빈 결과 |
| `GET /search/recent` | 🔒 | H-10 | 최근 검색어 10개 |

`GET /home` 응답 예시 (state B)

```json
{
  "state": "B",
  "userName": "해리",
  "banners": [{ "id": "grandma-recipe", "title": "할머니의 레시피가 책이 되기까지", "familyLabel": "김○○ 님 가족 · 3대", "durationSec": 51, "category": "recipe-book", "tone": "warm", "thumbnailUrl": "/media/story-grandma-recipe.jpg" }],
  "stories": [],
  "todos": [{ "id": "…", "kind": "시안 승인", "text": "시안 도착", "project": "아빠가 보낸 편지", "sub": "수정 2회 남음", "dday": 4, "projectId": "…" }],
  "activeProject": { "id": "…", "title": "할머니의 손맛", "productType": "recipe-book", "stepLabel": "4/5단계", "step": 4, "totalSteps": 5, "sub": "시안 확정 · 주문을 기다리는 중" },
  "anniversary": { "dday": 12, "title": "엄마 생신 · 12월 6일", "sub": "지금 시작하면 날짜에 맞춰 받을 수 있어요" },
  "recommendations": [{ "id": "…", "productType": "letter-book", "title": "아빠가 보낸 편지 23통 발견", "reason": "서간집 한 권 분량이에요", "photoCount": 23, "restoreCount": 4, "thumbnailUrl": "…" }],
  "prompts": [], "seasonGuide": null, "archivePhotoCount": 0, "shelfBook": null
}
```

알림은 각 파트가 이벤트마다 `notifications` 에 insert 한다. 홈은 읽기·읽음 처리만 한다.

| 컬럼 | 값 |
| --- | --- |
| `type` | `my_book` · `family` · `re_news` (알림함 탭) |
| `event` | `restore_done` · `proof_arrived` · `proof_confirmed` · `shipped` · `family_upload` · `family_reaction` · `anniversary` · `recommendation` (아이콘) |
| `target_screen` + `target_id` | `record` · `gather` · `recommendation` · `cart` · `anniversary` → 눌렀을 때 갈 화면 |

### 장바구니 — `routes/cart.routes.js` (전부 🔒, `/api/v1/cart`)

| 메서드 · 경로 | 설명 |
| --- | --- |
| `GET /` | 줄 + 프로젝트 상태 + 줄 금액 · 합계 · 배송비 · 도착 예정일 + 빈 장바구니용 `suggestions` |
| `GET /options?productType=` | 옵션 변경 시트 (기본가 · 표지 · 디지털본 · 선물 포장 · 할인율) |
| `POST /items` | `{ projectId, quantity }` 담기. 이미 담긴 프로젝트면 권수만 더한다 (최대 10) |
| `PATCH /items/:itemId` | `{ quantity, coverOption, addDigital, giftWrap, giftMessage, isSelected }` 중 바꿀 것만 |
| `DELETE /items/:itemId` | 빼기 |

- 가격은 저장하지 않는다. `product_options` 로 열 때마다 계산한다 (`cart.service.js` 맨 위 계산식).
- 주문 가능 = `projects.status = 'confirmed'`. 인쇄 이후·취소된 프로젝트는 목록에서 빠진다.
- 주문하기(`checkout`)는 주문·결제 파트 API 가 생기면 연결한다.

---

## 라우터 (스텁 — TODO)

| prefix | 파일 | 예정 |
| --- | --- | --- |
| `/auth` | `routes/auth.routes.js` | 로그인 보조 |
| `/home` | `routes/home.routes.js` | ✅ 위 「홈」 표 |
| `/cart` | `routes/cart.routes.js` | ✅ 위 「장바구니」 표 |
| `/products` | `routes/product.routes.js` | `GET /:type` 상품 상세 |
| `/projects` | `routes/project.routes.js` | 🔒 프로젝트 CRUD |
| `/gather` | `routes/gather.routes.js` | 🔒 초대 링크, 공동 수집 |
| `/photos` | `routes/photo.routes.js` | 🔒 업로드, 복원 요청 |
| `/orders` | `routes/order.routes.js` | 🔒 주문, 결제 |
| `/shelf` | `routes/shelf.routes.js` | 🔒 책장 |
| `/anniversaries` | `routes/anniversary.routes.js` | 🔒 기념일 |
| `/my` | `routes/my.routes.js` | 🔒 내 정보, 가족 구성원 |

API 를 추가하면 이 문서의 "구현됨" 섹션에 요청/응답 예시를 적는다.
