/**
 * A silver pocket watch on a chain, raymarched one ray per dither cell.
 * Uniforms: handAngles (hour, minute, second in radians), watchPose
 * (tilt x, turn y, swing z), lamp (pointer, -1 to 1), hour (0 to 24, moves the sky behind), flip (0 = night: light is ink, 1 = morning).
 */
export const WATCH_FIELD = `
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

float ring(vec3 p, float R, float r) {
  return length(vec2(length(p.xy) - R, p.z)) - r;
}

float disc(vec3 p, float r, float h, float b) {
  vec2 d = vec2(length(p.xy) - r + b, abs(p.z) - h + b);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)) - b;
}

float chainLink(vec3 p) {
  p.y -= clamp(p.y, -0.075, 0.075);
  return ring(p, 0.075, 0.027);
}

float chain(vec3 p) {
  p.y -= 1.78;
  vec3 a = p;
  a.y -= 0.42 * max(floor(p.y / 0.42 + 0.5), 0.0);
  vec3 b = p;
  b.y -= 0.21;
  b.y -= 0.42 * max(floor(b.y / 0.42 + 0.5), 0.0);
  return min(chainLink(a), chainLink(b.zyx));
}

float watchMap(vec3 p) {
  float d = disc(p, 1.0, 0.2, 0.13);
  d = max(d, -disc(p - vec3(0.0, 0.0, 0.22), 0.85, 0.12, 0.01));
  d = min(d, ring(p - vec3(0.0, 0.0, 0.15), 0.92, 0.07));
  d = min(d, ring(p + vec3(0.0, 0.0, 0.2), 0.62, 0.03));
  float stem = max(length(p.xz) - 0.09, abs(p.y - 1.06) - 0.12);
  float teeth = cos(atan(p.z, p.x) * 14.0) * 0.012;
  float crown = max(length(p.xz) - 0.17 - teeth, abs(p.y - 1.2) - 0.075);
  d = min(d, min(stem, crown));
  d = min(d, ring(p - vec3(0.0, 1.45, 0.0), 0.21, 0.04));
  if (p.y > 1.4) d = min(d, chain(p));
  return d;
}

float hand(vec2 p, float a, float len, float w) {
  vec2 dir = vec2(sin(a), cos(a));
  float along = clamp(dot(p, dir), -0.1, len);
  float taper = mix(w, w * 0.45, clamp(along / len, 0.0, 1.0));
  return length(p - dir * along) - taper;
}

float dial(vec2 p) {
  float r = length(p);
  float l = 0.9 - 0.1 * smoothstep(0.55, 0.85, r);
  float a = atan(p.x, p.y);
  float hour = floor(a / 0.5235988 + 0.5);
  float at = hour * 0.5235988;
  vec2 q = vec2(p.x * cos(at) - p.y * sin(at), p.x * sin(at) + p.y * cos(at));
  float quarter = step(abs(mod(hour + 12.0, 3.0)), 0.1);
  float mark = max(abs(q.x) - mix(0.017, 0.042, quarter), abs(q.y - 0.67) - mix(0.055, 0.1, quarter));
  l = mix(l, 0.04, 1.0 - step(0.0, mark));
  l = mix(l, 0.25, 1.0 - step(0.011, abs(r - 0.8)));
  // The small window at six: a moon at night, a sun in the morning.
  vec2 m = p - vec2(0.0, -0.33);
  float w = length(m);
  if (w < 0.2) {
    l = 0.12;
    float orb = length(m - vec2(0.0, 0.01)) - 0.11;
    float bite = length(m - vec2(0.06, 0.05)) - 0.1;
    float shape = mix(max(orb, -bite), orb, flip);
    l = mix(l, 1.0, 1.0 - step(0.0, shape));
  }
  l = mix(l, 0.0, 1.0 - step(0.0, hand(p, handAngles.x, 0.4, 0.05)));
  l = mix(l, 0.0, 1.0 - step(0.0, hand(p, handAngles.y, 0.64, 0.034)));
  l = mix(l, 0.35, 1.0 - step(0.0, hand(p, handAngles.z, 0.7, 0.013)));
  l = mix(l, 0.0, 1.0 - step(0.075, r));
  l = mix(l, 1.0, 1.0 - step(0.03, r));
  return l;
}

vec3 pose(vec3 v) {
  v.xy = rot(watchPose.z) * v.xy;
  v.xz = rot(watchPose.y) * v.xz;
  v.yz = rot(watchPose.x) * v.yz;
  return v;
}

// Sun, moon, stars and a skyline. Returns how light the spot looks, 0 to 1.
float skyline(float x, float seed, float w, out float id) {
  id = floor(x / w);
  float u = fract(x / w) - 0.5;
  float r = hash21(vec2(id, seed));
  return r + step(abs(u), 0.12) * step(0.72, hash21(vec2(id, seed + 2.0))) * 0.45;
}

float sky(vec2 uv, vec2 res, vec2 s, float t) {
  float a = (hour - 6.0) / 12.0 * 3.14159265;
  float day = smoothstep(-0.3, 0.45, sin(a));
  float low = 1.0 - smoothstep(0.0, 0.5, abs(sin(a)));
  float l = mix(0.03 + 0.12 * (1.0 - uv.y), 0.5 + 0.22 * (1.0 - uv.y), day);
  // Morning and evening glow along the horizon.
  l += low * 0.42 * exp(-max(uv.y - 0.12, 0.0) * 4.5);
  l = mix(l, 0.92, day * flip);
  vec2 cell = floor(uv * res);
  float star = hash21(cell * 0.1373 + 3.7);
  if (star > 0.994) l = mix(l, 0.6 + 0.4 * sin(t * 1.7 + star * 9000.0), (1.0 - day) * step(0.25, uv.y));

  vec2 sun = s - vec2(-cos(a) * 0.98, sin(a) * 0.95 - 0.1);
  float sr = length(sun) + step(sin(a), -0.3) * 9.0;
  float rays = 0.5 + 0.5 * sin(atan(sun.y, sun.x) * 14.0 + t * 0.25);
  l += day * (0.3 * exp(-max(sr - 0.17, 0.0) * 5.0) + 0.16 * rays * exp(-sr * 2.2));
  if (sr < 0.17) l = mix(1.0, 0.45, flip);

  vec2 moon = s - vec2(cos(a) * 0.98, -sin(a) * 0.95 - 0.1);
  float mr = length(moon) + step(0.3, sin(a)) * 9.0;
  l += (1.0 - day) * 0.22 * exp(-max(mr - 0.15, 0.0) * 6.0);
  if (mr < 0.15 && length(moon - vec2(0.07, 0.05)) > 0.12) l = mix(0.96, l, day * 0.8);

  float cloud = smoothstep(0.55, 0.8, fbm(vec2(uv.x * res.x / res.y * 2.0 + hour * 0.16 + t * 0.01, uv.y * 6.0)));
  l = mix(l, mix(0.3, 0.95, day), cloud * 0.5 * smoothstep(0.3, 0.6, uv.y));

  float x = (uv.x - 0.5) * res.x / res.y + 20.0;
  for (int i = 0; i < 2; i++) {
    float k = float(i);
    float w = 0.075 + 0.02 * k;
    float id;
    float top = (0.15 - 0.075 * k) + 0.13 * skyline(x + k * 0.37, 5.0 + 31.0 * k, w, id);
    if (uv.y < top) {
      l = mix(mix(0.13, 0.04, k), mix(0.46, 0.27, k), day);
      vec2 g = vec2((x + k * 0.37) / 0.019, uv.y / 0.026);
      vec2 f = fract(g) - 0.5;
      float lit = hash21(floor(g) + id * 7.3 + k);
      if (lit > 0.74 && uv.y < top - 0.02 && abs(f.x) < 0.28 && abs(f.y) < 0.28) l = mix(l, 0.96, 1.0 - day);
    }
  }
  return l;
}

float field(vec2 uv, vec2 res, float t) {
  vec2 s = (uv - watchCenter) * res / min(res.x, res.y) * 2.0 / watchScale;
  vec3 pivot = vec3(0.0, 3.4, 0.0);
  vec3 ro = pose(vec3(0.0, 0.0, 6.0) - pivot) + pivot;
  vec3 rd = pose(normalize(vec3(s * 1.55, -6.0)));

  float glow = length(s - vec2(0.0, 0.05));
  // Smoke, lit by the lamp that follows the pointer.
  vec2 w = s * 0.55 + vec2(t * 0.03, -t * 0.05);
  float smoke = fbm(w + 0.7 * vec2(fbm(w + t * 0.02), fbm(w + 5.2)));
  vec2 lit = (uv - 0.5 - vec2(lamp.x, lamp.y) * 0.5) * res / min(res.x, res.y) * 2.0;
  float pool = 0.2 * exp(-dot(lit, lit) * 0.9) + 0.18 * exp(-max(glow - 0.8, 0.0) * 1.5);
  float shine = clamp(sky(uv, res, s, t) + pool * smoothstep(0.35, 0.85, smoke), 0.0, 1.0);
  float bg = mix(shine, 1.0 - shine, flip) * smoothstep(0.0, 0.1, uv.y);
  // Fade it out behind the copy, which sits on the left on wide screens.
  if (res.x > res.y * 1.1) bg *= smoothstep(0.36, 0.64, uv.x);

  float d = 4.2;
  float h = 1.0;
  vec3 p = ro;
  for (int i = 0; i < 64; i++) {
    p = ro + rd * d;
    h = watchMap(p);
    if (h < 0.003 || d > 8.5) break;
    d += h * 0.9;
  }
  if (h > 0.02) return bg;

  vec2 e = vec2(0.004, 0.0);
  vec3 n = normalize(vec3(
    watchMap(p + e.xyy) - watchMap(p - e.xyy),
    watchMap(p + e.yxy) - watchMap(p - e.yxy),
    watchMap(p + e.yyx) - watchMap(p - e.yyx)));
  vec3 r = reflect(rd, n);
  float l;
  if (p.z > 0.05 && p.z < 0.13 && length(p.xy) < 0.845 && n.z > 0.8) {
    l = dial(p.xy);
    float glare = smoothstep(0.1, 0.0, abs(r.x * 0.8 + r.y - 0.42));
    l = max(l, glare * 0.55);
  } else {
    // Fake studio: a sky, a dark horizon and one hard strip light.
    float sky = smoothstep(-0.15, 0.7, r.y);
    float strip = smoothstep(0.24, 0.12, abs(r.x + r.y * 0.35 - 0.3 - lamp.x * 0.35));
    float key = max(dot(n, normalize(vec3(-0.5, 0.8, 0.6))), 0.0);
    l = 0.1 + 0.36 * sky + 0.55 * strip + 0.3 * key * key;
    if (p.z < -0.14) {
      float a = atan(p.y, p.x);
      l *= 0.72 + 0.28 * step(0.0, sin(length(p.xy) * 46.0 + sin(a * 12.0) * 1.6));
    }
  }
  l = clamp(l, 0.0, 1.0);
  return mix(max(l, 0.05), 1.0 - l * 0.93, flip);
}
`;
