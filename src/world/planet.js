import {
  AdditiveBlending, BackSide, CanvasTexture, CircleGeometry, Color, Group, IcosahedronGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  Plane, ShaderMaterial, SphereGeometry, SRGBColorSpace, Vector3,
} from 'three'
import { BufferAttribute } from 'three'
import { Crowd, TAU, ball, clamp, fibonacci, model, noiseOf, orb, rng } from './parts'

export const strata = { screen: '#f6f1e4', code: '#1d356b', flow: '#1d356b', data: '#12a08c', host: '#f0922b', device: '#3d6fe6', live: '#e8553c' }
const inkOn = { screen: '#1a2436' }

// The cut face of a planet: one ring for each layer of the app, named on the rock.
function drawCut(canvas, layers, chosen) {
  const S = canvas.width
  const g = canvas.getContext('2d')
  const n = layers.length
  g.clearRect(0, 0, S, S)
  g.save()
  g.translate(S / 2, S / 2)
  const edge = (i) => (S / 2) * (1 - (i * 0.72) / (n - 1 || 1))
  layers.forEach((layer, i) => {
    const out = edge(i)
    const mid = i === n - 1 ? out * 0.7 : (out + edge(i + 1)) / 2
    const deep = out - (i === n - 1 ? 0 : edge(i + 1))
    g.globalAlpha = 1
    g.fillStyle = strata[layer.kind]
    g.beginPath()
    g.arc(0, 0, out, 0, TAU)
    g.fill()
    // Small marks that say what the layer is made of.
    g.strokeStyle = inkOn[layer.kind] ?? '#ffffff'
    g.fillStyle = g.strokeStyle
    g.lineWidth = S * 0.0035
    if (i < n - 1) {
      const count = Math.round((TAU * mid) / (S * 0.075))
      for (let k = 0; k < count; k++) {
        const a = ((k + 0.5) / count) * TAU
        const side = Math.abs(Math.sin(a))
        if (side < 0.42) continue
        g.save()
        g.rotate(a)
        g.translate(mid, 0)
        g.rotate(Math.PI / 2)
        g.globalAlpha = 0.34
        const u = Math.min(deep * 0.3, S * 0.02)
        if (layer.kind === 'screen') {
          g.strokeRect(-u, -u * 0.75, u * 2, u * 1.5)
          g.fillRect(-u, -u * 0.75, u * 2, u * 0.4)
        } else if (layer.kind === 'live') {
          g.beginPath(); g.arc(0, u * 0.6, u * 0.4, Math.PI, TAU); g.arc(0, u * 0.6, u, Math.PI, TAU); g.stroke()
        } else if (layer.kind === 'flow' || layer.kind === 'code') {
          g.beginPath(); g.moveTo(-u, 0); g.lineTo(u, 0); g.lineTo(u * 0.4, -u * 0.5); g.moveTo(u, 0); g.lineTo(u * 0.4, u * 0.5); g.stroke()
        } else if (layer.kind === 'device') {
          g.strokeRect(-u * 0.55, -u, u * 1.1, u * 2)
        } else {
          g.fillRect(-u, -u * 0.8, u * 2, u * 0.6); g.fillRect(-u, u * 0.2, u * 2, u * 0.6)
        }
        g.restore()
      }
      // The layer's name follows the ring, once on each cut face.
      const size = Math.min(deep * 0.42, S * 0.042)
      g.font = `750 ${size}px "Archivo Variable", sans-serif`
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.globalAlpha = 1
      for (const centre of [0, Math.PI]) {
        const letters = [...layer.name]
        const widths = letters.map((c) => g.measureText(c).width * 1.03)
        let a = centre - widths.reduce((x, y) => x + y, 0) / mid / 2
        letters.forEach((c, k) => {
          a += widths[k] / mid / 2
          g.save(); g.rotate(a); g.translate(mid, 0); g.rotate(Math.PI / 2); g.fillText(c, 0, 0); g.restore()
          a += widths[k] / mid / 2
        })
      }
    }
    g.globalAlpha = 1
    g.lineWidth = S * 0.006
    g.strokeStyle = 'rgba(0,0,0,.22)'
    g.beginPath(); g.arc(0, 0, out - g.lineWidth / 2, 0, TAU); g.stroke()
  })
  // Darker towards the middle, where the two faces meet.
  const deep = g.createLinearGradient(-S * 0.3, 0, S * 0.3, 0)
  deep.addColorStop(0, 'rgba(4,8,22,0)')
  deep.addColorStop(0.5, 'rgba(4,8,22,.55)')
  deep.addColorStop(1, 'rgba(4,8,22,0)')
  g.fillStyle = deep
  g.beginPath(); g.arc(0, 0, S / 2, 0, TAU); g.fill()
  if (chosen >= 0) {
    g.globalAlpha = 0.5
    g.fillStyle = '#05070f'
    layers.forEach((_, i) => {
      if (i === chosen) return
      g.beginPath(); g.arc(0, 0, edge(i), 0, TAU)
      if (i < n - 1) g.arc(0, 0, edge(i + 1), 0, TAU, true)
      g.fill()
    })
  }
  g.restore()
}

export class Planet {
  constructor({ radius = 5, seed = 1, glow = '#ffffff', tilt = 0.12, layers = [], low = false, spin = 0.05, sway = 0 }) {
    Object.assign(this, { radius, seed, layers, low, spin, sway })
    this.random = rng(seed)
    this.noise = noiseOf(seed)
    this.group = new Group()
    this.ground = new Group() // turns, and carries everything that stands on it
    this.sky = new Group() // stays level: halo, orbiting things
    this.ground.rotation.z = 0
    this.group.rotation.z = tilt
    this.group.add(this.ground, this.sky)
    this.clip = [new Plane(new Vector3(1, 0, 0)), new Plane(new Vector3(-1, 0, 0))]
    this.material = this.surface({ vertexColors: true })
    this.crowds = []
    this.ticks = []
    this.open = 0
    this.turn = 0
    this.push = 0
    this.facing = 0

    const halo = new Mesh(
      new SphereGeometry(radius * 1.32, 48, 32),
      new ShaderMaterial({
        uniforms: { c: { value: new Color(glow) } }, transparent: true, depthWrite: false, side: BackSide, blending: AdditiveBlending,
        vertexShader: `varying vec3 n, v; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }`,
        fragmentShader: `uniform vec3 c; varying vec3 n, v; void main(){ float k = max(dot(n, -v), 0.); gl_FragColor = vec4(c, pow(k, 2.4) * .95); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include'),
      }),
    )
    this.sky.add(halo)
    if (layers.length) this.cut()
  }

  surface(options) {
    return new MeshLambertMaterial({ clippingPlanes: this.clip, clipIntersection: true, clipShadows: true, ...options })
  }

  // Land made of facets. paint(d, height) returns a colour, shape(d) a height.
  land(shape, paint, detail = 26) {
    const geo = new IcosahedronGeometry(1, this.low ? Math.round(detail * 0.62) : detail)
    const pos = geo.attributes.position
    const colours = new Float32Array(pos.count * 3)
    const v = new Vector3()
    const mid = new Vector3()
    const c = new Color()
    for (let i = 0; i < pos.count; i += 3) {
      mid.set(0, 0, 0)
      for (let k = 0; k < 3; k++) mid.add(v.fromBufferAttribute(pos, i + k))
      mid.normalize()
      paint(mid, shape(mid), c)
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(pos, i + k).normalize()
        v.multiplyScalar(this.radius + shape(v))
        pos.setXYZ(i + k, v.x, v.y, v.z)
        colours.set([c.r, c.g, c.b], (i + k) * 3)
      }
    }
    geo.setAttribute('color', new BufferAttribute(colours, 3))
    geo.computeVertexNormals()
    const mesh = new Mesh(geo, this.material)
    mesh.receiveShadow = true
    this.ground.add(mesh)
    this.height = shape
    return mesh
  }

  put(geometry, items, options) {
    const crowd = new Crowd(geometry, options?.material ?? this.material, items, options)
    ;(options?.parent ?? this.ground).add(crowd.mesh)
    this.crowds.push(crowd)
    return crowd
  }

  clouds(count, colour = '#ffffff', high = 1.24) {
    const puff = model([[ball(0.42, 1), colour], [ball(0.3, 1), colour, [0.42, -0.06, 0]], [ball(0.32, 1), colour, [-0.42, -0.05, 0.05]], [ball(0.24, 1), colour, [0.1, -0.05, 0.34]]])
    const spots = fibonacci(count * 3).filter((d) => Math.abs(d.y) < 0.75).slice(0, count)
    const layer = new Group()
    this.group.add(layer)
    this.put(puff, spots.map((d) => ({ d, r: this.radius * (high + this.random() * 0.08), turn: this.random() * 6, s: 0.7 + this.random() * 0.8 })), { parent: layer })
    this.ticks.push((t, dt) => {
      layer.rotation.y += dt * 0.035
      layer.scale.setScalar(1 + this.open * 1.5)
      layer.visible = this.open < 0.55
    })
  }

  cut() {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = this.low ? 768 : 1280
    this.cutCanvas = canvas
    this.cutMap = new CanvasTexture(canvas)
    this.cutMap.colorSpace = SRGBColorSpace
    this.cutMap.anisotropy = 8
    const face = (shade) => new MeshBasicMaterial({ map: this.cutMap, color: shade })
    const r = this.radius * 1.004
    this.faces = [
      new Mesh(new CircleGeometry(r, 60, Math.PI / 2, Math.PI), face('#ffffff')),
      new Mesh(new CircleGeometry(r, 60, -Math.PI / 2, Math.PI), face('#c3c8d8')),
    ]
    const last = this.layers.at(-1)
    this.core = new Mesh(orb(this.radius * 0.27, 40, 28), new MeshLambertMaterial({ color: strata[last.kind], emissive: strata[last.kind], emissiveIntensity: 0.55 }))
    this.inside = new Group()
    this.inside.add(...this.faces, this.core)
    this.inside.visible = false
    this.group.add(this.inside)
    this.choose(0)
  }

  choose(i) {
    this.chosen = i
    if (this.open > 0.02) this.redraw = true
    else this.stale = true
  }

  // Opens a wedge around the direction the camera looks from.
  setOpen(open, facing) {
    this.open = open
    this.inside.visible = open > 0.004
    if (this.inside.visible && (this.stale || this.redraw)) {
      drawCut(this.cutCanvas, this.layers, this.chosen)
      this.cutMap.needsUpdate = true
      this.stale = this.redraw = false
    }
    const half = open * 0.82
    const a = facing - half
    const b = facing + half
    this.faces[0].rotation.y = a + Math.PI / 2
    this.faces[1].rotation.y = b - Math.PI / 2
    const m = this.group.matrixWorld
    this.clip[0].normal.set(-Math.sin(a + Math.PI / 2), 0, -Math.cos(a + Math.PI / 2))
    this.clip[1].normal.set(-Math.sin(b - Math.PI / 2), 0, -Math.cos(b - Math.PI / 2))
    this.clip.forEach((p) => { p.constant = 0; p.applyMatrix4(m) })
  }

  tick(t, dt, still) {
    this.push = clamp(this.push, -6, 6)
    if (!this.held) {
      this.turn += (this.sway ? 0 : this.spin * (1 - this.open) * (still ? 0 : 1)) * dt + this.push * dt
      this.push *= Math.exp(-2.2 * dt)
    }
    // Worlds with a front swing gently instead of turning away.
    this.ground.rotation.y = this.turn + (this.sway && !still ? Math.sin(t * 0.22) * this.sway : 0) + (this.sway ? this.facing : 0)
    if (this.core && this.inside.visible) {
      const on = this.chosen === this.layers.length - 1
      this.core.scale.setScalar(1 + Math.sin(t * 2.2) * (on ? 0.05 : 0.015))
      this.core.material.emissiveIntensity = on ? 0.8 + Math.sin(t * 3) * 0.2 : 0.35
    }
    if (still) dt = 0
    for (const c of this.crowds) c.tick(dt || 1)
    for (const f of this.ticks) f(t, dt)
  }
}
