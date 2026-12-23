import test from 'node:test';
import assert from 'node:assert/strict';
import { recognizePdfPages } from '../lib/ocr-pages.js';

function createHarness() {
  const canvases = [];
  const cleanups = [];
  const renders = [];
  const pdfDocument = {
    numPages: 2,
    getPage: async (pageNumber) => ({
      getViewport: ({ scale }) => ({ width: 100 * scale, height: 200 * scale }),
      render: ({ canvasContext, viewport }) => ({
        promise: (async () => {
          renders.push({ pageNumber, canvasContext, viewport });
        })(),
      }),
      cleanup: () => cleanups.push(pageNumber),
    }),
  };
  const worker = {
    recognize: async (canvas) => ({
      data: { text: ` recognized ${canvases.indexOf(canvas) + 1} ` },
    }),
  };
  const createCanvas = () => {
    const context = { canvas: canvases.length + 1 };
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
    };
    canvases.push(canvas);
    return canvas;
  };
  return { pdfDocument, worker, createCanvas, canvases, cleanups, renders };
}

test('recognizePdfPages renders every page and reports OCR progress', async () => {
  const harness = createHarness();
  const progress = [];
  const pageStarts = [];
  const text = await recognizePdfPages(harness.pdfDocument, harness.worker, {
    createCanvas: harness.createCanvas,
    onPageStart: (page) => pageStarts.push(page),
    onProgress: (page, total) => progress.push([page, total]),
  });

  assert.equal(text, 'recognized 1\n\nrecognized 2');
  assert.deepEqual(pageStarts, [1, 2]);
  assert.deepEqual(progress, [[1, 2], [2, 2]]);
  assert.deepEqual(harness.cleanups, [1, 2]);
  assert.equal(harness.canvases[0].width, 200);
  assert.equal(harness.canvases[0].height, 400);
  assert.equal(harness.renders.length, 2);
  assert.equal(harness.renders[0].canvasContext.canvas, 1);
});

test('recognizePdfPages cleans up the page when OCR fails', async () => {
  const harness = createHarness();
  harness.worker.recognize = async () => {
    throw new Error('OCR failed');
  };

  await assert.rejects(recognizePdfPages(harness.pdfDocument, harness.worker, {
    createCanvas: harness.createCanvas,
  }), /OCR failed/);
  assert.deepEqual(harness.cleanups, [1]);
});
