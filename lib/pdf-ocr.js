import { recognizePdfPages } from './ocr-pages.js';

const vendorRoot = new URL('../vendor/tesseract/', import.meta.url);

export async function ocrPdfDocument(pdfDocument, onProgress) {
  onProgress?.(0, pdfDocument.numPages, 'preparing');
  let currentPage = 0;
  const { default: Tesseract } = await import('../vendor/tesseract/tesseract.esm.min.js');
  const worker = await Tesseract.createWorker(['kor', 'eng'], 1, {
    workerPath: new URL('worker.min.js', vendorRoot).href,
    corePath: vendorRoot.href,
    langPath: new URL('lang-data', vendorRoot).href,
    workerBlobURL: false,
    gzip: false,
    logger: (message) => {
      if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
        onProgress?.(currentPage, pdfDocument.numPages, 'recognizing', message.progress);
      }
    },
  });

  try {
    return await recognizePdfPages(pdfDocument, worker, {
      onPageStart: (pageNumber) => {
        currentPage = pageNumber;
      },
      onProgress: (pageNumber, totalPages) => onProgress?.(pageNumber, totalPages, 'pages'),
    });
  } finally {
    await worker.terminate();
  }
}
