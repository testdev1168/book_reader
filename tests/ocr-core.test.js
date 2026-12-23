import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

function loadCoreLoader(simdSupported) {
  const featurePath = require.resolve('wasm-feature-detect');
  require.cache[featurePath] = {
    id: featurePath,
    filename: featurePath,
    loaded: true,
    exports: { simd: async () => simdSupported },
  };
  const loaderPath = require.resolve('tesseract.js/src/worker-script/browser/getCore.js');
  delete require.cache[loaderPath];
  return require(loaderPath);
}

test('OCR core loader selects SIMD when available and compatibility otherwise', async () => {
  const originalCore = globalThis.TesseractCore;
  const originalImportScripts = globalThis.importScripts;

  try {
    for (const { supported, expectedFile } of [
      { supported: true, expectedFile: 'tesseract-core-simd-lstm.wasm.js' },
      { supported: false, expectedFile: 'tesseract-core-lstm.wasm.js' },
    ]) {
      const getCore = loadCoreLoader(supported);
      let loadedPath;
      globalThis.TesseractCore = undefined;
      globalThis.importScripts = (path) => {
        loadedPath = path;
        globalThis.TesseractCore = () => {};
      };

      await getCore(true, 'https://example.test/vendor/tesseract/', { progress: () => {} });
      assert.equal(loadedPath, `https://example.test/vendor/tesseract/${expectedFile}`);
    }
  } finally {
    if (originalCore === undefined) {
      delete globalThis.TesseractCore;
    } else {
      globalThis.TesseractCore = originalCore;
    }
    if (originalImportScripts === undefined) {
      delete globalThis.importScripts;
    } else {
      globalThis.importScripts = originalImportScripts;
    }
  }
});
