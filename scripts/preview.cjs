const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT ?? 4177);
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ttf': 'font/ttf',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};
const entryPoints = new Map([
  ['', 'index.html'],
  ['index.html', 'index.html'],
  ['credits', 'credits.html'],
  ['credits.html', 'credits.html'],
  ['api/catalog', 'data/catalog-snapshot.json'],
  ['api/settings', 'data/settings-snapshot.json'],
]);

function resolveResource(requestUrl) {
  const relative = decodeURIComponent(new URL(requestUrl, 'http://127.0.0.1').pathname).replace(
    /^\/+/,
    '',
  );
  if (relative.split('/').some((part) => part.startsWith('.')) || /[\\\0]/.test(relative))
    return null;
  const target =
    entryPoints.get(relative) ??
    (/^(?:assets|src\/styles|src\/js)\//.test(relative) ? relative : null);
  if (!target || !types[path.extname(target).toLowerCase()]) return null;
  const file = path.resolve(root, target);
  return file.startsWith(root + path.sep) ? file : null;
}

function readRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || size === 0) return null;
  const a = match[1] ? Number(match[1]) : null;
  const b = match[2] ? Number(match[2]) : null;
  if ((a !== null && !Number.isSafeInteger(a)) || (b !== null && !Number.isSafeInteger(b)))
    return null;
  const start = a === null ? Math.max(0, size - b) : a;
  const end = a === null || b === null ? size - 1 : Math.min(size - 1, b);
  return start <= end && start < size ? { start, end } : null;
}

const server = http.createServer((req, res) => {
  if (!['GET', 'HEAD'].includes(req.method)) {
    return res
      .writeHead(405, {
        Allow: 'GET, HEAD',
        'Content-Type': 'application/json; charset=utf-8',
      })
      .end(
        JSON.stringify({ error: 'Read-only local preview. Production backend is not included.' }),
      );
  }
  let file;
  try {
    file = resolveResource(req.url);
  } catch {
    return res.writeHead(400).end();
  }
  if (!file) return res.writeHead(404).end('Not found');

  try {
    const stat = fs.statSync(file);
    if (!stat.isFile()) return res.writeHead(404).end('Not found');
    const headers = {
      'Content-Type': types[path.extname(file).toLowerCase()],
      'Cache-Control': 'no-store',
      'Accept-Ranges': 'bytes',
      'X-Content-Type-Options': 'nosniff',
    };
    let start = 0,
      end = stat.size - 1,
      status = 200;
    if (req.headers.range) {
      const range = readRange(req.headers.range, stat.size);
      if (!range) return res.writeHead(416, { 'Content-Range': 'bytes */' + stat.size }).end();
      ({ start, end } = range);
      status = 206;
      headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + stat.size;
    }
    headers['Content-Length'] = Math.max(0, end - start + 1);
    res.writeHead(status, headers);
    if (req.method === 'HEAD' || !stat.size) return res.end();
    const stream = fs.createReadStream(file, { start, end });
    stream.on('error', () => res.destroy());
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } catch {
    return res.writeHead(404).end('Not found');
  }
});
server.listen(port, '127.0.0.1', () =>
  console.log('Veresnik preview: http://127.0.0.1:' + server.address().port),
);
