import type { rng } from './math';

/**
 * Blue-noise placement: scale a density map to `n` points and error-diffuse it.
 * Points land on real pixels, evenly spaced, without clumps or a visible grid.
 */
export function ditherPoints(density: Float32Array, w: number, h: number, n: number, random: ReturnType<typeof rng>) {
  let lo = 0, hi = 1e6;
  for (let k = 0; k < 44; k++) {
    const s = Math.sqrt(Math.max(lo, 1e-9) * hi);
    let sum = 0;
    for (let i = 0; i < density.length; i++) sum += Math.min(1, density[i] * s);
    if (sum > n) hi = s; else lo = s;
  }
  const scale = lo;
  const picks: number[] = [];
  let row = new Float32Array(w + 2), next = new Float32Array(w + 2);
  for (let y = 0; y < h; y++) {
    const dir = y & 1 ? -1 : 1;
    for (let k = 0; k < w; k++) {
      const x = dir > 0 ? k : w - 1 - k;
      const d = Math.min(1, density[y * w + x] * scale);
      if (d <= 0) continue;
      const v = d + row[x + 1];
      const on = v > 0.5 + (random() - 0.5) * 0.3 ? 1 : 0;
      if (on) picks.push(y * w + x);
      const e = v - on;
      row[x + 1 + dir] += (e * 7) / 16;
      next[x + 1 - dir] += (e * 3) / 16;
      next[x + 1] += (e * 5) / 16;
      next[x + 1 + dir] += e / 16;
    }
    [row, next] = [next, row];
    next.fill(0);
  }
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }
  const m = picks.length;
  const index = new Uint32Array(n), spacing = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    index[i] = picks[i % m];
    spacing[i] = 1 / Math.sqrt(Math.min(1, density[index[i]] * scale));
  }
  return { index, spacing };
}
