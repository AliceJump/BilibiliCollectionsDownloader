"""
app.py — B 站收藏集下载器桌面客户端

运行方式：
  python app.py           # 启动 pywebview 原生窗口（推荐）
  start.bat / start.ps1   # Windows 便携包启动器
"""

import os
import socket
import sys
import threading
import time

# 桌面客户端始终启用本地目录落盘能力
os.environ.setdefault("BILI_PUBLIC_MODE", "0")
os.environ.setdefault("BILI_ENABLE_LOCAL_SAVE", "1")
os.environ.setdefault("BILI_ENABLE_ACT_ID_WRITE", "1")

import webview
from server import app as flask_app


def _get_free_port() -> int:
    """Bind to port 0 to let the OS allocate a free ephemeral port."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _start_flask(port: int) -> None:
    """Run Flask in a daemon thread so it exits when the main thread exits."""
    flask_app.run(host="127.0.0.1", port=port, debug=False, use_reloader=False, threaded=True)


def main():
    port = _get_free_port()

    flask_thread = threading.Thread(target=_start_flask, args=(port,), daemon=True)
    flask_thread.start()

    # Wait briefly for loopback socket readiness
    deadline = time.monotonic() + 5.0
    while time.monotonic() < deadline:
        try:
            with socket.create_connection(("127.0.0.1", port), timeout=0.2):
                break
        except OSError:
            time.sleep(0.05)

    webview.create_window(
        title="B 站收藏集下载器",
        url=f"http://127.0.0.1:{port}/?app=1",
        width=1100,
        height=820,
        resizable=True,
        min_size=(760, 560),
    )

    gui = "edgechromium" if sys.platform == "win32" else None
    webview.start(gui=gui)


if __name__ == "__main__":
    main()
