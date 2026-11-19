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

새 에러 code 를 만들면 이 표에 추가한다.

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

---

## 라우터 (스텁 — TODO)

| prefix | 파일 | 예정 |
| --- | --- | --- |
| `/auth` | `routes/auth.routes.js` | 로그인 보조 |
| `/home` | `routes/home.routes.js` | ✅ `GET /summary` |
| `/products` | `routes/product.routes.js` | `GET /:type` 상품 상세 |
| `/projects` | `routes/project.routes.js` | 🔒 프로젝트 CRUD |
| `/gather` | `routes/gather.routes.js` | 🔒 초대 링크, 공동 수집 |
| `/photos` | `routes/photo.routes.js` | 🔒 업로드, 복원 요청 |
| `/orders` | `routes/order.routes.js` | 🔒 주문, 결제 |
| `/shelf` | `routes/shelf.routes.js` | 🔒 책장 |
| `/anniversaries` | `routes/anniversary.routes.js` | 🔒 기념일 |
| `/my` | `routes/my.routes.js` | 🔒 내 정보, 가족 구성원 |

API 를 추가하면 이 문서의 "구현됨" 섹션에 요청/응답 예시를 적는다.
