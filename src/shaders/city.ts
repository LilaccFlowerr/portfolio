/** Three layers of rooftops under a big moon, for the closing section. */
export const CITY_FIELD = `
float roof(float x, float seed, float w, float base, float vary, out vec2 cellPos, out float id) {
  id = floor(x / w) + seed;
  float r = hash21(vec2(id, seed * 1.7));
  float u = fract(x / w) - 0.5;
  float top = base + vary * r;
  float kind = hash21(vec2(id * 3.1, seed + 4.0));
  float a = abs(u);
  if (kind > 0.72) top += max(0.0, 0.32 - a) * w * 3.4;
  else if (kind > 0.46) top += max(0.0, 0.5 - a) * w * 0.9;
  else top += step(abs(u - 0.22), 0.07) * w * 0.28;
  cellPos = vec2(u * w, 0.0);
  return top;
}

float field(vec2 uv, vec2 res, float t) {
  float aspect = res.x / res.y;
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y);
  float drift = cityShift;
  float haze = pow(1.0 - uv.y, 1.6);
  float l = mix(0.02 + 0.34 * haze, 1.0 - 0.3 * haze, flip);
  float star = hash21(floor(uv * res) * 0.1373 + 3.7);
  if (flip < 0.5 && star > 0.9975 && uv.y > 0.45) l = 0.5 + 0.5 * sin(t * 1.5 + star * 9000.0);

  // On tall screens the moon is smaller and sits below the copy.
  float tall = step(aspect, 0.8);
  vec2 mp = p - vec2(min(aspect * 0.27, 0.95) - drift * 0.05, mix(0.66, 0.5, tall));
  mp *= mix(1.0, 1.9, tall);
  float moon = length(mp);
  if (moon < 0.235) {
    l = mix(0.95, 0.66, flip) - 0.25 * (1.0 - flip * 0.5) * smoothstep(0.0, 0.3, length(mp + vec2(-0.08, 0.05)));
    l -= (1.0 - flip) * 0.18 * step(length(mp - vec2(-0.07, 0.06)), 0.045);
    l -= (1.0 - flip) * 0.14 * step(length(mp - vec2(0.06, -0.09)), 0.03);
  } else l += mix(0.3, -0.16, flip) * exp(-(moon - 0.235) * 7.0);
  float cloud = smoothstep(0.52, 0.75, fbm(vec2(p.x * 1.1 + t * 0.012, p.y * 5.0)));
  l = mix(l, mix(0.24, 0.8, flip), cloud * 0.55 * smoothstep(0.35, 0.6, uv.y));

  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float w = 0.13 + 0.05 * k;
    float x = p.x + 40.0 + drift * (0.05 + 0.09 * k);
    vec2 c; float id;
    float top = roof(x, 11.0 + k * 37.0, w, 0.3 - 0.115 * k, 0.24 - 0.035 * k, c, id);
    if (uv.y < top) {
      l = mix(0.2 - 0.085 * k, 0.66 - 0.27 * k, flip);
      float px = 0.021 + 0.004 * k;
      vec2 g = vec2(c.x / px, (uv.y) / (px * 1.7));
      vec2 f = fract(g + 0.5) - 0.5;
      vec2 wid = floor(g + 0.5);
      // Ask for the roof above the window's own centre, so none are cut in half.
      vec2 c2; float id2;
      float over = roof(x - c.x + wid.x * px, 11.0 + k * 37.0, w, 0.3 - 0.115 * k, 0.24 - 0.035 * k, c2, id2);
      float lit = hash21(wid + id * 7.3);
      float on = step(0.7, lit) * step(0.12, fract(lit * 57.0 + floor(t * 0.25 + lit * 9.0) * 0.137));
      if (abs(wid.x * px) < w * 0.36 && wid.y * px * 1.7 < over - 0.05 - 0.02 * k && abs(f.x) < 0.27 && abs(f.y) < 0.27)
        l = mix(l, mix(0.95, 1.0, flip), on);
    }
  }
  // The top of the sky thins out into the section above.
  float ink = mix(l, 1.0 - l, flip);
  return ink * smoothstep(1.0, 0.8, uv.y);
}
`;
