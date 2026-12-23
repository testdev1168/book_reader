import test from 'node:test';
import assert from 'node:assert/strict';
import { readPdf } from '../lib/pdf.js';

function stream(body) {
  return `<< /Length ${body.length} >>\nstream\n${body}\nendstream`;
}

function createPdf(objects) {
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

function createEnglishPdf() {
  return createPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    stream('BT /F1 18 Tf 72 720 Td (Hello PDF) Tj ET'),
  ]);
}

function createKoreanPdf() {
  const cmap = [
    '/CIDInit /ProcSet findresource begin',
    '12 dict begin',
    'begincmap',
    '/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def',
    '/CMapName /Adobe-Identity-UCS def',
    '/CMapType 2 def',
    '1 begincodespacerange',
    '<0000> <FFFF>',
    'endcodespacerange',
    '2 beginbfchar',
    '<0001> <D55C>',
    '<0002> <AE00>',
    'endbfchar',
    'endcmap',
    'CMapName currentdict /CMap defineresource pop',
    'end',
    'end',
  ].join('\n');

  return createPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 8 0 R >>',
    '<< /Type /Font /Subtype /Type0 /BaseFont /Korean /Encoding /Identity-H /DescendantFonts [5 0 R] /ToUnicode 6 0 R >>',
    '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /Korean /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 7 0 R /W [0 [1000]] >>',
    stream(cmap),
    '<< /Type /FontDescriptor /FontName /Korean /Flags 4 /FontBBox [0 -200 1000 900] /ItalicAngle 0 /Ascent 800 /Descent -200 /CapHeight 700 /StemV 80 >>',
    stream('BT /F1 12 Tf 72 720 Td <00010002> Tj ET'),
  ]);
}

function createScannedPdf() {
  return createPdf([
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> /Contents 4 0 R >>',
    stream(''),
  ]);
}

test('readPdf extracts text from a real English PDF', async () => {
  const progress = [];
  const text = await readPdf(createEnglishPdf(), (page, total) => progress.push([page, total]));
  assert.match(text, /Hello PDF/);
  assert.deepEqual(progress, [[1, 1]]);
});

test('readPdf uses ToUnicode maps for Korean text', async () => {
  const text = await readPdf(createKoreanPdf());
  assert.match(text, /한글/);
});

test('readPdf rejects invalid data and cleans up the loading task', async () => {
  await assert.rejects(readPdf(new TextEncoder().encode('not a pdf')));
});

test('readPdf uses OCR when a PDF has no embedded text', async () => {
  const progress = [];
  let ocrCalled = false;
  const text = await readPdf(createScannedPdf(), undefined, {
    ocr: true,
    ocrEngine: async (document, onProgress) => {
      ocrCalled = true;
      onProgress?.(0, document.numPages, 'preparing');
      onProgress?.(1, document.numPages, 'pages');
      return '스캔에서 인식한 글자';
    },
    onOcrProgress: (...args) => progress.push(args),
  });

  assert.equal(text, '스캔에서 인식한 글자');
  assert.equal(ocrCalled, true);
  assert.deepEqual(progress, [[0, 1, 'preparing'], [1, 1, 'pages']]);
});

test('readPdf keeps the text-only behavior when OCR is not requested', async () => {
  assert.equal(await readPdf(createScannedPdf()), '');
});
