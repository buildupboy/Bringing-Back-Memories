# DM-Font 실험 및 로컬 상태 확인

이 작업은 수동 Colab 실험이다. 로컬 서비스는 추론을 제공하지 않으며 RE의 문장 렌더링은 이 서비스 없이 동작한다.

## 로컬 Windows

Python 3.10 이상을 설치하고 VS Code 터미널에서 `py -m venv .venv`, `.\.venv\Scripts\Activate.ps1`, `python ai/handwriting/app.py`를 실행한다. 별도 패키지가 필요 없는 상태 전용 서버이며 `http://127.0.0.1:8765/health`, `/model/status`를 확인한다. 외부에 노출하지 않는다. PyTorch 설치 여부와 CUDA는 표시하지만 로컬 모델 추론은 연결하지 않았다.

## Colab

1. RE에서 실제 손글씨 사진의 완성 음절을 추출·저장하고, 만들고 싶은 새로운 글자 2~3개가 포함된 편지로 요청 ZIP을 내보낸다. 참조 이미지에는 원본 글자만 포함한다. 목표 글자의 구성 요소를 모두 가진 참조 글자가 필요하다.
2. `RE_DMFont_Colab.ipynb`를 Colab에 업로드하고 GPU 런타임을 선택한 뒤 셀을 순서대로 실행한다. 원본 `clovaai/dmfont` 저장소와 해당 공식 한국어 체크포인트를 다운로드한다. 릴리스 메타데이터의 파일 크기와 게시된 SHA-256이 있을 때 이를 비교하고 체크포인트 형식을 검사한다. 해시가 게시되지 않았다면 해시 검증이 되지 않았다고 표시한다. RE 요청 ZIP을 업로드한다. 노트북에는 어댑터와 실행 코드가 포함되어 있다.
3. 셀을 차례대로 실행한다. 참조 글자가 분해 정보의 목표별 위치 구성 요소를 충족하지 못하면 실패하므로 RE에서 해당 요소를 가진 완성 음절을 추가한다. 31개 자모 또는 5~20문장이 충분하다고 보장하지 않는다.
4. 출력 이미지를 확인하고 결과 ZIP을 내려받아 같은 RE 샘플에 가져온다. 글자가 맞는지 확인하고 개별 승인한다. 편지에 반영하려면 샘플의 적용 버튼을 다시 누른다.

Colab 실행 및 GPU 추론은 이 프로젝트에서 아직 검증하지 않았다. Colab 패키지 버전 변화로 설치·실행이 실패할 수 있다. 재현을 위해 오류, Python/PyTorch/CUDA 버전, GPU 종류, 체크포인트 출처를 기록한다. 공식 노트북은 Python 3.8.3, 저장소는 Python >=3.6 및 torch >=1.5를 언급하지만 현재 Colab과의 호환성은 확인되지 않았다. GPU 메모리 최소 요구량도 확인되지 않았다.

RE 기존 ZIP은 `version/type/profileId/references/targets`와 `images/유니코드16진수.png`를 사용한다. 첨부 노트북은 UUID, requestId와 `references/글자.png`, SHA-256을 사용하는 별도 포맷이다. 노트북 내 어댑터가 RE 프로필 키를 UUID로 바꾸고 참조 파일을 변환하여 공식 입력을 준비한 후, 출력 시 기존 RE 결과 형식으로 되돌린다. 기존 RE 형식에는 요청 ID나 결과 SHA-256이 없으므로 같은 프로필에 대한 과거 결과의 재가져오기를 식별하지 못한다. 사용자가 각 이미지를 확인해야 한다. 동일 글자 중복 승인은 차단한다.

원본 [모델](https://github.com/clovaai/dmfont/blob/master/models/ma_core.py), [추론](https://github.com/clovaai/dmfont/blob/master/inference.py), [한국어 설정](https://github.com/clovaai/dmfont/blob/master/cfgs/kor.yaml)과 [공식 체크포인트](https://github.com/clovaai/dmfont/releases/tag/v1.0.0)를 사용한다. 원본 `MACore`는 `component_encoder`, `memory`, `skip_memory`를 쓰지만 통합 저장소의 `Generator`는 `comp_enc`, `memory.last`, `memory.skip`을 사용하므로 원본 체크포인트를 통합 모델에 맞다고 가정하지 않는다. 원본 체크포인트를 `weights_only=True`로 안전 로드하고 `generator_ema`를 원본 모델에 `strict=True`로 적용한다. 안전 로드가 실패하면 무제한 로드로 우회하지 않는다. 입력은 128×128 흑백이며 -1~1로 정규화한다. 원본의 한글 분해 함수와 3개 위치의 68개 구성 요소를 사용한다. 생성 결과는 글자별 PNG다. 출력이 실제 요청한 글자인지는 사용자 확인이 필요하다.

저장소 코드는 MIT 라이선스이며 일부 FUNIT 관련 예외가 있다. 체크포인트 및 학습 글꼴·데이터의 배포·상업 이용 조건과 다운로드 경로는 별도 확인이 필요하다. 신뢰할 수 없는 PyTorch 체크포인트는 실행하지 않는다.
