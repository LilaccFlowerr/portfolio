import type { DitherPalette } from '@/lib/dither/tokens'

/**
 * One floating 3D thing per project, raymarched one ray per dither cell.
 * Tones run from the cover's darkest ink (0) to its lightest (1).
 * Uniforms: yaw, pitch (radians), spin (seconds), base (tone of the backdrop).
 * Each thing defines vec2 thing(vec3 p): distance and albedo.
 */
const SHARED = `
float cvBox(vec3 p, vec3 b, float r) {
  vec3 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r;
}
vec2 cvRot(vec2 p, float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c) * p; }
vec2 cvAdd(vec2 a, float d, float m) { return d < a.x ? vec2(d, m) : a; }
`

const SCENE = `
vec3 cvTurn(vec3 v) {
  v.yz = cvRot(v.yz, pitch);
  v.xz = cvRot(v.xz, yaw);
  return v;
}
float field(vec2 uv, vec2 res, float t) {
  vec2 s = (uv - 0.5) * res / min(res.x, res.y) * 2.0;
  vec3 ro = cvTurn(vec3(0.0, 0.0, 6.0));
  vec3 rd = cvTurn(normalize(vec3(s * 1.42, -6.0)));
  float d = 3.5;
  float h = 1.0;
  float near = 9.0;
  vec3 p = ro;
  for (int i = 0; i < 70; i++) {
    p = ro + rd * d;
    h = thing(p).x;
    near = min(near, h);
    if (h < 0.003 || d > 9.0) break;
    d += h * 0.75;
  }
  // Backdrop: a soft halo and a few slow specks.
  float l = base + 0.2 * exp(-dot(s, s) * 1.1) * (base > 0.5 ? 0.6 : 1.0);
  vec2 g = floor((s + vec2(spin * 0.02, spin * 0.035)) * 9.0);
  if (hash21(g) > 0.975) l = base > 0.5 ? l - 0.3 : l + 0.4;
  if (h > 0.02) return clamp(l + 0.25 * exp(-near * 14.0) * (base > 0.5 ? -1.0 : 1.0), 0.0, 1.0);

  vec2 e = vec2(0.004, 0.0);
  vec3 n = normalize(vec3(
    thing(p + e.xyy).x - thing(p - e.xyy).x,
    thing(p + e.yxy).x - thing(p - e.yxy).x,
    thing(p + e.yyx).x - thing(p - e.yyx).x));
  // The light stays with the viewer, so turning shows every side.
  vec3 key = cvTurn(normalize(vec3(-0.6, 0.7, 0.55)));
  float diff = max(dot(n, key), 0.0);
  float rim = pow(1.0 - max(dot(n, -rd), 0.0), 2.5);
  float spec = pow(max(dot(reflect(rd, n), key), 0.0), 24.0);
  return clamp(thing(p).y * (0.28 + 0.85 * diff) + spec * 0.6 + rim * 0.4, 0.0, 1.0);
}
`

const PLANET = `
vec2 thing(vec3 p) {
  float r = length(p);
  float band = 0.62 + 0.3 * sin(p.y * 13.0 + sin(p.x * 4.0 + spin * 0.6) * 1.4);
  vec2 o = vec2(r - 0.78, band);
  vec3 q = p;
  q.xy = cvRot(q.xy, 0.38);
  float ring = max(abs(length(q.xz) - 1.2) - 0.2, abs(q.y) - 0.025);
  o = cvAdd(o, ring, 0.55 + 0.4 * step(0.0, sin(length(q.xz) * 48.0)));
  vec3 m = p - vec3(cos(spin * 0.7) * 1.55, 0.55, sin(spin * 0.7) * 1.55);
  return cvAdd(o, length(m) - 0.14, 1.0);
}
`

const CASSETTE = `
vec2 thing(vec3 p) {
  p.y -= sin(spin * 1.3) * 0.06;
  float body = cvBox(p, vec3(1.3, 0.82, 0.17), 0.09);
  float window = cvBox(p - vec3(0.0, 0.05, 0.2), vec3(0.88, 0.27, 0.1), 0.08);
  body = max(body, -window);
  vec2 o = vec2(body, abs(p.y - 0.52) < 0.16 && abs(p.x) < 1.0 ? 0.98 : 0.6);
  for (int i = 0; i < 2; i++) {
    vec3 q = p - vec3(i == 0 ? -0.5 : 0.5, 0.05, 0.11);
    q.xy = cvRot(q.xy, spin * 2.0);
    float r = length(q.xy);
    float teeth = step(0.3, cos(atan(q.y, q.x) * 6.0));
    float hub = max(abs(r - 0.17) - 0.05 - 0.035 * teeth, abs(q.z) - 0.07);
    o = cvAdd(o, hub, 1.0);
  }
  o = cvAdd(o, cvBox(p - vec3(0.0, -0.66, 0.04), vec3(0.66, 0.16, 0.19), 0.04), 0.35);
  return o;
}
`

const CUBES = `
vec2 thing(vec3 p) {
  vec2 o = vec2(9.0, 0.0);
  float wave = spin * 1.6;
  for (int i = 0; i < 8; i++) {
    float k = float(i);
    vec3 at = vec3(mod(k, 2.0), mod(floor(k / 2.0), 2.0), floor(k / 4.0)) - 0.5;
    float size = 0.33 + 0.07 * sin(wave + k * 0.8);
    o = cvAdd(o, cvBox(p - at * (1.02 + 0.14 * sin(wave * 0.5)), vec3(size), 0.06), 0.35 + mod(k * 3.0, 8.0) * 0.09);
  }
  return o;
}
`

const BLOOM = `
vec2 thing(vec3 p) {
  float a = atan(p.y, p.x) + spin * 0.5;
  float edge = 1.05 + 0.19 * cos(a * 8.0);
  vec2 q = vec2(length(p.xy) - edge + 0.16, abs(p.z) - 0.02);
  float flower = min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - 0.14;
  float r = length(p.xy);
  flower = max(flower, 0.15 - r);
  float groove = r < 0.62 ? 0.18 + 0.25 * step(0.0, sin(r * 70.0)) : 0.92;
  if (r < 0.3) groove = 0.8;
  return vec2(flower * 0.8, groove);
}
`

const CRESCENT = `
vec2 thing(vec3 p) {
  p.y -= sin(spin * 0.9) * 0.08;
  float moon = max(length(p) - 1.05, 0.95 - length(p - vec3(0.62, 0.34, 0.25)));
  float pock = sin(p.x * 9.0) * sin(p.y * 8.0) * sin(p.z * 9.0);
  vec2 o = vec2(moon * 0.9, 0.85 - 0.25 * step(0.25, pock));
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    vec3 q = p - vec3(0.55 + 0.35 * sin(k * 2.4), 0.25 + 0.5 * cos(k * 2.1), 0.3 * sin(k * 4.0));
    q.xz = cvRot(q.xz, spin * 1.5 + k);
    float star = (abs(q.x) + abs(q.y) + abs(q.z) - 0.13 - 0.03 * sin(spin * 2.0 + k * 2.0)) * 0.57;
    o = cvAdd(o, star, 1.0);
  }
  return o;
}
`

const make = (thing: string) => SHARED + thing + SCENE

export const COVERS = {
  Nebula: { field: make(PLANET), palette: ['#1b1030', '#6a4bb8', '#f5b0d3', '#fff4fb'] as DitherPalette, base: 0.08 },
  'tapes-deck': { field: make(CASSETTE), palette: ['#33204f', '#9d80e6', '#f5b0d3', '#fff4fb'] as DitherPalette, base: 0.66 },
  'dither-slint': { field: make(CUBES), palette: ['#1a0f2b', '#5a3d99', '#c4a1ff', '#fdf6fb'] as DitherPalette, base: 0.64 },
  Mira: { field: make(BLOOM), palette: ['#2a1030', '#a0507f', '#f08fbd', '#ffe3f1'] as DitherPalette, base: 0.1 },
  GloamOS: { field: make(CRESCENT), palette: ['#140d28', '#4a3480', '#b58cff', '#ffd9ec'] as DitherPalette, base: 0.14 },
}
