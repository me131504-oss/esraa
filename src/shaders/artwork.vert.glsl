// One population of particles becomes, in turn: open space, the first rose, the
// bouquet, the spiral, the portrait, and open space again.
// Compiled twice: opaque surfels (depth-tested) and additive light (GLOW).
in vec4 aHero;     // xyz, size
in vec4 aHeroN;    // normal, flag: stem / leaf
in vec4 aHeroC;    // colour, occlusion
in vec4 aBq;       // xyz, size
in vec4 aBqN;      // normal, group id
in vec4 aBqC;      // colour, occlusion
in vec4 aFace;     // photo uv, size, closeness to the silhouette edge
in vec4 aSeed;

uniform float uGroupStart[19];
uniform vec3 uRoseC[13];
uniform vec3 uRoseA[13];
uniform vec3 uLight;
uniform sampler2D uPhoto;
uniform vec4 uFrame;     // portrait centre x, y, world height, aspect
uniform float uFade;     // photo v where the figure melts into dust
uniform float uCamD;
uniform float uRipple;   // light sweeping across her with each verse
uniform float uHalo;
uniform float uCrowd;    // dims light while everything gathers in one place

out vec3 vColor;
out vec3 vNormal;
out float vAlpha;
out float vGlyph;

// Bud -> open flower, about the flower's own axis.
void bloom(inout vec3 p, inout float size, vec3 c, vec3 ax, float b) {
  vec3 d = p - c;
  float h = dot(d, ax);
  vec3 r = d - h * ax;
  float tw = (1.0 - b) * 1.4;
  r = r * cos(tw) + cross(ax, r) * sin(tw);
  float s = mix(0.4, 1.0, b);
  p = c + (ax * h * mix(0.85, 1.0, b) + r * mix(0.42, 1.0, b)) * s;
  size *= s;
}

vec3 shade(vec3 col, vec3 n, float ao, vec3 p, float metal, float leaf) {
  vec3 v = normalize(cameraPosition - p);
  n = normalize(n);
  if (dot(n, v) < 0.0) n = -n;
  float key = dot(n, uLight);
  float wrap = pow(sat(key * 0.62 + 0.38), 1.4);
  float through = sat(-key) * 0.5;                              // light through a petal
  vec3 rimL = normalize(vec3(0.65, 0.35, -0.75));
  float rim = pow(1.0 - sat(dot(n, v)), 2.6) * (0.35 + 0.65 * sat(dot(n, rimL) + 0.4));
  vec3 hv = normalize(uLight + v);
  float spec = pow(sat(dot(n, hv)), 26.0);
  float a = ao * ao * (0.45 + 0.55 * ao) * 1.12 + 0.03;
  vec3 c = col * (vec3(1.0, 0.93, 0.88) * wrap * mix(1.38, 1.8, leaf) * a
                + vec3(1.0, 0.25, 0.3) * through * a
                + vec3(0.32, 0.2, 0.3) * (0.12 + 0.5 * a));
  c += (mix(vec3(1.0, 0.1, 0.2), vec3(0.12, 0.4, 0.25), leaf) * rim * 0.42 + vec3(1.0, 0.6, 0.58) * spec * 0.09) * a;
  if (metal > 0.5) {
    vec3 r = reflect(-v, n);
    float env = 0.14 + 0.75 * smoothstep(-0.1, 0.9, r.y) + 0.8 * pow(sat(dot(r, uLight)), 10.0)
              + 0.5 * smoothstep(0.8, 1.0, sin(r.x * 6.0 + r.y * 3.0));
    c = col * env * (0.35 + 0.65 * ao) * vec3(1.0, 0.97, 1.02) + vec3(0.9, 0.5, 0.6) * rim * 0.4;
    c = c / (1.0 + 0.45 * c);
  }
  return c / (1.0 + max(max(c.r, c.g), c.b) * 0.16);            // gentle highlight roll-off
}

// Relief is pushed out along the viewing ray: from the front, the portrait
// projects exactly like the photograph, with parallax only as the camera sways.
vec3 portrait(vec2 uv, float grain) {
  vec2 q = (uv - vec2(0.455, 0.15)) / vec2(0.135, 0.15);
  float head = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec2 b = (uv - vec2(0.52, 0.75)) / vec2(0.42, 0.62);
  float body = sqrt(max(0.0, 1.0 - dot(b, b)));
  float z = max(head * 0.085 + 0.035, body * 0.075) * uFrame.z;
  z += (0.006 - grain) * 2.0 * uFrame.z;      // finer grains sit on top, so detail is never covered
  vec3 p = vec3(uFrame.x + (uv.x - 0.5) * uFrame.w * uFrame.z, uFrame.y + (0.5 - uv.y) * uFrame.z, 0.0);
  float k = (uCamD - z) / uCamD;
  return vec3(p.xy * k, z);
}

void main() {
  float t = uTime;
  int g = int(aBqN.w * 255.0 + 0.5);
  vec3 S = space(aSeed);
  vec3 pos = S, n = vec3(0.0, 0.0, 1.0), col = vec3(0.0);
  float size = 0.0, solid = 0.0, fly = 1.0;
  float spark = hash(aSeed.x * 77.0 + aSeed.w);
  vec3 flyCol = roseGold(aSeed.z);
  float glowK = 0.0;       // extra light while settled
  float faceIn = 0.0;

  if (t < 14.0) {
    // --- Scene 1: birth of the rose -------------------------------------------------
    float q = ease((t - 0.35 - aSeed.y * 1.5) / 2.5);
    vec3 H = aHero.xyz; float hs = aHero.w;
    float open = ease((t - 1.6) / 3.6);
    if (aHeroN.w < 0.25) bloom(H, hs, uRoseC[0], uRoseA[0], mix(0.35, 1.0, open));
    vec3 V = H + vec3(0.0);
    float va = arc(q, 1.0) * (hash(aSeed.w * 7.0 + aSeed.y) - 0.5) * 7.0;   // zero at rest: the loop stays seamless
    V.xz = uRoseC[0].xz + rot(va) * (mix(S, H, q).xz - uRoseC[0].xz);
    V.y = mix(S.y, H.y, q);
    pos = V;
    vec3 hn = aHeroN.xyz * 2.0 - 1.0;
    solid = smoothstep(0.86, 1.0, q);
    fly = 1.0 - solid;
    size = hs; n = hn;
    col = shade(aHeroC.rgb * aHeroC.rgb, hn, aHeroC.a, pos, 0.0, step(0.25, aHeroN.w));

    // --- Scene 2: the bouquet assembles, flower by flower ---------------------------
    if (t > 5.0) {
      float t0 = uGroupStart[g];
      vec3 bn = aBqN.xyz * 2.0 - 1.0;
      vec3 B = aBq.xyz; float bs = aBq.w;
      vec3 bc = aBqC.rgb * aBqC.rgb;
      float leaf = (g == 13 || g == 14) ? 1.0 : 0.0;
      if (g == 0) {
        float m = smoothstep(5.0, 11.0, t);
        size = mix(hs, bs, m);
        col = shade(bc, bn, mix(aHeroC.a, aBqC.a, smoothstep(8.0, 12.0, t)), pos, 0.0, 0.0);
      } else {
        float r = ease((t - t0 - aSeed.y * 1.1) / 1.5);
        if (g < 13) bloom(B, bs, uRoseC[g], uRoseA[g], ease((t - t0 - 0.7) / 2.6));
        if (r > 0.0) {
          vec3 mid = mix(H, B, 0.5) + normalize(vec3(B.x, 0.35, B.z) + 0.001) * (0.8 + aSeed.x * 1.3);
          vec3 a = mix(H, mid, r), b = mix(mid, B, r);
          pos = mix(a, b, r);
          float ang = sin(r * PI) * 1.2;
          pos.xz = rot(ang) * pos.xz;
          float leave = 1.0 - smoothstep(0.0, 0.05, r), land = smoothstep(0.9, 1.0, r);
          solid = r < 0.5 ? leave * solid : land;
          fly = 1.0 - solid;
          if (r >= 0.5) {
            size = bs; n = bn;
            col = shade(bc, bn, aBqC.a, pos, g == 16 ? 1.0 : 0.0, leaf);
          }
          flyCol = mix(flyCol, normalize(bc + 0.02) * 1.1, 0.55);
        }
      }
      if (g == 16) glowK = 0.10 * step(0.86, spark) * smoothstep(10.0, 13.0, t);
      if (g == 17) glowK = 0.03 * step(0.8, spark);
    }
  } else {
    // --- Scenes 3-6 -----------------------------------------------------------------
    vec2 uv = aFace.xy;
    vec3 P = portrait(uv, aFace.z);
    float melt = smoothstep(uFade - 0.24, uFade + 0.02, uv.y + (aSeed.x - 0.5) * 0.1);
    float ps = aFace.z * uFrame.z;
    vec4 tex = textureLod(uPhoto, uv, sat(log2(aFace.z * 1434.0)) * 0.5);
    vec3 photo = tex.rgb / max(tex.a, 0.05);
    float luma = dot(photo, vec3(0.2126, 0.7152, 0.0722));

    if (t < 26.0) {
      vec3 B = aBq.xyz;
      vec3 bn = aBqN.xyz * 2.0 - 1.0;
      float top = sat((B.y + 2.8) / 4.6);
      float a0 = 14.0 + (1.0 - top) * 1.1 + aSeed.y * 0.7;
      float q = sat((t - a0) / 4.6);
      float e = ease(q);
      float w = arc(q, 1.25);
      vec3 M = spiral(aSeed, -0.95 + 0.35 * e, (t - 14.0) * 1.15);
      pos = mix(mix(B, P, e), M, w * 0.94);
      float here = 1.0 - smoothstep(0.0, 0.03, q);
      float land = smoothstep(0.93, 1.0, q);
      solid = q < 0.5 ? here : land;
      fly = 1.0 - solid;
      if (q < 0.5) {
        size = aBq.w; n = bn;
        float metal = g == 16 ? 1.0 : 0.0;
        col = shade(aBqC.rgb * aBqC.rgb, bn, aBqC.a, pos, metal, (g == 13 || g == 14) ? 1.0 : 0.0);
      } else {
        // she appears first as light, then her true colours sweep down the figure
        size = ps;
        faceIn = land;
        float real = smoothstep(0.0, 0.16, (t - 19.9) / 3.0 - uv.y + aSeed.w * 0.05);
        vec3 lit = vec3(1.0, 0.42, 0.4) * (0.03 + 1.05 * luma);
        col = mix(lit, photo, real);
        glowK = 0.10 * (1.0 - smoothstep(0.0, 0.13, abs((t - 19.9) / 3.0 - uv.y - 0.06))) * step(0.6, spark);
      }
      flyCol = mix(flyCol, normalize(aBqC.rgb * aBqC.rgb + 0.03) * 1.15, 1.0 - smoothstep(0.1, 0.7, q));
      flyCol = mix(flyCol, photo * 1.1 + 0.05, smoothstep(0.75, 1.0, q) * 0.5);
    } else if (t < 46.0) {
      size = ps; col = photo; pos = P; solid = 1.0; fly = 0.0; faceIn = 1.0;
      if (t > 37.5) {
        // --- Scene 6: dissolve, swirl, return ---------------------------------------
        float d = 38.0 + 0.9 * sat(length((uv - vec2(0.455, 0.2)) * vec2(0.9, 1.0))) * (0.5 + aSeed.y);
        float q = sat((t - d) / 5.0);
        float w = arc(q, 0.8);
        vec3 M = spiral(aSeed, -1.25 - 0.2 * sin(q * PI), (t - 38.0) * 1.3) + drift(aSeed, 0.25);
        M.z *= 0.8;
        pos = mix(P, M, w);
        solid = q < 0.5 ? 1.0 - smoothstep(0.0, 0.02, q) : smoothstep(0.965, 1.0, q);
        fly = 1.0 - solid;
        flyCol = mix(roseGold(aSeed.z), photo * 1.2 + 0.05, 0.35 + 0.4 * smoothstep(0.8, 1.0, q));
      }
      float wave = exp(-pow((uv.x + uv.y * 0.25 - uRipple) * 9.0, 2.0));
      glowK += wave * 0.05 * step(0.72, spark);
    } else {
      // --- back to open space: identical to time 0 ----------------------------------
      float q = ease((t - 46.0 - aSeed.y * 0.5) / 1.5);
      pos = mix(P, S, q);
      pos.xy += normalize(P.xy - vec2(uFrame.x, 1.0) + 0.001) * sin(q * PI) * 0.8;
      size = ps; col = photo; faceIn = 1.0;
      solid = 1.0 - smoothstep(0.0, 0.03, q);
      fly = 1.0 - solid;
    }

    if (faceIn > 0.0 && solid > 0.0) {
      n = vec3(0.0, 0.0, 1.0);
      // the figure breathes; the face itself is held almost still
      float calm = smoothstep(0.1, 0.45, length((uv - vec2(0.455, 0.15)) * vec2(0.8, 1.0)));
      pos += drift(aSeed.wzyx, 0.0022 * calm * uFrame.z / 6.0);
      // lower edge melts into falling dust
      float fall = fract(aSeed.w + t * 0.0833);
      vec3 dust = vec3((aSeed.x - 0.5) * 0.7, -fall * 0.9, (aSeed.z - 0.3) * 0.9);
      if (melt > 0.02) {
        pos += dust * melt * faceIn;
        solid *= 1.0 - smoothstep(0.25, 0.75, melt);
        size *= 1.0 - 0.72 * smoothstep(0.03, 0.45, melt);   // crumbles into finer grains
        glowK += melt * 0.035 * sin(fall * PI) * step(0.8, spark);
      }
      // silhouette light and the occasional escaping spark
      glowK += uHalo * smoothstep(0.3, 1.0, aFace.w) * 0.13 * (1.0 - melt);
      if (aFace.w > 0.6 && spark > 0.93 && uHalo > 0.0) {
        float f = fract(aSeed.x * 7.0 + t * 0.1667);
        pos += vec3((uv.x - 0.48) * 1.6, 0.55, 0.15) * f * 0.9;
        glowK = 0.5 * sin(f * PI) * uHalo;
        solid = 0.0;
      }
    }
  }

  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float depth = max(-mv.z, 0.05);
  gl_Position = projectionMatrix * mv;
  vNormal = mat3(viewMatrix) * n;
  vGlyph = -1.0;

#ifdef GLOW
  float light = fly * (0.1 + 0.9 * pow(spark, 6.0)) * 0.5;
  light *= mix(1.0, 0.34, uCrowd);
  vec3 c = flyCol;
  float ws = mix(0.012, 0.034, pow(spark, 6.0));
  if (fly > 0.05 && hash(aSeed.z * 5.0 + aSeed.y) > 0.972) {                 // floating letters and digits
    vGlyph = floor(hash(aSeed.y * 13.0 + aSeed.x) * 35.99);
    ws = 0.06 + 0.06 * aSeed.y;
    light = fly * 0.22;
  }
  float twinkle = 0.65 + 0.35 * sin(uTime * TAU / LOOP * floor(20.0 + aSeed.x * 50.0) + aSeed.y * TAU);
  if (glowK > 0.0 && fly < 0.5) { c = vec3(1.0, 0.5, 0.42); light = glowK * 1.7; ws = 0.026; }
  gl_Position.z -= 0.002 * gl_Position.w;
  light *= twinkle * smoothstep(0.35, 1.4, depth);
  float px = ws * uPx / depth * uGain;
  // depth of field: near and far lights open into soft, dimmer discs
  float coc = min(abs(depth - uCamD) / uCamD, 1.0) * 5.0 * fly * uPx / 2400.0;
  float full = px + coc;
  light *= (px * px) / (full * full) + 0.02;
  float ps = clamp(full, 1.6, 64.0);
  light *= min(1.0, full * full / (ps * ps));
  vColor = c * light * 3.0;
  vAlpha = 1.0;
  gl_PointSize = ps;
  if (light < 0.002) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#else
  float px = size * uPx / depth * uGain * solid;
  px = clamp(px, 0.7, 90.0);
  vColor = col;
  vAlpha = (px + 1.0) / px;
  gl_PointSize = px + 1.0;
  if (solid < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}
