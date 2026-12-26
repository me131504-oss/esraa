// Final grade: linear -> sRGB, soft vignette, and dithering so the deep blacks
// never band. Photo colours pass through unchanged.
uniform sampler2D tDiffuse;
uniform float uFadeIn;
uniform float uSeed;
varying vec2 vUv;

void main() {
  vec3 c = max(texture2D(tDiffuse, vUv).rgb, 0.0);
  vec2 d = vUv - 0.5;
  c *= mix(1.0, 1.0 - smoothstep(0.35, 0.85, length(d)), 0.55) * uFadeIn;
  c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  float r = fract(sin(dot(gl_FragCoord.xy + uSeed, vec2(12.9898, 78.233))) * 43758.5453);
  gl_FragColor = vec4(c + (r - 0.5) / 255.0 * 1.6, 1.0);
}
