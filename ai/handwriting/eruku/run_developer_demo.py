"""Launch RE backend and frontend with the Hugging Face token kept server-side."""
import os
import argparse
import shutil
import subprocess
import time
from pathlib import Path
from huggingface_hub import get_token

parser = argparse.ArgumentParser()
parser.add_argument('--backend-port', type=int, default=4000)
parser.add_argument('--frontend-port', type=int, default=5173)
parser.add_argument('--backend-only', action='store_true', help='Keep an existing frontend and only launch the API server.')
args = parser.parse_args()
if not (1 <= args.backend_port <= 65535 and 1 <= args.frontend_port <= 65535):
    raise SystemExit('포트 번호는 1~65535 범위여야 합니다.')
token = get_token()
if not token:
    raise SystemExit('먼저 Hugging Face CLI에서 로그인해 주세요.')
root = Path(__file__).resolve().parents[3]
environment = os.environ.copy()
environment['HF_ERUKU_TOKEN'] = token
environment['NODE_ENV'] = 'development'
environment['PORT'] = str(args.backend_port)
environment['CLIENT_URL'] = f'http://localhost:{args.frontend_port}'
node = shutil.which('node')
if not node:
    raise SystemExit('Node.js를 찾을 수 없습니다. Node.js를 설치한 뒤 다시 실행해 주세요.')
vite = root / 'frontend' / 'node_modules' / 'vite' / 'bin' / 'vite.js'
if not vite.exists():
    raise SystemExit('프론트엔드 패키지를 찾지 못했습니다. frontend 폴더에서 npm install을 실행해 주세요.')
frontend_env = os.environ.copy()
frontend_env.pop('HF_ERUKU_TOKEN', None)
frontend_env['NODE_ENV'] = 'development'
frontend_env['VITE_API_BASE_URL'] = f'http://localhost:{args.backend_port}/api/v1'
children = []
print('RE 백엔드와 화면을 시작합니다. 종료하려면 Ctrl+C를 누르세요.', flush=True)
try:
    children.append(subprocess.Popen([node, 'src/server.js'], cwd=root / 'backend', env=environment))
    if not args.backend_only:
        children.append(subprocess.Popen([node, str(vite), '--port', str(args.frontend_port), '--strictPort'], cwd=root / 'frontend', env=frontend_env))
        print(f'브라우저에서 http://localhost:{args.frontend_port}/make/letter-book 을 열어 주세요.', flush=True)
    while True:
        for child in children:
            code = child.poll()
            if code is not None:
                raise SystemExit(f'서버가 종료됐습니다 (종료 코드 {code}). 이미 실행 중인 서버가 있는지 확인해 주세요.')
        time.sleep(0.5)
except KeyboardInterrupt:
    print('\nRE 서버를 종료합니다.', flush=True)
finally:
    for child in children:
        if child.poll() is None:
            child.terminate()
    for child in children:
        try:
            child.wait(timeout=5)
        except subprocess.TimeoutExpired:
            child.kill()
