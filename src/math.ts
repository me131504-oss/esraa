export type V3 = [number, number, number];

export const TAU = Math.PI * 2;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const smoother = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * t * (t * (t * 6 - 15) + 10);
};
export const mix3 = (a: V3, b: V3, t: number): V3 => [
  lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t),
];
export const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];

/** Small deterministic generator, so every visit shows the same artwork. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rigid frame: local +Y maps to `axis`; `roll` spins around it. */
export function frame(origin: V3, axis: V3, roll: number, scale: number) {
  const y = norm(axis);
  const ref: V3 = Math.abs(y[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0];
  const x0 = norm(cross(ref, y));
  const z0 = cross(x0, y);
  const c = Math.cos(roll), s = Math.sin(roll);
  const x: V3 = [x0[0] * c + z0[0] * s, x0[1] * c + z0[1] * s, x0[2] * c + z0[2] * s];
  const z = cross(x, y);
  return (p: V3): V3 => [
    origin[0] + scale * (x[0] * p[0] + y[0] * p[1] + z[0] * p[2]),
    origin[1] + scale * (x[1] * p[0] + y[1] * p[1] + z[1] * p[2]),
    origin[2] + scale * (x[2] * p[0] + y[2] * p[1] + z[2] * p[2]),
  ];
}
