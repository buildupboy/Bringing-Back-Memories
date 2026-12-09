"""Local status endpoint. It intentionally exposes no inference endpoint."""
import importlib.util
import json
import os
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path


def model_status():
    checkpoint = Path(os.environ.get('DMFONT_CHECKPOINT', 'weights/dmfont.pth'))
    torch_installed = importlib.util.find_spec('torch') is not None
    cuda = False
    if torch_installed:
        try:
            import torch
            cuda = bool(torch.cuda.is_available())
        except Exception:
            pass
    return {'model_installed': False, 'checkpoint_exists': checkpoint.is_file(),
            'torch_installed': torch_installed, 'device': 'cuda' if cuda else 'cpu',
            'inference_available': False,
            'reason': 'Local inference is not connected; use the Colab experiment.'}


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/health':
            result = {'status': 'ok'}
        elif self.path == '/model/status':
            result = model_status()
        else:
            self.send_error(404)
            return
        body = json.dumps(result).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


if __name__ == '__main__':
    HTTPServer(('127.0.0.1', 8765), Handler).serve_forever()
