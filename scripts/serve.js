import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, root } from './build.js';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.svg': 'image/svg+xml',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
};

export function createSiteServer(output) {
  return createServer(async (request, response) => {
    try {
      if (!['GET', 'HEAD'].includes(request.method)) {
        response.writeHead(405, { Allow: 'GET, HEAD' }).end();
        return;
      }
      const url = new URL(request.url, 'http://localhost');
      const path = decodeURIComponent(url.pathname);
      const isHome = path === '/' || /^\/\d+\/?$/.test(path);
      const file = resolve(output, `.${isHome ? '/index.html' : path}`);
      if (
        !file.startsWith(`${output}${sep}`) ||
        path.split('/').some((part) => part.startsWith('.'))
      ) {
        response.writeHead(404).end('Not found');
        return;
      }
      const info = await stat(file);
      if (!info.isFile()) {
        response.writeHead(404).end('Not found');
        return;
      }
      const body = await readFile(file);
      response.writeHead(200, {
        'Content-Type': types[extname(file)] || 'application/octet-stream',
      });
      response.end(request.method === 'HEAD' ? undefined : body);
    } catch (error) {
      if (error instanceof URIError) {
        response.writeHead(400).end('Invalid URL');
      } else if (error.code === 'ENOENT' || error.code === 'ENOTDIR') {
        response.writeHead(404).end('Not found');
      } else {
        console.error('Static server request failed:', error);
        response.writeHead(500).end('Internal server error');
      }
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--build')) await build();
  await stat(join(root, 'dist/index.html'));
  const server = createSiteServer(join(root, 'dist'));
  server.listen(5173, '127.0.0.1', () => {
    process.stdout.write('Static site: http://127.0.0.1:5173 (Ctrl+C to stop)\n');
  });
}
