// Loose petals, each a small curved sheet of particles, tumbling as it falls.
in vec4 aLocal;   // xyz, size
in vec3 aLocalN;
in vec4 aPetal;   // per-petal random
in vec4 aSeed;
uniform vec3 uLight;
uniform float uCamD;
out vec3 vColor;
out vec3 vNormal;
out float vAlpha;
out float vGlyph;

mat3 turn(vec3 e) {
  vec3 c = cos(e), s = sin(e);
  return mat3(c.z, s.z, 0.0, -s.z, c.z, 0.0, 0.0, 0.0, 1.0)
       * mat3(1.0, 0.0, 0.0, 0.0, c.x, s.x, 0.0, -s.x, c.x)
       * mat3(c.y, 0.0, -s.y, 0.0, 1.0, 0.0, s.y, 0.0, c.y);
}

void main() {
  float w = TAU / LOOP * uTime;
  float cycles = floor(2.0 + aPetal.x * 2.99);
  float fall = fract(aPetal.y + uTime / LOOP * cycles);
  float show = smoothstep(5.5, 8.5, uTime) * (1.0 - smoothstep(45.5, 47.4, uTime));
  float side = step(0.5, aPetal.z) * 2.0 - 1.0;
  // from the portrait on, only petals behind her remain, dimmed under the verses
  show *= 1.0 - step(0.42, aPetal.w) * smoothstep(17.5, 19.0, uTime);
  float quiet = 1.0 - (side > 0.0 ? mix(0.88, 0.6, uNarrow) : 0.5) * smoothstep(26.5, 28.5, uTime) * (1.0 - smoothstep(38.0, 40.0, uTime));
  float x = side * mix(0.9, 4.6, fract(aPetal.z * 2.0)) * mix(1.0, 0.45, uNarrow);
  float z = mix(-3.2, 1.5, aPetal.w);
  // keep the space in front of her face clear
  x += side * smoothstep(0.0, 1.0, z) * smoothstep(17.0, 20.0, uTime) * mix(1.3, 0.9, uNarrow);
  vec3 c = vec3(x + 0.45 * sin(w * 5.0 + aPetal.y * TAU), 5.4 - 10.8 * fall, z + 0.3 * cos(w * 4.0 + aPetal.x * TAU));
  mat3 R = turn(vec3(w * (2.0 + cycles * 2.0), w * 3.0, w * 4.0) + aPetal.xyz * TAU);
  float sc = 0.8 + 0.5 * aPetal.x;
  float ends = smoothstep(0.0, 0.05, fall) * (1.0 - smoothstep(0.95, 1.0, fall)) * show;
  vec3 burst = (aSeed.xyz - 0.5) * (1.0 - ends) * 1.4;
  vec3 pos = c + R * aLocal.xyz * sc + burst;
  vec3 n = R * aLocalN;
  vec3 v = normalize(cameraPosition - pos);
  if (dot(n, v) < 0.0) n = -n;
  float lit = sat(dot(n, uLight) * 0.6 + 0.4);
  float along = aLocal.y * 3.0 + 0.5;
  vec3 base = mix(vec3(0.24, 0.002, 0.02), vec3(0.72, 0.05, 0.12), sat(along));
  vColor = base * (0.07 + 1.0 * lit * lit) + vec3(0.7, 0.12, 0.2) * pow(1.0 - abs(dot(n, v)), 3.0) * 0.35;
  vColor *= quiet;
  vec4 mv = viewMatrix * vec4(pos, 1.0);
  float depth = max(-mv.z, 0.05);
  vNormal = mat3(viewMatrix) * n;
  gl_Position = projectionMatrix * mv;
  float px = clamp(aLocal.w * sc * uPx / depth * uGain, 0.7, 60.0);
  gl_PointSize = px + 1.0;
  vAlpha = (px + 1.0) / px;
  vGlyph = -1.0;
  if (aSeed.w > ends * 1.001 || depth < 2.6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
