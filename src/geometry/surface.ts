import { cross, rng, type V3 } from '../math';

/** Growable cloud of candidate points lying on parametric surfaces. */
export class Cloud {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  area: number[] = [];
  group: number[] = [];
  imp: number[] = [];
  ao: number[] = [];
  get count() { return this.area.length; }

  add(p: V3, n: V3, c: V3, area: number, group: number, imp: number) {
    this.pos.push(p[0], p[1], p[2]);
    this.nor.push(n[0], n[1], n[2]);
    this.col.push(c[0], c[1], c[2]);
    this.area.push(area);
    this.group.push(group);
    this.imp.push(imp);
  }
}

export interface Patch {
  /** u and v both run 0..1 */
  at: (u: number, v: number) => V3;
  color: (u: number, v: number) => V3;
  nu: number;
  nv: number;
  group: number;
  importance?: (u: number, v: number) => number;
  /** alternative to `at`: a prebuilt vertex grid */
  grid?: Float32Array;
}

/**
 * Scatter points over a curved patch. The patch is tabulated as a mesh, then
 * points are drawn per cell in proportion to real surface area, so a folded
 * petal gets exactly as many particles per square unit as a flat one.
 */
export function scatterPatch(out: Cloud, patch: Patch, pointsPerUnit: number, random = rng(1)) {
  const { nu, nv } = patch;
  const w = nu + 1;
  const g = patch.grid ?? new Float32Array(w * (nv + 1) * 3);
  if (!patch.grid) {
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const p = patch.at(i / nu, j / nv);
      g.set(p, (j * w + i) * 3);
    }
  }
  const P = (i: number, j: number): V3 => {
    const k = (j * w + i) * 3;
    return [g[k], g[k + 1], g[k + 2]];
  };
  const normals = new Float32Array(g.length);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = P(Math.max(0, i - 1), j), b = P(Math.min(nu, i + 1), j);
    const c = P(i, Math.max(0, j - 1)), d = P(i, Math.min(nv, j + 1));
    const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]);
    const l = Math.hypot(...n) || 1;
    normals.set([n[0] / l, n[1] / l, n[2] / l], (j * w + i) * 3);
  }
  let carry = random();
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = P(i, j), b = P(i + 1, j), c = P(i, j + 1), d = P(i + 1, j + 1);
    const e1: V3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const e2: V3 = [c[0] - b[0], c[1] - b[1], c[2] - b[2]];
    const area = Math.hypot(...cross(e1, e2)) / 2;
    const k0 = patch.importance?.((i + 0.5) / nu, (j + 0.5) / nv) ?? 1;
    const rate = pointsPerUnit * Math.max(0.35, k0); // candidates follow importance too
    carry += area * rate;
    const n = Math.floor(carry);
    carry -= n;
    for (let k = 0; k < n; k++) {
      const fu = random(), fv = random();
      const w00 = (1 - fu) * (1 - fv), w10 = fu * (1 - fv), w01 = (1 - fu) * fv, w11 = fu * fv;
      const p: V3 = [0, 0, 0], q: V3 = [0, 0, 0];
      const ia = (j * w + i) * 3, ib = ia + 3, ic = ia + w * 3, id = ic + 3;
      for (let m = 0; m < 3; m++) {
        p[m] = a[m] * w00 + b[m] * w10 + c[m] * w01 + d[m] * w11;
        q[m] = normals[ia + m] * w00 + normals[ib + m] * w10 + normals[ic + m] * w01 + normals[id + m] * w11;
      }
      const l = Math.hypot(...q) || 1;
      const u = (i + fu) / nu, v = (j + fv) / nv;
      out.add(p, [q[0] / l, q[1] / l, q[2] / l], patch.color(u, v), 1 / rate,
        patch.group, patch.importance?.(u, v) ?? 1);
    }
  }
}

/**
 * Bake soft occlusion: accumulate surface area into a voxel grid, then march
 * from every point toward the key light and toward the open sky.
 */
export function bakeOcclusion(c: Cloud, light: V3, sky: V3, strength = 1) {
  const R = 72;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < c.count; i++) for (let m = 0; m < 3; m++) {
    const x = c.pos[i * 3 + m];
    if (x < lo[m]) lo[m] = x;
    if (x > hi[m]) hi[m] = x;
  }
  const cell = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / (R - 2) + 1e-6;
  const grid = new Float32Array(R * R * R);
  const idx = (x: number, y: number, z: number) => {
    const i = Math.floor((x - lo[0]) / cell) + 1, j = Math.floor((y - lo[1]) / cell) + 1, k = Math.floor((z - lo[2]) / cell) + 1;
    return i < 0 || j < 0 || k < 0 || i >= R || j >= R || k >= R ? -1 : (k * R + j) * R + i;
  };
  for (let i = 0; i < c.count; i++) {
    const k = idx(c.pos[i * 3], c.pos[i * 3 + 1], c.pos[i * 3 + 2]);
    if (k >= 0) grid[k] += c.area[i] / (cell * cell);
  }
  const march = (x: number, y: number, z: number, d: V3) => {
    let sum = 0;
    for (let s = 0; s < 11; s++) {
      const t = cell * (1.6 + s * 1.15);
      const k = idx(x + d[0] * t, y + d[1] * t, z + d[2] * t);
      if (k >= 0) sum += grid[k] / (1 + s * 0.12);
    }
    return sum;
  };
  c.ao = new Array(c.count);
  for (let i = 0; i < c.count; i++) {
    const x = c.pos[i * 3], y = c.pos[i * 3 + 1], z = c.pos[i * 3 + 2];
    const key = Math.exp(-0.42 * strength * march(x, y, z, light));
    const amb = Math.exp(-0.34 * strength * march(x, y, z, sky));
    c.ao[i] = 0.5 * key + 0.5 * amb;
  }
}

export interface Picked { index: Uint32Array; size: Float32Array }

/**
 * Choose exactly n points by weighted Poisson-disc sampling: neighbours keep a
 * minimum distance, so surfaces close without pinholes or clumps. Visible,
 * important areas get a tighter spacing and therefore finer particles.
 */
export function pick(c: Cloud, n: number, random: () => number, weight?: (group: number, i: number) => number): Picked {
  const m = c.count;
  const spacing = new Float32Array(m);
  let total = 0;
  for (let i = 0; i < m; i++) {
    const imp = c.imp[i] * (0.05 + 0.95 * Math.pow(c.ao[i], 0.7)) * (weight?.(c.group[i], i) ?? 1);
    spacing[i] = imp > 1e-5 ? imp : 0;
    total += imp * c.area[i];
  }
  const typical = Math.sqrt(total / n);
  const live: number[] = [];
  for (let i = 0; i < m; i++) if (spacing[i] > 0) { spacing[i] = typical / Math.sqrt(spacing[i]); live.push(i); }
  for (let i = live.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [live[i], live[j]] = [live[j], live[i]];
  }
  const SIZE = 1 << 19;
  const head = new Int32Array(SIZE), next = new Int32Array(m);
  const { pos, nor } = c;
  const key = (x: number, y: number, z: number) =>
    ((Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) >>> 0) & (SIZE - 1);
  const run = (f: number) => {
    head.fill(-1);
    const cell = typical * 1.6 * f, out: number[] = [];
    for (const i of live) {
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
      const r = Math.min(spacing[i] * f, cell), r2 = r * r;
      const X = Math.floor(x / cell), Y = Math.floor(y / cell), Z = Math.floor(z / cell);
      let ok = true;
      for (let a = -1; ok && a < 2; a++) for (let b = -1; ok && b < 2; b++) for (let d = -1; ok && d < 2; d++) {
        for (let j = head[key(X + a, Y + b, Z + d)]; j >= 0; j = next[j]) {
          const dx = pos[j * 3] - x, dy = pos[j * 3 + 1] - y, dz = pos[j * 3 + 2] - z;
          if (dx * dx + dy * dy + dz * dz < r2
            && Math.abs(nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2]) > 0.4) { ok = false; break; }
        }
      }
      if (!ok) continue;
      out.push(i);
      const k = key(X, Y, Z);
      next[i] = head[k];
      head[k] = i;
    }
    return out;
  };
  let f = 0.72, best = run(f);
  for (let k = 0; k < 4 && (best.length < n || best.length > n * 1.03); k++) {
    f *= Math.sqrt(best.length / n) * (best.length < n ? 0.985 : 0.995);
    best = run(f);
  }
  const index = new Uint32Array(n), size = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const i = k < best.length ? best[k] : live[k % live.length];
    index[k] = i;
    size[k] = Math.min(spacing[i], typical * 1.6 * 1.3);
  }
  return { index, size };
}
