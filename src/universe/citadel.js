import { AdditiveBlending, DoubleSide, FrontSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Raycaster, ShaderMaterial, Vector3, Vector4 } from 'three'
import { light, noise, turn } from './glsl'
import { createArm, poses, STAFF } from './arms'
import { createFace } from './face'

export const RUNE = '#8fd3ff'

// How the raven is bent. uPart: -1 no bird at all, 0 body, 1 head, 2 a wing, 3 the tail.
// root: where a feather grows, and how far it turns when the wing closes or the tail opens.
export const flesh = /* glsl */ `attribute vec4 root; uniform mat4 uBody, uNeck, uLegs, uJoint[4]; uniform vec4 uLift; uniform vec3 uOpen; uniform vec2 uTwist, uTail; uniform float uPart, uPuff, uLoad, uSlot, uSide;
  void pose(inout vec3 p, inout vec3 n, vec4 how) {
    if (uPart < -.5) return;
    float kind = floor(how.y * 255. + .5), t = how.w;
    if (uPart > 2.5) { // round its own root, away from the middle
      float a = root.w * uTail.x * .62, c = cos(a), s = sin(a); vec3 k = vec3(0., .886, -.463), q = p - root.xyz; p = root.xyz + q * c + cross(k, q) * s + k * dot(k, q) * (1. - c); n = n * c + cross(k, n) * s + k * dot(k, n) * (1. - c);
    } else if (uPart > 1.5) {
      float along = p.x * uSide; if (root.w > 5.) { along = root.x * uSide;
      float bone = floor((root.w + 5.) * .1) - 1., a = (root.w - 10. * (bone + 1.)) * (1. - (bone < .5 ? uOpen.x : bone < 1.5 ? uOpen.y : uOpen.z)), c = cos(a), s = sin(a), soft = bone < .5 ? .35 : bone < 1.5 ? .55 : 1.;
      vec3 q = p - root.xyz; q.x *= uSide; n.x *= uSide; q.xz = vec2(q.x * c - q.z * s, q.x * s + q.z * c); n.xz = vec2(n.x * c - n.z * s, n.x * s + n.z * c);
      q.y += uLoad * soft * t * t + (how.z - .5) * uSlot * .030 * soft * smoothstep(0., .35, t); n.z += uLoad * soft * t * 5. * sign(n.y); n = normalize(n); q.x *= uSide; n.x *= uSide; p = root.xyz + q; }
      // Body, upper arm, forearm and hand share the skin around every joint.
      float w = mix(.008, .036, uOpen.x), e0 = smoothstep(-.034, .062, along), e1 = smoothstep(.088 - w, .088 + w, along), e2 = smoothstep(.196 - w, .196 + w, along); mat4 M = uJoint[0] * (1. - e0) + uJoint[1] * (e0 * (1. - e1)) + uJoint[2] * (e1 * (1. - e2)) + uJoint[3] * e2; p = (M * vec4(p, 1.)).xyz; n = normalize(mat3(M) * n); return;
    }
    if (kind < .5) p += n * t * (.4 + .6 * t) * uPuff * (.021 + .010 * sin(p.y * 83. + p.x * 97.));
    if (uPart > .5 && uPart < 2.5) return;
    if (uPart < .5) { // the shoulder lifts with the wing, and the folded feathers slide in under it
      float right = step(0., p.x), s = right * 2. - 1.; vec2 up = mix(uLift.xz, uLift.yw, right); vec3 q = p - vec3(s * .046, .258, .026); float w = smoothstep(.105, .010, length(q * vec3(.9, 1., .72))), a = s * up.x * w * .62, c = cos(a), sn = sin(a);
      q.xy = vec2(q.x * c - q.y * sn, q.x * sn + q.y * c); n.xy = vec2(n.x * c - n.y * sn, n.x * sn + n.y * c); q.x += s * .010 * w * up.y; q.y += .008 * w * up.x; p = q + vec3(s * .046, .258, .026); if (kind > 1.5) p.x -= s * .040 * smoothstep(.06, .34, up.y);
    }
    if (kind < 1.5) { float al = clamp((-.062 - p.z) / .22, 0., 1.3) * (uPart > 2.5 ? 1. : smoothstep(.235, .19, p.y)); float a = uTail.y * smoothstep(.0, .22, al), c = cos(a), s = sin(a); vec2 q = p.yz - vec2(.172, -.10); p.yz = vec2(q.x * c - q.y * s, q.x * s + q.y * c) + vec2(.172, -.10); n.yz = vec2(n.y * c - n.z * s, n.y * s + n.z * c); }
    float legs = uPart > 2.5 ? 1. : smoothstep(.028, .118, p.y), neck = uPart > 2.5 ? 0. : smoothstep(.285, .392, p.y + (p.z - .05) * .30);
    // A shake runs down the body as a wave.
    if (abs(uTwist.x) > .0001) { float a = uTwist.x * sin(uTwist.y - p.y * 6.) * legs, c = cos(a), s = sin(a); vec3 k = vec3(0., .5, .866), q = p - vec3(0., .20, -.01); p = q * c + cross(k, q) * s + k * dot(k, q) * (1. - c) + vec3(0., .20, -.01); n = n * c + cross(k, n) * s + k * dot(k, n) * (1. - c); }
    vec4 q = vec4(p, 1.); p = mix(mix((uLegs * q).xyz, (uBody * q).xyz, legs), (uNeck * q).xyz, neck);
    n = normalize(mix(mix(mat3(uLegs) * n, mat3(uBody) * n, legs), mat3(uNeck) * n, neck));
  }`

// One material for everything that was sculpted. The paint number says what it is:
// 1 steel, 2 gold, 3 wool, 4 leather, 5 dark, 6 runes, 7 rock, 8 woven band, 9 fleece,
// 10 wood, 11 feathers, 12 beak, 13 skin, 14 mail, 15 nail. cloth: seen from both sides.
export const sculpted = (uniforms, { low, rock = false, sway = 0, cloth = false, instanced = false, gone = false, bird = false, burns = false } = {}) => new ShaderMaterial({
  // Numbers and not separate programs: every program costs a new visitor time.
  uniforms: { ...uniforms, uSway: { value: sway }, ...(gone ? null : { uGone: { value: 0 } }) }, side: cloth ? DoubleSide : FrontSide, defines: { ROCK: rock ? 1 : 0, FINE: low ? 0 : 1, CLOTH: cloth ? 1 : 0, MANY: instanced ? 1 : 0, ...(bird ? { BIRD: 1 } : {}), ...(burns ? { BURNS: 1 } : {}) },
  vertexShader: /* glsl */ `${bird ? flesh : ''} attribute vec4 extra; uniform float uTime, uSway; varying vec3 vP, vN, vO; varying float vA, vI; varying vec2 vE; flat varying float vM; ${turn}
    void main() {
      vec3 p = position, n = normal; vA = extra.x; vE = extra.zw; vI = extra.y * 255. / 16.; vM = floor(vI + .5); vO = position;
      #ifdef BIRD
        pose(p, n, extra);
      #endif
      #ifdef USE_INSTANCING
        p = (instanceMatrix * vec4(p, 1.)).xyz; n = mat3(instanceMatrix) * n; vO += instanceMatrix[3].xyz * step(length(instanceMatrix[3].xyz), 1e4);
      #endif
      #if CLOTH == 1
      if (uSway == 1.) {
        // The wind runs down the cape in long waves. What lies on the rock stays there.
        float k = max(1.42 - p.y, 0.); k *= k * smoothstep(-.02, .30, p.y) * smoothstep(.10, .5, length(p.xz)); float t = uTime + p.x * .6;
        p.x += k * (.030 * sin(t * 1.25 + p.y * 3.4) + .010 * sin(t * 2.9 + p.y * 9. + p.x * 7.)); p.z += k * (.040 * sin(t * 1.02 + p.y * 2.6 + p.x * 3.) + .012 * sin(t * 2.6 + p.y * 8. - p.x * 9.));
      } else if (uSway == 2.) {
        float k = smoothstep(.93, .45, p.y); p.x += k * .010 * sin(uTime * 1.25 + p.y * 5. + p.z * 6.); p.z += k * .012 * sin(uTime * 1.05 + p.x * 8.);
      }
      #endif
      vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * n; gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: /* glsl */ `varying vec3 vP, vN, vO; varying float vA, vI; varying vec2 vE; flat varying float vM; uniform float uTime, uRunes, uPalm, uHeat; uniform vec4 uFireAt; uniform vec3 uPalmAt, uPalmCol, uRuneCol, uCloth; uniform float uGone; ${burns ? 'uniform vec4 uWave;' : ''} ${noise} ${light}
    // Three cords that run over and under each other, between two edges of cord.
    float weave(vec2 p) {
      float h = .10 + .10 * sin(p.x * 50.3) * sin(p.y * 18.), a = abs(p.y); h = max(h, sqrt(max(0., 1. - pow((a - .86) / .13, 2.))) * (.62 + .10 * sin(p.x * 75.4 + p.y * 20.)));
      for (int i = 0; i < 3; i++) { float f = (p.x + float(i) / 3.) * 6.28318, d = (p.y - .46 * sin(f)) / .215; if (abs(d) < 1.) h = max(h, sqrt(1. - d * d) * (.72 + .28 * cos(f * 2. + 1.57)) * (.92 + .08 * sin((p.x * 6. + d) * 18.))); }
      return h;
    }
    void main() {
      vec3 N = normalize(vN), V = cameraPosition - vP; float dist = length(V); V /= dist;
      float m = vI > 2. && vI < 3. ? 2. + step(2.5, vI) : vM, ao = vA; vec3 base = vec3(.1), glow = vec3(0.); float rough = .6, metal = 0.;
      #if CLOTH == 1
        if (!gl_FrontFacing) { N = -N; if (m != 8.) ao = vE.y; } { float nv = dot(N, V); if (nv < .04) N = normalize(N + V * (.04 - nv)); }
      #endif
      #if ROCK == 0
        #ifdef BURNS
          // Glowing metal: a ragged edge of embers that runs over the piece
          float part = clamp((dot(vP, uWave.xyz) - uWave.w) * .72 + fbm3(vO * 16.) * .52 - .12, 0., 1.), gone = part - uGone * 1.12 + .06; if (gone < 0.) discard; float hot = step(.001, uGone); glow += (vec3(3.2, 1.05, .22) * smoothstep(.055, .0, gone) + vec3(1.1, .22, .03) * smoothstep(.22, .0, gone) * (.5 + .5 * vnoise(vO * 60. + uTime))) * hot;
        #else
        float gone = fbm3(vP * 9.) - uGone * 1.02 + .02; if (gone < 0.) discard; glow += uRuneCol * smoothstep(.06, .0, gone) * step(.001, uGone) * 2.;
        #endif
      #endif
      #if ROCK == 1
        float a = fbm3(vO * 2.3), b = vnoise(vO * 13.), c = vnoise(vO * vec3(3., 16., 3.));
        #if FINE == 1
          vec3 q = vO * 7.; float s = fbm3(q); vec3 g = vec3(fbm3(q + vec3(.22, 0., 0.)), fbm3(q + vec3(0., .22, 0.)), fbm3(q + vec3(0., 0., .22))) - s;
          vec3 q2 = vO * 31.; float s2 = fbm3(q2); g += (vec3(fbm3(q2 + vec3(.3, 0., 0.)), fbm3(q2 + vec3(0., .3, 0.)), fbm3(q2 + vec3(0., 0., .3))) - s2) * .5;
          N = normalize(N - (g - N * dot(g, N)) * 1.25);
        #endif
        base = mix(vec3(.026, .029, .031), vec3(.092, .094, .092), a * .65 + b * .2 + c * .15); rough = .95;
        // Snow that settled on everything that faces up.
        float snow = smoothstep(.62, .86, N.y + (a - .5) * .5); base = mix(base, vec3(.34, .37, .41), snow * .55) * mix(.55, 1., ao); rough = mix(rough, .7, snow);
      #else
        // Creases and weave in the cloth, scratches and dents in the metal, only close up.
        float close = smoothstep(9., 2., dist);
        if (m == 4.) { vec3 q = vO * vec3(24., 11., 24.); float s = fbm3(q); vec3 g = vec3(fbm3(q + vec3(.35, 0., 0.)), fbm3(q + vec3(0., .35, 0.)), fbm3(q + vec3(0., 0., .35))) - s; N = normalize(N - g * 1.9); }
        if (m == 3.) N = normalize(N + (sin(vO * vec3(1500.)) * .16 + (vec3(vnoise(vO * 160.), vnoise(vO * 160. + 9.), vnoise(vO * 160. + 21.)) - .5) * .34) * smoothstep(2.4, .7, dist));
        if (m == 1. || m == 2.) { vec3 q = vO * 46.; float s = fbm3(q); vec3 g = vec3(fbm3(q + vec3(.3, 0., 0.)), fbm3(q + vec3(0., .3, 0.)), fbm3(q + vec3(0., 0., .3))) - s; N = normalize(N - g * .42 * close); }
        float grain = vnoise(vO * 190.), wear = fbm3(vO * 17.);
        if (m == 1.) { float scar = smoothstep(.030, .0, abs(fbm3(vO * vec3(34., 90., 34.) + 3.) - .5)) * step(.52, wear); base = mix(vec3(.105, .112, .122), vec3(.40, .415, .43), smoothstep(.25, .75, wear)); base = mix(base, vec3(.075, .060, .045), smoothstep(.75, .25, ao) * .8); base = mix(base, vec3(.62), scar * .5); rough = .40 + .30 * (1. - wear) + .10 * grain - .12 * scar; metal = 1.; }
        else if (m == 2.) { base = mix(vec3(.24, .145, .055), vec3(.72, .48, .20), wear) * mix(.38, 1., ao); rough = .30 + .26 * (1. - wear); metal = 1.; }
        else if (m == 3.) { base = uCloth * (.80 + .22 * wear + .20 * fbm3(vO * 6.) + .22 * (grain - .5)) * mix(.55, 1., ao); rough = .92; }
        else if (m == 8.) { // gold thread, woven
          vec2 q = vec2(vE.x, vE.y * 2. - 1.); float h = weave(q), e = .03; vec2 g = vec2(weave(q + vec2(e, 0.)) - h, weave(q + vec2(0., e * 2.)) - h) * step(.02, close); vec3 T = normalize(dFdx(vP) * dFdy(vE.y) - dFdy(vP) * dFdx(vE.y) + 1e-6), B = normalize(cross(N, T)); N = normalize(N - (T * g.x + B * g.y) * 2.2);
          base = mix(vec3(.020, .024, .036), mix(vec3(.30, .185, .070), vec3(.78, .53, .23), h), smoothstep(.22, .42, h)); metal = smoothstep(.22, .42, h) * .9; rough = .42 + .15 * grain; ao *= .35 + .65 * h; }
        else if (m == 9.) { float f = vnoise(vO * 420.), c = vnoise(vO * 90.); N = normalize(N + (vec3(f, vnoise(vO * 380. + 5.), vnoise(vO * 400. + 11.)) - .5) * 1.5); base = mix(vec3(.05, .042, .036), vec3(.26, .225, .19), f * .6 + c * .4); ao *= .4 + .6 * f; rough = .95; }
        else if (m == 13.) { // skin: fine lines that cross each other, veins, redder knuckles
          float pore = vnoise(vO * 1500.), blotch = fbm3(vO * 70.), l1 = abs(vnoise(vO * vec3(900., 420., 900.)) * 2. - 1.), l2 = abs(vnoise(vO * vec3(420., 900., 700.) + 7.) * 2. - 1.), fine = min(l1, l2);
          vec3 g = vec3(vnoise(vO * 1500. + vec3(.6, 0., 0.)) - pore, vnoise(vO * 1500. + vec3(0., .6, 0.)) - pore, vnoise(vO * 1500. + vec3(0., 0., .6)) - pore); N = normalize(N - g * .20 * close + (vec3(l1, l2, blotch) - .5) * .10 * close);
          base = mix(vec3(.44, .235, .150), vec3(.56, .325, .215), blotch) * (.90 + .14 * smoothstep(.0, .35, fine)) * (.95 + .10 * pore); base = mix(base, vec3(.50, .20, .145), smoothstep(.85, .35, ao) * .45); rough = .50 + .10 * blotch; }
        else if (m == 15.) { base = vec3(.62, .40, .32); rough = .26; }
        else if (m == 14.) { // rings of iron, every one through its neighbours
          vec2 q = vec2(atan(vO.x, vO.z) / 6.28318 * (length(vO.xz) > .085 ? 92. : 44.), vO.y / .0072); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5; float ring = abs(length(f * vec2(1., 1.05)) - .36), on = smoothstep(.17, .06, ring);
          float far = smoothstep(1.6, 4.5, dist); vec3 T = normalize(cross(vec3(0., 1., 0.), N)), U = cross(N, T); vec2 d = normalize(f + 1e-4) * sign(length(f) - .36) * smoothstep(.0, .14, ring) * (1. - far); N = normalize(N + (T * d.x + U * d.y) * .85 * on); on = mix(on, .55, far);
          base = mix(vec3(.010, .010, .011), mix(vec3(.16, .165, .175), vec3(.42, .43, .45), wear), on); metal = .92; rough = mix(.8, .36, on); ao *= mix(.45, 1., on); }
        else if (m == 4.) { float cr = fbm3(vO * 60.); N = normalize(N + (vec3(cr, vnoise(vO * 120.), vnoise(vO * 90. + 4.)) - .5) * .5); base = mix(vec3(.030, .018, .011), vec3(.095, .056, .032), wear) * (.6 + .6 * cr); rough = .62; }
        else if (m == 6.) { float beat = .75 + .25 * sin(uTime * 1.7 + vO.x * 9. + vO.y * 5.); base = vec3(.03, .04, .05); float face_ = max(dot(N, V), 0.), deep = fbm3(vO * 120. + V * .8); glow = uRuneCol * uRunes * beat * (.16 + 1.25 * pow(face_, 3.) * (.35 + .9 * deep) + .9 * pow(1. - face_, 3.)); rough = .12; }
        else if (m == 10.) { float ring = fbm3(vO * vec3(9., .9, 9.)), line = vnoise(vO * vec3(46., 2.2, 46.)); vec3 g = vec3(vnoise(vO * vec3(46., 2.2, 46.) + vec3(.4, 0., 0.)) - line, 0., vnoise(vO * vec3(46., 2.2, 46.) + vec3(0., 0., .4)) - line); N = normalize(N - g * 1.1); base = mix(vec3(.022, .015, .011), vec3(.115, .078, .052), ring * .6 + line * .4) * mix(.4, 1., ao); rough = .78 - .15 * line; }
        else if (m == 11.) { float barb = vnoise(vec3(vO.x * 420., vO.y * 260. + vO.z * 420., vO.z * 60.)); N = normalize(N + (vec3(barb, vnoise(vO * 300.), vnoise(vO * 260. + 3.)) - .5) * .42 * close); float nv = max(dot(N, V), 0.); base = mix(vec3(.0045, .0052, .0075), mix(vec3(.018, .030, .075), vec3(.045, .016, .070), vnoise(vO * 18.)), pow(1. - nv, 1.6)); rough = .62 + .18 * barb; ao *= .55; }
        else if (m == 0.) { // a feather: barbs that run out from the quill, and a cold shine at the edge
          float u = vE.x * 2. - 1., t = vE.y, s = t * 30. + abs(u) * 9., barb = abs(fract(s) - .5) * 2.; vec3 side = normalize(cross(N, vec3(.31, .9, .3)));
          N = normalize(N + side * (barb - .5) * .30 * close + (vec3(vnoise(vO * 420.), vnoise(vO * 380. + 3.), vnoise(vO * 400. + 7.)) - .5) * .22 * close);
          float nv = max(dot(N, V), 0.), edge = pow(1. - nv, 1.7), big = step(.5, vI * 16.), quill = smoothstep(.11, .02, abs(u)) * step(.02, t);
          base = mix(vec3(.0050, .0056, .0080), mix(vec3(.016, .036, .085), vec3(.050, .018, .075), vnoise(vO * 22.)), clamp(edge + .10, 0., 1.)) * (.65 + .55 * barb); base = mix(base, vec3(.030, .028, .026), quill * .55); rough = .30 + .20 * (1. - barb); ao *= .34 + .66 * smoothstep(.0, .55, t);
          // Wing and tail: a horn shaft that stands out, and shade where one feather goes under the next
          float rib = smoothstep(.13, .05, abs(u)) * smoothstep(1., .55, t) * big; base = mix(base * (1. - .28 * big), vec3(.052, .044, .038), rib * .75); rough = mix(rough + .14 + .06 * big, .40, rib); metal = .58 + .16 * big; // black swallows the lamplight
           ao *= 1. - big * .62 * smoothstep(.50, 1., abs(u)) * (.6 + .4 * vnoise(vec3(t * 9., u * 3., vO.x * 40.)));
        }
        else if (m == 12.) { base = vec3(.010, .010, .012) * (.7 + .6 * wear); rough = .30 + .2 * grain; if (abs(vO.x) > .028) { float s = fract(vO.y * 210. + vO.z * 170.) - .5; N = normalize(N + vec3(0., s * .5, s * .4) * close); base *= .7 + .9 * smoothstep(.5, .1, abs(s)); rough = .42; } }
        else { base = vec3(.008); rough = 1.; }
        glow += vec3(2.4, .55, .10) * uHeat * step(m, 2.5) * step(.5, m) * (.35 + .9 * wear) * (.35 + .65 * ao);
      #endif
      vec3 c0 = shade(N, V, base, rough, metal, ao * ao);
      if (uFireAt.w > .001) { vec3 L = uFireAt.xyz - vP; float d2 = dot(L, L); vec3 l = L / sqrt(d2); c0 += lamp(N, V, l, vec3(9., 3.9, 1.25) * uFireAt.w / (d2 + .35), base * (1. - metal), mix(vec3(.04), base, metal), max(rough * rough, .06)) * mix(.25, 1., ao); }
      #if ROCK == 0
        if (m == 0. || m == 11.) { float lit = dot(c0, vec3(.3, .5, .2)); c0 = mix(c0, lit * vec3(.74, .80, 1.10), .82 * smoothstep(.004, .08, lit)) / (1. + 13. * lit); } // a raven stays black, and shines blue
        if (m == 13.) { float kd = dot(N, uKeyDir), rd = dot(N, uRimDir); c0 += base * ao * (uKeyCol * vec3(.115, .030, .014) * smoothstep(-.42, .20, kd) * smoothstep(.75, .0, kd) + uRimCol * vec3(.060, .016, .008) * smoothstep(-.42, .25, rd) * smoothstep(.75, .0, rd)); }
        if (m == 3.) c0 += uRimCol * pow(1. - max(dot(N, V), 0.), 3.) * max(dot(N, uRimDir) + .35, 0.) * vec3(.022, .034, .042) * ao * ao;
        // light from the open hand
        vec3 L = uPalmAt - vP; float d2 = dot(L, L); vec3 l = L / sqrt(d2);
        c0 += (base * .5 + mix(vec3(.04), base, metal) * pow(max(dot(reflect(-V, N), l), 0.), 9.)) * max(dot(N, l) * .8 + .2, 0.) * uPalmCol * 1.6 * uPalm * ao / (d2 * 9. + .06);
      #endif
      gl_FragColor = vec4(haze(c0 + glow, dist, -V), 1.);
    }`,
})

// Fur: the same shape drawn many times, a little further out each time, and only
// where a hair is.
export function furOf(geometry, uniforms, low) {
  const layers = low ? 14 : 34
  const g = new InstancedBufferGeometry()
  for (const k of ['position', 'normal', 'extra']) g.setAttribute(k, geometry.attributes[k])
  g.setIndex(geometry.index)
  g.setAttribute('layer', new InstancedBufferAttribute(Float32Array.from({ length: layers }, (_, i) => (i + 0.5) / layers), 1))
  g.instanceCount = layers
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `attribute vec4 extra; attribute float layer; uniform float uTime; varying vec3 vP, vN, vO; varying float vL, vA;
      void main() { vL = layer; vA = extra.x; vO = position; vec3 comb = normalize(vec3(position.x * .35, -1., position.z * .35)); float k = layer * layer, cut = mix(.22, 1., smoothstep(.115, .19, length(position.xz))); vec3 wind = vec3(sin(uTime * 1.4 + position.y * 9. + position.x * 5.), 0., cos(uTime * 1.1 + position.x * 8.)) * .10;
        vec3 p = position + (normal * layer * .046 + (comb * .034 + wind * .034) * k) * cut; vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normalize(normal + comb * k * .7); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `varying vec3 vP, vN, vO; varying float vL, vA; uniform float uGone; ${noise} ${light}
      void main() {
        if (fbm3(vP * 9.) < uGone * 1.02 - .02) discard;
        vec3 q = vO * 560.; float clump = vnoise(vO * 58.), h = vnoise(q) * .66 + vnoise(q * 1.7 + 5.) * .34; h = smoothstep(.26, .78, h) * (.55 + .62 * clump); if (h < vL * .88 + .02) discard;
        vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec3 N = normalize(vN);
        vec3 tone = mix(vec3(.050, .040, .034), vec3(.230, .200, .175), smoothstep(.25, .8, fbm3(vO * 9.))); vec3 base = tone * mix(.18, 1.25, vL) * mix(1., 1.5, smoothstep(.75, 1., vL)); float ao = mix(.12, 1., vL) * vA;
        vec3 c = shade(N, V, base, .72, 0., ao); c += (uRimCol * pow(max(dot(-V, uRimDir) * .5 + .5, 0.), 3.) * max(dot(N, uRimDir) + .5, 0.) * .10 + uKeyCol * pow(max(dot(-V, uKeyDir) * .5 + .5, 0.), 3.) * max(dot(N, uKeyDir) + .5, 0.) * .10) * vL * vL * vA * (tone * 4. + .2);
        gl_FragColor = vec4(haze(c, dist, -V), 1.);
      }`,
  }))
  mesh.frustumCulled = false
  return mesh
}

// The rune king on his ledge, a bare rock in the sky.
export function createCitadel(models, shared, low) {
  const group = new Group()
  const uniforms = { ...shared, uRunes: { value: 0 }, uRuneCol: { value: new Vector3(0.36, 0.95, 1.55) }, uCloth: { value: new Vector3(0.030, 0.040, 0.066) }, uPalm: { value: 0 }, uHeat: { value: 0 }, uPalmAt: { value: new Vector3(0, -99, 0) }, uPalmCol: { value: new Vector3(0.36, 0.95, 1.55) }, uFireAt: { value: new Vector4(0, 0, 0, 0) }, uGone: { value: 0 } }
  // Dark wool under the armour, a cape of midnight blue over it.
  const plain = { ...uniforms, uCloth: { value: new Vector3(0.036, 0.033, 0.034) } }
  const wool = sculpted(plain, { low, gone: true })
  const cloth = sculpted(uniforms, { low, sway: 1, cloth: true, gone: true })
  const tunic = sculpted({ ...uniforms, uCloth: { value: new Vector3(0.050, 0.030, 0.026) } }, { low, sway: 2, cloth: true, gone: true })
  const gold = sculpted(uniforms, { low, gone: true })
  const steel = sculpted(uniforms, { low })
  const stone = sculpted(uniforms, { low, rock: true })
  const face = createFace(models, { ...shared, uGone: uniforms.uGone }, gold, low)
  const king = new Group()
  const left = createArm(models, wool, 1, 'handGrip'), right = createArm(models, wool, -1, 'handOpen')
  const staff = new Mesh(models.staff, wool)
  staff.position.copy(STAFF)
  const fur = furOf(models.fur, uniforms, low)
  const parts = [['torso', wool], ['belt', wool], ['legs', wool], ['cape', cloth], ['capeTrim', cloth], ['skirt', tunic], ['skirtTrim', tunic]].map(([name, material]) => { const m = new Mesh(models[name], material); m.frustumCulled = false; return m })
  king.add(...parts, staff, left.group, right.group, fur, face.neck)
  left.pose(poses.staff)
  right.pose(poses.rest)
  const ledge = new Mesh(models.ledge, stone)
  const hammer = new Mesh(models.hammer, steel)
  hammer.rotation.order = 'YZX'
  hammer.frustumCulled = false
  group.add(king, ledge, hammer)

  // His outline in light, while the armour is off.
  const ghost_ = { ...uniforms, uGhost: { value: 0 } }, outlined = (stone_) => new ShaderMaterial({
    uniforms: { ...ghost_, uStone: { value: stone_ } }, transparent: true, blending: AdditiveBlending, premultipliedAlpha: true,
    vertexShader: 'varying vec3 vP, vN, vO; void main() { vO = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vP, vN, vO; uniform vec3 uRuneCol; uniform float uGhost, uTime, uStone; ${noise} void main() { float f = 1. - max(dot(normalize(vN), normalize(cameraPosition - vP)), 0.); float n = fbm3(vP * 7. - vec3(0., uTime * .5, 0.)), run = smoothstep(.06, .0, abs(fract(vP.y * .5 - uTime * .16) - .5)); gl_FragColor = vec4(uRuneCol * (pow(f, 3.) * (.35 + .9 * n) + .010 + run * f * .35) * uGhost, 0.); if (uStone > .5 && vO.y > 1.95 && vO.y < 2.142 && length(vO.xz) < .039) { vec3 n_ = normalize(cross(dFdx(vP), dFdy(vP))); float facet = abs(dot(n_, normalize(cameraPosition - vP))); gl_FragColor.rgb += uRuneCol * (.10 + .34 * facet * facet + .22 * n * n) * (.88 + .12 * sin(uTime * 1.5)) * uGhost; } }`,
  })
  // The crystal in his staff goes on shining.
  const outline = outlined(0), shining = outlined(1)
  const solid = [...parts, staff, ...left.meshes, ...right.meshes]
  const ghosts = [...solid.filter((m) => m.material !== cloth), face.wear[0]].map((m) => { const g = new Mesh(m.geometry, m === staff ? shining : outline); g.position.copy(m.position); g.scale.copy(m.scale); g.frustumCulled = false; g.visible = false; g.userData.bare = true; m.parent.add(g); return g })

  const caster = new Raycaster()
  const p = new Vector3()
  const s = new Vector3()
  return {
    group, king, uniforms, face, hammer, steel, stone, left, right,
    // How high the rock is at a place on the ledge.
    ground(x, z) { ledge.updateMatrixWorld(); caster.set(p.set(x, 6, z), s.set(0, -1, 0)); return caster.intersectObject(ledge)[0]?.point.y ?? 0 },
    // The same, or null where the ledge has already ended.
    solid(x, z) { ledge.updateMatrixWorld(); caster.set(p.set(x, 6, z), s.set(0, -1, 0)); return caster.intersectObject(ledge)[0]?.point.y ?? null },
    // 0 is the man, 1 is only his outline in light.
    fade(k) {
      uniforms.uGone.value = k
      const there = k < 0.995
      for (const m of solid) m.visible = there
      fur.visible = there
      for (const w of face.wear) w.visible = there
      face.crown.visible = there
      for (const g of ghosts) g.visible = k > 0.01
      outline.uniforms.uGhost.value = k
    },
  }
}
