from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from subprocess import run
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parents[1]


def current_branch():
    result = run(
        ["git", "branch", "--show-current"], cwd=ROOT, capture_output=True, text=True
    )
    return result.stdout.strip()


class AdventHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, preview, **kwargs):
        self.preview = preview
        super().__init__(*args, directory=ROOT, **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path
        if not self.preview or path != "/app.js" or current_branch() != "dev":
            return super().send_head()

        source = b"globalThis.adventDevPreview = true;\n" + (ROOT / "app.js").read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(source)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        return BytesIO(source)


if __name__ == "__main__":
    preview = current_branch() == "dev"
    port = 8000 if preview else 8001
    handler = partial(AdventHandler, preview=preview)
    with ThreadingHTTPServer(("127.0.0.1", port), handler) as server:
        mode = "Vorschau ohne Datumssperre" if preview else "Kalender mit Datumssperre"
        print(f"{mode} · http://127.0.0.1:{port}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
