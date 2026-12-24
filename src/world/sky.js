import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, LineSegments, Mesh, Points, ShaderMaterial, SphereGeometry, Vector3,
} from 'three'
import { rng } from './parts'

const dome = {
  vertex: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }`,
  fragment: `
    varying vec3 vDir; uniform vec3 top, low, glow, sun; uniform float time;
    float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.-2.*f);
      return mix(mix(mix(hash(i), hash(i+vec3(1,0,0)), f.x), mix(hash(i+vec3(0,1,0)), hash(i+vec3(1,1,0)), f.x), f.y),
                 mix(mix(hash(i+vec3(0,0,1)), hash(i+vec3(1,0,1)), f.x), mix(hash(i+vec3(0,1,1)), hash(i+vec3(1,1,1)), f.x), f.y), f.z); }
    float fbm(vec3 p){ float v = 0., a = .5; for (int i = 0; i < OCT; i++){ v += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return v; }
    void main(){
      vec3 d = normalize(vDir);
      vec3 w = d * 1.7 + vec3(0., time * .006, 0.);
      float cloud = fbm(w + fbm(w * 1.4 + time * .01) * 1.3);
      vec3 col = mix(low, top, smoothstep(-.42, .2, d.y + (cloud - .5) * .55));
      col += glow * pow(smoothstep(.5, .95, cloud), 2.) * .42;
      float near = max(dot(d, sun), 0.);
      col = mix(col, glow, pow(near, 14.) * .16 + pow(near, 70.) * .22);
      col += (hash(d * 900.) - .5) * .012;
      gl_FragColor = vec4(col, 1.);
      #include <colorspace_fragment>
    }`,
}

// Stars live in a box that wraps around the camera, so there is no edge to it.
const wrap = `
  uniform vec3 eye; uniform float size;
  vec3 around(vec3 p){ return mod(p - eye + size * .5, size) - size * .5 + eye; }`

export function createSky({ low }) {
  const uniforms = {
    top: { value: new Color() }, low: { value: new Color() }, glow: { value: new Color() }, sun: { value: new Vector3(0, 0, -1) }, time: { value: 0 },
  }
  const sky = new Mesh(
    new SphereGeometry(1, 32, 20),
    new ShaderMaterial({ uniforms, vertexShader: dome.vertex, fragmentShader: dome.fragment, defines: { OCT: low ? 3 : 5 }, side: BackSide, depthWrite: false, depthTest: false }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10

  const random = rng(7)
  const count = low ? 700 : 1700
  const spots = new Float32Array(count * 3).map(() => random() * 200)
  const seeds = new Float32Array(count).map(() => random())
  const starGeo = new BufferGeometry()
  starGeo.setAttribute('position', new BufferAttribute(spots, 3))
  starGeo.setAttribute('seed', new BufferAttribute(seeds, 1))
  const shared = { eye: { value: new Vector3() }, size: { value: 200 }, time: uniforms.time, scale: { value: 1 }, flight: { value: new Vector3() }, rush: { value: 0 } }
  const stars = new Points(starGeo, new ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float seed; uniform float time, scale; varying float a; ${wrap}
      void main(){ vec4 mv = viewMatrix * vec4(around(position), 1.); gl_Position = projectionMatrix * mv;
        a = (.35 + .65 * pow(.5 + .5 * sin(time * (.6 + seed * 2.) + seed * 60.), 2.)) * smoothstep(100., 60., -mv.z) * smoothstep(2., 9., -mv.z);
        gl_PointSize = scale * (1. + 2.6 * seed * seed * seed) * (1. + 14. / max(-mv.z, 6.)); }`,
    fragmentShader: `varying float a; void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(1., .97, .92, a * smoothstep(.5, .1, d)); }`,
  }))
  stars.frustumCulled = false

  const lines = low ? 260 : 620
  const ends = new Float32Array(lines * 6)
  const tips = new Float32Array(lines * 2)
  for (let i = 0; i < lines; i++) {
    const p = [random() * 200, random() * 200, random() * 200]
    ends.set([...p, ...p], i * 6)
    tips[i * 2 + 1] = 1
  }
  const streakGeo = new BufferGeometry()
  streakGeo.setAttribute('position', new BufferAttribute(ends, 3))
  streakGeo.setAttribute('tip', new BufferAttribute(tips, 1))
  const streaks = new LineSegments(streakGeo, new ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute float tip; uniform vec3 flight; varying float a; ${wrap}
      void main(){ vec3 p = around(position); vec4 mv = viewMatrix * vec4(p, 1.); a = (1. - tip) * smoothstep(95., 50., -mv.z);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + flight * tip, 1.); }`,
    fragmentShader: `uniform float rush; varying float a; void main(){ gl_FragColor = vec4(1., .97, .93, a * rush); }`,
  }))
  streaks.frustumCulled = false

  return { parts: [sky, stars, streaks], uniforms, shared, streaks }
}
