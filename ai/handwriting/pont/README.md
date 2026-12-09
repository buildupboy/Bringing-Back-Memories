# Pont 실험 안내 (실행 미검증)

이 폴더는 RE의 기존 글자 저장, OpenAI 및 DM-Font 흐름과 별개인 실험입니다. 결과 ZIP은 기존 RE ZIP이 아니며 RE로 가져오는 기능도 아직 없습니다.

## 확인한 원본 동작

- [Pont 공식 저장소](https://github.com/AIKU-Official/pont)는 **한 음절** 스타일 이미지 한 장과 한글 텍스트를 입력으로 설명합니다. [데모 코드](https://github.com/AIKU-Official/pont/blob/main/app.py)는 170×170 이미지를 권장합니다. [데이터 로더](https://github.com/AIKU-Official/pont/blob/main/model/data_loader/loader.py)는 그레이스케일 128×128으로 리사이즈합니다. 흰 배경의 어두운 한 글자를 권장하며 전체 편지·단어·줄을 입력한 품질은 검증되지 않았습니다.
- [공식 추론 코드](https://github.com/AIKU-Official/pont/blob/main/inference.py)는 음절별 PNG를 생성하고 한 줄 이미지로 결합합니다. 한글 음절과 공백 이외의 문자(마침표, 숫자 등)는 제거합니다. 문장 전체의 자연스러운 배치가 학습되는 구조는 아닙니다.
- [환경 파일](https://github.com/AIKU-Official/pont/blob/main/environment.yaml)은 Python 3.8.20, PyTorch 2.2.0+cu118, torchvision 0.17.0+cu118, diffusers 0.32.2를 명시합니다. 공식 추론 기본 장치는 CUDA입니다. 필요한 GPU 메모리와 현재 Colab 호환성은 측정되지 않았습니다.
- [공식 README](https://github.com/AIKU-Official/pont)는 `final_model.pt`를 [Google Drive 폴더](https://drive.google.com/drive/folders/1ozXdHYltBdBwAfijK-rD4ESfh3XqXvBE)에서 받도록 안내합니다. 실제 접근 가능 여부, 크기, 해시 및 체크포인트 구조는 미확인입니다. PyTorch 파일입니다.
- 원본은 `unifont.pickle`을 `/home/aikusrv04/pont_korean/data/`에서 읽습니다. 이 공식 데이터의 공개 배포 경로 및 Pretendard 설명과 파일의 대응은 확인되지 않았습니다. 파일을 확보하지 못하면 원본 추론은 실행되지 않습니다. pickle은 임의 코드를 실행할 수 있으니 신뢰할 수 있는 공식 파일만 사용하세요.
- 추론에는 별도로 `runwayml/stable-diffusion-v1-5`의 VAE가 필요합니다. 접근 가능성 및 별도 이용 조건을 확인해야 합니다.
- 저장소에서 명시적인 라이선스를 확인하지 못했습니다. 코드, 체크포인트, 콘텐츠 데이터, VAE 각각의 권리를 확인하기 전에는 상업적 사용을 허용한다고 단정할 수 없습니다.

## Colab 사용 순서

1. [Google Colab](https://colab.research.google.com/)에서 파일 → 노트 업로드를 선택하고 이 폴더의 `RE_Pont_Validation.ipynb`를 엽니다.
2. 런타임 → 런타임 유형 변경 → GPU를 선택하고 저장합니다. GPU가 표시되지 않으면 진행하지 마세요.
3. 각 셀 왼쪽 실행 버튼을 위에서부터 하나씩 누릅니다. 공식 코드와 분리된 Python 3.8 환경 설치에는 시간이 걸립니다. 설치 실패는 실험 실패로 남기세요.
4. 공식 Drive에서 `final_model.pt`를 받은 후 안내 셀에서 업로드합니다. 파일 크기와 SHA-256이 출력되지만 공식 해시와 대조되지 않으면 진위 검증은 아닙니다.
5. **신뢰할 수 있는 공식 `unifont.pickle`**을 확보한 경우에만 다음 셀에 업로드합니다. 공식 파일을 찾지 못했다면 실행을 중단하고 프로젝트 제작자에게 문의하세요. 임의의 pickle 파일을 사용하지 마세요.
6. 실제 손편지 사진에서 한글 음절 하나만 잘라 PNG나 JPG로 준비하고 업로드합니다. 확대 표시된 이미지에 글자 하나만 있는지 확인합니다.
7. 모델 생성 및 strict 가중치 로드 셀을 실행합니다. 실패하면 아래 셀을 실행해도 성공이 아닙니다.
8. 세 문장 예시가 들어 있는 추론 셀을 실행합니다. 원문에서 빠진 마침표 등이 표시됩니다. 모델과 VAE가 실제 로드되고 각 이미지가 표시되는지 확인합니다. 각 문장 생성은 오래 걸릴 수 있습니다.
9. 성공 후 마지막 셀에서 생성 결과 ZIP을 다운로드합니다. `manifest.json`에 요청 문장과 실제 생성 문장이 구분되어 있습니다. 이것은 연구용 결과로, RE의 가져오기 버튼에 넣을 수 없습니다.

## RE 연결 초안

우선 사용자가 샘플 하나를 지정해 스타일을 정하고, 문장을 넣어 생성된 **줄 이미지**를 확인·승인하는 흐름이 현실적입니다. 결과에는 원문, 실제 생성 문자열, 미지원 문자, 모델 버전, 샘플 프로필과 이미지 해시, 생성 시각을 함께 보존해야 합니다. 줄바꿈과 긴 이미지 분할, 누락 부호, 기존 편집 및 인쇄 페이지와의 배치도 별도 구현해야 합니다. 기존 DM-Font ZIP을 재사용하지 않습니다.

현재 사진 한 장으로 자동 생성하는 품질과 1개 샘플의 스타일 충실도는 입증되지 않았습니다. 먼저 실제 손편지의 서로 다른 샘플로 생성 이미지를 비교하고 권리 및 접근 조건을 확인해야 합니다.
