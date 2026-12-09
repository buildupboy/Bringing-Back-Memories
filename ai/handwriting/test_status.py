import json
import threading
import unittest
from http.server import HTTPServer
from urllib.request import urlopen
from app import Handler


class StatusTest(unittest.TestCase):
    def test_health_and_unavailable_model(self):
        server = HTTPServer(('127.0.0.1', 0), Handler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f'http://127.0.0.1:{server.server_port}'
            with urlopen(base + '/health') as response:
                self.assertEqual(json.load(response)['status'], 'ok')
            with urlopen(base + '/model/status') as response:
                self.assertFalse(json.load(response)['inference_available'])
        finally:
            server.shutdown()
            thread.join()
            server.server_close()


if __name__ == '__main__':
    unittest.main()
