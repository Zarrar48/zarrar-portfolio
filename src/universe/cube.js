import { BackSide, CubeCamera, HalfFloatType, IcosahedronGeometry, LinearMipmapLinearFilter, Mesh, Scene, ShaderMaterial, UnsignedByteType, WebGLCubeRenderTarget } from 'three'

// Renders a shader once into a cube map, so the detail costs nothing later.
export function bake(renderer, size, fragment, uniforms = {}, half = false) {
  const target = new WebGLCubeRenderTarget(size, { depthBuffer: false, generateMipmaps: true, minFilter: LinearMipmapLinearFilter, type: half ? HalfFloatType : UnsignedByteType })
  const scene = new Scene()
  const ball = new Mesh(new IcosahedronGeometry(5, 3), new ShaderMaterial({
    side: BackSide, uniforms, depthTest: false,
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vDir; ${fragment}`,
  }))
  scene.add(ball)
  new CubeCamera(0.1, 10, target).update(renderer, scene)
  ball.geometry.dispose()
  ball.material.dispose()
  return target
}
