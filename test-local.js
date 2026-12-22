// Local preview only. Never create payments or touch historical orders here.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import checkout from './api/checkout.js';

const root = fileURLToPath(new URL('./public/', import.meta.url));
const types = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.md': 'text/markdown', '.txt': 'text/plain',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.mp4': 'video/mp4',
};

export async function preview(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path === '/api/checkout') {
      return checkout(req, {
        setHeader: res.setHeader.bind(res),
        status(code) { res.statusCode = code; return this; },
        json(data) {
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ ...data, url: '/free' }));
        },
        redirect(code) { res.writeHead(code, { Location: '/free' }); res.end(); },
      });
    }
    if (path.startsWith('/api/')) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'API disabled in local preview' }));
    }
    if (path === '/checkout' || path === '/checkout.html') path = '/free';
    if (path.endsWith('/')) path += 'index';
    if (!extname(path)) path += '.html';
    const file = resolve(root, '.' + path);
    if (!file.startsWith(resolve(root) + sep)) throw new Error('Invalid path');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  createServer(preview).listen(3456, '127.0.0.1', () => {
    console.log('Free local preview at http://127.0.0.1:3456/ · payments disabled');
  });
}
