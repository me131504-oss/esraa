import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import './style.css';
import photoUrl from './assets/esraa.webp';
import { CAMERA, track } from './timeline';
import { FACE, FINAL_NAME_START, FONT_NAME, FONT_VERSE, LOOP, NAME, NAME_START, VERSES, VERSE_STARTS } from './config';
import { clamp, lerp, smooth } from './math';
import { buildParticles, type Uniforms } from './particles';
import { chooseTier, Governor } from './quality';
import { glyphAtlas } from './text';
import grade from './shaders/grade.frag.glsl?raw';

const FOV = 35, D = 10;
const VIEW_H = 2 * D * Math.tan((FOV * Math.PI) / 360); // world height visible at z = 0

async function start() {
  const params = new URLSearchParams(location.search);
  const hold = params.has('t') ? parseFloat(params.get('t')!) : null; // ?t=24 freezes a moment

  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.NoToneMapping;
  document.body.prepend(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const img = new Image();
  img.src = photoUrl;
  await Promise.all([
    img.decode(),
    document.fonts.load(`400 40px "${FONT_VERSE}"`, VERSES.join(' ')),
    document.fonts.load(`700 40px "${FONT_NAME}"`, NAME),
  ]);

  const photo = new THREE.Texture(img);
  photo.colorSpace = THREE.SRGBColorSpace;
  photo.flipY = false;
  photo.premultiplyAlpha = true;
  photo.generateMipmaps = true;
  photo.minFilter = THREE.LinearMipmapLinearFilter;
  photo.needsUpdate = true;
  const glyphs = new THREE.CanvasTexture(glyphAtlas());
  glyphs.flipY = false;

  const tier = chooseTier();
  const V4 = () => new THREE.Vector4();
  const u: Uniforms = {
    uTime: { value: 0 }, uPx: { value: 1 }, uGain: { value: 1 }, uNarrow: { value: 0 },
    uPhoto: { value: photo }, uGlyphs: { value: glyphs },
    uFrame: { value: V4() }, uFade: { value: 1 }, uCamD: { value: D }, uRipple: { value: -9 }, uHalo: { value: 0 }, uCrowd: { value: 0 },
    uLine: { value: [V4(), V4(), V4(), V4()] }, uHeart: { value: V4() },
    uNameA: { value: V4() }, uNameB: { value: V4() },
  };
  const p = await buildParticles(img, tier, u);
  const scene = new THREE.Scene();
  scene.add(p.root);
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 60);

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: tier.samples });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.6, 0.6, 0.8);
  composer.addPass(bloom);
  const final = new ShaderPass(new THREE.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uFadeIn: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: grade,
  }));
  composer.addPass(final);

  const gov = new Governor(tier.maxRatio);
  let layouts: number[][] = [];

  function layout() {
    const w = innerWidth, h = innerHeight, aspect = w / h;
    const ratio = Math.min(gov.ratio, devicePixelRatio || 1);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h);
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    u.uPx.value = (h * ratio) / (2 * Math.tan((FOV * Math.PI) / 360));
    u.uNarrow.value = 1 - smooth(0.6, 1.25, aspect);

    const H = VIEW_H, W = H * aspect, A = p.aspect;
    const tall = aspect < 0.95;
    // image height, x of image centre, y of image centre, fade line
    const faceAt = (size: number, y: number) => y - (0.5 - FACE.y) * size;
    const close = Math.min(1.75 * H, (W * 2.0) / A);
    const full = Math.min(1.02 * H, (W * 1.12) / A);
    const poem = tall ? Math.min(0.62 * H, (W * 1.0) / A) : Math.min(1.02 * H, (W * 0.56) / A);
    const last = tall ? Math.min(0.72 * H, (W * 0.86) / A) : Math.min(0.98 * H, (W * 0.8) / A);
    const topAt = (size: number, gap: number) => H / 2 - gap * H - size / 2;
    const c = [close, (0.5 - FACE.x) * A * close, faceAt(close, 0.06 * H), 0.92];
    const f = [full, 0, full > 0.95 * H ? topAt(full, 0.035) : 0, 0.97];
    const px = tall ? 0 : -W * 0.225;
    const m = [poem, px, topAt(poem, tall ? 0.035 : 0.035), tall ? 0.86 : 0.97];
    const e = [last, 0, tall ? 0.1 * H : topAt(last, 0.06), 0.74];
    layouts = [[14, ...c], [22.4, ...c], [26.4, ...f], [27.4, ...f], [30, ...m], [39.6, ...m], [41.6, ...e], [48, ...e]];

    const column = tall ? W * 0.9 : W * 0.43;
    const room = tall ? H * 0.4 : H * 0.62;
    const em = Math.min(column / p.verseWidth, room / 8.6);
    const x = tall ? 0 : W * 0.245;
    const nameEm = Math.min(em * 2.9, (column * 0.8) / p.nameWidth);
    const block = nameEm * 1.25 + em * 1.9 * 4;
    const top = tall ? m[2] - poem * 0.36 : block / 2 + 0.02 * H;
    const shift = tall ? Math.max(0, -H / 2 + 0.03 * H - (top - block)) : 0;
    u.uNameA.value.set(x, top + shift - nameEm * 0.85, nameEm, NAME_START);
    for (let i = 0; i < 4; i++) {
      u.uLine.value[i].set(x, top + shift - nameEm * 1.25 - em * (1.35 + 1.9 * i), em, VERSE_STARTS[i]);
    }
    const endEm = Math.min((tall ? W * 0.62 : W * 0.3) / p.nameWidth, H * 0.2);
    u.uNameB.value.set(0, tall ? e[2] - last * 0.5 - endEm * 0.1 : -H * 0.41, endEm, FINAL_NAME_START);
    const hs = Math.min(H * 0.47, W * 0.47);
    u.uHeart.value.set(0, tall ? e[2] + last * 0.06 : 0.075 * H, hs * 1.02, -1.3);
  }

  function applyFraction() {
    p.main.setDrawRange(0, Math.floor(p.mainCount * gov.fraction));
    u.uGain.value = 1 / Math.sqrt(gov.fraction);
  }

  const look = new THREE.Vector3();
  function render(t: number, fadeIn: number) {
    u.uTime.value = t;
    const [dist, az, el, ty, tz, pull] = track(CAMERA, t);
    const d = dist * lerp(1, Math.max(1, 0.8 / camera.aspect), pull);
    // a slight handheld sway while she is on screen; zero at both ends
    const calm = smooth(19, 24, t) * (1 - smooth(44.5, 46, t));
    const a = az + 0.055 * calm * Math.sin((t - 19) * 0.42), e = el + 0.022 * calm * Math.sin((t - 19) * 0.31);
    look.set(0, ty, tz);
    camera.position.set(Math.sin(a) * Math.cos(e) * d, ty + Math.sin(e) * d, tz + Math.cos(a) * Math.cos(e) * d);
    camera.lookAt(look);
    u.uCamD.value = t < 14 ? lerp(d, D, 0) : lerp(d, D, smooth(14, 18.8, t));
    if (t > 46) u.uCamD.value = d;

    const [size, x, y, fade] = track(layouts, t);
    u.uFrame.value.set(x, y, size, p.aspect);
    u.uFade.value = fade;
    // each verse sends a band of light across her, right to left
    u.uRipple.value = -9;
    for (const s of VERSE_STARTS) if (t > s && t < s + 2.2) u.uRipple.value = lerp(1.5, -0.4, (t - s) / 2.2);
    u.uHalo.value = 0.25 * smooth(23, 26, t) + 0.75 * smooth(43, 44.8, t);
    if (t > 46) u.uHalo.value *= 1 - smooth(46, 46.5, t);

    u.uCrowd.value = track([[0, 0], [1.4, 0.2], [2.4, 1], [4.4, 1], [6, 0.2], [14, 0.2], [15.5, 0.5], [17.4, 0.5], [18.8, 0.9], [20.5, 0.6], [38, 0.5], [41, 0.35], [43, 0.8], [44.5, 0.6], [46, 0.6], [48, 0]], t)[0];
    bloom.strength = track([[0, 0.75], [4, 0.42], [13.5, 0.42], [16, 0.8], [20, 0.5], [40, 0.65], [44.5, 0.85], [46, 0.8], [48, 0.75]], t)[0] * lerp(1, 0.68, u.uNarrow.value);
    final.uniforms.uFadeIn.value = fadeIn;
    final.uniforms.uSeed.value = (t * 61) % 97;
    composer.render();
  }

  layout();
  addEventListener('resize', () => { gov.resize(); layout(); });

  // used by the automated checks in tools/
  (window as unknown as Record<string, unknown>).__artwork = {
    frame: (t: number) => render(((t % LOOP) + LOOP) % LOOP, 1), total: p.total, renderer,
  };

  document.documentElement.dataset.ready = '1';
  if (hold !== null) {
    const still = () => render(clamp(hold, 0, LOOP - 1e-3), 1);
    still();
    addEventListener('resize', still);
    return;
  }

  let clock = 0, prev = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = (now - prev) / 1000;
    prev = now;
    clock += Math.min(dt, 0.1); // resumes gently after the tab was hidden
    if (clock > 1 && gov.tick(dt)) { applyFraction(); layout(); }
    render(clock % LOOP, smooth(0, 1.6, clock));
  };
  requestAnimationFrame((n) => { prev = n; loop(n); });
}

start().catch((err) => {
  console.error(err);
  document.documentElement.classList.add('fallback'); // shows the poem as text
});
