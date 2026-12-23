export function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

export function isSupportedBookFile(fileName) {
  return /\.(txt|md|markdown)$/i.test(fileName);
}

export function deriveTitle(fileName) {
  const baseName = String(fileName).split(/[\\/]/).pop() || '';
  const title = baseName.replace(/\.(txt|md|markdown)$/i, '').trim();
  return title || '제목 없음';
}

export function normalizeBookText(text) {
  return String(text)
    .replace(/^\uFEFF/, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\t ]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function calculateReadProgress(scrollTop, viewportHeight, scrollHeight) {
  if (![scrollTop, viewportHeight, scrollHeight].every(Number.isFinite)) {
    return 0;
  }
  if (scrollHeight <= viewportHeight) {
    return 1;
  }
  return clamp(scrollTop / (scrollHeight - viewportHeight), 0, 1);
}

export function formatProgress(value) {
  const safeValue = Number.isFinite(value) ? clamp(value, 0, 1) : 0;
  return `${Math.round(safeValue * 100)}%`;
}
