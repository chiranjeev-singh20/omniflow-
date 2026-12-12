/**
 * In-App Computer Vision (CV) pipeline for live document detection and
 * OCR-ready image preprocessing. All pixel buffers stay in temporary RAM.
 */

function toGrayscale(rgba, width, height) {
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, p = 0; i < gray.length; i++, p += 4) {
    gray[i] = (rgba[p] * 77 + rgba[p + 1] * 150 + rgba[p + 2] * 29) >> 8;
  }
  return gray;
}

function computeImageQuality(gray, width, height) {
  let sum = 0;
  for (let i = 0; i < gray.length; i++) sum += gray[i];
  const brightness = sum / gray.length;

  let lapSum = 0;
  let lapSqSum = 0;
  let count = 0;
  for (let y = 1; y < height - 1; y += 2) {
    const row = y * width;
    for (let x = 1; x < width - 1; x += 2) {
      const idx = row + x;
      const lap =
        gray[idx - width] +
        gray[idx + width] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      count++;
    }
  }
  const meanLap = count ? lapSum / count : 0;
  const sharpness = count ? Math.max(0, lapSqSum / count - meanLap * meanLap) : 0;

  return { brightness, sharpness };
}

function detectDocumentBounds(gray, width, height) {
  const colEnergy = new Float32Array(width);
  const rowEnergy = new Float32Array(height);

  for (let y = 2; y < height - 2; y++) {
    const r0 = (y - 1) * width;
    const r1 = y * width;
    const r2 = (y + 1) * width;
    for (let x = 2; x < width - 2; x++) {
      const gx =
        -gray[r0 + x - 1] + gray[r0 + x + 1] -
        2 * gray[r1 + x - 1] + 2 * gray[r1 + x + 1] -
        gray[r2 + x - 1] + gray[r2 + x + 1];
      const gy =
        -gray[r0 + x - 1] - 2 * gray[r0 + x] - gray[r0 + x + 1] +
        gray[r2 + x - 1] + 2 * gray[r2 + x] + gray[r2 + x + 1];
      const mag = Math.abs(gx) + Math.abs(gy);
      if (mag > 90) {
        colEnergy[x] += mag;
        rowEnergy[y] += mag;
      }
    }
  }

  const findSpan = (arr, len) => {
    let maxVal = 0;
    for (let i = 0; i < len; i++) if (arr[i] > maxVal) maxVal = arr[i];
    if (maxVal === 0) return { start: 0, end: len - 1, coverage: 0 };

    const thresh = maxVal * 0.14;
    let start = 0;
    let end = len - 1;
    while (start < len - 1 && arr[start] < thresh) start++;
    while (end > start && arr[end] < thresh) end--;

    return {
      start: Math.max(0, start - Math.round(len * 0.02)),
      end: Math.min(len - 1, end + Math.round(len * 0.02)),
      coverage: (end - start) / len,
    };
  };

  const xSpan = findSpan(colEnergy, width);
  const ySpan = findSpan(rowEnergy, height);
  const areaRatio = xSpan.coverage * ySpan.coverage;
  const detected = areaRatio >= 0.18 && xSpan.coverage >= 0.35 && ySpan.coverage >= 0.3;

  return {
    detected,
    bounds: {
      x: xSpan.start / width,
      y: ySpan.start / height,
      w: Math.max(0.1, (xSpan.end - xSpan.start) / width),
      h: Math.max(0.1, (ySpan.end - ySpan.start) / height),
    },
    areaRatio,
  };
}

/**
 * Lightweight real-time CV frame analyzer for the live camera viewfinder.
 */
export function analyzeLiveFrame(videoEl, scratchCanvas) {
  if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
    return null;
  }

  const targetW = 320;
  const targetH = Math.max(180, Math.round((videoEl.videoHeight / videoEl.videoWidth) * targetW));
  if (scratchCanvas.width !== targetW || scratchCanvas.height !== targetH) {
    scratchCanvas.width = targetW;
    scratchCanvas.height = targetH;
  }

  const ctx = scratchCanvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(videoEl, 0, 0, targetW, targetH);
  const { data } = ctx.getImageData(0, 0, targetW, targetH);
  const gray = toGrayscale(data, targetW, targetH);
  const { brightness, sharpness } = computeImageQuality(gray, targetW, targetH);
  const { detected, bounds, areaRatio } = detectDocumentBounds(gray, targetW, targetH);

  let statusText = 'Align document inside frame';
  let readyToCapture = false;

  if (brightness < 48) {
    statusText = 'Too dark — move to brighter light';
  } else if (brightness > 235) {
    statusText = 'Too bright / glare — tilt document slightly';
  } else if (!detected) {
    statusText = 'Searching for document edges...';
  } else if (sharpness < 45) {
    statusText = 'Hold steady — focusing document...';
  } else {
    statusText = 'Document locked & sharp — ready to scan';
    readyToCapture = true;
  }

  return {
    detected,
    bounds,
    areaRatio,
    brightness: Math.round(brightness),
    sharpness: Math.round(sharpness),
    readyToCapture,
    statusText,
  };
}

function contrastStretch(gray) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < gray.length; i++) hist[gray[i]]++;

  const total = gray.length;
  const lowCut = total * 0.02;
  const highCut = total * 0.98;

  let acc = 0;
  let minVal = 0;
  let maxVal = 255;

  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= lowCut) {
      minVal = i;
      break;
    }
  }
  acc = 0;
  for (let i = 255; i >= 0; i--) {
    acc += hist[i];
    if (acc >= total - highCut) {
      maxVal = i;
      break;
    }
  }

  const range = Math.max(1, maxVal - minVal);
  const out = new Uint8ClampedArray(gray.length);
  for (let i = 0; i < gray.length; i++) {
    const scaled = ((gray[i] - minVal) * 255) / range;
    out[i] = scaled < 0 ? 0 : scaled > 255 ? 255 : scaled;
  }
  return out;
}

function sharpenGray(gray, width, height) {
  const out = new Uint8ClampedArray(gray.length);
  out.set(gray);
  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const i = row + x;
      const val =
        5 * gray[i] -
        gray[i - 1] -
        gray[i + 1] -
        gray[i - width] -
        gray[i + width];
      out[i] = val < 0 ? 0 : val > 255 ? 255 : val;
    }
  }
  return out;
}

function adaptiveThreshold(gray, width, height) {
  const integral = new Float64Array(width * height);
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    const rowOffset = y * width;
    for (let x = 0; x < width; x++) {
      rowSum += gray[rowOffset + x];
      integral[rowOffset + x] = (y > 0 ? integral[rowOffset - width + x] : 0) + rowSum;
    }
  }

  const out = new Uint8ClampedArray(gray.length);
  const s = Math.max(15, Math.round(Math.min(width, height) / 24));
  const half = s >> 1;
  const t = 0.11;

  for (let y = 0; y < height; y++) {
    const y1 = Math.max(0, y - half);
    const y2 = Math.min(height - 1, y + half);
    const rowOffset = y * width;

    for (let x = 0; x < width; x++) {
      const x1 = Math.max(0, x - half);
      const x2 = Math.min(width - 1, x + half);
      const count = (x2 - x1 + 1) * (y2 - y1 + 1);

      const sum =
        integral[y2 * width + x2] -
        (y1 > 0 ? integral[(y1 - 1) * width + x2] : 0) -
        (x1 > 0 ? integral[y2 * width + (x1 - 1)] : 0) +
        (y1 > 0 && x1 > 0 ? integral[(y1 - 1) * width + (x1 - 1)] : 0);

      const val = gray[rowOffset + x];
      out[rowOffset + x] = val * count < sum * (1 - t) ? 18 : 250;
    }
  }
  return out;
}

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToObjectUrl(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => {
        resolve(blob ? URL.createObjectURL(blob) : '');
      },
      'image/jpeg',
      0.85
    );
  });
}

/**
 * Full CV preprocessing pipeline:
 * 1) Decode & optionally rotate (0/90/180/270) into RAM canvas at OCR-optimal scale
 * 2) Auto-detect & crop document boundary if background margin is significant
 * 3) Apply selected filterMode: 'adaptive' | 'contrast' | 'raw'
 * 4) Return processed canvas + temporary preview URL + cleanup() to wipe RAM
 */
export async function preprocessForOcr(
  source,
  { autoCrop = true, rotation = 0, filterMode = 'adaptive' } = {}
) {
  const start = performance.now();
  let drawable = source;
  let srcW = 0;
  let srcH = 0;

  if (source instanceof Blob || source instanceof File) {
    drawable = await loadImageFromFile(source);
    srcW = drawable.naturalWidth;
    srcH = drawable.naturalHeight;
  } else if (source instanceof HTMLVideoElement) {
    srcW = source.videoWidth;
    srcH = source.videoHeight;
  } else {
    srcW = source.naturalWidth || source.width;
    srcH = source.naturalHeight || source.height;
  }

  if (!srcW || !srcH) {
    throw new Error('Empty or unreadable image frame.');
  }

  const normRot = ((rotation % 360) + 360) % 360;
  const swapAxes = normRot === 90 || normRot === 270;
  const rotW = swapAxes ? srcH : srcW;
  const rotH = swapAxes ? srcW : srcH;

  const maxDim = 1800;
  const minDim = 1100;
  let scale = 1;
  const longest = Math.max(rotW, rotH);
  if (longest > maxDim) scale = maxDim / longest;
  else if (longest < minDim) scale = Math.min(2.2, minDim / longest);

  const workW = Math.round(rotW * scale);
  const workH = Math.round(rotH * scale);

  const rawCanvas = document.createElement('canvas');
  rawCanvas.width = workW;
  rawCanvas.height = workH;
  const rawCtx = rawCanvas.getContext('2d', { willReadFrequently: true });

  rawCtx.save();
  rawCtx.translate(workW / 2, workH / 2);
  rawCtx.rotate((normRot * Math.PI) / 180);
  const drawW = Math.round(srcW * scale);
  const drawH = Math.round(srcH * scale);
  rawCtx.drawImage(drawable, -drawW / 2, -drawH / 2, drawW, drawH);
  rawCtx.restore();

  let cropX = 0;
  let cropY = 0;
  let cropW = workW;
  let cropH = workH;
  let cropped = false;

  if (autoCrop) {
    const rawData = rawCtx.getImageData(0, 0, workW, workH);
    const rawGray = toGrayscale(rawData.data, workW, workH);
    const detection = detectDocumentBounds(rawGray, workW, workH);
    if (detection.detected && detection.areaRatio < 0.86) {
      const pad = 0.03;
      const nx = Math.max(0, detection.bounds.x - pad);
      const ny = Math.max(0, detection.bounds.y - pad);
      const nw = Math.min(1 - nx, detection.bounds.w + pad * 2);
      const nh = Math.min(1 - ny, detection.bounds.h + pad * 2);
      cropX = Math.round(nx * workW);
      cropY = Math.round(ny * workH);
      cropW = Math.max(100, Math.round(nw * workW));
      cropH = Math.max(100, Math.round(nh * workH));
      cropped = true;
    }
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = cropW;
  outCanvas.height = cropH;
  const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
  outCtx.drawImage(rawCanvas, cropX, cropY, cropW, cropH, 0, 0, cropW, cropH);

  rawCanvas.width = 0;
  rawCanvas.height = 0;

  const imgData = outCtx.getImageData(0, 0, cropW, cropH);
  const gray = toGrayscale(imgData.data, cropW, cropH);
  const quality = computeImageQuality(gray, cropW, cropH);

  if (filterMode !== 'raw') {
    let stretched = contrastStretch(gray);
    if (quality.sharpness < 80) {
      stretched = sharpenGray(stretched, cropW, cropH);
    }

    const pixels = imgData.data;
    if (filterMode === 'contrast') {
      for (let i = 0, p = 0; i < stretched.length; i++, p += 4) {
        const v = stretched[i];
        pixels[p] = v;
        pixels[p + 1] = v;
        pixels[p + 2] = v;
        pixels[p + 3] = 255;
      }
    } else {
      const binarized = adaptiveThreshold(stretched, cropW, cropH);
      for (let i = 0, p = 0; i < binarized.length; i++, p += 4) {
        const v = Math.round(binarized[i] * 0.78 + stretched[i] * 0.22);
        pixels[p] = v;
        pixels[p + 1] = v;
        pixels[p + 2] = v;
        pixels[p + 3] = 255;
      }
    }
    outCtx.putImageData(imgData, 0, 0);
  }

  const previewUrl = await canvasToObjectUrl(outCanvas);
  const processingMs = Math.round(performance.now() - start);

  const cleanup = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    outCanvas.width = 0;
    outCanvas.height = 0;
  };

  return {
    processedCanvas: outCanvas,
    previewUrl,
    metrics: {
      width: cropW,
      height: cropH,
      brightness: Math.round(quality.brightness),
      sharpness: Math.round(quality.sharpness),
      cropped,
      rotation: normRot,
      filterMode,
      processingMs,
    },
    cleanup,
  };
}
