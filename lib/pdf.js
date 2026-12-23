import { getDocument, GlobalWorkerOptions } from '../vendor/pdfjs/pdf.mjs';
import { extractPdfText } from './pdf-text.js';

const vendorRoot = new URL('../vendor/pdfjs/', import.meta.url);
GlobalWorkerOptions.workerSrc = new URL('pdf.worker.mjs', vendorRoot).href;

export async function readPdf(data, onProgress) {
  const loadingTask = getDocument({
    data,
    cMapUrl: new URL('cmaps/', vendorRoot).pathname,
    cMapPacked: true,
    standardFontDataUrl: new URL('standard_fonts/', vendorRoot).pathname,
    isEvalSupported: false,
  });
  try {
    const document = await loadingTask.promise;
    return await extractPdfText(document, onProgress);
  } finally {
    await loadingTask.destroy();
  }
}
