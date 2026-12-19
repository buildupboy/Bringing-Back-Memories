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
| 400 | `INVALID_INPUT` | 요청 값 검증 실패 (메시지를 그대로 화면에 보여줘도 된다) |
| 404 | `PROJECT_NOT_FOUND` · `PROOF_NOT_FOUND` · `INTAKE_NOT_FOUND` · `BOOK_NOT_FOUND` | 없거나 내 것이 아님 |
| 402 | `REVISION_FEE_REQUIRED` | 무료 수정 2회 초과 — `acceptExtraFee: true` 로 다시 보내면 진행 |
| 409 | `PROOF_NOT_AWAITING` · `PROOF_LOCKED` · `PROOF_ALREADY_PRINTING` · `CANCEL_WINDOW_PASSED` | 시안 상태상 지금 할 수 없는 동작 |
| 404 / 410 | `INVITE_NOT_FOUND` · `INVITE_REVOKED` · `INVITE_EXPIRED` · `GATHER_CLOSED` | 초대 링크를 쓸 수 없음 |
| 403 | `NOT_YOUR_PHOTO` | 가족은 자기가 올린 사진만 지울 수 있다 |
| 409 | `FAMILY_DUPLICATE` · `DELETION_ALREADY_REQUESTED` · `DELETION_NOT_REQUESTED` · `GATHER_CLOSED` | 중복 · 상태 충돌 |
| 400 | `TERMS_REQUIRED` · `WEAK_PASSWORD` | 필수 약관 미동의 · 너무 단순한 비밀번호 |
| 409 | `EMAIL_TAKEN` · `PROFILE_ALREADY_COMPLETED` · `PROFILE_INCOMPLETE` | 가입 · 기본 정보 상태 충돌 |
| 429 | `TOO_MANY_SIGNUPS` | 같은 IP 에서 10분에 5번 넘게 가입 시도 (검증을 통과한 시도만 센다) |
| 502 / 503 | `AUTH_PROVIDER_ERROR` · `AUTH_NOT_CONFIGURED` | Supabase Auth 오류 · 시연 모드라 가입 불가 |
| 400 | `COUPON_NOT_USABLE` · `POINTS_EXCEEDED` · `POINTS_OVER_TOTAL` · `AGREEMENT_REQUIRED` · `PAYMENT_METHOD_REQUIRED` | 결제 입력 문제 (메시지를 그대로 보여줘도 된다) |
| 404 | `ORDER_NOT_FOUND` · `ADDRESS_NOT_FOUND` | 없거나 내 것이 아님 |
| 400 | `ADDRESS_LIMIT` | 배송지 10개 초과 |
| 409 | `PRICE_CHANGED` · `ORDER_ALREADY_PAID` · `PAYMENT_IN_PROGRESS` | 화면 금액 ≠ 서버 계산 · 이미 결제 · 결제 처리 중 |
| 410 | `ORDER_EXPIRED` | 결제 안 한 주문서가 24시간 지나 만료 |

새 에러 code 를 만들면 이 표에 추가한다.

## 시연(데모) 모드

`backend/.env` 에 Supabase 값이 없고 `NODE_ENV` 가 production 이 아니면, `requireAuth` 가 시연용 사용자로 통과시킨다.
내 기록 · MY 파트 데이터는 `repositories/_mock/db.js`(인메모리)에 있고, 처음 보는 사용자는 노션 시안 숫자대로 자동 시드된다.
서버를 재시작하면 처음 상태로 돌아간다. 가족 업로드 시연 링크: `http://localhost:5173/gather/join/demo-family`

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

### 서간집 가족 편지 모으기

- `POST /letter-gather` 🔒 `{ bookTitle, bookId }` → 초대 링크 생성. 이전 링크는 같은 서간집 초안 범위에서 회수한다. 링크는 7일 유효, 최대 50통.
- `GET /letter-gather/inbox?bookId=...` 🔒 → 해당 서간집의 가족 제출 편지 목록. 사진은 초안에 옮기기 전까지 받은 편지함에서 유지한다.
- `DELETE /letter-gather/:token` 🔒 → 링크 회수. 이미 받은 편지는 유지한다.
- `DELETE /letter-gather/inbox/:submissionId?bookId=...` 🔒 → 받은 편지 삭제.
- `GET /letter-invites/:token` 비로그인 → 링크 유효성/서간집 제목 확인.
- `POST /letter-invites/:token/submissions` 비로그인 `{ senderName, title, author?, date?, body }` → 텍스트 편지 제출.
- `POST /letter-invites/:token/image` 비로그인 → raw 이미지 본문과 `X-Letter-Image-Type`, base64url JSON `X-Letter-Submission` 헤더로 편지 사진 제출. 이미지 최대 20MB.

DB 표는 `backend/supabase/letter_gather.sql`을 적용해야 한다. 토큰 원문은 저장하지 않고 해시만 보관하며, 테이블은 RLS 활성화와 API 역할 접근 차단 후 서버 경로에서만 사용한다.

### 내 기록 · MY 파트 (노션 「기능 정리 › 4. 내 기록, My › 6. API 목록」) 🔒

> **함께 모으기 통일 (2026-11-28)** — 실제 DB 프로젝트(사진첩)는 `/gather/*` 가 사진첩 파트 데이터(`photos` · `project_members` · `invite_links`, Storage `album-photos`)를 그대로 쓴다 (`services/gatherAlbum.service.js`). 초대 링크는 사진첩 서비스로 만들고 주소는 `/join/:token` (사진첩 업로드 화면), 규칙도 같다: 7일 · 한 사람 50장. 링크 원문은 서버에 해시만 남아 만든 기기만 안다 → 프론트가 사진첩 초안(albumDraft)과 함께 기억한다. 중복은 같은 파일(sha256) 기준이고 정리는 사진첩 「중복 사진 확인하기」에서 한다. 시연 데이터 프로젝트만 `/gather/join/:token` 을 쓴다.

화면 코드(N-01 등)는 노션 화면 목록 번호다. 노션의 `/me/*` 는 기존 라우터에 맞춰 `/my/*` 로 두었다.

| 메서드 | 경로 | 화면 | 설명 |
| --- | --- | --- | --- |
| GET | `/projects?scope=in_progress\|shelf\|all` | N-01 | `{ items, todos, counts: { inProgress, shelf } }`. 홈의 「이어서 하기」도 이걸 쓴다 |
| GET | `/projects/:id` | N-02 | 프로젝트 + `steps`(단계 이력) + `todos` + `headline` |
| GET | `/projects/:id/todos` | | 지금 해야 할 일 |
| GET | `/projects/:id/intake` | N-05 | 원본 인수 확인서 (원본 수거형만) |
| GET | `/projects/:id/proof` | N-03 | 시안 + `canApprove` · `canRevise` · `canCancelApproval` · `remainingFree` · `dday` |
| POST | `/projects/:id/proof/approve` | N-03 | 이대로 확정 (1시간 안 취소 가능) |
| POST | `/projects/:id/proof/cancel-approval` | N-03 | 확정 1시간 안 취소 |
| POST | `/projects/:id/proof/revisions` | N-04 | `{ pages: number[], chips: string[], message, acceptExtraFee? }` |
| POST | `/projects/:id/proof/_demo/redeliver` | | [개발 전용] 운영자 재작업 완료 흉내 |
| GET | `/shelf` | N-06 | 책장 + 복원 사진 수 + 목소리 + 가족 공동 보관함 + 다시 만들기 |
| GET | `/shelf/voices` | N-06 | 목소리 모음 `{ count, totalSec, voices[{ id, title, durationSec, speaker, transcript, bookTitle, pageNo, viewerTo, url }] }` — 사진첩 목소리 QR(DB `photo_media` kind=voice, 재생 주소 1시간) + 시연 데이터(`url: null`) |
| GET | `/shelf/vault` | N-06 | 공동 보관함 (가족 · 연인 · 친구) `{ members[{ name, roleLabel, photoCount }], books[{ id, title, sharedWith, newPhotoCount, monthsSinceMade, invite }], photos: { total, recent }, suggestions[{ type: revision|calendar, title, description, to }] }` — 책을 만든 뒤 가족이 올린 사진만 센다. 1년 지남 · 새 사진 10장 이상 → 개정판, 명절 120일 전 → 미니 캘린더 (`VAULT_RULES` ★) |
| POST | `/shelf/vault/invite` | N-06 | `{ projectId, expireDays }` → `{ token, path, expiresAt }` 완성된 책에 사진 더 받기 링크 (`purpose: vault`, G-03 업로드 화면 재사용). 이전 링크는 회수 |
| GET | `/shelf/photos` | N-08 | 복원 사진 연도별 묶음 + 보관 기간 |
| GET | `/shelf/:id/viewer` | N-07 | 디지털 앨범 쪽 목록 · 목차 · 재생 카드 |
| GET · POST | `/shelf/:id/reorder` | N-09 | 선택지 + 책 설정(`settings: { covers, digital, giftWrap, extraCopyRate, maxQuantity }`) 조회 / `{ type, quantity, cover?, addDigital?, giftWrap? }` → **결제 전 주문서** `{ orderId, amount, paymentRequired }` → 프론트는 `/checkout/:orderId` 로. 프로젝트는 결제 후 생긴다 |
| GET | `/gather/:projectId` | G-01 | 수집 요약(올라온 · 중복 · 쓸 수 있는 · 고른) + 가족별 기여 + 같은 날 묶음 + 초대 링크 |
| POST | `/gather/:projectId/invite` | G-02 | `{ expireDays }` — 새 링크를 만들면 이전 링크는 회수 |
| DELETE | `/gather/:projectId/invite/:token` | G-02 | 링크 회수 |
| GET | `/gather/:projectId/duplicates` | G-04 | 중복 합침 묶음 |
| POST | `/gather/:projectId/duplicates/:groupId/split` | G-04 | 따로 두기 |
| GET | `/gather/join/:token` | G-03 | **비로그인.** 헤더 `X-Guest-Key` |
| POST | `/gather/:token/photos` | G-03 | **비로그인.** `{ guestKey, uploaderName, clientId, width, height, hash, takenAt, thumbDataUrl }` |
| DELETE | `/gather/:token/photos/:photoId` | G-03 | **비로그인.** 내가 올린 사진만 |
| GET | `/my/me` | Y-01 | 프로필 + 기록 권수 · 복원 사진 수 + `{ name, phone, provider, providerLabel, marketingAgreed, profileCompleted, suggestedName }` |
| PATCH | `/my/me` | 내 정보 | `{ name?, phone?, marketingAgreed? }` |
| PUT | `/my/me/profile` | Y-08 | 첫 기본 정보 `{ name, phone, agreements: { service, privacy, marketing } }` — 소셜 첫 로그인 · 기본 정보 없는 계정 |
| GET · POST · PATCH · DELETE | `/my/family[/:id]` | Y-02 | 우리 가족. 삭제는 `?tags=keep\|remove` |
| GET · POST · PATCH · DELETE | `/my/anniversaries[/:id]` | Y-03 | 기념일 (`nextDate` · `dday` 포함, 가까운 순) |
| GET · PATCH | `/my/storage` | Y-04 | 원본 보관 설정 `{ keepOriginals, reviewConsent }` |
| POST · DELETE | `/my/storage/deletion-request` | Y-04 | 삭제 요청 (7일 유예) / 취소 |
| POST | `/my/storage/export` | Y-04 | 전체 내려받기 준비 |
| GET · PATCH | `/my/notifications` | Y-05 | `{ orderProgress, proofArrived, anniversary }` |
| GET · POST · PATCH · DELETE | `/my/addresses[/:id]` | 배송지 관리 | `{ label, name, phone, address, addressDetail, memo, isDefault }` — 첫 배송지는 자동 기본, 기본을 지우면 다음 배송지가 기본. 10개까지 |
| PATCH | `/my/addresses/:id/default` | 배송지 관리 | 기본 배송지 지정 |
| POST | `/my/_demo/reset` | | [개발 전용] 내 시연 데이터 초기화 |

### 회원가입 (Y-08) — 비로그인

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/auth/signup` | `{ email, password, name, phone, agreements: { service, privacy, marketing } }` → `201 { email }` |

- 서버가 Supabase 관리자 API 로 **이미 인증된 계정**을 만든다 → 확인 메일 없이, 프론트가 바로 `signInWithPassword` 로 로그인한다.
- 비밀번호 8자 이상 · 영문+숫자. 휴대폰은 `010-1234-5678` 형식으로 저장한다.
- 이름 · 휴대폰 · 약관 동의 시각은 Supabase 사용자의 `app_metadata.re_profile` 에 둔다 (service_role 로만 쓰기 가능). `public.users` 테이블이 생기면 `repositories/userProfile.repository.js` 안쪽만 바꾼다.
- 카카오 · 구글 첫 로그인은 `profileCompleted: false` → 프론트가 `/my/signup/complete` 에서 `PUT /my/me/profile` 로 받는다.

### 주문 · 결제 — 굿즈픽(2차) C-01 · C-02 · C-05 를 RE 에 맞게 🔒

화면: `/checkout/:orderId` (결제) → `/checkout/:orderId/complete` (완료). 주문서는 각 화면이 만든다: 만들기 4종(사진첩 · 레시피북 · 서간집 · 키링)의 마지막 「결제하기」(`POST /orders`)와 N-09 다시 만들기.
노션 DB 통합본 기준 `orders` · `order_items` · `payments` 는 **결제 파트 소유** — 지금은 `repositories/order.repository.js`(인메모리)에 한 행으로 둔다.

- 금액(상품 · 배송비 · 쿠폰 할인 · 적립금 · 최종 금액 · 적립 예정)은 전부 서버가 계산한다. 결제 요청의 `expectedTotal` 이 서버 계산과 다르면 `409 PRICE_CHANGED`.
- 카드 정보는 받지 않는다. 저장된 결제 수단(빌링키)으로 `lib/pg.js` 목업이 승인한다. 쿠폰 사용 · 적립금 차감 · 제작 시작은 승인 뒤에만.
- 저장된 배송지가 하나도 없을 때 결제하면 그 주소를 기본 배송지로 저장한다.
- 배송비 3,000원 · 2만원 이상 무료 · 주문서 24시간 만료 — `constants/checkout.js` (★ 제안값).
- 만들기 주문 가격은 DB `product_options` 로 서버가 정한다: 기본가 + 표지 + 디지털 함께 받기(실물+디지털) · 둘째 권부터 20% 할인 · 선물 포장 주문당 1회. 디지털만 받는 가격은 미정이라 기본가(★). Supabase 가 없으면 `constants/products.js` 사본.
- 결제가 끝나면 내 기록 「진행 중」에 프로젝트가 생긴다 (`services/productOrder.service.js`). Supabase 연결 시 `projects` · `project_status_histories` · `orders` · `order_items` · `payments` 에 저장한다. 사진첩처럼 작업 중에 만든 DB 프로젝트(`projectId`)가 있으면 그걸 제작 진행으로 바꾼다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/orders` | 만들기 → 주문서. `{ productType: photobook\|recipebook\|letterbook\|keyring, projectId?, title, deliveryType: print\|digital\|print_digital, quantity, cover?: hard\|soft\|cloth, giftWrap?, shipping?(미리 채우기용) }` → `201 { orderId, amount }`. 금액은 받지 않는다. 키링은 print 만. 이미 주문한 프로젝트면 `409 PROJECT_ALREADY_ORDERED` |
| POST | `/orders/from-cart` | 장바구니 「주문하기」 → 고른 책(시안 확정)으로 주문서 `201 { orderId, amount }`. 줄 · 금액 · 배송비는 서버가 장바구니를 다시 계산해 정한다 (배송비는 장바구니 규칙 그대로 고정). 고른 책이 없으면 `400 CART_EMPTY`. 결제가 끝나면 책들은 「인쇄 중」, 장바구니에서 빠진다 |
| GET | `/orders` | Y-06 주문 내역 (결제 완료 · 취소) `[{ id, orderNo, title, productLabel, summary, status, statusLabel, total, paidAt, projectId }]` — 영수증은 `GET /orders/:id` (`approvalNo` · `buyer` · `seller` 포함) |
| GET | `/orders/:id/checkout` | `{ order, shipping(기본 배송지 → 지난 배송지 → 내 정보 순으로 미리 채움), addresses(저장된 배송지), coupons[{ ..., discount, usable, unusableReason, isBest }], paymentMethods, quote, rules }` |
| POST | `/orders/:id/quote` | `{ couponId, pointsToUse }` → `{ itemsAmount, shippingFee, couponDiscount, pointBalance, maxPoints, pointsUsed, total, earnPoints, earnRate }` |
| POST | `/orders/:id/pay` | `{ couponId, pointsToUse, paymentMethodId, shipping: { name, phone, address, addressDetail, memo }, agreed: true, expectedTotal }` → `{ orderId, orderNo, total }` |
| GET | `/orders/:id` | 결제 완료 · 주문 상세 `{ orderNo, status, title, items, shipping, quote, total, paidAt, paymentMethodLabel, projectId }` |

### 지갑 — 결제 수단 · 쿠폰 · 적립금 (시안 Y-09 ~ Y-11) 🔒

화면: `/my/wallet?tab=payment|coupon|point`. 프론트는 `VITE_WALLET_SOURCE=mock` 이면 백엔드 대신 `features/wallet/mocks.js` 를 쓴다.

- 카드 번호 · CVC 는 받지도 저장하지도 않는다. 요청에 그런 필드가 있으면 `400 SENSITIVE_FIELD_REJECTED`.
- 결제 수단은 PG 빌링키로만 등록하고, 카드사 · 끝 4자리는 서버가 PG 에 빌링키로 다시 조회한다 (지금은 `lib/pg.js` 목업). 빌링키는 응답에 싣지 않는다.
- 쿠폰 할인 · 적립금 잔액 · 소멸 예정 금액은 전부 서버가 계산한다.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/me/payment-methods` | `{ items: [{ id, provider, displayName, last4, cardType, expiry, isDefault }], autoPayEnabled }` |
| POST | `/me/payment-methods` | `{ provider: 'card'\|'kakaopay'\|'tosspay', billingKey }` — 첫 등록이면 기본 수단 |
| PATCH | `/me/payment-methods/:id/default` | 기본 수단 지정 |
| DELETE | `/me/payment-methods/:id` | 삭제 (기본이면 다음 수단이 기본, 0개면 자동 결제 꺼짐) |
| GET | `/me/auto-pay` | `{ enabled, limitAmount, limitOptions, minLimit, maxLimit, proposalDaysBefore, requiresConfirmation, defaultMethod }` |
| PATCH | `/me/auto-pay` | `{ enabled?, limitAmount? }` — 결제 수단 없이 켜면 `409 PAYMENT_METHOD_REQUIRED` |
| GET | `/me/coupons?status=available\|used` | `{ items, counts: { available, used }, usablePlaces: [{ label, price, bestCoupon, finalPrice, to }] }` |
| POST | `/me/coupons` | `{ code }` — `404 COUPON_NOT_FOUND` · `409 COUPON_ALREADY_REGISTERED` |
| GET | `/me/points` | `{ balance, expiringAmount, expiringAt, notifyBeforeExpiry, earnRules, ... }` |
| PATCH | `/me/points` | `{ notifyBeforeExpiry }` — 소멸 30일 전 알림 (계약 외 추가) |
| GET | `/me/points/history?cursor=` | `{ items: [{ type, amount(부호 포함), reason, sourceLabel, createdAt }], nextCursor }` |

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
- 주문하기 → `POST /orders/from-cart` → 결제 화면 `/checkout/:orderId` (주문 · 결제 절 참고). ⚠ 배송비 규칙이 장바구니(3,500원 · 5만원 이상 무료)와 만들기 결제(3,000원 · 2만원 이상 무료)로 두 벌 — 팀 결정 필요.

---

## 라우터 (스텁 — TODO)

| prefix | 파일 | 예정 |
| --- | --- | --- |
| `/auth` | `routes/auth.routes.js` | 로그인 보조 |
| `/home` | `routes/home.routes.js` | ✅ 위 「홈」 표 |
| `/cart` | `routes/cart.routes.js` | ✅ 위 「장바구니」 표 |
| `/products` | `routes/product.routes.js` | `GET /:type` 상품 상세 |
| `/projects` | `routes/project.routes.js` | ✅ 조회 · 시안 (위 표) / 생성은 제작 파트 TODO |
| `/gather` | `routes/gather.routes.js` | ✅ 위 표 |
| `/photos` | `routes/photo.routes.js` | 🔒 업로드, 복원 요청 |
| `/orders` | `routes/order.routes.js` | ✅ 결제 (위 표) / 주문 내역 · 취소 · 환불은 결제 파트 TODO |
| `/shelf` | `routes/shelf.routes.js` | ✅ 위 표 |
| `/anniversaries` | `routes/anniversary.routes.js` | 🔒 기념일 제안(A-01 · A-02) — 기념일 CRUD 는 `/my/anniversaries` |
| `/my` | `routes/my.routes.js` | ✅ 위 표 |

API 를 추가하면 이 문서의 "구현됨" 섹션에 요청/응답 예시를 적는다.

### 1:1 문의 (Y-07) 🔒

화면: `/my/support/inquiry` (남기기, `?orderId=` · `?projectId=` 로 주문 미리 선택) · `/my/support/inquiries` (내 문의) · `/my/support/inquiries/:id`.
DB `inquiries` 에 저장한다 (`backend/supabase/migrations/20261128_my_inquiries.sql`, RE 프로젝트 적용 완료). Supabase 가 없으면 시연 저장소.

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| GET | `/my/inquiries` | 내 문의 목록 (최근 순) |
| POST | `/my/inquiries` | `{ type: order\|proof\|original\|payment\|account\|etc, title(≤40), content(10~1000), orderId?, projectId? }` → `201`. 남의 주문 · 프로젝트면 404. 1시간 10건 제한 (`429 TOO_MANY_INQUIRIES`) |
| GET | `/my/inquiries/:id` | 문의 + 답변 |
| POST | `/my/inquiries/:id/_demo/answer` | **개발 서버 전용** 운영자 답변 대신 |

### 시연 전용 — 제작 단계 진행

| 메서드 | 경로 | 설명 |
| --- | --- | --- |
| POST | `/projects/:projectId/_demo/advance` | **개발 서버 전용.** 운영자 대신 현재 단계를 완료하고 다음 단계로. 시안 확인 단계가 되면 고객이 만든 내용(사진첩: `book_specs` 표지 + 고른 사진 순서)으로 시안이 도착한다. 고객이 해야 하는 단계(시안 · 계량)는 `409 CUSTOMER_STEP` |
