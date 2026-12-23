export function clamp(value, minimum, maximum) {
  return Math.min(Math.max(value, minimum), maximum);
}

export function isPdfFile(fileName) {
  return /\.pdf$/i.test(fileName);
}

export function isSupportedBookFile(fileName) {
  return /\.(txt|md|markdown|pdf)$/i.test(fileName);
}

export function deriveTitle(fileName) {
  const baseName = String(fileName).split(/[\\/]/).pop() || '';
  const title = baseName.replace(/\.(txt|md|markdown|pdf)$/i, '').trim();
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

export function calculateImportProgress(completedFiles, totalFiles, fileProgress = 0) {
  if (!Number.isInteger(completedFiles) || !Number.isInteger(totalFiles) || totalFiles < 1) {
    return 0;
  }
  const completed = clamp(completedFiles, 0, totalFiles);
  const current = Number.isFinite(fileProgress) ? clamp(fileProgress, 0, 1) : 0;
  return clamp((completed + current) / totalFiles, 0, 1);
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
