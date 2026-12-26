import { FACE } from './config';
import { rng, smooth } from './math';
import { ditherPoints } from './sampling';

/**
 * Decide where the portrait particles sit. Colours are NOT computed here: the
 * shader reads each particle's colour straight from the original photograph.
 */
export function samplePortrait(img: HTMLImageElement, n: number) {
  const w = img.naturalWidth, h = img.naturalHeight;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const px = ctx.getImageData(0, 0, w, h).data;

  const inside = new Uint8Array(w * h), lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    inside[i] = px[i * 4 + 3] > 250 ? 1 : 0;
    lum[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255;
  }
  const density = new Float32Array(w * h), edge = new Float32Array(w * h);
  const cx = FACE.x * w, cy = FACE.y * h, rx = FACE.rx * w, ry = FACE.ry * h;
  const RING = 9;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (!inside[i]) continue;
    const gx = lum[i + 1] - lum[i - 1], gy = lum[i + w] - lum[i - w];
    const detail = Math.min(1, Math.hypot(gx, gy) * 7);
    const r = Math.hypot((x - cx) / rx, (y - cy) / ry);
    const face = 1 - smooth(0.95, 1.3, r);
    const head = 1 - smooth(1.4, 2.5, r);
    density[i] = (0.15 + 0.2 * head + 0.62 * face) * (1 + 1.1 * detail);
    let out = 0;
    for (const [dx, dy] of [[RING, 0], [-RING, 0], [0, -RING], [6, -6], [-6, -6]]) {
      const X = x + dx, Y = y + dy;
      if (X < 0 || Y < 0 || X >= w || !inside[Y * w + X]) out++;
    }
    edge[i] = Math.min(1, out / 2);
    if (out) density[i] = Math.max(density[i], 0.42);
  }
  const { index, spacing } = ditherPoints(density, w, h, n, rng(9));
  const data = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const i = index[k];
    data[k * 4] = ((i % w) + 0.5) / w;
    data[k * 4 + 1] = (Math.floor(i / w) + 0.5) / h;
    data[k * 4 + 2] = (spacing[k] * 1.85) / h;
    data[k * 4 + 3] = edge[i];
  }
  return { data, aspect: w / h };
}
