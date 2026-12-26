// Opaque surfel: a tiny disc lying in the surface, foreshortened by its normal,
// which keeps petal lips and folds razor-thin when seen edge-on.
in vec3 vColor;
in vec3 vNormal;
in float vAlpha;   // sprite size / disc size
in float vGlyph;
out vec4 outColor;

void main() {
  // the sprite is one pixel wider than the disc, leaving room for its soft rim
  vec2 p = (gl_PointCoord * 2.0 - 1.0) * vAlpha;
  p.y = -p.y;
  vec3 n = normalize(vNormal);
  float nz = max(abs(n.z), 0.3);
  float z = dot(n.xy, p) / nz * sign(n.z + 1e-5);
  float r = sqrt(dot(p, p) + z * z);
  float a = clamp(0.72 + (1.0 - r) / max(fwidth(r), 1e-4), 0.0, 1.0);
  if (a < 0.3) discard;
  outColor = vec4(vColor, a);
}
