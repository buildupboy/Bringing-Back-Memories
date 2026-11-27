# 제작 과정 개발용 시연 모드

`npm run dev`로 실행한 개발 환경에서 `/demo/memories`로 접속하거나, 서간집·NFC 키링 상품 상세의 **개발용 전체 과정 미리보기**를 누른다. 상품별 탭과 화면 선택, 이전·다음 버튼으로 원하는 단계를 살펴볼 수 있다.

모든 데이터와 결과는 화면에만 존재하는 예시다. 사용자가 제목을 바꿔도 브라우저 저장소·실제 초안·서버를 변경하지 않는다. 녹음, OCR, 업로드, 발행, NFC 연결, 주문·결제는 실행하지 않는다. 프로덕션 빌드에는 이 개발용 라우트와 진입 버튼이 포함되지 않는다.

나중에 제거할 때:

1. `frontend/src/routes.jsx`의 `demoRoutes` 선언과 `...demoRoutes` 한 줄을 삭제한다.
2. `frontend/src/pages/memories/ProductDetail.jsx`의 개발용 전체 과정 미리보기 링크 한 줄을 삭제한다.
3. `frontend/src/pages/memories/demo/` 폴더를 삭제한다.
