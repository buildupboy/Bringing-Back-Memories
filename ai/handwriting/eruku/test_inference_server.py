"""HTTP contract tests: mock model outputs are never evidence of inference."""
import io
import os
import unittest
from contextlib import nullcontext
from unittest.mock import patch

from fastapi.testclient import TestClient
from PIL import Image

import inference_server as server


def sample_png():
    stream = io.BytesIO()
    Image.new('RGB', (32, 32), (0, 0, 0)).save(stream, 'PNG')
    return stream.getvalue()


class FakeModel:
    def generate_handwriting(self, **kwargs):
        self.kwargs = kwargs
        return Image.new('RGB', (32, 32), (0, 0, 0))


class FakeTorch:
    @staticmethod
    def inference_mode():
        return nullcontext()


class ContractTest(unittest.TestCase):
    def setUp(self):
        self.model = FakeModel()
        self.env = patch.dict(os.environ, {'ERUKU_API_TOKEN': 'test-only', 'ERUKU_DEVICE': 'cpu'})
        self.env.start()
        self.loader = patch.object(server, 'load_model', return_value=(self.model, FakeTorch()))
        self.loader.start()
        self.client = TestClient(server.app)
        self.client.__enter__()

    def tearDown(self):
        self.client.__exit__(None, None, None)
        self.loader.stop()
        self.env.stop()

    def request(self, content=None, content_type='image/png', headers=None):
        return self.client.post('/generate', headers=headers or {'Authorization': 'Bearer test-only'}, files={'image': ('image.png', sample_png() if content is None else content, content_type)}, data={'style_text': '참조 문장', 'gen_text': '사랑해'})

    def test_mock_request_returns_png_and_forwards_text(self):
        response = self.request()
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.headers['content-type'], 'image/png')
        self.assertEqual(self.model.kwargs['gen_text'], '사랑해')
        self.assertEqual(self.model.kwargs['style_text'], '참조 문장')
        self.assertTrue(self.client.get('/health').json()['ready'])

    def test_invalid_image_and_token_are_rejected(self):
        self.assertEqual(self.request(content=b'bad').status_code, 400)
        self.assertEqual(self.request(content_type='image/gif').status_code, 415)
        self.assertEqual(self.request(headers={'Authorization': 'Bearer wrong'}).status_code, 401)

    def test_busy_model_returns_429(self):
        self.assertTrue(server.lock.acquire(blocking=False))
        try:
            self.assertEqual(self.request().status_code, 429)
        finally:
            server.lock.release()


if __name__ == '__main__':
    unittest.main()
