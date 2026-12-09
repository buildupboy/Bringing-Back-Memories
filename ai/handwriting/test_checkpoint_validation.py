import hashlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from checkpoint_validation import CHECKPOINT_URL, fetch_official_checkpoint


class Response(io.BytesIO):
    def __init__(self, data, content_type='application/octet-stream'):
        super().__init__(data)
        self.headers = {'Content-Type': content_type}


class CheckpointTest(unittest.TestCase):
    def test_release_metadata_digest_and_format(self):
        body = b'\x80\x02test-checkpoint'
        digest = hashlib.sha256(body).hexdigest()
        metadata = json.dumps({'assets': [{'name': 'korean-handwriting.pth', 'size': len(body), 'digest': 'sha256:' + digest, 'browser_download_url': CHECKPOINT_URL}]}).encode()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'checkpoint.pth'
            with patch('urllib.request.urlopen', side_effect=[Response(metadata), Response(body)]):
                result = fetch_official_checkpoint(path)
            self.assertEqual(path.read_bytes(), body)
            self.assertTrue(result['release_digest_verified'])

    def test_rejects_html_and_size_mismatch(self):
        metadata = json.dumps({'assets': [{'name': 'korean-handwriting.pth', 'size': 10, 'browser_download_url': CHECKPOINT_URL}]}).encode()
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / 'checkpoint.pth'
            for data, mime in [(b'<html>', 'text/html'), (b'\x80\x02', 'application/octet-stream')]:
                with patch('urllib.request.urlopen', side_effect=[Response(metadata), Response(data, mime)]):
                    with self.assertRaises(ValueError):
                        fetch_official_checkpoint(path)
                self.assertFalse(path.exists())


if __name__ == '__main__':
    unittest.main()
