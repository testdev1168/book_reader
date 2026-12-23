export function createCanvas(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

export function releaseCanvas(canvas) {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

export function copyCanvas(source) {
  const out = createCanvas(source.width, source.height);
  out.getContext('2d').drawImage(source, 0, 0);
  return out;
}

export function cropCanvas(source, sx, sy, sw, sh) {
  const out = createCanvas(sw, sh);
  out.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, Math.round(sw), Math.round(sh));
  return out;
}

function brightnessAt(data, index) {
  return (data[index] * 77 + data[index + 1] * 150 + data[index + 2] * 29) >> 8;
}

export function findContentBounds(canvas, threshold) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const { data } = ctx.getImageData(0, 0, width, height);

  const rowHasContent = (y) => {
    const offset = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (brightnessAt(data, offset + x * 4) < threshold) return true;
    }
    return false;
  };

  const colHasContent = (x) => {
    for (let y = 0; y < height; y++) {
      if (brightnessAt(data, (y * width + x) * 4) < threshold) return true;
    }
    return false;
  };

  let top = 0;
  while (top < height && !rowHasContent(top)) top++;
  if (top >= height) return null;

  let bottom = height - 1;
  while (bottom > top && !rowHasContent(bottom)) bottom--;

  let left = 0;
  while (left < width && !colHasContent(left)) left++;

  let right = width - 1;
  while (right > left && !colHasContent(right)) right--;

  return { left, top, right, bottom };
}

export function autoTrimCanvas(source, threshold, padding) {
  const bounds = findContentBounds(source, threshold);
  if (!bounds) return copyCanvas(source);

  const left = Math.max(0, bounds.left - padding);
  const top = Math.max(0, bounds.top - padding);
  const right = Math.min(source.width - 1, bounds.right + padding);
  const bottom = Math.min(source.height - 1, bounds.bottom + padding);

  return cropCanvas(source, left, top, right - left + 1, bottom - top + 1);
}

export function splitCanvas(source, splitRatio) {
  const w = source.width;
  const h = source.height;
  const splitX = Math.min(w - 1, Math.max(1, Math.round(w * splitRatio)));
  return [
    cropCanvas(source, 0, 0, splitX, h),
    cropCanvas(source, splitX, 0, w - splitX, h),
  ];
}

function clamp(value) {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

export function enhanceCanvas(canvas, { grayscale, contrast, sharpness }) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  const factor = contrast / 100;

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];
    if (grayscale) {
      const gray = (r * 77 + g * 150 + b * 29) >> 8;
      r = gray;
      g = gray;
      b = gray;
    }
    if (factor !== 1) {
      r = clamp((r - 128) * factor + 128);
      g = clamp((g - 128) * factor + 128);
      b = clamp((b - 128) * factor + 128);
    }
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
  }
  ctx.putImageData(imageData, 0, 0);

  if (sharpness > 0) {
    applySharpen(canvas, sharpness / 100);
  }
  return canvas;
}

function applySharpen(canvas, amount) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const src = ctx.getImageData(0, 0, width, height);
  const dst = ctx.createImageData(width, height);
  const s = src.data;
  const d = dst.data;
  const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        d[idx] = s[idx];
        d[idx + 1] = s[idx + 1];
        d[idx + 2] = s[idx + 2];
        d[idx + 3] = s[idx + 3];
        continue;
      }
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let ky = -1; ky <= 1; ky++) {
          for (let kx = -1; kx <= 1; kx++) {
            sum += s[((y + ky) * width + (x + kx)) * 4 + c] * kernel[(ky + 1) * 3 + (kx + 1)];
          }
        }
        d[idx + c] = clamp(s[idx + c] * (1 - amount) + sum * amount);
      }
      d[idx + 3] = s[idx + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

export function resizeToWidth(source, targetWidth) {
  if (!targetWidth || source.width <= targetWidth) return copyCanvas(source);
  const scale = targetWidth / source.width;
  const out = createCanvas(targetWidth, source.height * scale);
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, out.width, out.height);
  return out;
}

export function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('이미지 인코딩에 실패했습니다.'))),
      type,
      quality
    );
  });
}
