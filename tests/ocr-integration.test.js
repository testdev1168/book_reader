import test from 'node:test';
import assert from 'node:assert/strict';
import Tesseract from 'tesseract.js';

const languagePath = new URL('../vendor/tesseract/lang-data', import.meta.url).pathname;
const imagePath = new URL('./fixtures/ocr-hello.png', import.meta.url).pathname;

test('Tesseract reads text from an image with bundled Korean and English models', async () => {
  const worker = await Tesseract.createWorker(['kor', 'eng'], 1, {
    langPath: languagePath,
    gzip: false,
    cacheMethod: 'none',
  });

  try {
    const result = await worker.recognize(imagePath);
    const normalized = result.data.text.replace(/\s+/g, ' ').trim();
    assert.match(normalized, /HELLO/);
    assert.match(normalized, /123/);
  } finally {
    await worker.terminate();
  }
});
