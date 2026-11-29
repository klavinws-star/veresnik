const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const root = path.resolve(__dirname, '..');
const server = spawn(process.execPath, [path.join(root, 'scripts', 'preview.cjs')], {
  cwd: root,
  env: { ...process.env, PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
async function start() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Preview did not start')), 10000);
    server.once('error', (e) => {
      clearTimeout(timer);
      reject(e);
    });
    server.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error('Preview exited: ' + code));
    });
    server.stdout.once('data', (data) => {
      clearTimeout(timer);
      const url = String(data).match(/http:\/\/127\.0\.0\.1:\d+/);
      if (!url) reject(new Error('Unexpected preview address'));
      else resolve(url[0]);
    });
  });
}
(async () => {
  const base = await start();
  const request = (resource, options) => fetch(base + resource, options);
  let r = await request('/');
  assert.equal(r.status, 200);
  assert.match(r.headers.get('content-type'), /text\/html/);
  assert.match(await r.text(), /heroTitle/);
  r = await request('/credits');
  assert.equal(r.status, 200);
  await r.text();
  r = await request('/api/catalog');
  assert.equal(r.status, 200);
  const catalog = await r.json();
  assert.ok(catalog.products.length > 0);
  assert.ok(catalog.products.every((p) => !p.hidden));
  r = await request('/api/settings');
  assert.equal(r.status, 200);
  assert.ok((await r.json()).settings);
  for (const method of ['POST', 'PUT', 'DELETE']) {
    r = await request('/api/catalog', { method });
    assert.equal(r.status, 405);
    assert.equal(r.headers.get('allow'), 'GET, HEAD');
    await r.text();
  }
  for (const resource of [
    '/package.json',
    '/node_modules/playwright/package.json',
    '/.git/config',
    '/scripts/preview.cjs',
    '/data/catalog-snapshot.json',
    '/api/unknown',
    '/assets/no-such-file.png',
    '/assets/%2e%2e%2fpackage.json',
  ]) {
    r = await request(resource);
    assert.equal(r.status, 404, resource);
    await r.text();
  }
  // Locate the actual public video rather than assuming a directory layout.
  const walk = (dir) =>
    fs
      .readdirSync(dir, { withFileTypes: true })
      .flatMap((x) => (x.isDirectory() ? walk(path.join(dir, x.name)) : [path.join(dir, x.name)]));
  const video = walk(path.join(root, 'assets')).find((f) => f.endsWith('.mp4'));
  assert.ok(video, 'Expected at least one video');
  const media = '/' + path.relative(root, video).split(path.sep).join('/');
  const size = fs.statSync(video).size;
  r = await request(media, { method: 'HEAD' });
  assert.equal(r.status, 200);
  assert.equal(Number(r.headers.get('content-length')), size);
  assert.equal(await r.text(), '');
  for (const [range, expected, length] of [
    ['bytes=0-63', 206, 64],
    ['bytes=-32', 206, 32],
    ['bytes=' + size + '-', 416, 0],
    ['bytes=90071992547409999-', 416, 0],
    ['bytes=0-1,4-5', 416, 0],
  ]) {
    r = await request(media, { headers: { Range: range } });
    assert.equal(r.status, expected, range);
    assert.equal((await r.arrayBuffer()).byteLength, length);
    if (expected === 206) assert.ok(r.headers.get('content-range'));
  }
  console.log(
    'PASS: HTTP entry points, catalog, read-only API, restricted paths, HEAD and byte ranges.',
  );
})()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.kill());
