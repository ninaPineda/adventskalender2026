"""Startet den Adventskalender lokal.

Im Projektordner ausführen:  python3 scripts/serve.py
Danach im Browser http://127.0.0.1:8000 öffnen. Beenden mit Strg+C.
Zum Testen beliebiger Tage im Profil den Namen "test" speichern.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=ROOT)
    with ThreadingHTTPServer(("127.0.0.1", 8000), handler) as server:
        print("Adventskalender läuft auf http://127.0.0.1:8000", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
