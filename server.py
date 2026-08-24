# -*- coding: utf-8 -*-
"""GunVsBird static file server (robust + quiet).
Ignores proxy/probe requests and client disconnects without traceback spam.
"""
import http.server
import socketserver
import sys

PORT = 8080

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        # 禁止缓存：每次刷新都拿最新文件（Safari/iPad 容易缓存旧页面）
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        super().end_headers()

    def do_GET(self):
        if '://' in self.path:
            self.close_connection = True   # 代理式/探测请求：安静忽略
            return
        super().do_GET()

    def do_HEAD(self):
        if '://' in self.path:
            self.close_connection = True
            return
        super().do_HEAD()

    def handle_one_request(self):
        try:
            super().handle_one_request()
        except Exception:
            # 客户端断开或异常请求：安静关闭连接，不打印堆栈
            self.close_connection = True

    def log_message(self, fmt, *args):
        sys.stdout.write('[%s] %s\n' % (self.log_date_time_string(), fmt % args))
        sys.stdout.flush()

if __name__ == '__main__':
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('', PORT), QuietHandler) as httpd:
        print('GunVsBird server on port %d - Ctrl+C to stop' % PORT)
        sys.stdout.flush()
        httpd.serve_forever()