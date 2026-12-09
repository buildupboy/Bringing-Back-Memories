# RE Eruku: 무료 Colab + Google Drive 반자동 실험

이 노트북은 사용자 인터페이스에서 직접 실행하는 개발 실험용입니다. 무료 GPU 할당은 보장되지 않으며 Google 계정으로 Drive 연결 승인을 해야 합니다. 무료 Colab에서 상시 서비스·터널·반복 감시를 실행하지 않습니다. 실제 Colab 실행은 아직 검증되지 않았습니다.

## 첫 설정

1. [Google Drive](https://drive.google.com/)의 **내 드라이브**에 `RE_Handwriting` 폴더를 만듭니다. 손편지 사진과 결과가 계정의 Drive에 저장됩니다.
2. [Colab](https://colab.research.google.com/)에서 **파일 → 노트 업로드**를 선택해 `RE_Eruku_Drive.ipynb`를 업로드합니다. 노트북 사본을 본인 Drive에 보관하세요.
3. **런타임 → 런타임 유형 변경 → T4 GPU**를 선택합니다. Python은 설치된 런타임을 사용하며, 이 노트북은 Python 3.11 또는 3.12인지 확인합니다. 특정 Python 3.12 런타임을 CLI로 선택하는 옵션은 확인하지 못했습니다.
4. 본인 Windows에 이미 Google Drive 데스크톱 동기화가 있다면 그 드라이브에서 `내 드라이브/RE_Handwriting`을 열어 둘 수 있습니다. 동기화 프로그램이 없어도 Drive 웹에서 수동 업로드·다운로드할 수 있습니다.

## 매번 실행

1. RE에서 참조 한 줄과 전사, 생성할 문장을 입력해 **생성 요청 ZIP 준비**를 누릅니다. 기존 `re-eruku-request.zip`입니다.
2. 파일을 Drive의 `내 드라이브/RE_Handwriting/request.zip`으로 복사합니다. 웹 업로드 시 이름을 `request.zip`으로 바꾸세요. 이 단계는 수동이며, Drive 동기화를 사용하는 경우 Windows 탐색기에서 복사할 수 있습니다.
3. Colab에서 저장한 `RE_Eruku_Drive.ipynb`를 열고 **런타임 → 모두 실행**을 누릅니다. GPU 할당과 Drive 연결/권한 요청이 나타나면 본인이 확인합니다. 첫 실행은 의존성과 모델 다운로드가 오래 걸립니다.
4. 노트북의 `모델 및 VAE 로드 성공`, 실제 추론 반환 이미지, `PNG를 Drive에 저장` 메시지를 순서대로 확인합니다. 오류가 나면 해당 셀에서 멈추고 빨간 오류를 확인하세요. 메시지는 Colab 셀 출력에 남으며 별도 파일 로그 자동 수집은 아직 구현되지 않았습니다.
5. `내 드라이브/RE_Handwriting/results/<요청 ID>/re-eruku-result.png`를 열어 글자가 맞는지 확인합니다. 같은 폴더의 `result.json`과 `result.zip`은 실험 이력입니다. 이 ZIP은 RE 가져오기 규격이 아닙니다.
6. PNG를 컴퓨터로 가져와 RE의 같은 요청 화면에서 **Colab 결과 PNG 가져오기 → 확인 후 서간집에 이미지 추가**를 선택합니다. RE 화면이 닫혔다면 요청 ZIP을 다시 준비해야 하며, 가져온 PNG와 새 요청의 일치 여부는 자동 증명되지 않습니다.
7. 작업이 끝나면 Colab 메뉴에서 **런타임 연결 해제 및 삭제**를 선택합니다. 자동 종료는 구현되지 않았습니다. 같은 요청 ID의 결과는 덮어쓰지 않으므로 재생성할 때는 RE에서 새 요청 ZIP을 만드세요.

로그인하지 않은 RE 편집은 새로고침하면 사라집니다. 계정 저장을 이용하려면 로그인 후 자동 저장 성공을 확인하세요.

## CLI 조사 및 제한

- [공식 CLI](https://github.com/googlecolab/google-colab-cli)는 Linux/macOS를 지원하며 네이티브 Windows는 지원하지 않는다고 밝힙니다. WSL2는 Linux 환경으로 시도할 수 있지만 이 PC에는 WSL 배포판이 설치되어 있지 않아 설치·인증·T4 실험은 하지 않았습니다.
- 공식 CLI는 `colab new --gpu T4`, `upload`, `exec`, `download`, `log`, `stop`, `run`을 제공합니다. 첫 OAuth 인증은 브라우저에서 사용자가 승인해야 합니다. `colab auth`는 VM의 GCP 서비스 인증이며 CLI 자체의 초기 로그인과 구별됩니다.
- [Google의 무료 런타임 FAQ](https://research.google.com/colaboratory/faq.html)는 SSH 등의 원격 제어를 제한합니다. 공식 CLI가 제공하는 모든 비 SSH 명령이 무료 런타임 제한의 적용 대상인지 여부는 명시적으로 확인하지 못했습니다. T4 할당·무료 자격·비용도 이 계정에서 확인하지 못했으므로 CLI로 자동 실행하거나 자동 구매/유료 전환을 하지 않습니다.
- Drive 방식은 실행 중인 Colab 런타임에서 직접 노트북 셀을 실행합니다. 예약 실행, 무인 반복 처리, 웹 서비스는 아닙니다.
