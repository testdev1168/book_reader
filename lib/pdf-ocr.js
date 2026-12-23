import { recognizePdfPages } from './ocr-pages.js';

const vendorRoot = new URL('../vendor/tesseract/', import.meta.url);

export async function ocrPdfDocument(pdfDocument, onProgress) {
  onProgress?.(0, pdfDocument.numPages, 'preparing');
  const { default: Tesseract } = await import('../vendor/tesseract/tesseract.esm.min.js');
  const worker = await Tesseract.createWorker(['kor', 'eng'], 1, {
    workerPath: new URL('worker.min.js', vendorRoot).href,
    corePath: new URL('tesseract-core-lstm.wasm.js', vendorRoot).href,
    langPath: new URL('lang-data', vendorRoot).href,
    workerBlobURL: false,
    gzip: false,
  });

  try {
    return await recognizePdfPages(pdfDocument, worker, {
      onProgress: (pageNumber, totalPages) => onProgress?.(pageNumber, totalPages, 'pages'),
    });
  } finally {
    await worker.terminate();
  }
}
