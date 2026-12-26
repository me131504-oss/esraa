// Verses written right-to-left by light; afterwards the same particles become
// the beating heart behind her.
in vec4 aText;    // x, y in em; size in em; 0 (right edge) .. 1 (left edge)
in float aLine;
in vec4 aHeart;   // xyz, brightness
in vec4 aSeed;

uniform vec4 uLine[4];    // centre x, y, em, start time
uniform vec4 uHeart;      // centre x, y, scale, z
uniform vec4 uNameB;
uniform float uCamD;

out vec3 vColor;
out vec3 vNormal;
out float vAlpha;
out float vGlyph;

void main() {
  float t = uTime;
  int l = int(aLine + 0.5);
  vec4 L = uLine[l];
  vec3 T = vec3(L.x + aText.x * L.z, L.y + aText.y * L.z, 0.35);
  T.xy *= (uCamD - 0.35) / uCamD;
  float write = (t - L.w - aText.w * 1.75 - aSeed.x * 0.12) / 0.55;
  float q = ease(write);
  vec3 from = T + vec3(-0.25 - 0.5 * aSeed.y, 0.45 * (aSeed.z - 0.35), 0.8 * aSeed.w);
  from.xy += 0.12 * vec2(cos(t * 3.0 + aSeed.x * TAU), sin(t * 3.0 + aSeed.x * TAU));
  vec3 pos = mix(from, T, q);
  float fresh = exp(-max(0.0, write - 1.0) * 1.1);
  float light = smoothstep(0.0, 0.35, write) * mix(0.9, 1.0, q) + fresh * step(0.0, write) * 1.1;
  vec3 c = mix(vec3(1.0, 0.5, 0.36), vec3(1.0, 0.82, 0.66), fresh);
  c = mix(c, vec3(1.0, 0.34, 0.3), 0.3 * aSeed.y * (1.0 - fresh));
  float size = aText.z * L.z;
  float soft = 0.0;

  if (t > 38.0) {
    float h = sat((t - 38.0 - aText.w * 0.7 - aSeed.y * 0.5) / 5.2);
    float e = ease(h);
    vec3 H = vec3(uHeart.x + aHeart.x * uHeart.z, uHeart.y + aHeart.y * uHeart.z, uHeart.w + aHeart.z * uHeart.z);
    float beat = pow(max(0.0, sin((t - 43.0) * PI * 0.9)), 6.0) * smoothstep(43.0, 44.0, t);
    H.xy = uHeart.xy + (H.xy - uHeart.xy) * (1.0 + 0.022 * beat);
    H += drift(aSeed, 0.012);
    vec3 M = spiral(aSeed, -1.3, (t - 38.0) * 1.3) + vec3(0.0, 0.0, -0.4);
    pos = mix(mix(T, H, e), M, arc(h, 0.9) * 0.9);
    c = mix(c, mix(vec3(1.0, 0.07, 0.22), vec3(1.0, 0.36, 0.42), aSeed.z), smoothstep(0.1, 0.7, h));
    float tw = 0.7 + 0.3 * sin(t * (2.0 + 4.0 * aSeed.x) + aSeed.y * TAU);
    light = mix(1.0, aHeart.w * tw * (0.8 + 0.5 * beat), smoothstep(0.0, 0.4, h));
    size = mix(size, 0.017 + 0.03 * pow(aSeed.w, 8.0), smoothstep(0.0, 0.3, h));
    soft = smoothstep(0.0, 0.3, h);
    vec2 away = (pos.xy - uNameB.xy - vec2(0.0, 0.25 * uNameB.z)) / (uNameB.z * vec2(1.5, 0.8));
    light *= 1.0 - 0.85 * h * exp(-dot(away, away));             // leaves room for the name
    float out_ = ease((t - 45.9 - aSeed.x * 0.6) / 1.4);
    pos = mix(pos, space(aSeed), out_ * 0.8);
    light *= 1.0 - out_;
  }

  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float depth = max(-mv.z, 0.05);
  gl_Position = projectionMatrix * mv;
  float px = size * uPx / depth * uGain;
  float ps = clamp(px * mix(1.75, 1.9, soft), 1.5, 40.0);
  vColor = c * light * mix(1.15, 0.85, soft) * min(1.0, px * px * 2.6 / (ps * ps));
  vNormal = vec3(0.0, 0.0, 1.0);
  vAlpha = 1.0;
  vGlyph = -1.0;
  gl_PointSize = ps;
  if (light < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
