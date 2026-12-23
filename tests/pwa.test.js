import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const exists = (path) => existsSync(new URL(path, root));

test('web app manifest has installable metadata and valid icons', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.name);
  assert.ok(manifest.short_name);
  assert.deepEqual(manifest.icons.map((icon) => icon.sizes).sort(), ['192x192', '512x512']);
  for (const icon of manifest.icons) {
    assert.equal(exists(icon.src), true, `${icon.src} should exist`);
  }
});

test('HTML ids are unique and all JavaScript id selectors resolve', () => {
  const html = read('index.html');
  const script = read('app.js');
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'HTML ids must be unique');

  const selectors = [...script.matchAll(/querySelector\('#([^']+)'\)/g)].map((match) => match[1]);
  assert.ok(selectors.length > 0);
  for (const id of selectors) {
    assert.ok(ids.includes(id), `#${id} should exist in index.html`);
  }
});

test('all local HTML assets exist', () => {
  const html = read('index.html');
  const references = [...html.matchAll(/(?:src|href)="(\.\/[^"]+)"/g)].map((match) => match[1]);
  assert.ok(references.length > 0);
  for (const reference of references) {
    assert.equal(exists(reference), true, `${reference} should exist`);
  }
});

test('service worker precaches the complete application shell', () => {
  const expectedFiles = [
    'index.html',
    'styles.css',
    'app.js',
    'lib/book-utils.js',
    'lib/db.js',
    'lib/pdf-text.js',
    'lib/pdf.js',
    'vendor/pdfjs/pdf.mjs',
    'vendor/pdfjs/pdf.worker.mjs',
    'manifest.webmanifest',
    'icons/icon-192.png',
    'icons/icon-512.png',
  ];
  const worker = read('service-worker.js');
  for (const file of expectedFiles) {
    assert.ok(worker.includes(`'./${file}'`), `${file} should be precached`);
    assert.equal(exists(file), true, `${file} should exist`);
  }
});

test('deployment workflow copies the complete application shell', () => {
  const workflow = read('.github/workflows/deploy.yml');
  const copyStep = workflow.match(/^\s+cp (.+) dist\/$/m);
  assert.ok(copyStep, 'The static file copy step should exist');
  const copiedFiles = copyStep[1].split(' ');

  for (const file of ['index.html', 'styles.css', 'app.js', 'service-worker.js', 'manifest.webmanifest', '.nojekyll']) {
    assert.ok(copiedFiles.includes(file), `${file} should be included in the Pages artifact`);
  }
  assert.match(workflow, /^\s+cp -R icons lib vendor dist\/$/m, 'Icon, library, and vendor directories should be copied');
});

test('vendored PDF.js runtime matches the locked dependency', () => {
  const packageJson = JSON.parse(read('package.json'));
  const packageLock = JSON.parse(read('package-lock.json'));
  const version = read('vendor/pdfjs/VERSION').trim();

  assert.equal(packageJson.dependencies['pdfjs-dist'], version);
  assert.equal(packageLock.packages['node_modules/pdfjs-dist'].version, version);
  for (const path of ['vendor/pdfjs/pdf.mjs', 'vendor/pdfjs/pdf.worker.mjs', 'vendor/pdfjs/LICENSE', 'vendor/pdfjs/cmaps', 'vendor/pdfjs/standard_fonts']) {
    assert.equal(exists(path), true, `${path} should exist`);
  }
});

test('import UI accepts PDF and exposes a progress bar', () => {
  const html = read('index.html');
  assert.match(html, /accept="[^"]*\.pdf/);
  assert.match(html, /id="import-progress-bar" max="1" value="0"/);
});
