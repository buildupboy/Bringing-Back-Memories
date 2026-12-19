# NVIDIA GPU로 로컬 손글씨 생성

이 기능은 **프론트엔드와 backend를 실행하는 같은 PC**에 NVIDIA GPU가 있을 때 그 PC의 CUDA GPU로 생성합니다. 브라우저만 다른 사람의 PC에서 열고 backend는 GPU가 없는 원격 서버에서 실행하면 그 브라우저 PC의 GPU에 접근할 수 없습니다.

## 1. CUDA PyTorch 설치

Python 3.11 또는 3.12 가상환경을 만들고 Eruku 의존성을 설치합니다. 현재 모델 환경은 PyTorch 2.9.0을 사용합니다. NVIDIA 드라이버와 GPU가 이 CUDA wheel을 지원하는지 확인하고, PyTorch 공식 [이전 버전 설치 안내](https://pytorch.org/get-started/previous-versions/)의 Windows CUDA 12.8 명령을 사용하세요.

```powershell
cd ai/handwriting/eruku
python -m venv .venv-nvidia
.\.venv-nvidia\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install torch==2.9.0 torchvision==0.24.0 --index-url https://download.pytorch.org/whl/cu128
python -m pip install -r requirements.txt
python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0) if torch.cuda.is_available() else 'CUDA GPU not found')"
```

마지막 명령에서 `True`와 NVIDIA GPU 이름이 나와야 합니다. `requirements.txt`에 고정한 PyTorch 버전과 별도 CUDA wheel을 함께 설치합니다.

## 2. 로컬 추론 서버 시작

Eruku 폴더에서 다음을 실행합니다. `ERUKU_API_TOKEN`은 선택할 수 있지만, 설정하면 backend의 `ERUKU_LOCAL_API_TOKEN`에도 같은 값을 설정해야 합니다.

```powershell
$env:ERUKU_DEVICE = 'cuda'
$env:ERUKU_API_TOKEN = 'replace-with-a-long-random-secret'
python -m uvicorn inference_server:app --host 127.0.0.1 --port 8010 --workers 1
```

모델과 가중치를 처음 실행할 때 내려받습니다. 서버가 준비되면 `http://127.0.0.1:8010/health`가 `{"ready":true,"device":"cuda"}`를 반환해야 합니다.

## 3. 앱 연결

backend 환경에 아래 값을 설정하고 backend를 재시작합니다. 토큰을 사용하지 않으면 두 토큰 설정을 모두 비워두세요.

```dotenv
ERUKU_LOCAL_ENABLED=true
ERUKU_LOCAL_URL=http://127.0.0.1:8010
ERUKU_LOCAL_API_TOKEN=replace-with-a-long-random-secret
```

손글씨 편지 생성은 사용 가능 상태의 로컬 CUDA 서버를 우선 선택하고, 로컬 서버가 준비되지 않았으면 기존 Kaggle 개발 실행을 사용합니다. 생성 결과와 참고 사진은 backend를 거쳐 로컬 추론 서버로 전달됩니다.
