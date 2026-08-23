#!/usr/bin/env python3
"""Dev-сервер для кабинета Ломброзо.

Отличие от `python3 -m http.server`: всегда шлёт Cache-Control: no-store,
чтобы правки модулей подхватывались без жёсткой перезагрузки.

Запуск:  python3 scripts/devserver.py [порт]   (по умолчанию 8080)
"""
import http.server
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


if __name__ == "__main__":
    with http.server.ThreadingHTTPServer(("0.0.0.0", PORT), Handler) as srv:
        print(f"devserver: http://localhost:{PORT}/  (cache disabled)")
        srv.serve_forever()
