import {
  AdditiveBlending, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  MeshLambertMaterial, Object3D, ShaderMaterial, Sprite, SpriteMaterial, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import icons from '../data/icons.json'
import { TAU, box, damp, orb } from './parts'

export function glowSprite(colour, size) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.25, 'rgba(255,255,255,.45)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  const s = new Sprite(new SpriteMaterial({ map: new CanvasTexture(c), color: colour, blending: AdditiveBlending, depthWrite: false, transparent: true }))
  s.scale.setScalar(size)
  return s
}

// A light path that runs from planet to planet.
export function trail(points) {
  const curve = new CatmullRomCurve3(points, false, 'centripetal')
  const mesh = new Mesh(new TubeGeometry(curve, 420, 0.07, 6), new ShaderMaterial({
    uniforms: { time: { value: 0 }, on: { value: 0 } }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: 'varying float k; void main(){ k = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float time, on; varying float k; void main(){ float d = fract(k * 90. - time * .5); gl_FragColor = vec4(1., .95, .85, (.12 + .75 * pow(d, 7.)) * on); }',
  }))
  mesh.frustumCulled = false
  return mesh
}

// Skills as coins, one ring for each kind of work.
export class SkillRings {
  constructor(groups, low) {
    this.group = new Group()
    this.chosen = 0
    const sun = new Mesh(orb(1.25, 32, 22), new MeshBasicMaterial({ color: '#fff3cf' }))
    this.sun = sun
    this.group.add(sun, glowSprite('#ffcf6a', 9))
    const rimGeo = new CylinderGeometry(0.62, 0.62, 0.16, low ? 20 : 32, 1, true)
    const faceGeo = new CircleGeometry(0.62, low ? 20 : 32)
    this.rings = groups.map((group, i) => {
      const g = new Group()
      const r = 3.5 + i * 1.28
      const line = new Mesh(new TorusGeometry(r, 0.018, 5, 120), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }))
      line.rotation.x = Math.PI / 2
      g.add(line)
      const tilt = { x: 0.3 + (i % 2) * 0.16, z: ((i % 3) - 1) * 0.17 }
      g.rotation.set(tilt.x, 0, tilt.z)
      const rim = new MeshLambertMaterial({ color: new Color(group.colour).multiplyScalar(0.7) })
      const coins = group.tools.map(([name, icon], k) => {
        const coin = new Group()
        const body = new Mesh(rimGeo, rim)
        body.rotation.x = Math.PI / 2
        const face = new Mesh(faceGeo, new MeshBasicMaterial({ map: coinFace(name, icon, group.colour), transparent: false }))
        face.position.z = 0.08
        const back = new Mesh(faceGeo, rim)
        back.position.z = -0.08
        back.rotation.y = Math.PI
        coin.add(body, face, back)
        coin.userData = { a: (k / group.tools.length) * TAU + i }
        g.add(coin)
        return coin
      })
      this.group.add(g)
      return { g, line, coins, r, on: 0, tilt, speed: (0.16 - i * 0.014) * (i % 2 ? -1 : 1) }
    })
  }

  tick(t, dt, camera, still) {
    this.sun.scale.setScalar(1 + Math.sin(t * 1.4) * 0.03)
    const q = new Object3D().quaternion
    this.rings.forEach((ring, i) => {
      ring.on = damp(ring.on, i === this.chosen ? 1 : 0, 5, dt)
      ring.line.material.opacity = 0.22 + ring.on * 0.75
      ring.coins.forEach((coin) => {
        if (!still) coin.userData.a += dt * ring.speed
        const a = coin.userData.a
        coin.position.set(Math.sin(a) * ring.r, 0, Math.cos(a) * ring.r)
        ring.g.getWorldQuaternion(q).invert()
        coin.quaternion.copy(q.multiply(camera.quaternion))
        coin.scale.setScalar(0.82 + ring.on * 0.75)
      })
    })
  }
}

function coinFace(name, icon, colour) {
  const c = document.createElement('canvas')
  c.width = c.height = 192
  const g = c.getContext('2d')
  g.fillStyle = colour
  g.fillRect(0, 0, 192, 192)
  g.strokeStyle = 'rgba(255,255,255,.55)'
  g.lineWidth = 7
  g.beginPath()
  g.arc(96, 96, 84, 0, TAU)
  g.stroke()
  g.fillStyle = '#ffffff'
  if (icons[icon]) {
    g.translate(48, 48)
    g.scale(4, 4)
    g.fill(new Path2D(icons[icon]))
  } else {
    const words = name.split(' ')
    const short = words.length > 1 ? words.map((w) => w[0]).join('') : name
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = `800 ${short.length > 4 ? 40 : 64}px "Archivo Variable", sans-serif`
    g.fillText(short, 96, 100)
  }
  const map = new CanvasTexture(c)
  map.colorSpace = SRGBColorSpace
  return map
}

// Gates the visitor flies through, one for each job.
export function gate(colour, radius) {
  const g = new Group()
  const hull = new MeshLambertMaterial({ color: '#dfe8f5' })
  const plates = new InstancedMesh(box(1, 1, 1), hull, 36)
  const o = new Object3D()
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * TAU
    o.position.set(Math.cos(a) * radius, Math.sin(a) * radius, 0)
    o.rotation.set(0, 0, a)
    o.scale.set(i % 3 === 0 ? 1.25 : 0.7, radius * 0.158, i % 3 === 0 ? 1.7 : 1.1)
    o.updateMatrix()
    plates.setMatrixAt(i, o.matrix)
  }
  const lamp = new MeshBasicMaterial({ color: colour })
  const inner = new Mesh(new TorusGeometry(radius * 0.94, 0.1, 8, 120), lamp)
  const outer = new Mesh(new TorusGeometry(radius * 1.13, 0.05, 6, 120), new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.7 }))
  const veil = new Mesh(new CircleGeometry(radius * 0.94, 60), new ShaderMaterial({
    uniforms: { c: { value: new Color(colour) }, time: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: 'varying vec2 u; void main(){ u = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 u; uniform vec3 c; uniform float time; void main(){ float r = length(u); float a = atan(u.y, u.x); gl_FragColor = vec4(c, pow(r, 7.) * (.55 + .25 * sin(a * 9. + time * 2.) * sin(a * 4. - time))); }',
  }))
  g.add(plates, inner, outer, veil)
  g.userData = { plates, outer, veil }
  return g
}

export const point = (x, y, z) => new Vector3(x, y, z)
