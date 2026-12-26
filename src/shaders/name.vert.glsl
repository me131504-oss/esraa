// The name إسراء, gathered from drifting gold.
in vec4 aText;
in vec4 aSeed;
uniform vec4 uNameA;      // scene 5: x, y, em, start
uniform vec4 uNameB;      // finale:  x, y, em, start
uniform float uCamD;
out vec3 vColor;
out vec3 vNormal;
out float vAlpha;
out float vGlyph;

void main() {
  float t = uTime;
  bool last = t > 40.5;
  vec4 N = last ? uNameB : uNameA;
  float z = 0.55;
  vec3 T = vec3((N.xy + aText.xy * N.z) * (uCamD - z) / uCamD, z);
  float q = ease((t - N.w - aText.w * 1.1 - aSeed.x * 0.5) / 1.5);
  float a = (1.0 - q) * (2.0 + 2.0 * aSeed.y), r = (1.0 - q) * (0.5 + 1.9 * aSeed.z);
  vec3 pos = T + vec3(cos(a + aSeed.w * TAU) * r, sin(a + aSeed.w * TAU) * r * 0.7, (1.0 - q) * (aSeed.x - 0.3) * 2.0);
  float end = last ? ease((t - 46.0 - aSeed.y * 0.5) / 1.3) : ease((t - 38.0 - aSeed.y * 0.6) / 1.6);
  pos += end * (vec3(aSeed.xyz - 0.5) * vec3(5.0, 3.5, 4.0) + vec3(0.0, 0.7, 0.0));
  float sheen = exp(-pow((aText.w - fract((t - N.w) / 4.2) * 1.8 + 0.3) * 7.0, 2.0));
  vec3 gold = mix(vec3(1.0, 0.2, 0.2), vec3(1.0, 0.56, 0.34), sat(0.5 + aText.y * 0.9 + 0.4 * (aSeed.y - 0.5)));
  float light = smoothstep(0.0, 0.25, q) * (0.85 + 0.5 * sheen) * (1.0 - end) + 0.5 * q * (1.0 - q);
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float depth = max(-mv.z, 0.05);
  gl_Position = projectionMatrix * mv;
  float px = aText.z * N.z * uPx / depth * uGain;
  float ps = clamp(px * 1.9, 1.5, 40.0);
  vColor = mix(gold, vec3(1.0, 0.78, 0.6), sheen * 0.6) * light * 1.0 * min(1.0, px * px * 2.6 / (ps * ps));
  vNormal = vec3(0.0, 0.0, 1.0);
  vAlpha = 1.0;
  vGlyph = -1.0;
  gl_PointSize = ps;
  if (light < 0.004) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
