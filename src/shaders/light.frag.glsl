// Additive light: soft spark, or one glyph from the atlas.
in vec3 vColor;
in vec3 vNormal;
in float vAlpha;
in float vGlyph;
out vec4 outColor;
uniform sampler2D uGlyphs;

void main() {
  float a;
  if (vGlyph > -0.5) {
    vec2 cell = vec2(mod(vGlyph, 6.0), floor(vGlyph / 6.0));
    a = texture(uGlyphs, (cell + gl_PointCoord) / 6.0).r;
  } else {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    a = pow(max(0.0, 1.0 - d), 1.6) + 0.55 * (1.0 - smoothstep(0.0, 0.5, d));
  }
  if (a < 0.004) discard;
  outColor = vec4(vColor * a * vAlpha, 0.0);
}
