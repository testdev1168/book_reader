import * as pdfjsLib from 'pdfjs-dist';
import PdfWorkerCode from 'pdfjs-dist/build/pdf.worker.min.mjs?raw';

const workerUrl = URL.createObjectURL(
  new Blob([PdfWorkerCode], { type: 'text/javascript' })
);
pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
window.addEventListener('pagehide', () => URL.revokeObjectURL(workerUrl), { once: true });

export async function loadPdf(file) {
  const data = await file.arrayBuffer();
  return pdfjsLib.getDocument({ data }).promise;
}

export async function getPageSize(doc, pageNum) {
  const page = await doc.getPage(pageNum);
  const viewport = page.getViewport({ scale: 1 });
  const size = { width: viewport.width, height: viewport.height };
  page.cleanup();
  return size;
}

export async function renderPage(doc, pageNum, renderWidth) {
  const page = await doc.getPage(pageNum);
  const base = page.getViewport({ scale: 1 });
  const scale = renderWidth / base.width;
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, viewport }).promise;
  page.cleanup();
  return canvas;
}

export async function closePdf(doc) {
  if (doc) {
    await doc.destroy();
  }
}
