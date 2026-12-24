import { DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three'
import { TAU, damp } from './parts'

// Real screenshots, floating around a planet like a ring of moons.
export class Screens {
  constructor(radius, shots, colour) {
    this.radius = radius
    this.rig = new Group()
    this.turn = 0
    this.push = 0
    this.show = 0
    this.list = shots.map((shot, i) => {
      const ratio = shot.w / shot.h
      const area = ratio < 0.7 ? 5.4 : 7.2
      const w = Math.sqrt(area * ratio)
      const h = w / ratio
      const geo = new PlaneGeometry(w, h, 14, 1)
      const p = geo.attributes.position
      for (let k = 0; k < p.count; k++) p.setZ(k, -(p.getX(k) ** 2) * 0.045)
      const mesh = new Mesh(geo, new ShaderMaterial({
        side: DoubleSide, transparent: true,
        uniforms: { map: { value: null }, on: { value: 0 }, lit: { value: 0 }, alpha: { value: 1 }, size: { value: new Vector2(w, h) }, back: { value: colour } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
        fragmentShader: `varying vec2 u; uniform sampler2D map; uniform float on, lit, alpha; uniform vec2 size; uniform vec3 back;
          void main(){
            vec2 p = (u - .5) * size; float r = .13; vec2 q = abs(p) - size * .5 + r; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r;
            float e = fwidth(d); float a = 1. - smoothstep(-e, 0., d); if (a < .01) discard;
            vec3 c = mix(back, texture2D(map, u).rgb, on);
            c = mix(c, vec3(1.), smoothstep(-.055, -.045, d) * (.35 + lit * .65));
            gl_FragColor = vec4(c, a * alpha);
            #include <colorspace_fragment>
          }`,
      }))
      mesh.userData = { shot, i, lit: 0 }
      this.rig.add(mesh)
      return mesh
    })
    this.rig.visible = false
  }

  load(loader) {
    if (this.loaded) return
    this.loaded = true
    this.list.forEach((m) => loader(m.userData.shot.src, (map) => { m.material.uniforms.map.value = map; m.userData.ready = true }))
  }

  tick(t, dt, { show, centre, az, el, side, hover, still }) {
    this.show = damp(this.show, show, 5, dt)
    this.rig.visible = this.show > 0.01
    if (!this.rig.visible) return
    if (!still) this.turn += dt * 0.1
    this.turn += this.push * dt
    this.push *= Math.exp(-2.4 * dt)
    this.rig.position.copy(centre)
    this.rig.rotation.set(0, az, 0)
    const R = this.radius
    const n = this.list.length
    this.list.forEach((m, i) => {
      const a = (i / n) * TAU + this.turn + (1 - this.show) * 2
      const front = (Math.cos(a) + 1) / 2
      const out = 0.4 + 0.6 * this.show
      m.position.set((Math.sin(a) * (side ? 1.12 : 1.02) + side * 0.17) * R * out, (0.42 - front * 1.02) * R * out + Math.sin(t * 0.9 + i * 2) * 0.09, Math.cos(a) * R * 1.42 * out)
      m.rotation.set(-el, Math.sin(a) * 0.42, Math.sin(a) * -0.05)
      const u = m.material.uniforms
      m.userData.lit = damp(m.userData.lit, hover === m ? 1 : 0, 9, dt)
      u.lit.value = m.userData.lit
      if (m.userData.ready) u.on.value = damp(u.on.value, 1, 4, dt)
      u.alpha.value = Math.min(1, this.show * 1.4)
      m.scale.setScalar(this.show * (0.62 + front * (side ? 0.68 : 0.42)) * (1 + m.userData.lit * 0.07))
    })
  }
}
