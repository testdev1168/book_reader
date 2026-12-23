export async function extractPdfText(document, onProgress) {
  if (!Number.isInteger(document.numPages) || document.numPages < 1) {
    throw new Error('PDF 페이지를 찾을 수 없습니다.');
  }

  const pages = [];
  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const content = await page.getTextContent();
    let text = '';
    for (const item of content.items) {
      if (typeof item.str !== 'string') {
        continue;
      }
      text += item.str;
      if (item.hasEOL) {
        text += '\n';
      }
    }
    pages.push(text.trim());
    onProgress?.(pageNumber, document.numPages);
  }

  return pages.filter(Boolean).join('\n\n');
}
