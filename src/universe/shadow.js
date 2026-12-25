import { DepthTexture, DoubleSide, LessEqualCompare, LinearFilter, Matrix4, Object3D, OrthographicCamera, RedFormat, ShaderMaterial, UnsignedShortType, Vector2, Vector3, Vector4, WebGLRenderTarget } from 'three'

import { flesh } from './citadel'

export const CASTS = 1 // the layer of everything that throws a shadow

// One shadow map, always around the thing the visitor is looking at.
export class Shadow {
  constructor(renderer, shared, low) {
    this.renderer = renderer
    this.make(low ? 1024 : 1536)
    this.camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.camera.layers.set(CASTS)
    this.material = new ShaderMaterial({
      side: DoubleSide, colorWrite: false,
      // The raven tells how it is bent just before its own shadow is drawn.
      uniforms: { uPart: { value: -1 }, uBody: { value: new Matrix4() }, uNeck: { value: new Matrix4() }, uLegs: { value: new Matrix4() }, uOpen: { value: new Vector3() }, uJoint: { value: Array.from({ length: 4 }, () => new Matrix4()) }, uLift: { value: new Vector4() }, uTwist: { value: new Vector2() }, uTail: { value: new Vector2() }, uPuff: { value: 0 }, uLoad: { value: 0 }, uSlot: { value: 0 }, uSide: { value: 1 } },
      vertexShader: flesh + ' attribute vec4 extra; void main() { vec3 at = position, n = normal; pose(at, n, extra); vec4 p = vec4(at, 1.);\n#ifdef USE_INSTANCING\n p = instanceMatrix * p;\n#endif\n gl_Position = projectionMatrix * modelViewMatrix * p; }',
      fragmentShader: 'void main() { gl_FragColor = vec4(1.); }',
    })
    // Touched once, so it is a depth map before anything reads it.
    renderer.initRenderTarget(this.target)
    this.right = new Vector3()
    this.over = new Vector3()
    this.at = new Vector3()
    this.world = shared
    shared.uShade = { value: this.target.depthTexture }
    shared.uShadeAt = { value: new Matrix4() }
    shared.uShadeK = { value: new Vector4(1 / this.size, 0, 0.01, 0) } // texel, strength, push along the surface
  }

  make(size) {
    this.size = size
    const depth = new DepthTexture(size, size, UnsignedShortType)
    depth.compareFunction = LessEqualCompare
    depth.minFilter = depth.magFilter = LinearFilter
    this.target = new WebGLRenderTarget(size, size, { format: RedFormat, depthTexture: depth, generateMipmaps: false })
  }

  resize(size) {
    if (size === this.size) return
    this.dispose()
    this.make(size)
    this.renderer.initRenderTarget(this.target)
    this.world.uShade.value = this.target.depthTexture
    this.world.uShadeK.value.x = 1 / size
  }

  // centre, radius: what has to be sharp. dir: where the light comes from.
  draw(scene, centre, radius, dir, strength = 1) {
    const k = this.world.uShadeK.value
    k.y = this.off ? 0 : strength
    if (k.y <= 0) return
    const { camera, right, over, at } = this
    // Moves in whole texels, so the edges don't crawl while the camera travels.
    right.crossVectors(Object3D.DEFAULT_UP, dir).normalize()
    over.crossVectors(dir, right)
    const texel = (radius * 2) / this.size, x = Math.round(centre.dot(right) / texel) * texel, y = Math.round(centre.dot(over) / texel) * texel
    at.copy(right).multiplyScalar(x).addScaledVector(over, y).addScaledVector(dir, centre.dot(dir))
    const reach = radius * 3 + 6
    camera.left = camera.bottom = -radius
    camera.right = camera.top = radius
    camera.near = 0
    camera.far = reach + radius * 1.6
    camera.position.copy(at).addScaledVector(dir, reach)
    camera.lookAt(at)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    k.z = texel * 1.6
    this.world.uShadeAt.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const { renderer } = this
    scene.overrideMaterial = this.material
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, camera)
    renderer.setRenderTarget(null)
    scene.overrideMaterial = null
  }

  dispose() { this.target.dispose(); this.target.depthTexture.dispose() }
}

// Everything solid in here throws a shadow.
export const casts = (object) => object.traverse((o) => { if (o.isMesh && o.material && !o.material.transparent && !o.userData.bare) o.layers.enable(CASTS) })
