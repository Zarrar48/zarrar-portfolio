import { Box3, CanvasTexture, Color, CylinderGeometry, Group, LinearMipmapLinearFilter, Mesh, Vector3 } from 'three'
import { sculpted } from './citadel'
import { beam, many, panel, solid } from './kit'

const TAU = Math.PI * 2
const v = (x, y, z) => new Vector3(x, y, z)
const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const short = { 'Entity Framework Core': 'EF', SignalR: 'SR' }

// Where each piece hangs while the visitor looks at it, how big it is, and the
// side it is seen from. One piece for each set of skills.
export const pieces = [
  { name: 'crown', at: [0.05, 1.92, 0.62], r: 0.36, az: 0.24, el: 0.10 },
  { name: 'arm', at: [-0.30, 1.34, 0.95], r: 0.46, az: -0.62, el: 0.16 },
  { name: 'chest', at: [0, 1.30, 0.95], r: 0.56, az: 0.16, el: 0.05 },
  { name: 'belt', at: [0.02, 1.10, 0.90], r: 0.46, az: -0.30, el: 0.12 },
  { name: 'legs', at: [0.02, 0.86, 0.95], r: 0.72, az: 0.34, el: 0.08 },
  { name: 'cape', at: [0, 1.02, -1.70], r: 1.22, az: Math.PI + 0.36, el: 0.10 },
]

// Every icon on one picture, eight in a row.
function atlasOf(skills, icons) {
  const S = 128, c = document.createElement('canvas')
  c.width = S * 8
  c.height = S * 4
  const g = c.getContext('2d')
  g.fillStyle = '#000'
  g.fillRect(0, 0, c.width, c.height)
  g.fillStyle = '#fff'
  skills.flatMap((s) => s.tools).forEach(([name, icon], n) => {
    g.save()
    g.translate((n % 8) * S, Math.floor(n / 8) * S)
    if (icon && icons[icon]) { g.translate(20, 20); g.scale(88 / 24, 88 / 24); g.fill(new Path2D(icons[icon])) } else {
      g.font = '600 70px Grenze, serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(short[name] ?? name[0], S / 2, S / 2 + 4)
    }
    g.restore()
  })
  const t = new CanvasTexture(c)
  t.minFilter = LinearMipmapLinearFilter
  t.anisotropy = 8
  return t
}

export function createArmour(models, citadel, shared, skills, icons, low) {
  const group = new Group()
  const uniforms = { ...citadel.uniforms, uHeat: { value: 0 }, uGone: { value: 0 } }
  const own = pieces.map(() => ({ ...uniforms, uHeat: { value: 0 } }))
  const kit = pieces.map((p, k) => {
    const hold = new Group()
    const inner = new Group()
    hold.add(inner)
    const material = sculpted(own[k], { low, cloth: p.name === 'cape' })
    if (p.name === 'crown') {
      // The same seven points the face wears, in the same place.
      citadel.group.updateMatrixWorld(true)
      const all = new Group()
      citadel.face.crown.matrixWorld.decompose(all.position, all.quaternion, all.scale)
      citadel.face.points.forEach((m) => { const c = new Mesh(m.geometry, material); c.position.copy(m.userData.home); c.frustumCulled = false; all.add(c) })
      inner.add(all)
      inner.userData.mid = all.position.clone().add(v(0, 0.045, 0))
    } else {
      // The same pieces the king wears, in the place where he wears them.
      const all = new Group(), box = new Box3(), one = new Box3()
      const put = (geometry, matrix) => { const m = new Mesh(geometry, material); m.frustumCulled = false; if (matrix) { m.matrixAutoUpdate = false; m.matrix.copy(matrix) } all.add(m); geometry.computeBoundingBox(); one.copy(geometry.boundingBox); if (matrix) one.applyMatrix4(matrix); box.union(one) }
      if (p.name === 'arm') { citadel.group.updateMatrixWorld(true); for (const m of citadel.left.meshes) put(m.geometry, m.matrixWorld) } else for (const name of { chest: ['torso'], cape: ['cape', 'capeTrim'] }[p.name] ?? [p.name]) put(models[name])
      inner.add(all)
      inner.userData.mid = box.getCenter(v(0, 0, 0))
    }
    inner.children[0].position.sub(inner.userData.mid)
    group.add(hold)
    return { ...p, k, hold, inner, mid: inner.userData.mid, float: v(...p.at), spin: 0, push: 0, n: skills[k].tools.length, chosen: 0, tint: new Color(skills[k].colour) }
  })

  // One stone for each tool, with its sign cut into it.
  const total = skills.reduce((n, s) => n + s.tools.length, 0)
  const u = { ...shared, uTint: { value: new Color('#8fd3ff') }, uGrow: { value: 1 }, uScale: { value: 1 }, uAtlas: { value: atlasOf(skills, icons) } }
  const stones = many(panel(1, 1, 0.20, 0.20), solid(u, {
    base: [0.105, 0.108, 0.112], rough: 0.72, extra: 'uniform sampler2D uAtlas; float cutAt(vec2 p, vec2 cell) { p = clamp(p * 1.22 + .5, .02, .98); return texture2D(uAtlas, vec2((cell.x + p.x) / 8., 1. - (cell.y + 1. - p.y) / 4.)).r; }',
    more: `vec2 p = vO.xy, cell = vec2(mod(vId, 8.), floor(vId / 8.)); float front = step(.5, N.z * 0. + step(.04, vO.z)), on = vT.a; vec3 q3 = vO * 7. + vId * 3.1; float s = fbm3(q3), s2 = fbm3(q3 * 4.3);
      vec3 gr = vec3(fbm3(q3 + vec3(.25, 0., 0.)), fbm3(q3 + vec3(0., .25, 0.)), fbm3(q3 + vec3(0., 0., .25))) - s; N = normalize(N - gr * 1.3 - (s2 - .5) * .18);
      float a = cutAt(p, cell) * front, e = .012; vec2 g2 = vec2(cutAt(p + vec2(e, 0.), cell) - cutAt(p - vec2(e, 0.), cell), cutAt(p + vec2(0., e), cell) - cutAt(p - vec2(0., e), cell)) * front; vec3 T = normalize(dFdx(vP)), side = normalize(cross(N, vec3(0., 1., 0.)) * -1.); N = normalize(N + side * g2.x * .9 + vec3(0., 1., 0.) * g2.y * .9);
      float rim = smoothstep(.40, .45, max(abs(p.x), abs(p.y))); base *= .55 + .9 * s; base = mix(base, vec3(.62, .42, .17) * (.7 + .5 * s2), rim * on * front); metal = rim * on * front; rough = mix(rough, .34, metal);
      ao = mix(1., .4, a); base = mix(base, vec3(.02), a * .8); glow = mix(vec3(.30, .84, 1.35), vT.rgb * 1.7, .35 + .4 * on) * a * (.62 + 1.1 * on) * (.88 + .12 * sin(uTime * 1.6 + vId));`,
  }), total)
  const threads = many(new CylinderGeometry(1, 1, 1, 5, 1, true), beam({ ...u }, 'float s = fract(vUv.y - uTime * .45 + vT.g); c = mix(vec3(.30, .84, 1.35), vec3(1.4, .7, .25), vT.a * .6) * vT.r * (.10 + 1.6 * pow(s, 9.));'), total)
  const list = []
  let c = 0
  kit.forEach((p) => {
    // Hung in a half ring over the piece, facing the visitor of this stop.
    const right = v(Math.cos(p.az), 0, -Math.sin(p.az)), up = v(-Math.sin(p.az) * Math.sin(p.el), Math.cos(p.el), -Math.cos(p.az) * Math.sin(p.el)), front = right.clone().cross(up)
    const wide = p.n > 6 ? [206, 2] : p.n > 3 ? [192, 18] : [174, 30]
    for (let i = 0; i < p.n; i++) {
      const a = ((wide[0] + ((wide[1] - wide[0]) * (i + 0.5)) / p.n) / 360) * TAU, R = p.r * (p.n > 6 ? 1.16 : 1.12)
      const off = right.clone().multiplyScalar(Math.cos(a) * R * 1.08).addScaledVector(up, Math.sin(a) * R * 0.94).addScaledVector(front, p.r * 0.14)
      list.push({ c: c++, k: p.k, i, off, a, size: p.r * (p.n > 6 ? 0.29 : 0.34), on: 0, at: v(0, 0, 0), s: 0 })
    }
  })
  group.add(stones, threads)

  const from = v(0, 0, 0)
  const dir = v(0, 0, 0)
  const axis = v(0, 1, 0)
  const flat = v(0, 0, 0)
  return {
    group, kit, list,
    // x: which set the visitor is at, counted from 0, with everything in between.
    tick(time, dt, x, eye, still) {
      kit.forEach((p, k) => {
        const seen = smooth(k - 0.92, k - 0.12, x), worn = smooth(k + 0.16, k + 0.86, x)
        p.seen = seen * (1 - worn)
        p.hold.visible = seen > 0.01
        if (!p.hold.visible) return
        if (!p.held) { p.spin += (p.push + (still ? 0 : 0.16 * p.seen)) * dt; p.push *= Math.exp(-dt * 2); if (worn > 0) p.spin *= 1 - Math.min(1, worn * dt * 9) }
        // Out of the dark, onto the king.
        from.copy(p.float).addScaledVector(dir.copy(p.float).sub(eye).normalize(), (1 - seen) * 0.9)
        p.hold.position.lerpVectors(from, p.mid, worn)
        p.hold.position.y += Math.sin(worn * Math.PI) * 0.10 + (still ? 0 : Math.sin(time * 0.9 + k) * 0.012 * (1 - worn))
        p.inner.rotation.set((still ? 0 : Math.sin(time * 0.5 + k) * 0.05) * (1 - worn), (p.spin + (p.name === 'cape' ? 0 : 0.25)) * (1 - worn), 0)
        p.hold.scale.setScalar((0.82 + 0.18 * seen) * (1 + (p.name === 'crown' ? 0.35 : 0.06) * (1 - worn)))
        own[k].uHeat.value = 0.55 * (1 - seen) + 1.1 * Math.exp(-(((worn - 0.82) / 0.06) ** 2)) + 0.02
        own[k].uRunes.value = 1
      })
      for (const s of list) {
        const p = kit[s.k]
        s.s = smooth(s.k - 0.5 + s.i * 0.02, s.k - 0.08, x) * (1 - smooth(s.k + 0.06, s.k + 0.42 + s.i * 0.015, x))
        s.on += ((s.i === p.chosen ? 1 : 0) - s.on) * Math.min(1, dt * 7)
        const bob = still ? 0 : Math.sin(time * 0.8 + s.c * 1.9) * 0.014
        s.at.copy(p.hold.position).addScaledVector(s.off, s.s * (1 - s.on * 0.05)).addScaledVector(flat.copy(eye).sub(p.hold.position).normalize(), s.on * p.r * 0.28 * s.s)
        s.at.y += bob
        const size = Math.max(0.00001, s.size * s.s * (1 + 0.20 * s.on))
        stones.userData.put(s.c, (b) => { b.position.copy(s.at); b.lookAt(eye); b.rotateY((still ? 0 : Math.sin(time * 0.55 + s.c) * 0.10) - Math.cos(s.a) * 0.22); b.rotateX(Math.sin(s.a) * 0.10); b.scale.setScalar(size) })
        stones.userData.tone(s.c, p.tint.r, p.tint.g, p.tint.b, s.on)
        dir.copy(s.at).sub(p.hold.position)
        const len = Math.max(0.0001, dir.length() - s.size * 0.5)
        threads.userData.put(s.c, (b) => { b.position.copy(p.hold.position).addScaledVector(dir.normalize(), len / 2); b.quaternion.setFromUnitVectors(axis, dir); b.scale.set(p.r * 0.0045, len * Math.min(1, s.s * 1.0001) + 0.00001, p.r * 0.0045) })
        threads.userData.tone(s.c, s.s * (0.5 + 0.8 * s.on), (s.c * 0.37) % 1, 0, s.on)
      }
    },
  }
}
