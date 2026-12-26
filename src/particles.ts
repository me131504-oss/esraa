import * as THREE from 'three';
import { buildBouquet, buildHero, G, LIGHT, ROSES } from './geometry/bouquet';
import { pick, scatterPatch, Cloud } from './geometry/surface';
import { VERSES, NAME, FONT_NAME, FONT_VERSE } from './config';
import { lerp, rng, smooth, TAU, type V3 } from './math';
import { samplePortrait } from './portrait';
import { sampleLine } from './text';
import type { Tier } from './quality';
import common from './shaders/common.glsl?raw';
import artworkVert from './shaders/artwork.vert.glsl?raw';
import surfelFrag from './shaders/surfel.frag.glsl?raw';
import lightFrag from './shaders/light.frag.glsl?raw';
import verseVert from './shaders/verse.vert.glsl?raw';
import nameVert from './shaders/name.vert.glsl?raw';
import petalsVert from './shaders/petals.vert.glsl?raw';
import dustVert from './shaders/dust.vert.glsl?raw';

export type Uniforms = Record<string, THREE.IUniform>;

const F32 = (a: Float32Array, n: number) => new THREE.BufferAttribute(a, n);
const U8 = (a: Uint8Array) => new THREE.BufferAttribute(a, 4, true);
const byte = (x: number) => Math.max(0, Math.min(255, Math.round(x * 255)));

function seeds(n: number, seed: number) {
  const r = rng(seed), a = new Float32Array(n * 4);
  for (let i = 0; i < a.length; i++) a[i] = r();
  return a;
}

function material(vert: string, kind: 'surface' | 'light', uniforms: Uniforms, samples: number, defines = {}) {
  const surface = kind === 'surface';
  const m = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3,
    uniforms, defines,
    vertexShader: common + vert,
    fragmentShader: 'precision highp float;\n' + (surface ? surfelFrag : lightFrag),
    transparent: !surface,
    depthTest: true,
    depthWrite: surface,
    blending: surface ? THREE.NoBlending : THREE.CustomBlending,
  });
  if (surface) m.alphaToCoverage = samples > 0;
  else {
    m.blendSrc = THREE.OneFactor;
    m.blendDst = THREE.OneFactor;
  }
  return m;
}

function points(geo: THREE.BufferGeometry, mat: THREE.Material, order: number) {
  const p = new THREE.Points(geo, mat);
  p.frustumCulled = false;
  p.renderOrder = order;
  return p;
}

const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

export async function buildParticles(img: HTMLImageElement, tier: Tier, u: Uniforms) {
  const N = tier.main;
  const random = rng(2024);
  const root = new THREE.Group();

  // ---- bouquet + hero rose --------------------------------------------------
  const { cloud: bq, specs } = buildBouquet(N * 0.05);
  await breathe();
  const hero = buildHero(specs[0], N * 0.24);
  await breathe();
  const petalOnly = (g: number) => (g === G.heroLeaf ? 0.4 : 1);
  const h = pick(hero, N, random, petalOnly);

  if (import.meta.env.DEV || location.search.includes('q=')) console.info('candidates', hero.count, bq.count);
  // group 0 (central rose) reuses the hero's own particles, so it never jumps
  const weight = (g: number) => (g === 0 ? 0 : g < ROSES ? 1 : g === G.wrap ? 0.62 : g === G.leaf ? 1.05 : 1);
  const centre = Math.round(N * 0.085);
  const rest = pick(bq, N - centre, random, (g, i) => {
    // the camera stays in front of the bouquet: spend particles where it looks
    const facing = bq.pos[i * 3 + 1] * 0.4 + bq.pos[i * 3 + 2] * 0.92;
    return g === 0 ? 0 : weight(g) * lerp(0.12, 1, smooth(-0.9, 0.25, facing));
  });

  const heroPetals: number[] = [], heroOther: number[] = [];
  for (let i = 0; i < N; i++) (hero.group[h.index[i]] === 0 ? heroPetals : heroOther).push(i);
  const shuffle = (a: number[]) => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  };
  shuffle(heroPetals);
  const heroOf = heroPetals.slice(0, centre).concat(heroPetals.slice(centre), heroOther);
  const tail = heroOf.splice(centre);
  shuffle(tail);
  heroOf.push(...tail);
  const thin = Math.sqrt(heroPetals.length / centre);

  const order = Array.from({ length: N }, (_, i) => i);
  shuffle(order);
  const aHero = new Float32Array(N * 4), aHeroN = new Uint8Array(N * 4), aHeroC = new Uint8Array(N * 4);
  const aBq = new Float32Array(N * 4), aBqN = new Uint8Array(N * 4), aBqC = new Uint8Array(N * 4);
  const K = 2.1; // disc diameter over mean spacing: closed surfaces, fine grain
  const put = (dst: number, c: Cloud, i: number, size: number, P: Float32Array, Nn: Uint8Array, C: Uint8Array, tag: number) => {
    for (let m = 0; m < 3; m++) {
      P[dst * 4 + m] = c.pos[i * 3 + m];
      Nn[dst * 4 + m] = byte(c.nor[i * 3 + m] * 0.5 + 0.5);
      C[dst * 4 + m] = byte(Math.sqrt(Math.max(0, c.col[i * 3 + m]))); // sqrt-encoded: more dark precision
    }
    P[dst * 4 + 3] = size;
    Nn[dst * 4 + 3] = tag;
    C[dst * 4 + 3] = byte(c.ao[i]);
  };
  for (let k = 0; k < N; k++) {
    const dst = order[k], hi = heroOf[k], hc = h.index[hi];
    put(dst, hero, hc, h.size[hi] * K, aHero, aHeroN, aHeroC, hero.group[hc] === 0 ? 0 : 255);
    if (k < centre) put(dst, hero, hc, h.size[hi] * K * thin, aBq, aBqN, aBqC, 0);
    else {
      const bi = rest.index[k - centre];
      put(dst, bq, bi, rest.size[k - centre] * K, aBq, aBqN, aBqC, bq.group[bi]);
    }
  }
  await breathe();

  // ---- portrait ---------------------------------------------------------------
  const face = samplePortrait(img, N);
  await breathe();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('aHero', F32(aHero, 4));
  geo.setAttribute('aHeroN', U8(aHeroN));
  geo.setAttribute('aHeroC', U8(aHeroC));
  geo.setAttribute('aBq', F32(aBq, 4));
  geo.setAttribute('aBqN', U8(aBqN));
  geo.setAttribute('aBqC', U8(aBqC));
  geo.setAttribute('aFace', F32(face.data, 4));
  geo.setAttribute('aSeed', F32(seeds(N, 3), 4));

  // each flower gets its own entrance; greenery and wrapping follow
  const start = new Array(19).fill(0);
  for (let i = 1; i < ROSES; i++) start[i] = 5.1 + (i - 1) * 0.42;
  start[G.leaf] = 6.6; start[G.stem] = 8.4; start[G.wrap] = 8.9; start[G.ribbon] = 10.3; start[G.breath] = 10.6;
  u.uGroupStart = { value: start };
  u.uRoseC = { value: specs.map((s) => new THREE.Vector3(...s.center)) };
  u.uRoseA = { value: specs.map((s) => new THREE.Vector3(...s.axis)) };
  u.uLight = { value: new THREE.Vector3(...LIGHT) };

  root.add(points(geo, material(artworkVert, 'surface', u, tier.samples), 0));
  root.add(points(geo, material(artworkVert, 'light', u, 0, { GLOW: 1 }), 3));

  // ---- loose petals ---------------------------------------------------------
  const pc = new Cloud();
  const PER = Math.round(lerp(190, 290, N / 106000));
  const petal = (a: number, b: number): V3 => {
    const x = a * 2 - 1, w = 0.17 * Math.pow(Math.sin(Math.PI * Math.min(0.94, 0.1 + b * 0.84)), 0.65);
    const lip = Math.max(0, b - 0.6);
    return [x * w, (b - 0.5) * 0.4 * (1 - 0.1 * x * x), 0.05 * x * x + 0.35 * (b - 0.4) * (b - 0.4) - 0.9 * lip * lip + 0.012 * Math.sin(x * 5 + b * 4)];
  };
  scatterPatch(pc, { at: petal, color: () => [1, 1, 1], nu: 14, nv: 16, group: 0 }, (PER / 0.11) * 5, rng(8));
  pc.ao = pc.area.map(() => 1);
  const one = pick(pc, PER, random);
  const NP = PER * tier.petals;
  const L = new Float32Array(NP * 4), LN = new Float32Array(NP * 3), PR = new Float32Array(NP * 4);
  for (let p = 0; p < tier.petals; p++) {
    const r = [random(), (p + random()) / tier.petals, random(), random()];
    for (let i = 0; i < PER; i++) {
      const s = one.index[i], d = p * PER + i;
      L.set([pc.pos[s * 3], pc.pos[s * 3 + 1], pc.pos[s * 3 + 2], one.size[i] * 1.95], d * 4);
      LN.set([pc.nor[s * 3], pc.nor[s * 3 + 1], pc.nor[s * 3 + 2]], d * 3);
      PR.set(r, d * 4);
    }
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('aLocal', F32(L, 4));
  pg.setAttribute('aLocalN', F32(LN, 3));
  pg.setAttribute('aPetal', F32(PR, 4));
  pg.setAttribute('aSeed', F32(seeds(NP, 4), 4));
  root.add(points(pg, material(petalsVert, 'surface', u, tier.samples), 1));

  // ---- verses, which later become the heart ---------------------------------
  const per = Math.floor(tier.verse / VERSES.length), NV = per * VERSES.length;
  const T = new Float32Array(NV * 4), LI = new Float32Array(NV), H = new Float32Array(NV * 4);
  const widths: number[] = [];
  VERSES.forEach((v, i) => {
    const s = sampleLine(v, FONT_VERSE, 400, per, 20 + i);
    T.set(s.data, i * per * 4);
    LI.fill(i, i * per, (i + 1) * per);
    widths.push(s.width);
  });
  const gauss = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(TAU * random());
  for (let i = 0; i < NV; i++) {
    // even spacing along the curve: accept angles in proportion to its speed
    let a = 0;
    do a = random() * TAU;
    while (random() * 1.35 > Math.hypot(3 * Math.sin(a) ** 2 * Math.cos(a), (-13 * Math.sin(a) + 10 * Math.sin(2 * a) + 6 * Math.sin(3 * a) + 4 * Math.sin(4 * a)) / 16));
    const rim = random() < 0.7;
    const s3 = Math.pow(Math.sin(a), 3);
    const hx = s3, hy = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + 0.13;
    const k = rim ? 1 + gauss() * 0.013 : Math.pow(random(), 0.32);
    const tube = rim ? 0.02 : 0.0;
    H.set([hx * k + gauss() * tube, hy * k + gauss() * tube, gauss() * (rim ? 0.03 : 0.07), rim ? 1 : 0.13 + 0.5 * Math.pow(k, 7)], i * 4);
  }
  const vg = new THREE.BufferGeometry();
  vg.setAttribute('aText', F32(T, 4));
  vg.setAttribute('aLine', F32(LI, 1));
  vg.setAttribute('aHeart', F32(H, 4));
  vg.setAttribute('aSeed', F32(seeds(NV, 5), 4));
  // shuffle-free draw range would drop the last verse, so this set is always drawn whole
  root.add(points(vg, material(verseVert, 'light', u, 0), 4));

  const name = sampleLine(NAME, FONT_NAME, 700, tier.name, 31);
  const ng = new THREE.BufferGeometry();
  ng.setAttribute('aText', F32(name.data, 4));
  ng.setAttribute('aSeed', F32(seeds(tier.name, 6), 4));
  root.add(points(ng, material(nameVert, 'light', u, 0), 5));

  const dg = new THREE.BufferGeometry();
  dg.setAttribute('aSeed', F32(seeds(tier.dust, 7), 4));
  dg.setAttribute('aSeed2', F32(seeds(tier.dust, 8), 4));
  root.add(points(dg, material(dustVert, 'light', u, 0), 2));

  geo.setDrawRange(0, N);
  pg.setDrawRange(0, NP);
  vg.setDrawRange(0, NV);
  ng.setDrawRange(0, tier.name);
  dg.setDrawRange(0, tier.dust);

  return {
    root, main: geo, mainCount: N, aspect: face.aspect,
    verseWidth: Math.max(...widths), nameWidth: name.width,
    total: N + NP + NV + tier.name + tier.dust,
  };
}
