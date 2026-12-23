export async function recognizePdfPages(pdfDocument, worker, { onProgress, onPageStart, createCanvas, scale = 2 } = {}) {
  const canvasFactory = createCanvas || (() => globalThis.document.createElement('canvas'));
  const pages = [];

  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
    const page = await pdfDocument.getPage(pageNumber);
    try {
      onPageStart?.(pageNumber);
      const viewport = page.getViewport({ scale });
      const canvas = canvasFactory();
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      const context = canvas.getContext('2d', { alpha: false });
      if (!context) {
        throw new Error('OCR 캔버스를 만들 수 없습니다.');
      }

      await page.render({ canvasContext: context, viewport }).promise;
      const result = await worker.recognize(canvas);
      pages.push((result.data.text || '').trim());
      onProgress?.(pageNumber, pdfDocument.numPages);
    } finally {
      page.cleanup();
    }
  }

  return pages.filter(Boolean).join('\n\n');
}
