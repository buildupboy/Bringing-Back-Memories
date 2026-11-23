# 사진첩 DB 설계안

현재 사진첩은 브라우저 메모리의 데모 데이터로 동작한다. 이 문서는 화면의 실제 입력값을 바탕으로 한 **팀 DB 협의용 설계안**이며, 실행 가능한 마이그레이션이나 배포 완료 내역이 아니다. 공통 `projects`, 사용자, 주문 스키마의 실제 이름과 키를 확인한 뒤 FK와 RLS를 확정한다.

## 공통 테이블과 소유 경계

- `projects.product_type = 'photo-album'`은 팀 문서에 정의돼 있다. `projects`가 실제 공통 제작 단위라면 `albums.project_id`를 `unique not null` FK로 두고, 소유자와 공통 진행 상태는 `projects`에서 조회한다. `albums.user_id`와 `albums.status`를 중복 생성하지 않는다. 공통 테이블이 없으면 `albums`에 소유자 FK와 상태를 둔다.
- 사진첩 영역은 사진 수집부터 제작 내용·견적까지 관리한다. 주문·결제 테이블은 이 문서의 범위에 포함하지 않는다.
- 아래 `photo_id`는 **사진첩에 수집한 사진**인 `album_photos.id`를 가리킨다. 공통 사진 자산 테이블이 정해지면 원본 파일 참조만 공통화하고, 사진첩별 수록·배치 정보는 사진첩 영역에 둔다.

## 수정한 테이블 목록

| 테이블 | 권장 주요 컬럼 및 변경점 |
| --- | --- |
| `albums` | `id`, `project_id`(공통 프로젝트가 있을 때 unique FK), `schedule_id`(nullable FK), `edition_no`(nullable), `collection_start`, `collection_end`, `type`(`once`/`recurring`), `title`, `created_at`, `updated_at`. **한 행은 실제 제작할 한 권/한 회차**다. |
| `album_schedules` | `id`, `owner_user_id`, `subject_name`, `start_date`, `frequency`(`monthly`/`quarterly`/`half_yearly`/`yearly`), `first_year`, `notification_enabled`, `status`, `created_at`. **반복 설정 한 행**을 여러 `albums`가 참조한다. 회차별 수집 기간은 `albums`에 둔다. |
| `album_photos` | `id`, `album_id`, `original_bucket`, `original_path`, `file_name`, `mime_type`, `file_size`, `width`, `height`, `sha256`, `source_method`(`upload`/`shared`/`scan`), `uploaded_by`(nullable), `contributor_name`(nullable), `share_link_id`(nullable), `selection_status`(`collected`/`included`/`excluded`), `sort_order`, `created_at`. 현재 화면의 중복 판별·참여자·수록 선택을 보존한다. 복원 경로는 여기에 덮어쓰지 않는다. |
| `album_share_links` | `id`, `album_id`, `token_hash`(unique), `expires_at`, `status`, `created_by`, `created_at`, `revoked_at`. 실사용 시 원본 토큰은 발급 직후에만 보여주고 해시만 DB에 저장한다. 초대와 외부 업로드는 현재 데모다. |
| `photo_metadata` | `photo_id`(PK/FK), `title`, `taken_on`(날짜만 입력받음), `place`, `people_text`, `description`, `updated_at`. 현재 화면의 사진 제목·촬영 날짜·장소·인물·이야기와 일치시킨다. 별도 `id`가 필요 없는 1:1 정보다. |
| `photo_memories` | `id`, `photo_id`, `question_key`, `question_text_snapshot`, `answer`, `created_at`, `updated_at`; `unique(photo_id, question_key)`. 공통 예시 질문 중 선택한 질문과 답변을 사진별로 보존한다. |
| `photo_audio` | `id`, `photo_id`, `question_key`(nullable), `audio_bucket`, `audio_path`, `duration_seconds`, `mime_type`, `transcript_text`(nullable), `transcript_source`(`manual`/`stt`, nullable), `use_as_caption`, `created_at`. 한 사진에 여러 녹음이 가능하다. 현재 텍스트는 수동 입력이고 STT 결과가 아니다. |
| `photo_qr_contents` | `id`, `photo_id`, `audio_id`(FK), `qr_token_hash`(unique, 실제 공개 URL 발행 시), `status`, `created_at`; `unique(photo_id)`. 현재 QR은 사진과 **다른 사진의 녹음도 선택 가능**하므로 `audio_id`를 `photo_id`와 별도로 저장한다. `content_path`는 지금 필요 없다. |
| `photo_ar_contents` | `id`, `photo_id`(unique FK), `video_bucket`, `video_path`, `processed_video_bucket`(nullable), `processed_video_path`(nullable), `status`, `created_at`, `updated_at`. 원본 영상과 향후 처리 영상을 구분한다. 현재 상태는 데모 연결일 뿐 실제 AR 처리 완료가 아니다. |
| `photo_restoration_jobs` | `id`, `album_id`, `status`, `options`(선택한 `color`/`scratch`/`face`/`resolution` 값), `total_count`, `completed_count`, `requested_at`, `started_at`, `finished_at`. 현재 화면은 **복원 희망 요청**만 받는다. 실행 상태는 실제 작업을 붙일 때만 갱신한다. |
| `photo_restoration_results` | `id`, `job_id`, `photo_id`, `status`, `restored_bucket`(nullable), `restored_path`(nullable), `error_code`(nullable), `created_at`, `completed_at`; `unique(job_id, photo_id)`. 원본은 `album_photos`에 유지한다. 같은 사진을 재시도하면 새 job에 새 결과를 남길 수 있다. |
| `album_designs` | `id`, `album_id`(unique FK), `size`(`square`/`portrait`/`landscape`), `page_count`, `cover_style`(`classic`/`modern`/`vintage`), `cover_title`, `cover_photo_id`(nullable FK), `revision`, `confirmed_at`, `updated_at`. 화면의 표지 선택과 편집 버전을 담는다. `template`은 현재 선택하지 않는다. |
| `album_pages` | `id`, `design_id`, `page_number`, `layout_id`(`one`/`two`/`four`); `unique(design_id, page_number)`. 페이지는 디자인 버전의 일부다. |
| `album_page_items` | `id`, `page_id`, `slot_index`, `photo_id`(nullable FK), `crop_data`(scale/x/y), `caption`(nullable); `unique(page_id, slot_index)`. **빈 슬롯도 유지**해야 1·2·4칸 레이아웃을 다시 편집할 수 있다. 사진은 해당 앨범 소속인지 저장 시 검증한다. |
| `album_estimates` | `id`, `album_id`, `design_revision`, `status`(`pending`/`quoted`/`expired`), `currency`, `base_price`(nullable), `option_price`(nullable), `total_price`(nullable), `created_at`, `expires_at`. 현재 가격 정책이 없어 **금액은 null**이며 상품 목록의 시작가를 견적으로 복사하지 않는다. |

## 선택 테이블 — 현재는 생성하지 않아도 됨

| 테이블 | 필요한 이유와 컬럼 |
| --- | --- |
| `album_mail_requests` | 실물 사진 접수를 서버에 실제로 저장할 때 추가한다. `id`, `album_id`, `requester_user_id`, `name`, `contact`, `expected_photo_count`, `note`, `status`, `requested_at`, `received_at`(nullable). 현재 접수 화면은 브라우저 내 데모다. |
| `album_estimate_items` | 사진첩 옵션별 가격을 실제로 산정·저장할 때 추가한다. `id`, `estimate_id`, `item_type`, `quantity`, `amount`(nullable), `pricing_status`, `sort_order`; `unique(estimate_id, item_type)`. 현재 화면의 가격은 모두 미정이다. |

## 적용 전 제약과 접근 제어

1. 모든 FK의 실제 대상과 타입, `projects` 존재 여부를 팀 DB에서 확인한다. 이 저장소의 `backend/supabase`에는 아직 실행할 스키마 파일이 없다.
2. FK에는 필요한 인덱스를 두고, `album_photos(album_id, sha256)`, `album_pages(design_id, page_number)` 등을 조회 패턴에 맞춰 인덱싱한다. 동일 해시 사진은 **중복 후보**이지 업로드 금지 대상이 아니므로 `sha256`에 유일 제약을 두지 않는다.
3. 공개 스키마의 모든 테이블에 RLS를 켜고, 소유자·참여자별 조회/수정 범위를 구분한다. 초대 토큰만으로 직접 테이블 전체를 열지 말고 서버의 제한된 업로드 흐름에서 토큰 만료·폐기를 검사한다. 서비스 키는 백엔드에만 둔다.
4. 원본 사진·음성·영상·복원본은 private Storage에 두고 DB에는 버킷/경로를 기록한다. QR 공개 재생은 녹음 파일 전체를 공개하기 전에 별도의 만료·접근 정책을 정한다.
5. 사진 수록, 표지, 페이지 배치, QR/AR/복원 결과가 **같은 앨범에 속하는지** 저장 시 검증한다. 견적을 확정하거나 다른 영역에 전달하기 전에 디자인 버전이 현재 상태와 일치하는지 확인한다.

실제 마이그레이션은 공통 DB 스키마와 Supabase 프로젝트가 확인된 뒤 만든다. 현재 연결된 Supabase 프로젝트는 이 저장소의 대상 프로젝트로 확인되지 않아 원격 변경은 수행하지 않았다.
