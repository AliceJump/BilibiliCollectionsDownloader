"""
run_web.py — 启动本地网页版（仅 Flask 服务，不弹原生窗口）

用法：
  python run_web.py
然后用浏览器访问 http://127.0.0.1:5000/

环境变量（可选）：
  BILI_HOST=127.0.0.1       # 绑定地址（公网反代模式默认 127.0.0.1，本地默认 0.0.0.0）
  BILI_PORT=5000            # 监听端口
  BILI_PUBLIC_MODE=1        # 公网只读部署模式（禁用服务端本地落盘接口）
"""
import os
import sys

ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from server import app, run_server  # noqa: E402,F401

if __name__ == "__main__":
    run_server()
