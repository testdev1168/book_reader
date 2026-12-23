import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateReadProgress,
  clamp,
  deriveTitle,
  formatProgress,
  isSupportedBookFile,
  normalizeBookText,
} from '../lib/book-utils.js';

test('clamp limits values to the requested range', () => {
  assert.equal(clamp(-2, 0, 1), 0);
  assert.equal(clamp(0.4, 0, 1), 0.4);
  assert.equal(clamp(3, 0, 1), 1);
});

test('isSupportedBookFile accepts supported extensions case-insensitively', () => {
  assert.equal(isSupportedBookFile('book.txt'), true);
  assert.equal(isSupportedBookFile('book.MD'), true);
  assert.equal(isSupportedBookFile('book.markdown'), true);
  assert.equal(isSupportedBookFile('book.epub'), false);
  assert.equal(isSupportedBookFile('book.pdf'), false);
  assert.equal(isSupportedBookFile('txt'), false);
});

test('deriveTitle removes extensions and path components', () => {
  assert.equal(deriveTitle('/books/my-book.TXT'), 'my-book');
  assert.equal(deriveTitle('C:\\books\\novel.md'), 'novel');
  assert.equal(deriveTitle('README.markdown'), 'README');
});

test('deriveTitle provides a fallback for an empty title', () => {
  assert.equal(deriveTitle('.txt'), '제목 없음');
  assert.equal(deriveTitle(''), '제목 없음');
});

test('normalizeBookText normalizes line endings and whitespace', () => {
  const input = '\uFEFF첫째 줄  \r\n둘째 줄\t\r셋째 줄\n\n\n\n넷째 줄  ';
  assert.equal(normalizeBookText(input), '첫째 줄\n둘째 줄\n셋째 줄\n\n넷째 줄');
});

test('calculateReadProgress handles the start, middle, and end', () => {
  assert.equal(calculateReadProgress(0, 100, 1100), 0);
  assert.equal(calculateReadProgress(500, 100, 1100), 0.5);
  assert.equal(calculateReadProgress(1000, 100, 1100), 1);
});

test('calculateReadProgress clamps overscroll and handles short books', () => {
  assert.equal(calculateReadProgress(-20, 100, 1100), 0);
  assert.equal(calculateReadProgress(1200, 100, 1100), 1);
  assert.equal(calculateReadProgress(0, 500, 400), 1);
});

test('calculateReadProgress rejects non-finite measurements', () => {
  assert.equal(calculateReadProgress(Number.NaN, 100, 1100), 0);
  assert.equal(calculateReadProgress(0, Number.POSITIVE_INFINITY, 1100), 0);
});

test('formatProgress rounds and clamps percentages', () => {
  assert.equal(formatProgress(0), '0%');
  assert.equal(formatProgress(0.456), '46%');
  assert.equal(formatProgress(2), '100%');
  assert.equal(formatProgress(-1), '0%');
  assert.equal(formatProgress(Number.NaN), '0%');
});
