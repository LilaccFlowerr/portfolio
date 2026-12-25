import type { Exhibit } from '../data'

/**
 * Objects on a dark table under one lamp, raymarched one ray per dither cell.
 * Every object defines:
 *   vec2 thing(vec3 p)                    distance and material number
 *   vec3 skin(vec3 p, float m, float t)   albedo, glow, gloss
 *   float spill(vec3 p, float t)          light it throws on the table
 * Uniforms: turn (radians), lamp (-1 to 1), develop (0 to 1), flip.
 */
const SHARED = `
float box(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
float rod(vec3 p, vec3 a, vec3 b, float r) {
  vec3 pa = p - a, ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0)) - r;
}
float drum(vec3 p, float r, float h) {
  vec2 d = vec2(length(p.xy) - r, abs(p.z) - h);
  return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
vec2 join(vec2 a, float d, float m) { return d < a.x ? vec2(d, m) : a; }
vec3 spun(vec3 p) {
  float c = cos(turn), s = sin(turn);
  return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
}
`

const SCENE = `
float reach(vec3 p) { return min(thing(spun(p)).x, p.y + 1.0); }

float shade(vec3 p, vec3 to, float far) {
  float open = 1.0;
  float d = 0.04;
  for (int i = 0; i < 22; i++) {
    float h = reach(p + to * d);
    open = min(open, 9.0 * h / d);
    d += clamp(h, 0.03, 0.25);
    if (open < 0.01 || d > far) break;
  }
  return clamp(open, 0.0, 1.0);
}

float field(vec2 uv, vec2 res, float t) {
  vec2 s = (uv - 0.5) * res / min(res.x, res.y) * 2.0;
  vec3 ro = vec3(0.0, 1.5, 5.4);
  vec3 f = normalize(vec3(0.0, -0.22, 0.0) - ro);
  vec3 r = normalize(cross(f, vec3(0.0, 1.0, 0.0)));
  vec3 rd = normalize(f * 3.3 + r * s.x + cross(r, f) * s.y);

  float d = 3.0;
  float h = 1.0;
  vec3 p = ro;
  for (int i = 0; i < 80; i++) {
    p = ro + rd * d;
    h = reach(p);
    if (h < 0.003 || d > 14.0) break;
    d += h * 0.85;
  }

  float l = 0.0;
  if (d < 14.0) {
    vec2 e = vec2(0.004, 0.0);
    vec3 n = normalize(vec3(
      reach(p + e.xyy) - reach(p - e.xyy),
      reach(p + e.yxy) - reach(p - e.yxy),
      reach(p + e.yyx) - reach(p - e.yyx)));
    vec3 q = spun(p);
    vec2 hit = thing(q);
    bool table = p.y + 1.0 < hit.x;
    vec3 look = table ? vec3(0.62, spill(q, t), 0.0) : skin(q, hit.y, t);

    vec3 bulb = vec3(lamp.x * 2.6, 3.1 + lamp.y * 0.6, 3.1 - lamp.y * 0.8);
    vec3 aim = normalize(vec3(lamp.x * 0.5, -0.7, 0.0) - bulb);
    vec3 to = bulb - p;
    float far = length(to);
    to /= far;
    float cone = smoothstep(0.87, 0.985, dot(-to, aim));
    float lit = max(dot(n, to), 0.0) * cone * shade(p + n * 0.01, to, far);
    float near = clamp(reach(p + n * 0.16) / 0.16, 0.0, 1.0);
    float rim = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
    l = look.x * (lit * 1.15 + 0.1 * near * (table ? cone : 1.0));
    l += look.z * (pow(max(dot(reflect(rd, n), to), 0.0), 26.0) * cone + 0.35 * rim);
    l += look.y;
    l *= mix(0.45, 1.0, near);
    l *= smoothstep(13.0, 6.0, d);
  }
  l = clamp(l, 0.0, 1.0);
  // A fresh print comes up slowly and unevenly, like in a tray.
  float grain = fbm(uv * 3.0 + 7.0);
  l *= smoothstep(0.0, 0.45, develop * 1.45 - grain);
  return mix(l, 1.0 - l * 0.96, flip);
}
`

/** The 4x4 Bayer matrix itself, every threshold a pillar. */
const BAYER = `
float two(vec2 c) { return mod(2.0 * c.x + 3.0 * c.y, 4.0); }
vec2 thing(vec3 p) {
  float base = box(p - vec3(0.0, -0.93, 0.0), vec3(1.02, 0.07, 1.02), 0.02);
  vec2 o = vec2(base, 0.0);
  for (int i = 0; i < 16; i++) {
    vec2 c = vec2(mod(float(i), 4.0), floor(float(i) / 4.0));
    float rank = 4.0 * two(mod(c, 2.0)) + two(floor(c / 2.0));
    float tall = 0.06 + rank * 0.043;
    vec3 at = vec3((c - 1.5) * 0.48, 0.0).xzy;
    o = join(o, box(p - at - vec3(0.0, tall - 0.86, 0.0), vec3(0.205, tall, 0.205), 0.02), 1.0 + rank);
  }
  return o;
}
vec3 skin(vec3 p, float m, float t) {
  float on = m > 0.5 ? smoothstep(0.75, 1.0, sin(t * 0.8 - m * 0.39)) : 0.0;
  return vec3(m < 0.5 ? 0.3 : 0.86, on * 0.22, 0.25);
}
float spill(vec3 p, float t) { return 0.0; }
`

const TRAM = `
vec2 thing(vec3 p) {
  p.y -= 0.02;
  vec2 o = vec2(box(p, vec3(0.46, 0.62, 1.3), 0.13), 1.0);
  o = join(o, box(p - vec3(0.0, 0.66, -0.1), vec3(0.3, 0.07, 0.8), 0.04), 2.0);
  o = join(o, box(p - vec3(0.0, -0.76, 0.0), vec3(0.36, 0.16, 1.02), 0.03), 0.0);
  o = join(o, rod(p, vec3(0.0, 0.7, -0.35), vec3(0.0, 0.92, 0.0), 0.022), 0.0);
  o = join(o, rod(p, vec3(0.0, 0.92, 0.0), vec3(0.0, 1.13, -0.3), 0.022), 0.0);
  o = join(o, rod(p, vec3(-0.26, 1.13, -0.3), vec3(0.26, 1.13, -0.3), 0.022), 0.0);
  float rails = length(vec2(abs(p.x) - 0.32, p.y + 1.01)) - 0.03;
  o = join(o, max(rails, abs(p.z) - 2.6), 3.0);
  return o;
}
vec3 skin(vec3 p, float m, float t) {
  p.y -= 0.02;
  if (m < 0.5) return vec3(0.22, 0.0, 0.3);
  if (m > 2.5) return vec3(0.7, 0.0, 0.8);
  if (m > 1.5) return vec3(0.5, 0.0, 0.1);
  vec3 c = vec3(p.y < -0.12 ? 0.42 : 0.88, 0.0, 0.3);
  if (abs(p.y + 0.12) < 0.025) c.x = 0.05;
  if (abs(p.x) > 0.44) {
    float w = abs(fract(p.z / 0.42 + 0.5) - 0.5);
    if (abs(p.y - 0.2) < 0.2 && w < 0.39 && abs(p.z) < 1.05) c = vec3(0.1, 0.72 + 0.12 * sin(floor(p.z / 0.42 + 0.5) * 9.0), 0.2);
  }
  if (abs(p.z) > 1.28) {
    if (abs(p.x) < 0.32 && abs(p.y - 0.17) < 0.2) c = vec3(0.06, 0.16, 0.7);
    if (abs(p.x) < 0.2 && abs(p.y - 0.46) < 0.045) c = vec3(0.1, step(0.3, fract(p.x * 14.0)) * 0.9, 0.0);
    if (p.z > 0.0 && length(vec2(abs(p.x) - 0.28, p.y + 0.32)) < 0.085) c = vec3(1.0, 1.0, 0.0);
  }
  return c;
}
float spill(vec3 p, float t) {
  float ahead = p.z - 1.2;
  if (ahead < 0.0) return 0.0;
  return 0.75 * smoothstep(0.3 + ahead * 0.35, ahead * 0.12, abs(p.x)) * exp(-ahead * 0.8);
}
`

const RADIO = `
vec2 thing(vec3 p) {
  p.y += 0.24;
  float body = box(p, vec3(1.12, 0.74, 0.34), 0.11);
  body = max(body, -drum(p - vec3(-0.48, -0.05, 0.36), 0.47, 0.06));
  vec2 o = vec2(body, 1.0);
  float r = length(p.xy - vec2(-0.48, -0.05));
  o = join(o, drum(p - vec3(-0.48, -0.05, 0.27 + 0.05 * smoothstep(0.1, 0.45, r)), 0.44, 0.02), 2.0);
  o = join(o, length(p - vec3(-0.48, -0.05, 0.27)) - 0.12, 0.0);
  o = join(o, drum(p - vec3(0.33, -0.36, 0.38), 0.13, 0.08), 3.0);
  o = join(o, drum(p - vec3(0.75, -0.36, 0.38), 0.13, 0.08), 3.0);
  float grip = length(vec2(length(max(abs(p.xy - vec2(0.0, 0.72)) - vec2(0.62, 0.16), 0.0)) - 0.1, p.z)) - 0.045;
  o = join(o, max(grip, 0.7 - p.y), 0.0);
  o = join(o, rod(p, vec3(0.95, 0.7, -0.2), vec3(1.25, 1.72, -0.35), 0.02), 3.0);
  o = join(o, length(p - vec3(1.25, 1.72, -0.35)) - 0.045, 3.0);
  return o;
}
vec3 skin(vec3 p, float m, float t) {
  p.y += 0.24;
  if (m < 0.5) return vec3(0.2, 0.0, 0.5);
  if (m > 2.5) return vec3(0.75, 0.0, 0.7);
  if (m > 1.5) {
    float r = length(p.xy - vec2(-0.48, -0.05));
    return vec3(0.3 + 0.25 * step(0.0, sin(r * 62.0 - t * 5.0)), 0.0, 0.2);
  }
  if (p.z > 0.33 && abs(p.x - 0.54) < 0.42 && abs(p.y - 0.28) < 0.2) {
    float x = p.x - 0.54;
    float tick = step(abs(fract(x * 11.0) - 0.5), 0.12) * step(0.33, p.y);
    float needle = step(abs(x - 0.3 * sin(t * 0.35)), 0.014);
    return vec3(0.1, 0.82 - 0.75 * max(tick, needle), 0.0);
  }
  return vec3(0.82, 0.0, 0.25);
}
float spill(vec3 p, float t) { return 0.0; }
`

const WEIGHT = `
vec2 thing(vec3 p) {
  vec2 o = vec2(length(p - vec3(0.0, -0.33, 0.0)) - 0.72, 1.0);
  o.x = max(o.x, -0.42 - p.y);
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    float a = sin(k * 2.4) * 0.3;
    vec3 q = p - vec3(sin(k * 5.1) * 0.06, -0.95 + k * 0.095, cos(k * 3.7) * 0.06);
    q.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * q.xz;
    o = join(o, box(q, vec3(0.95, 0.034, 1.12), 0.012), 2.0 + k);
  }
  return o;
}
vec3 skin(vec3 p, float m, float t) {
  if (m > 1.5) {
    float line = step(6.5, m) * step(abs(fract(p.z * 6.5) - 0.5), 0.1) * step(abs(p.x), 0.72);
    return vec3(0.9 - 0.6 * line, 0.0, 0.0);
  }
  // Marbled glass: a swirl that seems to sit inside the dome.
  vec3 q = normalize(p - vec3(0.0, -0.42, 0.0));
  float a = atan(q.z, q.x);
  float r = length(q.xz);
  float petal = sin(a * 5.0 + r * 5.0 + t * 0.15);
  float bloom = smoothstep(-0.25, 0.6, petal) * smoothstep(0.98, 0.5, r);
  float heart = smoothstep(0.2, 0.12, r);
  return vec3(0.22 + 0.4 * bloom, 0.03 + 0.34 * bloom + 0.4 * heart, 1.0);
}
float spill(vec3 p, float t) { return 0.0; }
`

const HANDHELD = `
vec3 tip(vec3 p) {
  p.y += 0.02;
  float c = cos(0.2), s = sin(0.2);
  return vec3(p.x, c * p.y + s * p.z, -s * p.y + c * p.z);
}
vec2 thing(vec3 p) {
  vec3 q = tip(p);
  vec2 o = vec2(box(q, vec3(0.7, 1.0, 0.17), 0.12), 1.0);
  float cross = min(box(q - vec3(-0.33, -0.36, 0.18), vec3(0.2, 0.07, 0.06), 0.015), box(q - vec3(-0.33, -0.36, 0.18), vec3(0.07, 0.2, 0.06), 0.015));
  o = join(o, cross, 0.0);
  o = join(o, drum(q - vec3(0.2, -0.44, 0.18), 0.095, 0.05), 2.0);
  o = join(o, drum(q - vec3(0.45, -0.3, 0.18), 0.095, 0.05), 2.0);
  o = join(o, rod(q, vec3(-0.14, -0.76, 0.17), vec3(0.0, -0.72, 0.17), 0.03), 0.0);
  o = join(o, rod(q, vec3(0.1, -0.76, 0.17), vec3(0.24, -0.72, 0.17), 0.03), 0.0);
  o = join(o, rod(p, vec3(0.0, -0.6, -0.1), vec3(0.0, -0.98, -0.62), 0.05), 0.0);
  return o;
}
float game(vec2 g, float t) {
  g = floor(g * vec2(40.0, 34.0));
  float l = 0.16;
  vec2 m = g - vec2(30.0, 25.0);
  if (length(m) < 5.0 && length(m - vec2(2.5, 1.5)) > 4.5) l = 1.0;
  if (hash21(g) > 0.985 && g.y > 12.0) l = 0.8;
  if (g.y < 6.0) l = g.y > 4.5 ? 1.0 : 0.4;
  // A block comes by, the runner jumps it.
  float beat = fract(t * 0.55);
  float x = 40.0 - beat * 48.0;
  if (abs(g.x - x) < 2.0 && g.y > 5.5 && g.y < 11.0) l = 0.9;
  float u = clamp((beat - 0.42) / 0.38, 0.0, 1.0);
  vec2 hero = g - vec2(9.0, 8.0 + 36.0 * u * (1.0 - u));
  if (abs(hero.x) < 2.5 && abs(hero.y) < 2.5) l = 1.0;
  if (length(hero - vec2(1.0, 1.0)) < 0.8) l = 0.0;
  return l;
}
vec3 skin(vec3 p, float m, float t) {
  vec3 q = tip(p);
  if (m < 0.5) return vec3(0.16, 0.0, 0.4);
  if (m > 1.5) return vec3(0.6, 0.12, 0.6);
  if (q.z > 0.15 && abs(q.x) < 0.58 && abs(q.y - 0.4) < 0.46) {
    vec2 g = (q.xy - vec2(-0.48, 0.02)) / vec2(0.96, 0.76);
    if (g.x > 0.0 && g.x < 1.0 && g.y > 0.0 && g.y < 1.0) return vec3(0.05, game(g, t) * 0.92, 0.15);
    return vec3(0.12, 0.0, 0.3);
  }
  if (q.z > 0.15 && q.x > 0.28 && q.y < -0.66 && q.y > -0.88 && fract((q.x + q.y * 0.3) * 13.0) < 0.4) return vec3(0.1, 0.0, 0.0);
  return vec3(0.8, 0.0, 0.25);
}
float spill(vec3 p, float t) { return 0.22 * exp(-length(p.xz - vec2(0.0, 0.7)) * 2.0); }
`

export const EVIDENCE = Object.fromEntries(
  Object.entries({ bayer: BAYER, tram: TRAM, radio: RADIO, weight: WEIGHT, handheld: HANDHELD }).map(
    ([name, thing]) => [name, SHARED + thing + SCENE],
  ),
) as Record<Exhibit, string>
