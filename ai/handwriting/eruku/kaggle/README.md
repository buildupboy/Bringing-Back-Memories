# RE Eruku Kaggle GPU 실험

이 코드는 Kaggle의 무료 배치 Notebook으로 Eruku를 검증하는 개인 실험입니다. [Kaggle 이용약관](https://www.kaggle.com/terms)은 개인적·비상업적 사용을 요구하고 제3자를 위한 사용을 제한하므로 일반 사용자의 요청을 처리하는 서비스 백엔드로 사용하지 마세요. GPU 할당과 한도는 실제 계정에서 확인해야 합니다. 상시 API 서버가 아니며 RE의 한 줄 생성 및 5줄 제한을 바꾸지 않습니다. 실제 개인정보가 들어간 이미지나 문장은 업로드하지 마세요.

## 입력과 실행

- `build_notebook.py`는 `run_eruku.py`를 포함한 독립적인 노트북을 만듭니다. `kernel-metadata.example.json`은 **비공개**, 인터넷 및 GPU 사용을 명시합니다. Notebook의 공개 설정과 별도로 입력 데이터셋도 비공개여야 합니다.
- `prepare_test.py --username <계정명> --reference <합성 PNG 경로>`는 `ai/handwriting/work/kaggle-eruku-test/`에 노트북과 데이터셋을 준비할 뿐 업로드하지 않습니다. 시험 입력의 글은 `request.example.json`에 있으며 참조 PNG의 실제 문장과 일치해야 합니다.
- 이번 시험용 입력은 `synthetic_line_2.png`, 참조 문장 `오늘도 웃음 가득한 하루를 보내세요`입니다. 모델의 공백·문장부호 인식 결과와 모델 출력은 사용자가 확인해야 합니다.
- Windows에서 공식 CLI 로그인: `ai\handwriting\work\kaggle-cli\Scripts\kaggle.exe auth login`. 인증 코드는 채팅이나 저장소에 넣지 마세요.
- 비공개 데이터셋 최초 생성: `kaggle datasets create -p <dataset 폴더>` (`--public`을 붙이지 않습니다). 기존 데이터셋에 자료를 추가하면 별도 버전 명령과 개인정보 검토가 필요합니다.
- `kaggle datasets status <사용자명>/re-eruku-input`이 `ready`인 것을 확인합니다.
- `kaggle kernels push -p <kernel 폴더> --accelerator NvidiaTeslaT4 -t 3600`으로 실행합니다. Kaggle의 T4 선택지는 T4 두 장일 수 있으며, 이 노트북은 `CUDA_VISIBLE_DEVICES=0`으로 첫 GPU만 사용합니다.
- `kaggle kernels status <사용자명>/re-eruku-private-test`, `kaggle kernels logs <사용자명>/re-eruku-private-test`로 확인하고, 완료 후 `kaggle kernels output <사용자명>/re-eruku-private-test -p <로컬 결과 폴더>`로 받습니다. API 명령은 계정 및 서버 사정에 따라 거절되거나 대기할 수 있습니다.
- 이미 비공개 데이터셋을 준비한 개발자는 `python run_private.py --kernel-dir <kernel 폴더> --output-dir <새 결과 폴더>`로 Notebook 실행, 상태 조회 및 회수를 이어서 할 수 있습니다. 이 스크립트는 데이터셋을 업로드하거나 데이터셋의 비공개 상태를 검증하지 않으므로 실행 전 반드시 직접 확인하세요. Notebook의 비공개 설정은 검사합니다. 실험용이며 웹사이트와 연결되지 않았습니다.
- `report.json`에는 다운로드·로드·개별 추론 시간, GPU 메모리 최대값과 완료 단계가 기록됩니다. `line-01.png` 등이 실제 생성된 경우에만 저장됩니다. 이미지가 만들어졌어도 문장과 필체가 올바른지는 수동 검토가 필요합니다. GPU **할당량 차감량은 보고서에 없으며** Kaggle 계정에서 시작 전후를 확인해야 합니다.

`request.json`의 `lines`를 최대 20줄로 지정할 수 있습니다. 첫 시험은 3줄이며, 1·3·5·20줄은 누적 체크포인트입니다. 3줄과 5줄 시험 성공 및 충분한 할당량을 확인하기 전에는 20줄을 실행하지 마세요. 성공한 줄은 PNG와 보고서로 남기지만 실패한 실행의 결과 파일을 Kaggle이 내려주는지는 별도로 확인해야 합니다.

## 제한

이 노트북은 기존 Colab에서 사용한 `HERIUN/eruku_korean`, `HERIUN/emuru_vae_korean`, `cfg_scale=1.5`와 `generate_handwriting`을 사용합니다. 원격 모델 Python 코드를 `trust_remote_code=True`로 실행하고 모델 다운로드에 인터넷이 필요합니다. 의존성 및 Kaggle 런타임 호환성은 실제 실행으로 검증해야 합니다. 무료 할당량을 우회하지 않으며, 장시간 요청을 받는 상시 서버·터널로 사용하지 않습니다. Kaggle 결과를 기존 RE로 자동 적용하는 기능은 구현되지 않았습니다.

## 2026-12-10 개인 실험 결과

Kaggle 기본 Python 3.13에서는 버전 확인으로 중단됐고, Python 3.12 별도 환경을 생성한 후 입력 경로 감지 수정까지 거쳐 실제 T4 GPU에서 성공했습니다. 세 줄·다섯 줄·20줄(동일한 다섯 문장 4회 반복)을 각각 한 번의 모델 로드로 실행하고 PNG를 회수했습니다. 20줄 실행은 모델 다운로드 24.10초, 로드 9.19초, 모델 스크립트 총 252.45초였으며 최대 GPU 예약 메모리는 약 3.17GB였습니다. Notebook 준비와 대기·결과 회수는 별도입니다. 실제 다른 사진이나 개인 손편지의 품질, RE 웹사이트의 자동 연동 및 서비스 운영은 검증하지 않았습니다. 보고서와 생성물은 Git에서 제외되는 `ai/handwriting/work/kaggle-eruku-test/` 아래에 있습니다.
