# RE Eruku 연동 상태 — 실험용

공개 Space 시험은 서버에 등록한 RE 개발자 계정에만 제공됩니다. 공개 Space는 제3자가 운영하므로 개인정보가 없는 시험 사진과 문장만 사용하세요. 시험 자료에 개인정보가 없는지 자동으로 판별하지 못하므로 직접 확인해야 합니다. 실제 사용자 서비스에는 비공개 추론 환경과 별도 검증이 필요합니다.

서버 환경 변수(값은 비밀 저장소에만 설정):

- `ERUKU_SPACE_URL=https://...hf.space`, `ERUKU_SPACE_ID=owner/name`: 비공개 Space 주소와 ID.
- `HF_ERUKU_TOKEN`: 비공개 Space를 읽을 수 있는 서버 전용 토큰.
- `ERUKU_PRIVATE_SPACE_CONFIRMED=true`: 운영자가 확인한 경우에만 설정. 서버는 요청 전 Hugging Face API에서 Space가 private이고 주소가 일치하는지 재검증합니다.
- `ERUKU_SPACE_ADAPTER=private`: 프로젝트의 ZeroGPU Space 입출력 규격. `public-test`는 제작자의 공개 Space용 개발자 시험 모드입니다.
- `ERUKU_DEVELOPER_USER_ID`: 서버가 Supabase에서 인증한 개발자 계정 UUID. 데모 계정과 다른 계정은 공개 시험 모드를 사용할 수 없습니다.
- `ERUKU_OCR_ENABLED=true`: CLOVA OCR 요금과 계약 확인 후에만 설정. 화면의 사용자 동의도 필요합니다. 미설정 시 원본 문장을 직접 입력합니다.

VS Code 터미널에서 Hugging Face 로그인을 한 다음 프로젝트 루트에서 다음 명령으로 백엔드와 프론트엔드를 함께 시작합니다. 토큰은 런처가 로그인 캐시에서 읽어 백엔드 프로세스의 환경변수로만 전달하며 코드나 프론트엔드에 저장하지 않습니다. 포트 4000 또는 5173의 이전 서버는 먼저 종료해야 합니다. 포트를 바꾸려면 `--backend-port 4108 --frontend-port 5188`을 덧붙입니다.

```powershell
.\ai\handwriting\work\eruku-cpu\Scripts\python.exe .\ai\handwriting\eruku\run_developer_demo.py
```

RE 개발자 계정으로 로그인합니다. 현재 개발 환경에서 OCR이 켜져 있으며 사용자가 사진 전송에 동의한 경우에 호출합니다. OCR이 실패하거나 결과가 불확실하면 원문을 직접 입력합니다. OCR과 API Gateway의 무료 잔여량은 실시간으로 확인하거나 사용량을 강제 제한하지 않으므로 네이버 클라우드 콘솔에서 직접 관리해야 합니다. 공개 Space의 무료 사용은 GPU 잔여 시간 외에 실행 횟수 제한도 적용될 수 있습니다.

Colab 실험 메뉴는 기본적으로 숨겨져 있습니다. 개발 서버에서만 `VITE_SHOW_HANDWRITING_LABS=true`를 설정하면 다시 표시됩니다.

현재 제한: 요청 제한과 중복 차단은 단일 프로세스 메모리에서만 작동합니다. 매 호출 전 HF 무료 GPU 잔여량이 요청 최대 시간보다 큰지 확인하지만, 다른 프로세스나 다른 앱의 동시 사용을 예약하거나 통제하지 못하므로 추가 요금을 완전히 보장하지 않습니다. OCR의 계정별 무료 범위와 API Gateway 요금은 확인되지 않았습니다. 합성 시험 이미지의 실제 생성·다운로드·인쇄는 이전 호출에서 확인했고, 계정 저장·새로고침·재로그인은 이전에 실제 생성한 이미지를 사용하는 모의 추론으로 확인했습니다.
