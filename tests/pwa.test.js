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
  assert.match(workflow, /^\s+cp -R icons lib dist\/$/m, 'Icon and library directories should be copied');
});
