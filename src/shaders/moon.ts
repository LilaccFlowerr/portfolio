/** A full moon with craters, thin clouds drifting past and a few stars. */
export const MOON_FIELD = `
float moonHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float moonNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(moonHash(i), moonHash(i + vec2(1.0, 0.0)), f.x),
             mix(moonHash(i + vec2(0.0, 1.0)), moonHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float moonFbm(vec2 p) {
  return 0.5 * moonNoise(p) + 0.25 * moonNoise(p * 2.1) + 0.125 * moonNoise(p * 4.3) + 0.0625 * moonNoise(p * 8.7);
}

float field(vec2 uv, vec2 res, float t) {
  vec2 p = (uv - 0.5) * res / min(res.x, res.y) * 2.0;
  vec2 c = p - vec2(0.0, 0.1);
  float r = 0.68;
  float d = length(c);

  // sky, halo and stars
  float l = mix(0.08, 0.96, flip) + mix(0.3, -0.16, flip) * exp(-max(d - r, 0.0) * 4.0);
  vec2 cell = floor(p * 14.0);
  if (d > r + 0.1 && moonHash(cell) > 0.965) {
    float twinkle = 0.6 + 0.4 * sin(t * 1.7 + moonHash(cell + 3.0) * 6.28);
    float star = smoothstep(0.3, 0.0, length(fract(p * 14.0) - 0.5)) * twinkle;
    l = mix(l, mix(1.0, 0.3, flip), star);
  }

  // the disc: lit from the upper left, with seas and craters
  if (d < r) {
    float limb = sqrt(max(0.0, 1.0 - d * d / (r * r)));
    float light = 0.9 - 0.22 * smoothstep(-0.5, 0.8, c.x - c.y) - 0.14 * (1.0 - limb);
    light -= 0.34 * smoothstep(0.44, 0.68, moonFbm(c * 3.2 + 7.0));
    for (int i = 0; i < 7; i++) {
      float k = float(i);
      vec2 at = vec2(moonHash(vec2(k, 1.0)), moonHash(vec2(k, 2.0))) * 0.9 - 0.45;
      float size = 0.035 + 0.075 * moonHash(vec2(k, 3.0));
      vec2 q = c - at;
      float rim = smoothstep(0.022, 0.0, abs(length(q) - size));
      light -= 0.1 * smoothstep(size, size - 0.02, length(q));
      light += rim * 0.22 * clamp((q.y - q.x) / size, -1.0, 1.0);
    }
    l = light * mix(1.0, 0.76, flip);
  }

  // two bands of cloud sliding across
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float y = p.y + 0.38 - 0.62 * k;
    float wisp = moonFbm(vec2(p.x * 1.6 - t * (0.05 + 0.03 * k), y * 7.0 + k * 9.0));
    float cloud = smoothstep(0.34, 0.62, wisp) * exp(-y * y * 38.0);
    l = mix(l, mix(0.34, 0.7, flip), cloud);
  }
  return mix(l, 1.0 - l, flip);
}
`
