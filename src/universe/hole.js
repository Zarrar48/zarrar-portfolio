import { AdditiveBlending, Color, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix3, Matrix4, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, WebGLRenderTarget } from 'three'
import { noise, skyColour } from './glsl'
import { pass } from './post'

// A black hole. Every pixel follows a ray of light as it bends around the
// mass, so the disk wraps over the top and the sky behind is distorted.
export class Hole {
  constructor(sky, low) {
    this.size = 1
    this.position = new Vector3()
    this.target = new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
    this.uniforms = {
      ...sky.uniforms,
      uInv: { value: new Matrix4() }, uEye: { value: new Vector3() }, uRot: { value: new Matrix3() }, uTime: { value: 0 },
      uHot: { value: new Color(1, 0.93, 0.8) }, uWarm: { value: new Color(1, 0.55, 0.2) }, uCold: { value: new Color(0.45, 0.1, 0.03) },
      uPower: { value: 1 }, uWide: { value: 7.5 }, uBeat: { value: -1 }, uGulp: { value: 0 },
    }
    this.trace = pass(this.uniforms, /* glsl */ `
      varying vec2 vUv; uniform mat4 uInv; uniform vec3 uEye, uHot, uWarm, uCold; uniform mat3 uRot; uniform float uTime, uPower, uWide, uBeat, uGulp;
      ${noise} ${skyColour}
      const float RIM = 13.;
      // Gas on its way round. The inside overtakes the outside, so the pattern is
      // pulled into streaks. Two copies take turns: each one starts afresh before
      // it is wound up too tightly.
      float gas(float a, float r, float k, float t, float id) {
        float w = t * 2.3 / pow(r * .5, 1.5); vec2 e = vec2(cos(a + w), sin(a + w)); float in_ = r + t * .055;
        float n = fbm3(vec3(e * 1.6 + 3. + id * 5.3, in_ * 1.9)) * .42 + fbm3(vec3(e * 4.2 + id * 3.1, in_ * 6.)) * .33;
        #ifdef FINE
          return n + fbm3(vec3(e * 9.5 + id, in_ * 15.)) * .25;
        #else
          return n + .125;
        #endif
      }
      vec4 disk(vec3 h, vec3 v) {
        float r = length(h.xz); if (r < 1.9 || r > uWide) return vec4(0.);
        float a = atan(h.z, h.x), T = 7., t0 = mod(uTime, T), t1 = mod(uTime + T * .5, T), m = abs(t0 / T * 2. - 1.);
        float n = mix(gas(a, r, 0., t0 + 1.2, floor(uTime / T)), gas(a, r, 0., t1 + 1.2, floor(uTime / T + .5) + 40.), m); n = .5 + (n - .5) * (1. + .42 * (1. - abs(m * 2. - 1.)));
        // The inner edge licks inwards like fire.
        float rim = 2.12 + .16 * (vnoise(vec3(cos(a + uTime * 1.5) * 3., sin(a + uTime * 1.5) * 3., uTime * .8)) - .5), k = clamp((r - rim) / (uWide - rim), 0., 1.); if (r < rim) return vec4(0.);
        float d = smoothstep(.30, .72, n + .16 - k * .30) * smoothstep(0., .05, k) * smoothstep(1., .30, k);
        vec3 c = mix(uHot, uWarm, smoothstep(0., .28, k)); c = mix(c, uCold, smoothstep(.22, .95, k));
        // Clots of brighter gas that race round and are torn into arcs
        float spot = 0.; for (int i = 0; i < 4; i++) { float q = float(i), R = 2.55 + q * .62 + .15 * sin(uTime * .31 + q * 2.), g = mod(a + uTime * 2.3 / pow(R * .5, 1.5) + q * 1.9, 6.28318), glow = .55 + .45 * sin(uTime * (.5 + q * .13) + q * 4.); spot += exp(-pow((r - R) / (.12 + .05 * q), 2.)) * exp(-g * 1.5) * smoothstep(0., .12, g) * glow; }
        // Every so often a wave of light falls in from the outside and is swallowed.
        float wave = uBeat < 0. ? 0. : exp(-pow((k - (1. - uBeat) + .06 * (n - .5)) * 9., 2.)) * smoothstep(0., .15, uBeat);
        vec3 o = normalize(vec3(-h.z, 0., h.x));
        float dop = pow(max(1. + .62 * dot(o, -v), .05), 2.6), flick = .90 + .20 * vnoise(vec3(r * 1.3, a * .6, uTime * 2.2));
        return vec4((c * (1.75 * pow(1. - k, 2.4) + .16) * (.40 + 1.2 * n) * flick + mix(uWarm, uHot, .5) * (spot * 1.5 + wave * (.35 + .9 * n) * .85)) * dop * uPower, clamp(d * 1.25 + spot * .5 + wave * .35, 0., 1.));
      }
      void main() {
        vec4 f = uInv * vec4(vUv * 2. - 1., 1., 1.); vec3 rd = normalize(uRot * (f.xyz / f.w));
        vec3 ro = uEye; float b = dot(ro, rd), c = dot(ro, ro) - RIM * RIM, q = b * b - c;
        if (q < 0.) discard;
        float t = max(-b - sqrt(q), 0.); if (-b + sqrt(q) < 0.) discard;
        float edge = q / (RIM * RIM);
        vec3 p = ro + rd * t, v = rd, hh = cross(p, v); float h2 = dot(hh, hh); vec3 col = vec3(0.); float A = 0., pass_ = 0., b1 = sqrt(h2); bool fell = false;
        for (int i = 0; i < STEPS; i++) {
          float r2 = dot(p, p), r = sqrt(r2);
          if (r < 1.) { fell = true; break; }
          if (r > RIM * 1.02 && dot(p, v) > 0.) break;
          float dt = clamp(.15 * (r - .6), .04, 1.6);
          v += -1.5 * h2 * p / (r2 * r2 * r) * dt; vec3 n = p + v * dt;
          if (p.y * n.y < 0.) { vec4 s = disk(mix(p, n, p.y / (p.y - n.y)), normalize(v)); s.a *= step(pass_, 1.5) * (dot(p, v) > 0. || pass_ > .5 ? smoothstep(.03, .20, b1 - 2.60) : 1.); if (s.a > 0.) pass_ += 1.; col += (1. - A) * s.rgb * s.a; A += (1. - A) * s.a; if (A > .98) break; }
          p = n;
        }
        float b0 = b1; vec3 back = fell || b0 < 2.6 ? vec3(0.) : skyColour(normalize(v * uRot)) * smoothstep(2.60, 2.78, b0);
        vec3 way = normalize(cross(ro, rd)); float around_ = atan(way.x + way.z, way.y), live = .72 + .55 * vnoise(vec3(cos(around_) * 2.4, sin(around_) * 2.4, uTime * .9)); back += mix(uWarm, uHot, .4 + .5 * uGulp) * (exp(-pow((b0 - 2.64) * 17., 2.)) * live * (.85 + 2.2 * uGulp) + exp(-abs(b0 - 2.64) * 5.) * .10 * (live + 2. * uGulp)) * uPower;
        col += (1. - A) * back;
        gl_FragColor = vec4(min(col, vec3(24.)), max(smoothstep(0., .45, edge), A));
      }`, { defines: { STEPS: low ? 56 : 110, ...(low ? {} : { FINE: 1 }) }, transparent: false })
    this.quad = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: { map: { value: this.target.texture }, uPx: { value: new Vector2() } }, transparent: true, depthWrite: false,
      vertexShader: 'void main() { vec3 r = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), u = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); float s = length(modelMatrix[0].xyz); vec4 p = projectionMatrix * viewMatrix * vec4(modelMatrix[3].xyz + (r * position.x + u * position.y) * s, 1.); gl_Position = p; }',
      fragmentShader: 'uniform sampler2D map; uniform vec2 uPx; void main() { vec4 c = texture2D(map, gl_FragCoord.xy * uPx); gl_FragColor = vec4(c.rgb, c.a); }',
    }))
    this.quad.frustumCulled = false
    this.quad.renderOrder = -5
    this.dust(low ? 260 : 900)
    this.m = new Matrix4()
    this.tilt = new Matrix4()
  }

  // Sparks and dust that spiral in, faster and longer the closer they come.
  dust(count) {
    const g = new InstancedBufferGeometry(), plane = new PlaneGeometry(1, 1)
    g.setIndex(plane.index)
    g.setAttribute('position', plane.attributes.position)
    g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => Math.random()), 4))
    g.instanceCount = count
    this.sparks = new Mesh(g, new ShaderMaterial({
      uniforms: { uTime: this.uniforms.uTime, uTilt: { value: new Matrix3() }, uWarm: this.uniforms.uWarm, uHot: this.uniforms.uHot, uGulp: this.uniforms.uGulp, uShow: { value: 1 } }, transparent: true, depthWrite: false, blending: AdditiveBlending, premultipliedAlpha: true,
      vertexShader: /* glsl */ `attribute vec4 seed; uniform float uTime, uGulp, uShow; uniform mat3 uTilt; uniform vec3 uWarm, uHot; varying vec2 vQ; varying vec3 vC;
        vec3 at(float s) { float r = 2.3 + 10.5 * pow(1. - s, .55) * (.55 + .45 * seed.y), a = seed.x * 6.2832 - 9. * pow(s, 1.6) * (.8 + .5 * seed.w) - uTime * .03; float lift = (seed.z - .5) * 1.5 * (r - 2.) / 8. ; return uTilt * vec3(cos(a) * r, lift, sin(a) * r); }
        void main() {
          float s = fract(seed.w * 7.31 + uTime * (.035 + .045 * seed.z)); vec3 a = at(s), b = at(min(1., s + .010 + .020 * s)); float R = length(a);
          vec4 A = projectionMatrix * viewMatrix * modelMatrix * vec4(a, 1.), B = projectionMatrix * viewMatrix * modelMatrix * vec4(b, 1.); vec2 d = B.xy / B.w - A.xy / A.w; d.x *= projectionMatrix[1][1] / projectionMatrix[0][0]; vec2 n = normalize(d + 1e-6); n = vec2(-n.y, n.x) * (.0018 + .0022 * seed.y * seed.y); n.x *= projectionMatrix[0][0] / projectionMatrix[1][1];
          vec4 p = mix(A, B, position.x + .5); p.xy += n * position.y * 2. * p.w; gl_Position = p; vQ = position.xy * 2.;
          vec3 eye = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; float miss = length(cross(a - eye, eye)) / length(a - eye);
          vC = smoothstep(2.5, 3.9, miss) * mix(uWarm, uHot, smoothstep(8., 2.5, R)) * smoothstep(0., .12, s) * smoothstep(1., .90, s) * (.10 + .62 * smoothstep(9., 3., R)) * (.15 + seed.x * seed.x) * (1. + 1.5 * uGulp) * uShow;
        }`,
      fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main() { gl_FragColor = vec4(vC * exp(-vQ.y * vQ.y * 3.) * pow(max(1. - vQ.x * vQ.x, 0.), 1.5), 0.); }',
    }))
    this.sparks.frustumCulled = false
    this.sparks.renderOrder = -4
    this.quad.add(this.sparks)
    this.sparks.scale.setScalar(1 / 16)
  }

  // A heartbeat: a wave of light falls in, and the ring flares when it is gone.
  live(time) {
    const t = time % 9.5, u = this.uniforms
    u.uBeat.value = t < 4.2 ? (t / 4.2) ** 1.5 : -1
    const since = t - 4.1
    u.uGulp.value = since > 0 && since < 3 ? Math.min(1, since / 0.12) * Math.exp(-since * 2.1) : 0
    // How bright everything around it is.
    return 0.94 + 0.06 * Math.sin(time * 2.3) * Math.sin(time * 3.7 + 1) + 0.05 * Math.sin(time * 0.7) + 0.42 * u.uGulp.value
  }

  resize(w, h, share) {
    this.target.setSize(Math.max(2, Math.round(w * share)), Math.max(2, Math.round(h * share)))
    this.quad.material.uniforms.uPx.value.set(1 / w, 1 / h)
  }

  // Puts the hole somewhere, with its disk tilted by x and z.
  place(position, size, x, z) {
    this.position.copy(position)
    this.size = size
    this.quad.position.copy(position)
    this.quad.scale.setScalar(size * 16)
    this.quad.updateMatrixWorld()
    this.tilt.makeRotationX(x).multiply(this.m.makeRotationZ(z))
  }

  draw(screen, camera, time) {
    const u = this.uniforms
    this.m.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse)
    u.uInv.value.copy(this.m)
    u.uRot.value.setFromMatrix4(this.tilt).transpose()
    this.sparks.material.uniforms.uTilt.value.setFromMatrix4(this.tilt)
    u.uEye.value.copy(camera.position).sub(this.position).divideScalar(this.size).applyMatrix3(u.uRot.value)
    u.uTime.value = time
    screen.renderer.setRenderTarget(this.target)
    screen.renderer.setClearColor(0, 0)
    screen.renderer.clear()
    screen.draw(this.trace, this.target)
  }
}
