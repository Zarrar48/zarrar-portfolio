// Runs inside a browser: draws one face of one world and hands back its pixels.
import { noise } from './noise.js'
import { sky, surfaces, terrain } from './surfaces.js'

const canvas = document.createElement('canvas')
const gl = canvas.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false })
const vert = '#version 300 es\nin vec2 p; out vec2 v; void main() { v = p; gl_Position = vec4(p, 0., 1.); }'
gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
gl.enableVertexAttribArray(0)
gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

// The same six faces as src/universe/planet.js reads.
const face = 'vec3 look(int f, vec2 v) { vec3 d = f == 0 ? vec3(1., v.y, -v.x) : f == 1 ? vec3(-1., v.y, v.x) : f == 2 ? vec3(v.x, 1., -v.y) : f == 3 ? vec3(v.x, -1., v.y) : f == 4 ? vec3(v.x, v.y, 1.) : vec3(-v.x, v.y, -1.); return normalize(d); }'
const made = {}
function program(id) {
  const body = id === 'sky'
    ? `vec4 res; void paint() { ${sky.replace(/void main\(\) \{/, '').replace(/\}\s*$/, '').replace(/gl_FragColor/g, 'res')} } vec4 shot(vec2 v) { vDir = look(face, v); paint(); return part == 0 ? vec4(res.rgb, 1.) : vec4(vec3(res.a), 1.); }`
    : `${terrain} ${surfaces[id]} vec4 shot(vec2 v) { vec3 d = look(face, v), c = vec3(.1); float h = .5, e = 0., r = .8, m = 0., k = 0.; surface(d, c, h, e, r, m, k); c = sqrt(clamp(c, 0., 1.)); return vec4(part == 0 ? c : vec3(part == 1 ? h : part == 2 ? e * .5 : part == 3 ? k : r), 1.); }`
  const p = gl.createProgram()
  const frag = `#version 300 es\nprecision highp float; precision highp int; in vec2 v; out vec4 o; uniform int face, part; uniform float px; vec3 vDir; ${noise} ${face} ${body} void main() { o = vec4(0.); for (int i = 0; i < 4; i++) o += .25 * shot(v + (vec2(i & 1, i >> 1) - .5) * px); }`
  for (const [type, code] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type)
    gl.shaderSource(s, code)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(`${id}: ${gl.getShaderInfoLog(s)}`)
    gl.attachShader(p, s)
  }
  gl.bindAttribLocation(p, 0, 'p')
  gl.linkProgram(p)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p))
  return p
}

window.draw = async (id, f, part, size) => {
  made[id] ??= program(id)
  canvas.width = canvas.height = size
  gl.viewport(0, 0, size, size)
  gl.useProgram(made[id])
  gl.uniform1i(gl.getUniformLocation(made[id], 'face'), f)
  gl.uniform1i(gl.getUniformLocation(made[id], 'part'), part)
  gl.uniform1f(gl.getUniformLocation(made[id], 'px'), 1 / size)
  // In strips, so no single draw keeps the graphics card too long.
  gl.enable(gl.SCISSOR_TEST)
  for (let y = 0; y < size; y += 256) { gl.scissor(0, y, size, 256); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.finish() }
  return canvas.toDataURL('image/png').slice(22)
}
window.ready = true
