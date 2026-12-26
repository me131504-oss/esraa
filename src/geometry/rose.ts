import { clamp, frame, lerp, mix3, rng, smooth, type V3 } from '../math';
import { scatterPatch, type Cloud } from './surface';

export interface RosePalette { deep: V3; mid: V3; rim: V3 }

export interface RoseSpec {
  center: V3;
  axis: V3;
  scale: number;
  roll: number;
  seed: number;
  petals: number;
  palette: RosePalette;
}

const NU = 26, NV = 30;

/**
 * Parametric rose. Every petal is its own curved sheet: the profile is
 * integrated from a changing slope (cup -> upright -> rolled-back lip), wrapped
 * around the axis at the golden angle, then ruffled and given a rounded rim.
 */
export function scatterRose(out: Cloud, r: RoseSpec, group: number, pointsPerUnit: number) {
  const random = rng(r.seed);
  const place = frame(r.center, r.axis, r.roll, r.scale);
  const n = r.petals;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1); // 0 = heart of the rose, 1 = outermost petal
    const len = lerp(0.56, 1.06, Math.pow(t, 0.75)) * lerp(0.94, 1.06, random());
    const half = lerp(2.1, 0.72, Math.pow(t, 0.5));
    const az = i * 2.39996 + (random() - 0.5) * 0.35;
    const base = lerp(0.3, 1.42, Math.pow(t, 0.7));
    const mid = lerp(-0.1, 0.98, Math.pow(t, 1.35)) + (random() - 0.5) * 0.08;
    const curl = lerp(0.25, 1.75, Math.pow(t, 0.8)) * lerp(0.75, 1.25, random());
    const phase = random() * 6.28, ruffle = lerp(0.004, 0.03, t), skew = (random() - 0.5) * 0.12;
    const tint = random();

    const grid = new Float32Array((NU + 1) * (NV + 1) * 3);
    for (let a = 0; a <= NU; a++) {
      const u = (a / NU) * 2 - 1, au = Math.abs(u);
      // rounded outline with a faint point in the middle, like a real petal
      const reach = 1 - 0.34 * Math.pow(au, 2.8) + 0.035 * Math.exp(-u * u * 30);
      let rad = 0.035 + 0.05 * t, y = 0, prev = 0;
      for (let b = 0; b <= NV; b++) {
        const v = (b / NV) * reach, ds = (v - prev) * len;
        prev = v;
        const slope = lerp(base, mid, smooth(0, 0.5, v))
          + curl * Math.pow(smooth(0.6, 1.02, v), 1.5) * (0.62 + 0.75 * au * au);
        rad += Math.sin(slope) * ds;
        y += Math.cos(slope) * ds;
        const width = lerp(0.42, 1, smooth(0, 0.55, v));
        const ang = az + (u * half + skew * v) * width;
        const v4 = v * v * v * v;
        const wave = Math.sin(u * 5.5 + phase) + 0.5 * Math.sin(u * 11 - phase * 2);
        const rr = Math.max(0.004, rad * (1 + 0.1 * u) + ruffle * wave * v4 - 0.05 * t * au * au * v);
        const p: V3 = [Math.sin(ang) * rr, y + ruffle * 0.9 * wave * v4 - 0.1 * t, Math.cos(ang) * rr];
        grid.set(place(p), (b * (NU + 1) + a) * 3);
      }
    }
    const { deep, mid: body, rim } = r.palette;
    scatterPatch(out, {
      at: () => [0, 0, 0], grid, nu: NU, nv: NV, group,
      color: (uu, v) => {
        const u = uu * 2 - 1;
        let c = mix3(deep, body, clamp(smooth(0.15, 0.95, v) * (0.8 + 0.3 * t)));
        const edge = Math.max(Math.pow(smooth(0.8, 1, v), 2), Math.pow(smooth(0.86, 1, Math.abs(u)), 2) * v);
        c = mix3(c, rim, edge * lerp(0.6, 0.95, tint) + 0.05 * smooth(0.4, 0.9, v));
        const vein = 1 + 0.1 * Math.sin(u * 42 + Math.sin(v * 7 + phase) * 1.4) * v * (1 - edge);
        return [c[0] * vein, c[1] * vein, c[2] * vein];
      },
      // finer particles along petal lips, where the eye reads the shape
      importance: (_u, v) => 0.75 + 1.1 * smooth(0.66, 1, v),
    }, pointsPerUnit, random);
  }
}
