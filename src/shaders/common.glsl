precision highp float;

const float PI = 3.14159265;
const float TAU = 6.2831853;
const float LOOP = 48.0;

uniform float uTime;      // seconds inside the 48 s loop
uniform float uPx;        // pixels per world unit at distance 1
uniform float uGain;      // size compensation when fewer particles are drawn
uniform float uNarrow;    // 0 wide screens .. 1 phones in portrait

float sat(float x) { return clamp(x, 0.0, 1.0); }
float ease(float x) { x = sat(x); return x * x * x * (x * (x * 6.0 - 15.0) + 10.0); }
float arc(float q, float e) { return pow(max(sin(PI * q), 0.0), e); }  // 0 -> 1 -> 0
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

// Every frequency is a whole number of cycles per loop, so 48 s == 0 s exactly.
vec3 drift(vec4 s, float amp) {
  float w = TAU / LOOP * uTime;
  return amp * vec3(sin(w * 3.0 + s.y * TAU) + 0.5 * sin(w * 7.0 + s.z * 31.0),
                    sin(w * 4.0 + s.z * TAU) + 0.5 * sin(w * 9.0 + s.x * 27.0),
                    cos(w * 3.0 + s.x * TAU) + 0.5 * cos(w * 8.0 + s.y * 23.0));
}

// Open space: a wide slow-turning volume of light.
vec3 space(vec4 s) {
  float r = 0.8 + 7.2 * pow(s.x, 0.62), a = s.y * TAU;
  vec3 p = vec3(cos(a) * r, (s.z - 0.5) * 9.0, sin(a) * r);
  p.xz = rot(TAU / LOOP * uTime) * p.xz;
  return p + drift(s, 0.3);
}

// Three-armed spiral used as the way-point of every transformation.
vec3 spiral(vec4 s, float tilt, float t) {
  float arm = floor(s.w * 2.999);
  float r = mix(0.35, mix(4.6, 2.5, uNarrow), pow(s.x, 0.75));
  float a = arm * TAU / 3.0 + r * 1.15 - t + (s.y - 0.5) * (0.5 + 0.9 * s.z);
  vec3 p = vec3(cos(a) * r, (s.z - 0.5) * (1.5 * exp(-r * 0.35) + 0.25), sin(a) * r);
  p.yz = rot(tilt) * p.yz;
  return p;
}

vec3 roseGold(float k) {
  vec3 a = vec3(1.0, 0.08, 0.22), b = vec3(1.0, 0.3, 0.32), c = vec3(1.0, 0.66, 0.46);
  return k < 0.5 ? mix(a, b, k * 2.0) : mix(b, c, k * 2.0 - 1.0);
}
