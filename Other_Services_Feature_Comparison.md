# 유사 서비스 기능 조사 및 RE 참고점

> 조사일: 2026-12-19. 공식 서비스 페이지·도움말에서 공개한 기능을 요약했다. 국가/요금제/앱 버전별 차이가 있을 수 있고, 각 서비스의 실제 구매·앱 동작을 직접 시험한 것은 아니다. 아래 예시는 시장 전체를 대표하는 목록이 아니며, 기능 비교만으로 경쟁 우위나 시장 점유를 단정하지 않는다.

## 빠른 비교

| 서비스 | 분야 | 공개된 주요 기능 | RE와 비교할 때 볼 점 |
| --- | --- | --- | --- |
| [스냅스 포토북](https://www.snaps.com/store/photoBook/intro/aiSnapBook) | 사진책·인쇄물 | AI 사진 배치 제안, 완성 후 편집, 테마/템플릿, 표지·사이즈·용지·페이지 옵션과 주문 | 사진 모으기부터 실제 인쇄 상품으로 전환하는 사용 흐름의 참고 사례 |
| [스냅스 공유 앨범](https://www.snaps.com/share-photobook) | 공동 사진 수집 | 링크를 공유해 로그인 없이 가족/친구 사진 업로드, 모인 사진으로 AI 포토북 제작; 공개 안내상 앨범은 30일 뒤 만료 | RE 사진첩의 가족 수집/초대와 직접 비교 가능. 만료·동의 안내까지 포함한 공유 흐름 참고 |
| [Mixbook](https://www.mixbook.com/photo-books) | 사진책·협업 편집 | 자동 레이아웃, 드래그앤드롭 편집, 초대자가 보기/편집/각자 주문하도록 권한 선택 | 사진 수집뿐 아니라 제작물 공동 검토와 사본 주문 권한을 분리하는 방식 참고 |
| [Storyworth Memoirs](https://welcome.storyworth.com/what-is-storyworth) | 가족 회고록 | 주간 질문, 이메일/웹 답변, 음성 이야기 기록, 사진 추가, 가족 참여, 연말 하드커버 책 | 기억을 한 번에 입력시키기보다 질문으로 나누어 꾸준히 모으는 참여 설계 참고 |
| [Remento](https://www.remento.co/how-it-works) | 음성 기반 가족 이야기책 | 주간 프롬프트, 음성 녹음, Speech-to-Story 변환, 사진, 가족 협업, 책 페이지 QR로 원본 녹음 재생 | 종이책의 글과 원래 목소리를 함께 보존하는 경험. RE의 QR/NFC와 유사 영역 |
| [Paprika Recipe Manager](https://www.paprikaapp.com/) | 개인 레시피 관리 | 웹 레시피 가져오기, 레시피 정리, 기기 간 동기화, 식단 계획, 장보기 목록, 재료 양 조절, 조리 모드 | 레시피를 입력해 책으로 만드는 RE와 일상적인 조리·장보기 반복 사용의 차이를 보여 줌 |
| [Cookpad](https://cookpad.com/us/community) | 레시피 커뮤니티 | 사용자 레시피 게시, 사진·후기(Cooksnap), 댓글, 요리사 팔로우, 레시피 탐색·저장 | 가족 내부 기록과 공개 커뮤니티의 목적 차이. 공개 범위·저작권·후기 운영 참고 |
| [TapMemory](https://travellercharms.com/pages/tapmemory) | NFC 추억 액세서리 | NFC 키링을 개인 사진 클라우드/앨범으로 연결, 앨범 분류·선물, 배터리 없이 태그로 접속 | RE 키링의 물리 제품+모바일 추억 페이지 조합과 직접 비교 가능한 사례 |
| [KhamaKey Moments](https://khamakeymoments.com/en) | NFC 선물·기억 페이지 | NFC 키링과 사진·영상·글·음악·음성 메시지를 담는 페이지, 선물 후 콘텐츠 추가, 앱 설치 없는 접근 | 선물 구매 후에도 페이지 내용을 갱신하는 운영 경험과 매체 결합 참고 |

## 서비스별 기능 메모

### 1. 스냅스: AI와 직접 편집을 함께 제공하는 사진책

스냅스의 AI 포토북 소개는 사진을 고르면 AI가 사진과 디자인을 페이지에 배치하고, 사용자가 결과를 확인한 뒤 편집해 주문하는 흐름을 제시한다. 사이즈, 커버, 내지, 페이지 수와 수량을 선택할 수 있다. 별도의 공유 앨범 페이지에서는 링크를 받은 가족/친구가 로그인 없이 사진을 올리고, 모인 사진으로 포토북을 만든다고 안내한다. 업로드 사진이 AI 제작에 쓰일 수 있다는 고지와 30일 후 만료 안내도 있다.

**RE 참고:** RE 사진첩의 수집·공동 업로드, 자동 페이지 구성, 표지/내지 편집에 대응하는 사례다. 공개 수집 링크의 참여 권한과 만료 시점, AI 이용 고지를 한 흐름에서 이해시키는 설계가 참고점이다. 스냅스가 AI 사진 배치와 포토북 상품화를 제공한다는 사실은 RE의 차별성을 “AI 포토북 기능 자체”로 주장하기 어렵게 한다.

출처: [AI 포토북](https://www.snaps.com/store/photoBook/intro/aiSnapBook), [공유 앨범](https://www.snaps.com/share-photobook), [포토북 편집 옵션](https://www.snaps.com/store/book/intro/photo).

### 2. Mixbook: 공동 제작 권한을 세분화한 포토북

Mixbook은 자동 레이아웃과 다양한 페이지 배치, 드래그앤드롭 편집을 소개한다. 협업에서는 프로젝트 보기, 편집, 완성본을 각자 구매하는 권한을 구분해 초대할 수 있다고 설명한다. 협업자는 Mixbook 계정이 필요하다고 안내한다.

**RE 참고:** 사진을 함께 올리는 공동 수집과 책을 공동 편집하는 권한은 서로 다른 기능이다. RE가 가족 기록을 여러 사람이 만들도록 확장한다면, 업로드만 허용할 사람/내용을 편집할 사람/완성본을 주문할 사람을 별도로 정의할 수 있다.

출처: [Mixbook Photo Books](https://www.mixbook.com/photo-books), [협업 제작 가이드](https://www.mixbook.com/inspiration/guide-to-collaborative-photo-book-creation).

### 3. Storyworth: 질문을 통해 이야기를 꾸준히 모으는 회고록

Storyworth Memoirs는 한 해 동안 매주 질문을 보내고, 이야기 작성자가 이메일 답장이나 웹 계정으로 글과 사진을 남긴 뒤 하드커버 책으로 묶는 방식이다. 공식 FAQ는 글 외에 전화 음성 기록 방식도 소개하며, 일부 답변 방식은 로그인 없이 이메일로 참여할 수 있다고 설명한다. 가족이 질문을 고르고 기록을 받는 구조도 안내한다.

**RE 참고:** 서간집이 이미 존재하는 편지/메시지를 모으는 데 강점이 있다면, 질문 기반 회고록은 아직 기록되지 않은 가족 경험을 새로 끌어내는 데 초점을 둔다. RE는 편지 보존과 질문 기반 이야기 수집을 서로 다른 시작 방식으로 제시할 수 있다.

출처: [Storyworth 사용 방식](https://welcome.storyworth.com/what-is-storyworth), [자주 묻는 질문](https://welcome.storyworth.com/frequently-asked-questions).

### 4. Remento: 음성에서 이야기책으로, QR로 원래 목소리 재생

Remento는 정기 질문에 음성으로 답하고, 음성에서 편집된 이야기 글을 만든 뒤 사진과 함께 책으로 인쇄하는 흐름을 소개한다. 공식 설명에 따르면 책의 페이지 QR은 해당 이야기의 원본 녹음을 열며, 가족 협업자는 프롬프트 제안·사진 업로드·응답 반응을 할 수 있다. 문장 스타일을 고르는 기능도 소개한다.

**RE 참고:** 종이책과 실제 음성 재생을 엮는 아이디어는 RE 사진첩/레시피북/서간집의 QR 방향, NFC 키링의 재생 페이지와 가까운 사례다. 따라서 RE의 발표 차별점은 “책에 QR을 넣는다” 자체보다, 어떤 원본(손편지·요리 영상·가족 레시피)을 어떤 편집 경험과 실물에 묶는지에서 찾아야 한다. Remento는 가족 이야기를 음성으로 새로 녹음하는 질문 중심 서비스라는 점에서 기존 편지 원본 보존과 출발점이 다르다.

출처: [Remento 작동 방식](https://www.remento.co/how-it-works), [책 내부 구성](https://www.remento.co/our-books), [가족 협업 기능](https://resources.remento.co/getting-started/m-adding-collaborators).

### 5. Paprika: 일상 조리를 지원하는 개인 레시피 관리자

Paprika는 웹사이트에서 레시피를 가져오고, 저장한 레시피를 여러 기기에서 동기화하며, 월간 식단 계획과 장보기 목록을 제공한다고 소개한다. 장보기 목록은 재료를 분류/합산하고, 조리 화면에서는 재료 체크·단계 표시·타이머·인분 조절과 단위 변환 등을 제공한다.

**RE 참고:** Paprika는 반복적으로 레시피를 찾고 조리하는 생활 도구다. RE 레시피북은 가족의 손글씨·음성·영상에서 원래 조리법을 복원하고 책/기념 기록으로 남기는 흐름에 초점이 있다. 사업화 시 두 가치를 혼동하지 말고, 요리 중 실제 사용 기능(인분 조절·장보기·조리 모드)을 더할지와 기념용 책 완성에 집중할지 판단해야 한다.

출처: [Paprika 기능 소개](https://www.paprikaapp.com/).

### 6. Cookpad: 공개 레시피 공유와 요리 커뮤니티

Cookpad는 사용자가 레시피를 게시하고 다른 레시피를 찾으며, 직접 만들어 본 음식 사진(Cooksnap)과 의견을 남기는 커뮤니티를 설명한다. 공식 가이드에는 사용자 팔로우, 저장 컬렉션, 댓글·사진 후기 등이 포함되어 있다. 지역/앱 버전에 따라 제공 기능은 다를 수 있다.

**RE 참고:** 가족 전용 보존 기록과 공개 레시피 발견/후기 커뮤니티는 개인정보와 저작권 요구가 다르다. RE가 가족 레시피를 외부 공개한다면 공개 동의, 원저작자 표시, 개인 가족 기록과 공개 게시물의 분리 정책이 필요하다.

출처: [Cookpad 커뮤니티 정책](https://cookpad.com/us/community), [시작 가이드](https://blog.cookpad.com/uk/getting-started-on-cookpad).

### 7. TapMemory와 KhamaKey: NFC 태그로 개인 추억 페이지 열기

TapMemory는 NFC 키링을 개인 사진 클라우드의 앨범에 연결하고, 앨범을 만들고 이름을 붙여 정리하거나 선물용 앨범을 준비하는 경험을 안내한다. KhamaKey Moments는 NFC 키링의 Moments Page에 사진·영상·글·음악·음성 메시지를 모으고, 선물한 뒤에도 콘텐츠를 추가할 수 있으며 앱 없이 호환 스마트폰에서 페이지를 연다고 소개한다.

**RE 참고:** NFC 물체가 미디어 자체를 저장하는 것이 아니라 URL/페이지에 진입시키는 매개라는 제품 구조가 RE 계획과 같다. 이 범주가 이미 여러 형태로 제공되므로 RE 키링의 설득력은 태그 자체보다 가족 콘텐츠를 만드는 과정, 페이지 관리·공유 권한, 선물 경험, 장기 링크 유지와 함께 설명하는 편이 낫다. 실제 동작·가격·지역 제공 여부는 각 업체의 구매 조건을 별도로 확인해야 한다.

출처: [TapMemory](https://travellercharms.com/pages/tapmemory), [KhamaKey Moments](https://khamakeymoments.com/en), 추가 사례: [Tap for Memory](https://savorthememories.com/tap/), [NexRed Memories](https://nexred.co.uk/memories).

## 분야별 기능 격차와 발표 해석

| 분야 | 외부 서비스에서 확인되는 기능 | RE 코드/문서에서 보이는 대응 | 발표에서의 정확한 표현 |
| --- | --- | --- | --- |
| 사진책 | AI 배치, 템플릿, 수동 편집, 실물 옵션·주문 | 사진첩 자동 배치·편집·견적 흐름, AI 복원 연결 경로 | “가족 자료 수집과 복원/이야기를 사진책에 결합하는 방향을 구현 중” |
| 공동 제작 | 로그인 없는 업로드 링크 또는 권한별 협업 | 가족 사진 수집·초대/비로그인 업로드 화면 | “가족 수집 흐름이 있다. 동기화·공개/편집 권한과 실계정 동작은 더 검증해야 한다” |
| 회고록 | 정기 프롬프트, 음성 이야기, 책 구성, 협업 | 편지 수집/이야기, 레시피의 음성·가족 이야기 기능 | “기존 자료 보존 중심이며, 정기 질문 기반 기록은 확장 아이디어” |
| QR 추억책 | 인쇄 페이지 QR에서 녹음/영상 연결 | 사진첩·레시피·서간집 QR UI/처리 코드, 일부 서버 미디어 경로 | “QR 연결 코드는 있으나 공개 주소·실물 스캔 검증을 완료했다고 말하지 않는다” |
| 레시피 | 웹 가져오기, 동기화, 식단·장보기 또는 공개 커뮤니티 | 영상/메모/음성에서 가족 레시피 구조화, 편집과 책/QR 미리보기 | “생활형 레시피 관리와 구별되는 가족 기록/책 제작 지향” |
| NFC 기념품 | 태그로 웹 앨범/페이지 진입, 일부 서비스는 사후 콘텐츠 추가 | 키링 초안·재생 페이지 UI와 발행 API 코드 | “키링 미리보기는 있으나 실제 NFC 태그 기록/운영 공개 페이지는 미완성” |

## RE 발표에 적용할 수 있는 관찰

1. **기능 하나의 독점보다 결합을 설명한다.** AI 사진 배치, 공동 앨범, 가족 이야기책의 음성 QR, NFC 추억 페이지는 각각 이미 다른 서비스에서 관찰된다. RE는 손편지 원본·가족 요리법·오래된 사진처럼 아날로그 가족 자료를 한 제작 경험 안에서 다루려는 조합을 강조할 수 있다.
2. **제품별 고객 과업을 나눈다.** 사진책/레시피 관리/회고록/NFC는 겹치는 기술(사진, 음성, 책)이 있어도 사용자의 시작점과 빈도가 다르다. “가족 추억 서비스 전부”보다 사용 상황별로 사진 복원, 편지 보존, 레시피 전승, 선물용 태그를 설명한다.
3. **운영 완성도를 경쟁력 주장과 같이 제시한다.** 타사 기능이 공개돼 있다는 사실은 경쟁 기능이 이미 시장에 있음을 보여 주는 동시에, 사용자 기대치도 보여 준다. RE는 계정 간 복원, 실제 출력 품질, 접근권한, AI 실패 복구와 NFC 링크 지속성을 증명해야 한다.
4. **차별성은 검증할 가설로 둔다.** 가족 원본 자료를 유형별로 정리하고 이야기와 결과물로 잇는 UX가 사용자의 시간·감정·구매 의향을 실제 개선하는지는 고객 인터뷰와 시제품 테스트로 확인해야 한다.

## 출처 목록

- 스냅스: [AI 포토북](https://www.snaps.com/store/photoBook/intro/aiSnapBook), [공유 앨범](https://www.snaps.com/share-photobook), [포토북 상품/편집](https://www.snaps.com/store/book/intro/photo)
- Mixbook: [사진책 기능](https://www.mixbook.com/photo-books), [공동 제작 가이드](https://www.mixbook.com/inspiration/guide-to-collaborative-photo-book-creation)
- Storyworth: [Memoirs 작동 방식](https://welcome.storyworth.com/what-is-storyworth), [FAQ](https://welcome.storyworth.com/frequently-asked-questions)
- Remento: [작동 방식](https://www.remento.co/how-it-works), [책 구성](https://www.remento.co/our-books), [가족 협업](https://resources.remento.co/getting-started/m-adding-collaborators)
- Paprika: [공식 기능 소개](https://www.paprikaapp.com/)
- Cookpad: [커뮤니티 정책](https://cookpad.com/us/community), [시작 가이드](https://blog.cookpad.com/uk/getting-started-on-cookpad)
- NFC 추억 제품: [TapMemory](https://travellercharms.com/pages/tapmemory), [KhamaKey Moments](https://khamakeymoments.com/en), [Tap for Memory](https://savorthememories.com/tap/), [NexRed Memories](https://nexred.co.uk/memories)
