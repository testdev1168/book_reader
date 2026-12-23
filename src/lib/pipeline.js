import { renderPage } from './pdf';
import {
  autoTrimCanvas,
  copyCanvas,
  enhanceCanvas,
  releaseCanvas,
  resizeToWidth,
  splitCanvas,
} from './image';

const MAX_CANVAS_PIXELS = 16_000_000;
const MAX_CANVAS_DIM = 8192;
const TRIM_BUFFER = 1.15;

function computeRenderWidth(baseWidth, baseHeight, settings, mode) {
  const splitFactor = settings.splitMode === 'two' ? 2 : 1;
  let desired;

  if (mode === 'preview') {
    desired = 1200 * splitFactor;
  } else if (settings.outputWidth === 'original') {
    desired = baseWidth * 3;
  } else {
    desired = parseInt(settings.outputWidth, 10) * splitFactor * TRIM_BUFFER;
  }

  const aspect = baseHeight / baseWidth;
  const maxWidthByPixels = Math.sqrt(MAX_CANVAS_PIXELS / aspect);
  return Math.max(1, Math.min(desired, maxWidthByPixels, MAX_CANVAS_DIM));
}

function targetOutputWidth(settings, mode) {
  if (mode === 'preview' || settings.outputWidth === 'original') return null;
  return parseInt(settings.outputWidth, 10);
}

export async function processPage(doc, pageNum, settings, mode, baseSize) {
  const size = baseSize || { width: 0, height: 0 };
  let base = size;
  if (!base.width) {
    const page = await doc.getPage(pageNum);
    const viewport = page.getViewport({ scale: 1 });
    base = { width: viewport.width, height: viewport.height };
    page.cleanup();
  }

  const renderWidth = computeRenderWidth(base.width, base.height, settings, mode);
  const rendered = await renderPage(doc, pageNum, renderWidth);

  const beforeCanvas = mode === 'preview' ? copyCanvas(rendered) : null;

  let current = rendered;
  if (settings.trimEnabled) {
    const trimmed = autoTrimCanvas(current, settings.threshold, settings.padding);
    releaseCanvas(current);
    current = trimmed;
  }

  let parts = [current];
  if (settings.splitMode === 'two') {
    parts = splitCanvas(current, settings.splitPosition / 100);
    releaseCanvas(current);
  }

  const targetWidth = targetOutputWidth(settings, mode);
  const results = [];
  for (const part of parts) {
    let canvas = part;
    if (settings.grayscale || settings.contrast !== 100 || settings.sharpness > 0) {
      enhanceCanvas(canvas, settings);
    }
    if (targetWidth && canvas.width > targetWidth) {
      const resized = resizeToWidth(canvas, targetWidth);
      releaseCanvas(canvas);
      canvas = resized;
    }
    results.push(canvas);
  }

  return { beforeCanvas, afterCanvases: results, renderWidth };
}
