import { clamp, frame, lerp, mix3, norm, rng, smooth, TAU, type V3 } from '../math';
import { bakeOcclusion, Cloud, scatterPatch } from './surface';
import { scatterRose, type RosePalette, type RoseSpec } from './rose';

export const LIGHT: V3 = norm([-0.45, 0.85, 0.6]);
export const ROSES = 13;
/** group ids after the roses (0..12) */
export const G = { leaf: 13, stem: 14, wrap: 15, ribbon: 16, breath: 17, heroLeaf: 18 } as const;

const crimson: RosePalette = { deep: [0.09, 0.001, 0.008], mid: [0.4, 0.002, 0.018], rim: [0.7, 0.022, 0.055] };
const pink: RosePalette = { deep: [0.2, 0.004, 0.045], mid: [0.7, 0.03, 0.15], rim: [0.98, 0.28, 0.42] };
const blush: RosePalette = { deep: [0.32, 0.02, 0.07], mid: [0.88, 0.2, 0.32], rim: [1.0, 0.6, 0.64] };

const DOME: V3 = [0, 0.15, 0];

/** Direction on the bouquet dome, tipped slightly toward the viewer. */
function domeDir(polar: number, az: number): V3 {
  const x = Math.sin(polar) * Math.sin(az), y = Math.cos(polar), z = Math.sin(polar) * Math.cos(az);
  const k = 0.3;
  return norm([x, y * Math.cos(k) - z * Math.sin(k), y * Math.sin(k) + z * Math.cos(k)]);
}
const along = (o: V3, d: V3, r: number): V3 => [o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r];

export function roseSpecs(): RoseSpec[] {
  const list: RoseSpec[] = [];
  const add = (polar: number, az: number, rad: number, scale: number, palette: RosePalette, petals: number) => {
    const axis = domeDir(polar, az);
    list.push({ center: along(DOME, axis, rad), axis, scale, roll: list.length * 1.7, seed: 40 + list.length * 13, petals, palette });
  };
  add(0, 0, 0.98, 0.74, crimson, 46);
  const inner = [pink, crimson, blush, crimson, pink];
  for (let i = 0; i < 5; i++) add(0.8, (i / 5) * TAU + 0.63, 0.96, 0.68, inner[i], 38);
  const outer = [crimson, blush, crimson, pink, crimson, pink, crimson];
  for (let i = 0; i < 7; i++) add(1.42, (i / 7) * TAU + 0.02, 1.0, 0.64, outer[i], 34);
  return list;
}

function leaf(out: Cloud, origin: V3, dir: V3, length: number, droop: number, group: number, ppu: number, seed: number) {
  const random = rng(seed);
  const put = frame(origin, dir, random() * 0.8 - 0.4, length);
  const tone = random();
  const dark: V3 = [0.003, lerp(0.03, 0.05, tone), 0.014], bright: V3 = [0.03, lerp(0.15, 0.22, tone), 0.065];
  scatterPatch(out, {
    nu: 16, nv: 66, group,
    at: (uu, v) => {
      const u = uu * 2 - 1;
      const serr = 1 + 0.055 * (1 - ((v * 15) % 1)) * smooth(0.05, 0.2, v);
      const w = 0.3 * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v, 0.001, 0.999), 0.78)), 0.85) * serr;
      const fold = Math.abs(u) * w * 0.55 + 0.022 * Math.sin(v * 22 - Math.abs(u) * 4) * Math.abs(u);
      return put([u * w, v - droop * 0.25 * v * v, fold - droop * v * v * 0.55]);
    },
    color: (uu, v) => {
      const u = Math.abs(uu * 2 - 1);
      const rib = Math.exp(-u * u * 160);
      const vein = Math.pow(0.5 + 0.5 * Math.cos((v * 9 - u * 1.7) * TAU), 14) * (1 - u) * 0.7;
      return mix3(dark, bright, clamp(0.28 + 0.3 * u + 0.55 * rib + 0.5 * vein));
    },
  }, ppu, random);
}

function tube(out: Cloud, a: V3, b: V3, r: number, color: V3, group: number, ppu: number, seed: number) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const put = frame(a, [b[0] - a[0], b[1] - a[1], b[2] - a[2]], 0, 1);
  scatterPatch(out, {
    nu: 10, nv: 6, group,
    at: (u, v) => put([Math.cos(-u * TAU) * r, v * len, Math.sin(-u * TAU) * r]),
    color: () => color,
  }, ppu, rng(seed));
}

function wrapping(out: Cloud, ppu: number) {
  const sheet = (inset: number, lift: number, pleats: number, phase: number, base: V3, edge: V3, seed: number) => {
    const top = (th: number) => {
      const front = Math.cos(th);
      return 0.12 + lift - (0.42 + lift * 3.4) * smooth(-0.2, 1, front) + 0.3 * smooth(0.2, 1, -front)
        + 0.16 * Math.abs(Math.sin(th * 3.5 + phase));
    };
    scatterPatch(out, {
      nu: 150, nv: 34, group: G.wrap,
      at: (u, v) => {
        const th = u * TAU;
        const y = lerp(-1.5, top(th), v);
        const open = Math.pow(v, 0.82);
        const wv = Math.sin(th * pleats + phase + v * 0.8);
        const pleat = Math.sign(wv) * Math.pow(Math.abs(wv), 0.6);
        const r = (lerp(0.27, 1.42, open) + 0.06 * pleat * (0.3 + v) + 0.1 * smooth(0.82, 1, v)) - inset * v;
        return [Math.sin(th) * r, y, Math.cos(th) * r * 0.96 + 0.05];
      },
      color: (u, v) => {
        const crease = 0.7 + 0.3 * Math.sin(u * TAU * pleats + phase + v * 0.8);
        const c = mix3(base, edge, smooth(0.955, 0.985, v));
        return [c[0] * crease, c[1] * crease, c[2] * crease];
      },
      importance: (_u, v) => 0.7 + 1.6 * smooth(0.93, 0.97, v),
    }, ppu, rng(seed));
  };
  sheet(0, 0, 13, 0, [0.36, 0.13, 0.16], [0.72, 0.4, 0.4], 71);
  sheet(0.13, 0.2, 9, 1.3, [0.5, 0.3, 0.32], [0.75, 0.52, 0.52], 72);
  // gathered paper below the ribbon
  scatterPatch(out, {
    nu: 90, nv: 14, group: G.wrap,
    at: (u, v) => {
      const th = u * TAU, r = lerp(0.26, 0.56, v) * (1 + 0.17 * v * Math.sin(th * 11));
      return [Math.sin(th) * r, -1.5 - 0.55 * v - 0.05 * Math.sin(th * 5) * v, Math.cos(th) * r + 0.05];
    },
    color: (u, v) => {
      const k = 0.75 + 0.25 * Math.sin(u * TAU * 11);
      const c = mix3([0.27, 0.1, 0.125], [0.72, 0.42, 0.42], smooth(0.92, 0.98, v));
      return [c[0] * k, c[1] * k, c[2] * k];
    },
  }, ppu, rng(73));
}

function ribbon(out: Cloud, ppu: number) {
  const silver: V3 = [0.6, 0.62, 0.68];
  const strip = (path: (s: number) => V3, across: (s: number) => V3, width: (s: number) => number, seed: number) =>
    scatterPatch(out, {
      nu: 12, nv: 60, group: G.ribbon,
      at: (u, v) => {
        const p = path(v), a = across(v), w = (u - 0.5) * width(v);
        return [p[0] + a[0] * w, p[1] + a[1] * w, p[2] + a[2] * w];
      },
      color: (u) => {
        const hem = smooth(0.36, 0.42, Math.abs(u - 0.5)) * 0.5;
        return [silver[0] + hem * 0.5, silver[1] + hem * 0.5, silver[2] + hem * 0.5];
      },
      importance: () => 2.6,
    }, ppu, rng(seed));

  strip((s) => [Math.sin(s * TAU) * 0.335, -1.5, Math.cos(s * TAU) * 0.335 + 0.05], () => [0, 1, 0], () => 0.2, 81);
  const Z = 0.42;
  for (const sx of [-1, 1]) for (const big of [1, 0.68]) {
    // each loop is a teardrop that leaves and returns to the knot
    strip((s) => {
      const a = s * TAU;
      const reach = 0.36 * big * (1 - Math.cos(a));
      return [sx * reach, -1.5 + (big === 1 ? 0.16 : 0.34) * reach * 1.25 + 0.25 * big * Math.sin(a) * Math.pow(Math.sin(a / 2), 0.8), Z + 0.12 * Math.sin(a / 2) + (1 - big) * 0.3];
    }, () => norm([sx * 0.12, 0.28, 0.95]), (s) => 0.1 + 0.2 * Math.sin(s * Math.PI), 82 + sx + big * 3);
  }
  for (const [sx, len, f] of [[-1, 1.2, 1], [1, 1.35, -1], [0.35, 1.05, 1]] as const) {
    strip((s) => [
      sx * (0.05 + 0.42 * s + 0.07 * Math.sin(s * 7)), -1.52 - len * s,
      Z + 0.02 + 0.1 * Math.sin(s * 8 * f),
    ], (s) => norm([1, 0.3 * sx, 0.6 * Math.cos(s * 8)]), () => 0.17, 90 + sx * 4);
  }
  scatterPatch(out, {
    nu: 16, nv: 12, group: G.ribbon,
    at: (u, v) => {
      const th = -u * TAU, ph = v * Math.PI;
      return [Math.cos(th) * Math.sin(ph) * 0.1, -1.5 + Math.cos(ph) * 0.12, Z + 0.09 + Math.sin(th) * Math.sin(ph) * 0.08];
    },
    color: () => silver,
    importance: () => 2.6,
  }, ppu, rng(99));
}

/** All candidates except the central rose, which is supplied by the hero. */
export function buildBouquet(ppu: number): { cloud: Cloud; specs: RoseSpec[] } {
  const cloud = new Cloud();
  const specs = roseSpecs();
  specs.forEach((s, i) => scatterRose(cloud, s, i, ppu));

  const random = rng(5);
  for (let i = 0; i < 34; i++) {
    const ringA = i < 16;
    const az = (i / (ringA ? 16 : 18)) * TAU + random() * 0.2;
    const polar = ringA ? 1.62 + random() * 0.16 : 1.05 + random() * 0.2;
    const d = domeDir(polar, az);
    const up = domeDir(polar - 0.5 - random() * 0.25, az + (random() - 0.5) * 0.5);
    leaf(cloud, along(DOME, d, ringA ? 1.0 : 0.72), up, lerp(0.78, 1.02, random()), lerp(0.2, 0.7, random()), G.leaf, ppu, 200 + i);
  }
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4, r = 0.17 * Math.sqrt((i + 0.5) / 11);
    const x = Math.sin(a), z = Math.cos(a);
    tube(cloud, [x * r, -1.6, z * r + 0.05], [x * r * 2.6, -2.72 - 0.18 * random(), z * r * 2.6 + 0.05], 0.036, [0.02, 0.17, 0.05], G.stem, ppu, 300 + i);
  }
  wrapping(cloud, ppu);
  ribbon(cloud, ppu);
  // baby's breath: tiny blossoms between the roses
  for (let i = 0; i < 90; i++) {
    const d = domeDir(0.45 + random() * 1.15, random() * TAU);
    const c = along(DOME, d, 1.32 + random() * 0.24), r = 0.022 + random() * 0.018;
    scatterPatch(cloud, {
      nu: 8, nv: 6, group: G.breath,
      at: (u, v) => {
        const th = -u * TAU, ph = v * Math.PI, k = r * (1 + 0.3 * Math.sin(th * 5));
        return [c[0] + Math.cos(th) * Math.sin(ph) * k, c[1] + Math.cos(ph) * k, c[2] + Math.sin(th) * Math.sin(ph) * k];
      },
      color: () => [0.7, 0.5, 0.55],
    }, ppu, rng(400 + i));
  }
  bakeOcclusion(cloud, LIGHT, norm([0, 0.8, 0.6]));
  return { cloud, specs };
}

/** The opening rose: same flower that later sits in the centre of the bouquet. */
export function buildHero(spec: RoseSpec, ppu: number): Cloud {
  const cloud = new Cloud();
  scatterRose(cloud, spec, 0, ppu);
  const { center: c, axis } = spec;
  const foot: V3 = [c[0] - axis[0] * 2.6, c[1] - 2.5, c[2] - 0.75];
  tube(cloud, foot, c, 0.035, [0.02, 0.17, 0.05], G.heroLeaf, ppu, 500);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.4;
    leaf(cloud, along(c, axis, -0.05), norm([Math.sin(a), 0.1, Math.cos(a)]), 0.62, 0.8, G.heroLeaf, ppu, 510 + i);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * 2.3 + 0.7, k = 0.25 + i * 0.16;
    const o: V3 = [lerp(c[0], foot[0], k), lerp(c[1], foot[1], k), lerp(c[2], foot[2], k)];
    leaf(cloud, o, norm([Math.sin(a), 0.42, Math.cos(a)]), 0.95, 0.75, G.heroLeaf, ppu, 520 + i);
  }
  bakeOcclusion(cloud, LIGHT, norm([0, 0.8, 0.6]));
  return cloud;
}
