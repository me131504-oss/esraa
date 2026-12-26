// Ambient dust and out-of-focus sparkles that tie all scenes together.
in vec4 aSeed;
in vec4 aSeed2;
uniform float uCamD;
out vec3 vColor;
out vec3 vNormal;
out float vAlpha;
out float vGlyph;

void main() {
  vec3 pos = space(aSeed) + drift(aSeed2, 0.4);
  pos.y = mod(pos.y + 4.5 + uTime / LOOP * 9.0 * floor(1.0 + aSeed2.x * 1.99), 9.0) - 4.5;
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float depth = max(-mv.z, 0.05);
  gl_Position = projectionMatrix * mv;
  float px = mix(0.012, 0.03, pow(aSeed2.y, 5.0)) * uPx / depth;
  float coc = min(abs(depth - uCamD) / uCamD, 1.2) * 0.02 * uPx * 0.45 * (0.3 + aSeed2.z);
  float full = clamp(px + coc, 1.5, 60.0);
  float tw = 0.5 + 0.5 * sin(TAU / LOOP * uTime * floor(8.0 + aSeed2.w * 22.0) + aSeed.x * TAU);
  float light = 0.75 * tw * (px * px / (full * full) + 0.018) * smoothstep(1.2, 3.0, depth);
  light *= 1.0 - smoothstep(3.4, 4.5, abs(pos.y));
  vColor = roseGold(aSeed2.y) * light;
  vNormal = vec3(0.0, 0.0, 1.0);
  vAlpha = 1.0;
  vGlyph = -1.0;
  gl_PointSize = full;
}
