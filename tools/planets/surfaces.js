// Building blocks for surfaces that are worked out once, at full detail.
export const terrain = /* glsl */ `
const mat3 RR = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);
float land(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 9; i++) { s += a * vnoise(p); p = RR * p * 2.03 + 1.7; a *= .5; } return s; }
float peaks(vec3 p) { float s = 0., a = .55, w = 1.; for (int i = 0; i < 8; i++) { float n = 1. - abs(vnoise(p) * 2. - 1.); n *= n * w; s += a * n; w = clamp(n * 1.9, 0., 1.); p = RR * p * 2.1 + 3.1; a *= .5; } return s; }
vec3 bend3(vec3 p) { return vec3(land(p), land(p + 7.3), land(p + 13.1)) - .5; }
float craters(vec3 p, float few) {
  vec3 i = floor(p), f = fract(p); float h = 0.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z), o = hash3(i + g); if (hash(i + g + 9.) < few) continue;
    float R = .14 + .30 * o.z * o.z, r = length(g + .2 + o * .6 - f) / R; if (r > 1.9) continue;
    h += R * (r < 1. ? (r * r - 1.) * .8 + .22 * r : 0.) + R * .30 * exp(-(r - 1.) * (r - 1.) * 22.);
  }
  return h;
}
float towns(vec3 d, float people) { return step(.74, hash(floor(d * 250.))) * smoothstep(.50, .70, land(d * 8. + 50.)) * people; }
mat3 roll(vec3 a, float t) { float s = sin(t), c = cos(t), k = 1. - c; return mat3(k*a.x*a.x+c, k*a.x*a.y+a.z*s, k*a.z*a.x-a.y*s, k*a.x*a.y-a.z*s, k*a.y*a.y+c, k*a.y*a.z+a.x*s, k*a.z*a.x+a.y*s, k*a.y*a.z-a.x*s, k*a.z*a.z+c); }
float weather(vec3 d, float clear) {
  for (int i = 0; i < 5; i++) { vec3 a = normalize(hash3(vec3(float(i) * 3.7, 2., 8.)) - .5); a.y *= .55; a = normalize(a); float q = 1. - dot(a, d); d = roll(a, (a.y > 0. ? 1. : -1.) * 3.6 * exp(-q * 26.)) * d; }
  vec3 w = bend3(d * 2.4); float a = land(d * vec3(1.9, 3.1, 1.9) + w * 1.7), b = land(d * 9. + w * 3.);
  return smoothstep(clear, clear + .26, a) * smoothstep(.24, .62, b + (a - clear) * 1.6);
}`

// Each surface fills colour, height, lights at night, roughness, metal and
// clouds for a direction d.
export const surfaces = {
  'loralaiops': `void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec3 w = bend3(d * 1.4); float a = land(d * 1.5 + w * 1.2), b = peaks(d * 2.5 + w * .9), high = smoothstep(.45, .66, a);
      h = .28 + .26 * high + .40 * b * mix(.22, 1., high); float wet = smoothstep(.42, .60, land(d * 2.2 + 20. + w)) * smoothstep(.86, .40, abs(d.y));
      vec3 sand = mix(vec3(.36, .245, .140), vec3(.215, .135, .075), land(d * 6.)), green = mix(vec3(.045, .054, .021), vec3(.115, .118, .050), land(d * 17.));
      c = mix(sand, green, wet * smoothstep(.62, .36, h)); c = mix(c, vec3(.165, .135, .108), smoothstep(.46, .72, h) * .85);
      float riv = abs(land(d * 2.3 + w * 1.3 + 40.) - .5); c = mix(c, green * .8, smoothstep(.020, .003, riv) * (1. - high)); h -= .07 * smoothstep(.022, .0, riv) * (1. - high);
      float ice = smoothstep(.88, .95, abs(d.y) + (land(d * 5.) - .5) * .22); c = mix(c, vec3(.66, .69, .71), ice); c *= .62 + .76 * land(d * 38.);
      e = towns(d, wet) * 1.2; r = .92; k = weather(d, .53) * .8; }`,
  'kaamlo-web': `void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec3 w = d + .016 * bend3(d * 6.); vec3 a = cells(w * 4.2), b = cells(w * 15.), s = cells(w * 46.);
      float ground = smoothstep(.40, .415, land(d * 1.7 + 2.)), busy = smoothstep(.36, .62, land(d * 2.6 + 8.));
      float road = smoothstep(.030, .008, a.y), lane = smoothstep(.060, .015, b.y), alley = smoothstep(.12, .03, s.y);
      h = .34 + ground * (.10 + .10 * b.z * busy + .09 * s.z * busy - .05 * alley); vec3 built = mix(vec3(.060, .057, .055), vec3(.20, .185, .165), s.z * .6 + b.z * .4) * mix(.7, 1.15, land(d * 20.));
      c = mix(vec3(.006, .012, .018), mix(built, vec3(.050, .055, .032), smoothstep(.52, .40, land(d * 5. + 30.)) * (1. - busy)), ground); c = mix(c, vec3(.022), max(road, max(lane * .7, alley * .5)) * ground);
      float lamp = hash(floor(d * 270.)); e = ground * (road * (.8 + .7 * lamp) + lane * (.25 + .5 * busy) * step(.35, lamp) + step(.62, lamp) * step(.10, s.y) * (.10 + .75 * busy * busy)); r = mix(.14, .74, ground); m = .12 * ground; k = weather(d, .58) * .6; }`,
  'kaamlo-android': `void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec3 w = bend3(d * 1.3); float a = land(d * 1.3 + w * .8), b = peaks(d * 2.1 + w), dark = smoothstep(.49, .62, land(d * 1.8 + w * 1.6 + 14.));
      h = .30 + .30 * a + .22 * b * smoothstep(.42, .62, a) + craters(d * 3.6, .55) * .42 + craters(d * 9. + 3., .45) * .34 + craters(d * 23. + 6., .4) * .20;
      float x = abs(land(d * 1.35 + w * 1.4 + 33.) - .5), rift = smoothstep(.030, .004, x) * smoothstep(.42, .56, land(d * 1.2 + 60.)); h -= .30 * rift;
      c = mix(vec3(.255, .098, .046), vec3(.46, .245, .135), land(d * 3. + w * 2.)); c = mix(c, vec3(.070, .045, .040), dark * .78); c = mix(c, vec3(.13, .055, .034), rift * .8); c *= .60 + .80 * land(d * 34.);
      float ice = smoothstep(.93, .97, abs(d.y) + (land(d * 5.) - .5) * .16); c = mix(c, vec3(.70, .68, .66), ice); r = .94;
      e = towns(d, smoothstep(.030, .10, x) * smoothstep(.16, .08, x)) * 1.1; k = 0.; }`,
  'inkrush': `void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec3 w = bend3(d * 1.6); float a = land(d * 1.7 + w), b = land(d * 6. + w * 2.); c = mix(vec3(.43, .48, .52), vec3(.70, .715, .70), smoothstep(.3, .7, b)); c = mix(c, vec3(.40, .345, .29), smoothstep(.52, .70, land(d * 2.4 + 9. + w)) * .40);
      float cut = 0., lip = 0.; for (int i = 0; i < 5; i++) { float f = float(i), x = abs(fbm(d * (1.1 + f * .75) + f * 9. + w * .35) - .47 - .012 * f); cut = max(cut, smoothstep(.0052, .0008, x) * (1. - f * .12)); lip = max(lip, smoothstep(.016, .005, x)); }
      c = mix(c, vec3(.33, .28, .25), lip * .42); c = mix(c, vec3(.055, .085, .125), cut * .85); h = .5 + .16 * (b - .5) + .05 * lip - .16 * cut + craters(d * 11., .82) * .16; c *= .80 + .40 * land(d * 44.); r = mix(.42, .62, b); k = 0.; }`,
  'nafaflow': `vec4 panel(vec3 d, float S) { float la = asin(clamp(d.y, -1., 1.)) / 3.14159 + .5, lo = atan(d.x, d.z) / 6.28319 + .5, row = floor(la * S), n = max(3., floor(2. * S * sin((row + .5) / S * 3.14159) * (.5 + hash(vec3(row, S, 1.))))), col = floor(lo * n); vec2 f = vec2(fract(lo * n), fract(la * S)); vec2 g = min(f, 1. - f) * vec2(6.28319 / n * max(sin((row + .5) / S * 3.14159), .05), 3.14159 / S); return vec4(hash(vec3(row, col, S)), hash(vec3(col, S, row)), min(g.x, g.y) * S, f.x); }
    void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec4 a = panel(d, 30.), b = panel(d, 84.), s = panel(d, 210.); float grime = land(d * 4.), fine = land(d * 30.);
      float tone = a.x * .35 + b.x * .35 + s.x * .30; c = mix(vec3(.052, .062, .060), vec3(.215, .235, .225), tone * tone * 1.5) * mix(.55, 1.15, grime) * (.8 + .4 * fine); float seam = max(smoothstep(.10, .02, a.z), max(smoothstep(.16, .03, b.z) * .75, smoothstep(.3, .05, s.z) * .35));
      c *= 1. - .75 * seam; h = .4 + .10 * step(.55, a.y) + .10 * b.y * step(.4, b.x) + .05 * s.y - .08 * seam; r = .34 + .34 * s.x + .15 * grime; m = .85; e = step(.80, b.y) * step(.55, s.y) * step(.18, s.z) * (.4 + .9 * s.x) * step(.42, land(d * 3. + 5.)); k = 0.; }`,
  'campus-connect': `void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec3 s1 = normalize(vec3(.62, -.36, .70)), s2 = normalize(vec3(-.75, .28, .45)); vec3 p = d;
      float q1 = length((p - s1) * vec3(1., 1.9, 1.)), q2 = length((p - s2) * vec3(1., 1.8, 1.)); p = roll(s1, 5.5 * exp(-q1 * q1 * 60.)) * p; p = roll(s2, -5. * exp(-q2 * q2 * 150.)) * p;
      vec3 u = p * vec3(2.4, 10., 2.4); float a = land(u), b = land(u * vec3(2.2, 1.5, 2.2) + a * 3.4), y = p.y + (b - .5) * .050 + (land(p * vec3(5., 26., 5.) + b * 4.) - .5) * .022;
      float s = vnoise(vec3(y * 8., 1.2, 2.)) * .50 + vnoise(vec3(y * 21., 4., 9.)) * .32 + vnoise(vec3(y * 60., 6., 1.)) * .18;
      c = mix(vec3(.120, .075, .125), vec3(.340, .235, .330), smoothstep(.22, .46, s)); c = mix(c, vec3(.620, .530, .500), smoothstep(.44, .66, s)); c = mix(c, vec3(.70, .66, .64), smoothstep(.66, .80, s)); c = mix(c, c * vec3(.62, .60, .74), smoothstep(.45, .98, abs(d.y)));
      c = mix(c, vec3(.42, .20, .22), exp(-q1 * q1 * 95.) * .8); c = mix(c, vec3(.72, .68, .68), exp(-q2 * q2 * 330.) * .7); c *= .78 + .44 * b; h = .5 + .2 * (b - .5); r = .95; k = 0.; }`,
  'fusion-trail': `void surface(vec3 d, inout vec3 c, inout float h, inout float e, inout float r, inout float m, inout float k) {
      vec3 w = bend3(d * 1.5); float a = land(d * 1.35 + w * 1.3), dry = smoothstep(.518, .526, a), b = peaks(d * 3. + w) * smoothstep(.52, .64, a), near = smoothstep(.43, .52, a);
      vec3 sea = mix(vec3(.003, .010, .030), vec3(.010, .060, .085), near * near * near); float belt = 1. - smoothstep(.10, .45, abs(abs(d.y) - .38) + (land(d * 3.) - .5) * .5);
      vec3 grass = mix(vec3(.030, .050, .018), vec3(.085, .095, .042), land(d * 14.)), sand = mix(vec3(.30, .225, .135), vec3(.20, .135, .080), land(d * 9.)); vec3 soil = mix(grass, sand, belt * .85); soil = mix(soil, vec3(.13, .115, .10), smoothstep(.25, .6, b)); soil = mix(soil, vec3(.62, .65, .68), smoothstep(.55, .75, b + abs(d.y) * .3));
      c = mix(sea, soil * (.65 + .7 * land(d * 36.)), dry); float ice = smoothstep(.87, .91, abs(d.y) + (land(d * 4.) - .5) * .20); c = mix(c, vec3(.68, .73, .77), ice); dry = max(dry, ice);
      h = .4 + dry * .06 + b * .45; r = mix(.20, .9, dry); e = towns(d, dry * (1. - ice) * smoothstep(.45, .1, b)) * 1.2; k = weather(d, .475); }`,
}

// r gas, g branching lines, b fine structure, a stars
export const sky = `    void main() {
      vec3 d = normalize(vDir), w = vec3(fbm(d * 1.6), fbm(d * 1.6 + 9.), fbm(d * 1.6 + 17.)) - .5;
      float band = exp(-pow((dot(d, normalize(vec3(.35, .82, -.25))) + w.x * .5) * 2.3, 2.));
      float gas = smoothstep(.34, .92, fbm(d * 2.1 + w * 2.6)), lanes = smoothstep(.30, .72, fbm(d * 4.6 + w * 3.4 + 5.)), fine = fbm(d * 17. + w * 4.);
      float cloud = (gas * (.35 + .9 * band) + band * .28) * mix(.18, 1., lanes) * (.45 + 1.1 * fine);
      vec3 q = d * 2.1 + w * 1.4; float a = 1. - abs(fbm(q) * 2.06 - 1.), b = 1. - abs(fbm(q * 2.3 + 4.) * 2.06 - 1.);
      float vein = (pow(a, 150.) + .5 * pow(b, 190.) * smoothstep(.6, .95, a)) * smoothstep(.44, .74, fbm3(d * 1.2 + 21.));
      vec3 c = d * 130., i = floor(c), h = hash3(i); float s = step(.982, h.x) * smoothstep(.40, .0, length(fract(c) - .3 - h * .4)) * h.y * h.y;
      gl_FragColor = vec4(clamp(cloud, 0., 1.), clamp(vein, 0., 1.), fine, s);
    }`
