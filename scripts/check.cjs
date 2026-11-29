const fs = require('node:fs'),
  path = require('node:path'),
  vm = require('node:vm'),
  cp = require('node:child_process'),
  assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'),
  errors = [];
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const exists = (f) => fs.existsSync(path.join(root, f));
const check = (file, from) => {
  if (!file || /^(?:https?:|data:|blob:|tel:|mailto:|#|\/api\/)/i.test(file)) return;
  file = file.split(/[?#]/)[0].replace(/^\/+/, '');
  if (!exists(file)) errors.push(from + ' -> ' + file);
};
// Check both HTML entry points and catch duplicate IDs before browser testing.
for (const name of ['index.html', 'credits.html']) {
  const html = read(name),
    ids = new Set();
  for (const match of html.matchAll(/ids*=s*["']([^"']+)["']/gi)) {
    if (ids.has(match[1])) errors.push(name + ': duplicate id ' + match[1]);
    ids.add(match[1]);
  }
  for (const match of html.matchAll(/(?:src|href|poster)s*=s*["']([^"'<>]+)["']/gi))
    check(match[1], name);
}
for (const file of fs
  .readdirSync(path.join(root, 'src/js'))
  .filter((x) => x.endsWith('.js'))
  .map((x) => 'src/js/' + x)) {
  const r = cp.spawnSync(process.execPath, ['--check', path.join(root, file)], {
    encoding: 'utf8',
  });
  if (r.status !== 0) errors.push(file + ': ' + r.stderr);
}
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read('src/js/data.js'), ctx);
const snap = JSON.parse(read('data/catalog-snapshot.json'));
assert.ok(Array.isArray(snap.products));
assert.ok(snap.products.every((x) => !x.hidden));
function media(value, from) {
  if (typeof value === 'string') {
    if (/\.(?:png|webp|jpe?g|svg|mp4|webm|avif|gif)(?:[?#].*)?$/i.test(value))
      check(
        value.startsWith('assets/') || value.startsWith('/') || value.startsWith('http')
          ? value
          : 'assets/' + value,
        from,
      );
  } else if (Array.isArray(value)) value.forEach((x) => media(x, from));
  else if (value && typeof value === 'object') Object.values(value).forEach((x) => media(x, from));
}
media(ctx.window.SITE_CONFIG, 'SITE_CONFIG');
media(ctx.window.PRODUCTS, 'PRODUCTS');
media(snap.products, 'catalog snapshot');
for (const file of [
  'assets/fonts.css',
  ...fs
    .readdirSync(path.join(root, 'src/styles'))
    .filter((x) => x.endsWith('.css'))
    .map((x) => 'src/styles/' + x),
]) {
  const dir = path.dirname(file);
  for (const m of read(file).matchAll(/url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi)) {
    const v = m[1].trim();
    if (!/^(?:https?:|data:|#)/.test(v)) check(path.posix.join(dir, v), file);
  }
}
if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else
  console.log(
    'PASS: HTML references, JavaScript syntax, CSS assets and ' +
      snap.products.length +
      ' visible catalog entries',
  );
