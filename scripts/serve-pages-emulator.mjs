// Emulates GitHub Pages' static-hosting behaviour for testing the built demo locally:
//  - serves dist/ under /KYCity/ only (anything else is a plain 404);
//  - a directory URL serves its index.html;
//  - a missing path serves /KYCity/404.html with status 404 (this is what makes deep links work on Pages);
//  - no server-side code, no /api, no rewrites beyond that.
//   node scripts/serve-pages-emulator.mjs [port]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const port = Number(process.argv[2]) || 4174;
const root = resolve('dist');
const prefix = '/KYCity/';
const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let pathname = decodeURIComponent(url.pathname);
  if (pathname === '/KYCity') {
    res.writeHead(301, { Location: prefix });
    return res.end();
  }
  if (!pathname.startsWith(prefix)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('GitHub Pages emulator: not under /KYCity/');
  }
  const rel = normalize(pathname.slice(prefix.length)).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, rel);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  let status = 200;
  if (!file.startsWith(root) || !existsSync(file)) {
    file = join(root, '404.html');
    status = 404;
  }
  res.writeHead(status, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' });
  res.end(readFileSync(file));
}).listen(port, '127.0.0.1', () =>
  console.log(`Pages emulator on http://127.0.0.1:${port}${prefix}`),
);
