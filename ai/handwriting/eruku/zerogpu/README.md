---
title: RE Eruku ZeroGPU validation
emoji: ✍️
colorFrom: pink
colorTo: purple
sdk: gradio
sdk_version: 5.49.1
python_version: "3.12.12"
app_file: app.py
startup_duration_timeout: 1h
---

# RE Eruku ZeroGPU 실험

**배포와 실제 추론은 아직 검증되지 않았습니다.** 기존 Colab에서 성공한 모델과 VAE를 사용하지만, ZeroGPU의 PyTorch 2.9.1과 모델의 호환성은 실제 실행이 필요합니다. API는 참조 문장도 필요하므로 OCR 없는 RE 원클릭 서비스는 아직 완성되지 않았습니다.

## 무료 조건과 생성

공식 [ZeroGPU 문서](https://huggingface.co/docs/hub/spaces-zerogpu)에 따르면 이메일 인증과 가입 30일 경과 등 조건을 충족한 무료 개인 계정은 최대 두 Space를 호스팅할 수 있습니다. 무료 계정 GPU 사용 시간은 하루 5분이며 대기시간과 가용성은 별개입니다. 할당량과 자격은 변경될 수 있습니다. `duration=120`은 요청당 최대 GPU 시간 설정이고, 실제 소요 시간은 측정 전 알 수 없습니다. 무료 할당량 소진 시 재시도 전 재설정 시간을 확인하세요. 카드 등록, PRO 또는 유료 GPU를 선택하지 마세요.

1. Hugging Face에 로그인하고 이메일 인증과 계정 자격을 확인합니다. Space 만들기에서 개인 계정, **Private**, Gradio 및 **ZeroGPU**를 선택합니다. 설정 화면에 무료 ZeroGPU 선택이 없거나 결제가 표시되면 중단하세요. README 설정만으로 GPU가 선택되지는 않습니다.
2. 이 폴더의 `app.py`, `validation.py`, `requirements.txt`, `README.md`만 Space 저장소 최상위에 업로드합니다. 손편지, 토큰, 생성 이미지나 모델 가중치는 올리지 마세요.
3. Space 빌드 및 시작 로그에서 모델과 VAE 로드를 확인합니다. 원격 모델 코드 실행(`trust_remote_code=True`)이 필요합니다. 모델 저장소 변경 시 코드도 바뀔 수 있으므로 운영 전 버전 고정과 코드 검토가 필요합니다.
4. 개인정보 없는 실제 필기 샘플과 그 이미지에 적힌 문장, 생성 문장을 입력하여 테스트합니다. 대기열, 할당량 소진 및 모델 오류가 발생할 수 있습니다. 샘플이나 생성 결과는 원문과 다를 수 있으므로 이미지의 문자와 품질을 직접 확인하세요.

## API 검증

Space가 실제로 준비된 후에만 실행합니다. Python 클라이언트는 `pip install gradio_client pillow`로 설치합니다. 개인 Space 접근 토큰은 채팅이나 소스에 붙이지 말고, 개발 PC의 PowerShell에서 `$env:HF_TOKEN = Read-Host 'Hugging Face token'`으로 해당 세션에만 넣으세요. 화면에 입력이 보이는 것이 우려되면 Hugging Face CLI 로그인을 사용하고 토큰 주입 방법을 별도로 설정하세요. 토큰은 접근 권한을 최소화하세요.

```powershell
python test_api.py --space USER/SPACE --image non_private.png --style-text "이미지에 적힌 문장"
```

두 번 실제 API를 부르고 `outputs/eruku_real_1.png`, `outputs/eruku_real_2.png`에 저장합니다. 출력 시간에는 업로드와 대기가 포함되며 GPU 시간이나 할당량 차감량은 포함 내역이 아닙니다. 이름이 이미 있으면 덮어쓰지 않습니다. `python test_api.py`는 입력 검증만 수행하며 모델을 호출하지 않습니다.

JavaScript 검증은 Node.js 20 이상 환경에서 `npm install @gradio/client` 후 `node test_client.mjs USER/SPACE non_private.png "이미지에 적힌 문장"`으로 실행합니다. 이 파일의 Node 모듈 검색 경로에 패키지가 설치되어 있어야 합니다. 이 검증은 실제 API 호출이며 할당량을 사용합니다. 호출 결과 PNG는 `eruku_js_real.png`입니다. GPU 시간과 할당량은 별도로 계정에서 확인합니다.

## 개인정보와 RE 연동

Private Space 및 서버 측 토큰을 사용하세요. Gradio는 업로드와 출력에 임시 파일을 사용합니다. `delete_cache=(60, 600)`은 60초마다 600초가 넘은 캐시를 정리하지만 즉시 삭제, 플랫폼 로그/백업 삭제 또는 장애 시 삭제를 보장하지 않습니다. 캐시가 완전히 정리되기 전 결과 URL의 접근 권한을 실제 Private Space에서 확인해야 합니다. 운영 전 Hugging Face 데이터 처리 조건, 접근 제어, 보존 정책, 사용자 동의를 별도로 확인하세요. 예시나 개인 데이터를 저장소에 추가하지 않습니다.

RE Express 서버가 비공개 토큰으로 Gradio `/generate`를 호출하고, 인증된 사용자에게 결과를 전달하는 방식이 후보입니다. 토큰을 브라우저에 보내지 마세요. 공용 토큰의 할당량 공유와 Private Space 결과 URL 접근 동작은 실제 계정에서 확인 전 확정할 수 없습니다. 현재 코드는 RE와 연결되지 않았고 OCR 자동 인식, 최종 이미지 저장 및 인쇄 연동도 포함하지 않습니다. 무료 할당량과 대기열은 상시 서비스의 가용성을 보장하지 않습니다.
