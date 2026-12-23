import test from 'node:test';
import assert from 'node:assert/strict';
import { extractPdfText } from '../lib/pdf-text.js';

function createDocument(pages) {
  return {
    numPages: pages.length,
    getPage: async (pageNumber) => ({
      getTextContent: async () => ({ items: pages[pageNumber - 1] }),
    }),
  };
}

test('extractPdfText preserves lines and separates pages', async () => {
  const document = createDocument([
    [{ str: 'Hello ' }, { str: 'world', hasEOL: true }, { str: 'Second line', hasEOL: true }],
    [{ str: '페이지 2', hasEOL: true }],
  ]);
  const progress = [];
  const text = await extractPdfText(document, (page, total) => progress.push([page, total]));

  assert.equal(text, 'Hello world\nSecond line\n\n페이지 2');
  assert.deepEqual(progress, [[1, 2], [2, 2]]);
});

test('extractPdfText skips empty pages and non-text items', async () => {
  const document = createDocument([
    [{ str: '' }, { marked: true }],
    [{ str: 'A' }],
  ]);
  assert.equal(await extractPdfText(document), 'A');
});

test('extractPdfText rejects a document without pages', async () => {
  await assert.rejects(extractPdfText({ numPages: 0 }), /PDF 페이지를 찾을 수 없습니다/);
});
