"""Serve the prebuilt LinxiEnglish website on the local machine."""

import argparse
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

DIST = Path(__file__).resolve().parent / "dist"
HOST = "127.0.0.1"
SECURITY_HEADERS = {
    "Content-Security-Policy",
    "X-Content-Type-Options",
    "Referrer-Policy",
    "Permissions-Policy",
}


def read_headers(directory):
    return {
        name: value.strip()
        for line in (directory / "_headers").read_text(encoding="utf-8").splitlines()
        for name, separator, value in [line.strip().partition(":")]
        if separator and name in SECURITY_HEADERS
    }


class WebsiteHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, directory, security_headers, **kwargs):
        self.site_headers = security_headers
        super().__init__(*args, directory=str(directory), **kwargs)

    def send_head(self):
        root = Path(self.directory)
        target = Path(self.translate_path(self.path)).resolve()
        try:
            relative = target.relative_to(root)
        except ValueError:
            self.send_error(404)
            return None
        if (relative == Path(".") or target == root / "index.html"
                or (relative.parts[0] in {"assets", "dictionary"} and target.is_file())):
            return super().send_head()
        self.send_error(404)
        return None

    def list_directory(self, path):
        self.send_error(404)
        return None

    def end_headers(self):
        for name, value in self.site_headers.items():
            self.send_header(name, value)
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description="啟動 LinxiEnglish 本機網站")
    parser.add_argument("--port", type=int, default=8000, help="本機連接埠，預設 8000")
    parser.add_argument("--no-browser", action="store_true", help="啟動時只顯示網址")
    args = parser.parse_args()
    if not 1 <= args.port <= 65535:
        parser.error("連接埠必須介於 1 和 65535。")
    if not (DIST / "index.html").is_file() or not (DIST / "_headers").is_file():
        parser.exit(1, "找不到完整的 dist/。請解壓縮完整 ZIP，或先執行 pnpm build。\n")
    handler = partial(WebsiteHandler, directory=DIST, security_headers=read_headers(DIST))
    try:
        server = ThreadingHTTPServer((HOST, args.port), handler)
    except OSError as error:
        parser.exit(1, f"無法啟動本機網站：{error}。可用 --port 指定另一個連接埠。\n")
    with server:
        url = f"http://{HOST}:{args.port}/"
        print(f"LinxiEnglish 已啟動：{url}", flush=True)
        try:
            if not args.no_browser:
                try:
                    opened = webbrowser.open(url, new=2)
                except (OSError, webbrowser.Error):
                    opened = False
                if not opened:
                    print(f"請在瀏覽器手動開啟 {url}", flush=True)
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nLinxiEnglish 已停止。")


if __name__ == "__main__":
    main()
