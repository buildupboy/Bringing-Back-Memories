# Eruku 추론 서버 — STEP 1 실험용

이 서버는 웹사이트나 OCR과 아직 연결되지 않았습니다. 실제 모델 로드 및 CPU/CUDA 추론이 검증되지 않았다면 결과를 성공으로 취급하지 마세요. 무료 Colab을 상시 서버로 사용하지 않습니다.

Python 3.11 또는 3.12에서 `python -m venv .venv`를 만들고 활성화한 뒤 `pip install -r requirements.txt`를 실행합니다. 공식 PyTorch 안내에 따라 CPU 또는 CUDA와 맞는 PyTorch 2.9.0 / torchvision 0.24.0을 설치해야 합니다. 최초 모델 로드 시 외부에서 수 GB를 다운로드합니다. 라이브러리와 원격 모델 코드의 호환성은 환경에 따라 달라질 수 있습니다.

PowerShell에서 실행:

```powershell
cd ai/handwriting/eruku
$env:ERUKU_DEVICE = 'cpu' # GPU가 준비된 환경이면 'cuda'
$env:ERUKU_API_TOKEN = '직접-정한-긴-임의의-토큰'
python -m uvicorn inference_server:app --host 127.0.0.1 --port 8010 --workers 1
```

시작할 때 모델 및 VAE를 한 번 로드합니다. `/health`는 모델 준비 상태를, `POST /generate`는 multipart `image`, `style_text`, `gen_text`를 받고 실제 성공 시 PNG를 반환합니다. 토큰이 설정되어 있으면 `Authorization: Bearer <토큰>`이 필요합니다. 설정하지 않으면 인증 없이 동작하므로 **반드시 로컬 루프백에만 바인딩**해야 합니다. 외부 배포 전 인증, TLS, 요청 본문 크기 제한, 운영 배포 조건을 별도로 마련하세요. 현재 제한은 단일 프로세스 기준이므로 `--workers 1`을 사용하세요.

실제 손글씨 한 줄로 CPU 시간을 측정하려면:

```powershell
python benchmark_cpu.py C:\경로\손글씨한줄.png --style-text "원본 줄에 적힌 실제 문장" --gen-text "사랑해" --output 결과.png
```

로드 시간, 추론 시간, 종료 시 메모리 및 Windows에서 최고 작업 집합이 표시됩니다. 입력은 실제 손글씨여야 하고 생성 이미지의 문구는 사람이 직접 확인해야 합니다. 체크포인트는 저장소에 커밋하지 마세요.

`prepare_cpu.py`는 Hugging Face 파일 목록과 크기를 조회하고, `prepare_cpu.py --download`는 다운로드를 별도로 수행합니다. 캐시는 기본적으로 `ai/handwriting/work/hf-cache`이며 기존 캐시와 중단 파일은 Hugging Face가 처리합니다. 진행 로그의 부분 파일 크기는 파일이 미리 할당될 수 있어 실제 다운로드 완료량을 보장하지 않습니다.

다운로드 시작 시 여유 RAM 1GiB와 디스크 8GiB를 확인하고, 실행 중 RAM 512MiB 또는 디스크 2GiB 미만이면 중단합니다. CPU 벤치마크는 보수적으로 여유 RAM 5GiB가 있어야 시작하며, 모델을 한 번 로드해 두 번 추론합니다. 이 기준은 이 모델의 실측 최소 사양이 아닙니다. 벤치마크 중에는 CPU와 메모리를 출력하고 여유 RAM이 512MiB 미만이면 즉시 종료합니다.
