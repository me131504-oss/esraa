import { clamp } from './math';

/** Key times and values joined by monotone-ish cubic Hermite curves. */
export function track(keys: number[][], t: number): number[] {
  const n = keys.length;
  if (t <= keys[0][0]) return keys[0].slice(1);
  if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0;
  while (t > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1], p = keys[Math.max(0, i - 1)], q = keys[Math.min(n - 1, i + 2)];
  const h = b[0] - a[0], u = clamp((t - a[0]) / h);
  const u2 = u * u, u3 = u2 * u;
  return a.slice(1).map((va, k) => {
    const vb = b[k + 1], d = (vb - va) / h;
    const slope = (l: number[], m: number[], r: number[]) => {
      if (l === m || m === r) return 0;
      const s0 = (m[k + 1] - l[k + 1]) / (m[0] - l[0]), s1 = (r[k + 1] - m[k + 1]) / (r[0] - m[0]);
      return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1); // no overshoot
    };
    const ma = slope(p, a, b), mb = slope(a, b, q);
    return d === 0 ? va : (2 * u3 - 3 * u2 + 1) * va + (u3 - 2 * u2 + u) * h * ma + (-2 * u3 + 3 * u2) * vb + (u3 - u2) * h * mb;
  });
}

/** time, distance, azimuth, elevation, target y, target z, how much phones pull back */
export const CAMERA = [
  [0, 6.6, -1.35, 0.62, 0.95, 0.2, 0.2],
  [2.6, 4.3, -0.75, 0.86, 1.2, 0.25, 0.6],
  [5, 3.35, 0.05, 0.98, 1.25, 0.25, 0.85],
  [7.4, 6.6, 0.62, 0.66, 0.45, 0.1, 1],
  [10.4, 8.7, 0.2, 0.44, -0.28, 0, 1],
  [13.6, 7.9, -0.34, 0.42, -0.24, 0, 1],
  [16.4, 9.6, -0.1, 0.16, 0, 0, 0.4],
  [18.8, 10, 0, 0, 0, 0, 0],
  [46, 10, 0, 0, 0, 0, 0],
  [48, 6.6, -1.35, 0.62, 0.95, 0.2, 0.2],
];
