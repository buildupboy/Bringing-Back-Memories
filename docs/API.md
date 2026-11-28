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
| 404 | `NOT_FOUND` | 없는 경로 |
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

홈 화면 요약. 로그인 불필요. **현재 repository 가 목업 데이터를 반환한다.**

```json
{
  "success": true,
  "data": {
    "headline": "잊고 지낸 기억을, 다시 손에 잡히는 책으로.",
    "products": [
      { "type": "photo-album", "name": "사진첩 복원", "description": "…", "startPrice": 39000 }
    ]
  }
}
```

`startPrice` 단위는 원(integer).

### 내 기록 · MY 파트 (노션 「기능 정리 › 4. 내 기록, My › 6. API 목록」) 🔒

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
| GET | `/shelf/photos` | N-08 | 복원 사진 연도별 묶음 + 보관 기간 |
| GET | `/shelf/:id/viewer` | N-07 | 디지털 앨범 쪽 목록 · 목차 · 재생 카드 |
| GET · POST | `/shelf/:id/reorder` | N-09 | 선택지 조회 / `{ type, quantity }` → **결제 전 주문서** `{ orderId, amount, paymentRequired }` → 프론트는 `/checkout/:orderId` 로. 프로젝트는 결제 후 생긴다 |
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

---

## 라우터 (스텁 — TODO)

| prefix | 파일 | 예정 |
| --- | --- | --- |
| `/auth` | `routes/auth.routes.js` | 로그인 보조 |
| `/home` | `routes/home.routes.js` | ✅ `GET /summary` |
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
