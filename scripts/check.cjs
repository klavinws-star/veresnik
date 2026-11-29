const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const errors = [];
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const files = (dir, ext) =>
  fs
    .readdirSync(path.join(root, dir))
    .filter((name) => name.endsWith(ext))
    .map((name) => dir + '/' + name);

function check(reference, from, base = '') {
  if (!reference || /^(https?:|data:|blob:|tel:|mailto:|#|\/api\/)/i.test(reference)) return;
  const clean = reference.split(/[?#]/)[0];
  const file = path.posix.normalize(
    clean.startsWith('/') ? clean.slice(1) : path.posix.join(base, clean),
  );
  if (file.startsWith('../') || !fs.existsSync(path.join(root, file)))
    errors.push(from + ' -> ' + file);
}

for (const name of ['index.html', 'credits.html']) {
  const html = read(name);
  const ids = new Set();
  for (const match of html.matchAll(/(?:^|\s)id\s*=\s*["']([^"']+)["']/gi)) {
    if (ids.has(match[1])) errors.push(name + ': duplicate id ' + match[1]);
    ids.add(match[1]);
  }
  for (const match of html.matchAll(/(?:^|\s)(?:src|href|poster)\s*=\s*["']([^"'<>]+)["']/gi)) {
    check(match[1], name);
    if (match[1].startsWith('#') && match[1].length > 1 && !ids.has(match[1].slice(1))) {
      errors.push(name + ': missing anchor ' + match[1]);
    }
  }
}

const scripts = [...files('src/js', '.js'), ...files('scripts', '.cjs'), ...files('tests', '.cjs')];
for (const file of scripts) {
  const result = spawnSync(process.execPath, ['--check', path.join(root, file)], {
    encoding: 'utf8',
  });
  if (result.status !== 0) errors.push(file + ': ' + (result.stderr || result.error));
}

const styles = ['assets/fonts.css', ...files('src/styles', '.css')];
for (const file of styles) {
  for (const match of read(file).matchAll(/url\(\s*['"]?([^)'"]+)['"]?\s*\)/gi)) {
    check(match[1].trim(), file, path.posix.dirname(file));
  }
}

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read('src/js/data.js'), ctx);
const snapshot = JSON.parse(read('data/catalog-snapshot.json'));
assert.ok(Array.isArray(snapshot.products), 'Catalog must contain products');
assert.ok(
  snapshot.products.every((product) => !product.hidden),
  'No hidden items in preview',
);
assert.equal(
  new Set(snapshot.products.map((product) => product.id)).size,
  snapshot.products.length,
  'Unique IDs',
);
JSON.parse(read('data/settings-snapshot.json'));

function media(value, from) {
  if (typeof value === 'string') {
    if (/\.(png|webp|jpe?g|svg|mp4|webm|avif|gif)(?:[?#].*)?$/i.test(value)) {
      check(/^(assets\/|\/|http)/.test(value) ? value : 'assets/' + value, from);
    }
  } else if (Array.isArray(value)) {
    value.forEach((item) => media(item, from));
  } else if (value && typeof value === 'object') {
    Object.values(value).forEach((item) => media(item, from));
  }
}
media(ctx.window.SITE_CONFIG, 'SITE_CONFIG');
media(ctx.window.PRODUCTS, 'PRODUCTS');
media(snapshot.products, 'Catalog snapshot');

for (const file of ['README.md', ...files('docs', '.md')]) {
  const text = read(file);
  for (const match of text.matchAll(/\]\(([^)]+)\)/g))
    check(match[1], file, path.posix.dirname(file));
  for (const match of text.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi))
    check(match[1], file, path.posix.dirname(file));
}

if (errors.length) {
  console.error([...new Set(errors)].join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    'PASS: HTML IDs, anchors, resources, ' +
      scripts.length +
      ' scripts, ' +
      styles.length +
      ' stylesheets, ' +
      snapshot.products.length +
      ' visible products and documentation links.',
  );
}
