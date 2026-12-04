"""UmeYc Tools Decky plugin backend."""

import asyncio
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import html
import ipaddress
import os
from pathlib import Path
import secrets
import socket
import threading
import time
from urllib.parse import parse_qs, urlsplit


MAX_TEXT_BYTES = 64 * 1024
SESSION_SECONDS = 300


def lan_address():
    """Return the local address that other devices on the LAN can reach."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as connection:
            connection.connect(("192.0.2.1", 9))
            address = connection.getsockname()[0]
        parsed = ipaddress.ip_address(address)
        if parsed.is_loopback or parsed.is_unspecified or not parsed.is_private:
            raise ValueError()
        return address
    except (OSError, ValueError) as error:
        raise ValueError("未找到局域网地址，请让 Deck 和手机连接同一 Wi-Fi 后重试") from error


class ClipboardInputSession:
    def __init__(self, address, timeout=SESSION_SECONDS):
        self.session_id = secrets.token_urlsafe(32)
        self.expires_at = time.monotonic() + timeout
        self._text = None
        self._lock = threading.Lock()
        self._closed = False
        self._status = "waiting"
        self._server = ThreadingHTTPServer((address, 0), ClipboardInputHandler)
        self._server.daemon_threads = True
        self._server.session = self
        self.origin = f"http://{address}:{self._server.server_port}"
        self.url = f"{self.origin}/{self.session_id}"
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)
        self._timer = threading.Timer(timeout, self.close)
        self._thread.start()
        self._timer.start()

    def status(self):
        with self._lock:
            if self._status == "waiting" and time.monotonic() >= self.expires_at:
                self._status = "expired"
            result = {"status": self._status}
            if self._status == "received":
                result["text"] = self._text
            return result

    def submit(self, value):
        if not isinstance(value, str):
            raise ValueError("请输入文本")
        if not value.strip():
            raise ValueError("请输入文本")
        encoded = value.encode("utf-8")
        if len(encoded) > MAX_TEXT_BYTES:
            raise ValueError("文本不能超过 64 KiB")
        with self._lock:
            if self._closed or time.monotonic() >= self.expires_at:
                self._status = "expired"
                raise TimeoutError()
            if self._status != "waiting":
                raise FileExistsError()
            self._status = "receiving"
        with self._lock:
            self._text = value
            self._status = "received"

    def close(self):
        with self._lock:
            if self._closed:
                return
            self._closed = True
            if self._status in {"waiting", "receiving"}:
                self._status = "expired"
        self._timer.cancel()
        self._server.shutdown()
        self._server.server_close()


class ClipboardInputHandler(BaseHTTPRequestHandler):
    def log_message(self, *_args):
        pass

    def _authorized(self):
        path = urlsplit(self.path).path
        session = self.server.session
        return path in {f"/{session.session_id}", f"/{session.session_id}/"}

    def do_GET(self):
        session = self.server.session
        path = urlsplit(self.path).path
        if path == f"/{session.session_id}/app.js":
            self._send_asset()
            return
        if not self._authorized():
            self.send_error(404)
            return
        status = session.status()
        if status["status"] == "expired":
            self._send_page("二维码已过期，请回到 Deck 重新打开工具。", done=True, code=410)
        elif status["status"] == "received":
            self._send_page("内容已发送到 Deck，请回到 Deck。", done=True)
        else:
            self._send_page(status.get("error", ""))

    def do_POST(self):
        session = self.server.session
        if not self._authorized() or self.headers.get("Origin") not in {None, session.origin}:
            self.send_error(403)
            return
        if self.headers.get("Content-Type", "").split(";", 1)[0] != "application/x-www-form-urlencoded":
            self.send_error(415)
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= MAX_TEXT_BYTES * 3:
                raise ValueError("文本不能为空且不能超过 64 KiB")
            fields = parse_qs(self.rfile.read(length).decode("utf-8"), keep_blank_values=True, max_num_fields=2)
            values = fields.get("text", [])
            if len(values) != 1:
                raise ValueError("请输入文本")
            session.submit(values[0])
        except TimeoutError:
            self._send_page("二维码已过期，请回到 Deck 重新打开工具。", done=True, code=410)
            return
        except FileExistsError:
            self._send_page("此二维码已使用，请回到 Deck 重新打开工具。", done=True, code=409)
            return
        except (ValueError, UnicodeError, RuntimeError) as error:
            self._send_page(str(error), code=400)
            return
        self._send_page("内容已发送到 Deck，请回到 Deck。", done=True)

    def _send_asset(self):
        asset = Path(__file__).with_name("assets").joinpath("clipboard-input.js")
        data = asset.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _send_page(self, message, done=False, code=200):
        template = Path(__file__).with_name("assets").joinpath("clipboard-input.html")
        content = template.read_text(encoding="utf-8").replace("{{MESSAGE}}", html.escape(message)).replace(
            "{{FORM_DISPLAY}}", "none" if done else "block"
        ).replace("{{SCRIPT}}", f"/{self.server.session.session_id}/app.js")
        data = content.encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "same-origin")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'")
        self.end_headers()
        self.wfile.write(data)


class Plugin:
    def __init__(self):
        self._session = None
        self._lock = asyncio.Lock()

    async def start_clipboard_input(self):
        async with self._lock:
            await self._close_session()
            try:
                self._session = ClipboardInputSession(lan_address())
            except (OSError, ValueError, RuntimeError) as error:
                raise ValueError(str(error)) from error
            return {"session_id": self._session.session_id, "url": self._session.url, "expires_in": SESSION_SECONDS}

    async def get_clipboard_input_status(self, session_id):
        session = self._session
        if session is None or session.session_id != session_id:
            return {"status": "expired"}
        result = session.status()
        if result["status"] in {"received", "expired"}:
            await self._close_session()
        return result

    async def cancel_clipboard_input(self, session_id):
        async with self._lock:
            if self._session is not None and self._session.session_id == session_id:
                await self._close_session()

    async def _close_session(self):
        if self._session is not None:
            session = self._session
            self._session = None
            await asyncio.to_thread(session.close)

    async def _unload(self):
        async with self._lock:
            await self._close_session()
