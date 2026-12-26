// Can this device carry the 3D world with ease? It is asked quietly, once the painted
// page stands and nothing else is going on.

// Graphics chips that can't: no real one at all, old ones, and the smallest of today's phones and laptops.
const small = /swiftshader|llvmpipe|softpipe|basic render|virtualbox|vmware|parallels|mali-(\d|t\d|g31|g5\d)|adreno \(tm\) ([2-5]\d\d|6[01]\d|70\d)|powervr (sgx|rogue|b-series)|videocore|intel.*([^u]hd graphics|uhd graphics(?! 7\d\d)|gma)|radeon(\(tm\))? (hd|r[2-5]) |geforce (gt |gts |[6-9][1-4]\dm|mx1[1-3]0|\d{4} )/i

const corners = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'
const work = 'precision highp float;uniform float t;void main(){vec3 q=vec3(gl_FragCoord.xy*.01,t);float a=0.;for(int i=0;i<90;i++){q=q.yzx*1.07+sin(q.zxy*1.3+a)*.5;a+=dot(q,q)*.001;}gl_FragColor=vec4(fract(a),fract(q.x),fract(q.y),1.);}'

// How long the chip needs for a small piece of work, in milliseconds
function measure(gl) {
  const made = gl.createProgram(), bit = new Uint8Array(4)
  for (const [kind, text] of [[gl.VERTEX_SHADER, corners], [gl.FRAGMENT_SHADER, work]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(made, s) }
  gl.linkProgram(made); gl.useProgram(made)
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const p = gl.getAttribLocation(made, 'p'), t = gl.getUniformLocation(made, 't')
  gl.enableVertexAttribArray(p); gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
  const draw = (k) => { gl.uniform1f(t, k); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, bit) }
  draw(0); draw(1) // the first ones also build the program
  let best = Infinity
  for (let i = 2; i < 6; i++) { const from = performance.now(); draw(i); best = Math.min(best, performance.now() - from) }
  return best
}

export function able() {
  const n = navigator, line = n.connection ?? {}, memory = n.deviceMemory ?? 8, cores = n.hardwareConcurrency ?? 8
  try { if (localStorage.getItem('heavy') === '1') return false } catch { /* private window */ } // the world was too much for it before
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || line.saveData || /2g|^3g/.test(line.effectiveType ?? '')) return false
  if (memory < 3 || cores < 4 || (memory < 5 && cores < 6)) return false
  let gl = null
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    gl = c.getContext('webgl2', { failIfMajorPerformanceCaveat: true, antialias: false, depth: false })
    if (!gl) return false
    const info = gl.getExtension('WEBGL_debug_renderer_info'), chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER))
    if (small.test(chip)) return false
    return measure(gl) < 14
  } catch { return false } finally { gl?.getExtension('WEBGL_lose_context')?.loseContext() }
}

// Can this browser draw in 3D at all? 'none': it does not know how. 'off': it knows, but
// that is switched off or blocked on this device. The answer stays the same for the whole visit.
let known
export function webgl() {
  if (known) return known
  if (!window.WebGL2RenderingContext) return (known = 'none')
  let gl = null
  try { gl = document.createElement('canvas').getContext('webgl2') } catch { /* blocked */ }
  known = gl ? 'yes' : 'off'
  gl?.getExtension('WEBGL_lose_context')?.loseContext()
  return known
}
