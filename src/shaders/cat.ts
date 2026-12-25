/** The suspect: a cat in a fedora in front of the moon. Eyes follow `look`,
 * `talk` opens the mouth and `mood` narrows the eyes. */
export const CAT_FIELD = `
float ell(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }

float tri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  float s = sign(e0.x * e2.y - e0.y * e2.x);
  vec2 v0 = p - a, v1 = p - b, v2 = p - c;
  float d0 = s * (v0.x * e0.y - v0.y * e0.x) / length(e0);
  float d1 = s * (v1.x * e1.y - v1.y * e1.x) / length(e1);
  float d2 = s * (v2.x * e2.y - v2.y * e2.x) / length(e2);
  return -min(d0, min(d1, d2));
}

float lay(float l, float d, float v) { return d < 0.0 ? v : l; }

float field(vec2 uv, vec2 res, float t) {
  vec2 p = (uv - 0.5) * res / min(res.x, res.y) * 2.0;
  float breathe = sin(t * 1.6) * 0.008;
  float l = mix(0.1, 1.0, flip);
  float moon = length(p - vec2(0.12, 0.16));
  float crater = 0.16 * smoothstep(0.02, -0.04, length(p - vec2(0.66, 0.42)) - 0.13)
    + 0.13 * smoothstep(0.02, -0.03, length(p - vec2(0.6, -0.1)) - 0.09);
  if (moon < 0.86) l = 0.8 - 0.34 * smoothstep(-0.6, 0.8, -p.y + p.x * 0.4) - crater;
  else l += mix(0.24, -0.1, flip) * exp(-(moon - 0.86) * 5.0);

  vec2 b = p - vec2(0.0, breathe);
  float rim = smoothstep(-0.3, 0.55, b.x) * 0.2;
  // coat, collar and tie
  float coat = max(ell(b - vec2(0.0, -1.18), vec2(0.86, 0.72)), -1.0);
  l = lay(l, coat, 0.1 + rim);
  l = lay(l, tri(b, vec2(-0.2, -0.5), vec2(0.2, -0.5), vec2(0.0, -0.98)), 0.72);
  l = lay(l, tri(b, vec2(-0.07, -0.52), vec2(0.07, -0.52), vec2(0.0, -1.1)), 0.3);
  l = lay(l, tri(b, vec2(-0.52, -0.62), vec2(-0.12, -0.44), vec2(-0.16, -0.98)), 0.4);
  l = lay(l, tri(b, vec2(0.52, -0.62), vec2(0.12, -0.44), vec2(0.16, -0.98)), 0.5);

  vec2 h = b - look * 0.03;
  float twitch = step(0.96, sin(t * 0.9)) * sin(t * 40.0) * 0.02;
  l = lay(l, tri(h, vec2(-0.54, -0.06), vec2(-0.16, 0.2), vec2(-0.56 + twitch, 0.6)), 0.06);
  l = lay(l, tri(h, vec2(0.54, -0.06), vec2(0.16, 0.2), vec2(0.56, 0.6)), 0.16);
  l = lay(l, tri(h, vec2(-0.46, 0.08), vec2(-0.26, 0.2), vec2(-0.5 + twitch, 0.47)), 0.42);
  l = lay(l, tri(h, vec2(0.46, 0.08), vec2(0.26, 0.2), vec2(0.5, 0.47)), 0.5);
  l = lay(l, ell(h - vec2(0.0, -0.14), vec2(0.57, 0.42)), 0.05 + rim);
  l = lay(l, ell(h - vec2(0.0, -0.3), vec2(0.2, 0.12)), 0.26);

  // hat
  vec2 hat = h - vec2(0.0, 0.3);
  hat = vec2(hat.x * 0.995 + hat.y * 0.1, -hat.x * 0.1 + hat.y * 0.995);
  float crown = max(abs(hat.x) - 0.33 + hat.y * 0.16, abs(hat.y - 0.2) - 0.22);
  crown = max(crown, -(length(hat - vec2(0.0, 0.52)) - 0.13));
  l = lay(l, crown, 0.2 + rim * 1.4);
  l = lay(l, max(crown, abs(hat.y - 0.07) - 0.055), 0.9);
  l = lay(l, ell(hat - vec2(0.0, -0.03), vec2(0.66, 0.085)), 0.08 + rim * 0.7);

  // eyes
  float shut = step(0.985, sin(t * 1.3 + 0.6));
  float blink = (1.0 - 0.5 * mood) * (1.0 - shut) + 0.06 * shut;
  vec2 g = look * vec2(0.06, 0.05);
  for (int i = 0; i < 2; i++) {
    float side = i == 0 ? -1.0 : 1.0;
    vec2 q = h - vec2(side * 0.24, -0.09);
    l = lay(l, ell(q, vec2(0.135, 0.13 * blink)), 1.0);
    if (blink > 0.2) {
      l = lay(l, max(ell(q - g, vec2(0.045, 0.1)), ell(q, vec2(0.135, 0.13 * blink))), 0.0);
      l = lay(l, length(q - g - vec2(0.008, 0.045)) - 0.02, 1.0);
    }
  }
  l = lay(l, tri(h, vec2(-0.045, -0.235), vec2(0.045, -0.235), vec2(0.0, -0.285)), 0.95);
  if (talk > 0.05) l = lay(l, ell(h - vec2(0.0, -0.36), vec2(0.06, 0.055 * talk)), 0.95);
  for (int i = 0; i < 2; i++) {
    vec2 q = vec2(abs(h.x), h.y + 0.26 + float(i) * 0.07);
    float w = abs(q.y + (q.x - 0.3) * (0.12 * float(i) - 0.06));
    if (q.x > 0.3 && q.x < 0.74 && w < 0.011) l = mix(0.85, 0.0, step(0.57, q.x) * step(moon, 0.86));
  }
  return mix(l, 1.0 - l, flip);
}
`;
