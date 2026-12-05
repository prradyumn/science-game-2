// Emulates the artifact host: page on :4180 (no CORS headers, strict CSP), embedded by :4181 in a sandboxed iframe.
import http from 'http'; import fs from 'fs'; import path from 'path';
const root = process.argv[2] || 'dist';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2', '.png': 'image/png' };
const csp = "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'";
http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p);
  if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Content-Security-Policy': csp }); fs.createReadStream(f).pipe(r); }).listen(4180);
http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<!DOCTYPE html><body style="margin:0"><iframe id=f sandbox="allow-scripts allow-pointer-lock allow-popups" src="http://127.0.0.1:4180/" style="border:0;width:100vw;height:100vh"></iframe></body>'); }).listen(4181);
