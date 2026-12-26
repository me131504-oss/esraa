import { rng } from './math';
import { ditherPoints } from './sampling';

const EM = 150;

/** Shape a line of Arabic with the browser's own text engine, then sample it. */
export function sampleLine(text: string, font: string, weight: number, n: number, seed: number) {
  const cv = document.createElement('canvas');
  let ctx = cv.getContext('2d', { willReadFrequently: true })!;
  const css = `${weight} ${EM}px "${font}"`;
  ctx.font = css;
  const width = ctx.measureText(text).width;
  cv.width = Math.ceil(width + EM);
  cv.height = Math.ceil(EM * 2.6);
  ctx = cv.getContext('2d', { willReadFrequently: true })!;
  ctx.font = css;
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff';
  const ox = cv.width / 2, oy = EM * 1.6;
  ctx.fillText(text, ox, oy);
  const px = ctx.getImageData(0, 0, cv.width, cv.height).data;
  const density = new Float32Array(cv.width * cv.height);
  for (let i = 0; i < density.length; i++) density[i] = px[i * 4 + 3] > 110 ? 1 : 0;
  const { index, spacing } = ditherPoints(density, cv.width, cv.height, n, rng(seed));
  const jitter = rng(seed + 100); // breaks up any regular dither pattern
  const data = new Float32Array(n * 4);
  for (let k = 0; k < n; k++) {
    const j = spacing[k] * 0.9;
    const x = (index[k] % cv.width) + 0.5 + (jitter() - 0.5) * j, y = Math.floor(index[k] / cv.width) + 0.5 + (jitter() - 0.5) * j;
    data[k * 4] = (x - ox) / EM;
    data[k * 4 + 1] = (oy - y) / EM;
    data[k * 4 + 2] = spacing[k] / EM;
    data[k * 4 + 3] = Math.min(1, Math.max(0, 0.5 - (x - ox) / width));
  }
  return { data, width: width / EM };
}

/** 6x6 atlas with the letters and digits that float through open space. */
export function glyphAtlas() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 384;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 384, 384);
  ctx.fillStyle = '#fff';
  ctx.font = '600 44px ui-monospace, Menlo, Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [...'ESRA0123456789BCDFGHIJKLMNOPQTUVWXYZ'].forEach((c, i) => ctx.fillText(c, (i % 6) * 64 + 32, Math.floor(i / 6) * 64 + 34));
  return cv;
}
