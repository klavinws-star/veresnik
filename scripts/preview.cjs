const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const port = Number(process.env.PORT || 4177);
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
  '.woff2': 'font/woff2',
};
http
  .createServer((req, res) => {
    let url;
    try {
      url = new URL(req.url, 'http://127.0.0.1');
    } catch {
      return res.writeHead(400).end();
    }
    if (!['GET', 'HEAD'].includes(req.method))
      return res
        .writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'application/json' })
        .end(
          JSON.stringify({ error: 'Read-only local preview. Production backend is not included.' }),
        );
    let file;
    try {
      let relative = decodeURIComponent(url.pathname).replace(/^\/+/, '');
      if (relative === 'api/catalog') relative = 'data/catalog-snapshot.json';
      if (relative === 'api/settings') relative = 'data/settings-snapshot.json';
      if (relative.startsWith('api/')) return res.writeHead(404).end();
      file = path.resolve(root, relative || 'index.html');
      if (!file.startsWith(root + path.sep) || relative.split('/').some((s) => s.startsWith('.')))
        return res.writeHead(403).end();
      if (fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
      const st = fs.statSync(file);
      if (!st.isFile()) return res.writeHead(404).end();
      let start = 0,
        end = st.size - 1,
        status = 200;
      const headers = {
        'Content-Type': types[path.extname(file).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store',
        'Accept-Ranges': 'bytes',
        'X-Content-Type-Options': 'nosniff',
      };
      if (req.headers.range) {
        const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
        if (!m || (!m[1] && !m[2]))
          return res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }).end();
        if (!m[1]) start = Math.max(0, st.size - Number(m[2]));
        else {
          start = Number(m[1]);
          if (m[2]) end = Math.min(end, Number(m[2]));
        }
        if (start > end || start >= st.size)
          return res.writeHead(416, { 'Content-Range': 'bytes */' + st.size }).end();
        status = 206;
        headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + st.size;
      }
      headers['Content-Length'] = Math.max(0, end - start + 1);
      res.writeHead(status, headers);
      if (req.method === 'HEAD' || !st.size) return res.end();
      const stream = fs.createReadStream(file, { start, end });
      stream.on('error', () => res.destroy());
      res.on('close', () => stream.destroy());
      stream.pipe(res);
    } catch {
      return res.writeHead(404).end('Not found');
    }
  })
  .listen(port, '127.0.0.1', () => console.log('Veresnik preview: http://127.0.0.1:' + port));
