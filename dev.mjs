// Local server: serves the static page and runs the same function as production.
//   node --env-file=.env dev.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import handler from './api/review.js';

const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT) || 8787;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
// 내보내는 파일은 여기 적힌 것뿐이다. .env 같은 파일은 어떤 주소로도 나가지 않는다.
const served = /^\/(index\.html|config\.js|(app|assets)(\/[\w-]+)+\.(js|css|jpg|woff2))$/;

createServer(async (req, res) => {
  const { pathname } = new URL(req.url, 'http://x');
  if (pathname === '/api/review') return handler(req, res);
  const file = pathname === '/' ? '/index.html' : pathname;
  if (req.method !== 'GET' || !served.test(file)) return res.writeHead(404).end('Not found');
  try {
    const body = await readFile(path.join(root, file));
    res.writeHead(200, { 'content-type': types[path.extname(file)], 'cache-control': 'no-store' }).end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
}).listen(port, '127.0.0.1', () => console.log(`Review Mate: http://127.0.0.1:${port}`));
