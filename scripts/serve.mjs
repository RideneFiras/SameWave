// Minimal static server with single-page-app fallback, for tests and local previews.
// Usage: node scripts/serve.mjs <dir> <port>
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? 'dist');
const port = Number(process.argv[3] ?? 4273);
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
  '.gz': 'application/gzip',
  '.txt': 'text/plain; charset=utf-8',
};

// Apply the site-wide block of the generated `_headers` file, as the production host does,
// so local previews and browser tests run under the real Content-Security-Policy.
const siteHeaders = {};
const headersFile = join(root, '_headers');
if (existsSync(headersFile)) {
  let inAll = false;
  for (const raw of readFileSync(headersFile, 'utf8').split(/\r?\n/)) {
    if (!raw.startsWith(' ')) inAll = raw.trim() === '/*';
    else if (inAll) {
      const at = raw.indexOf(':');
      if (at > 0) siteHeaders[raw.slice(0, at).trim()] = raw.slice(at + 1).trim();
    }
  }
}

createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  let file = normalize(join(root, path));
  if (!file.startsWith(root)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) {
    // Unknown paths without an extension are app routes.
    if (extname(path)) {
      res.writeHead(404).end('Not found');
      return;
    }
    file = join(root, 'index.html');
  }
  res.writeHead(200, { ...siteHeaders, 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(res);
}).listen(port, '127.0.0.1', () => console.log(`Serving ${root} at http://127.0.0.1:${port}`));
