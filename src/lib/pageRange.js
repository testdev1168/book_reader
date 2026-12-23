export function parsePageRange(input, numPages) {
  if (!input.trim()) {
    return Array.from({ length: numPages }, (_, i) => i + 1);
  }
  const pages = new Set();
  for (const part of input.split(',')) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Math.max(1, parseInt(rangeMatch[1], 10));
      const end = Math.min(numPages, parseInt(rangeMatch[2], 10));
      for (let i = start; i <= end; i++) pages.add(i);
    } else {
      const n = parseInt(token, 10);
      if (!Number.isNaN(n) && n >= 1 && n <= numPages) pages.add(n);
    }
  }
  return [...pages].sort((a, b) => a - b);
}
