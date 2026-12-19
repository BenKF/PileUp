import * as THREE from 'three'
import { Boxes, disposeMeshes, rng } from './art'
import type { Kind } from './catalog'

const themes = [
  { sun: 0xffe8c8, sky: 0x45a7ef, warm: 0xfff2dc, horizon: 0xbcecff, fog: 0xaad3e9, hemiSky: 0xc9e6ff, hemiGround: 0x8290ab, sunPower: 2.85, fill: 1.93 },
  { sun: 0xffb872, sky: 0x7287be, warm: 0xffcc91, horizon: 0xffd1a2, fog: 0xe3bfaa, hemiSky: 0xffdcae, hemiGround: 0x7b738d, sunPower: 2.75, fill: 1.80 },
  { sun: 0xb4c7ff, sky: 0x172650, warm: 0x71628c, horizon: 0x586b9b, fog: 0x556589, hemiSky: 0xb697e4, hemiGround: 0x565788, sunPower: 1.86, fill: 1.70 },
  { sun: 0xffe3af, sky: 0x39c2e6, warm: 0xffe6ac, horizon: 0xb9f4ec, fog: 0x9cdad4, hemiSky: 0xb6f1ef, hemiGround: 0x91a68e, sunPower: 2.72, fill: 1.92 },
  { sun: 0xffe0ad, sky: 0x72b6e8, warm: 0xffdea3, horizon: 0xe0eaf2, fog: 0xc7d7db, hemiSky: 0xe3edff, hemiGround: 0x9b9ab0, sunPower: 2.6, fill: 1.94 },
]
const sunOffset = new THREE.Vector3(-25, 44, 25)

const skyVertex = `
varying vec3 direction;
void main() {
  direction = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const skyFragment = `
uniform vec3 high;
uniform vec3 low;
uniform vec3 sunset;
varying vec3 direction;
void main() {
  vec3 ray = normalize(direction);
  float arc = pow(smoothstep(-0.04, 0.46, ray.y), 0.60);
  vec3 haze = mix(low, sunset, 0.38 * pow(max(0.0, dot(ray, normalize(vec3(-0.8, 0.05, -0.28)))), 2.5));
  gl_FragColor = vec4(mix(haze, high, arc), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

function cloudField() {
  const random = rng(39661)
  const boxes = new Boxes()
  for (let i = 0; i < 16; i++) {
    const x = -105 + 15.0 * i + (random() - .5) * 8
    const y = 16 + random() * 15
    const z = i % 2 ? -115 - random() * 10 : -81 - random() * 10
    const length = 7 + random() * 14
    const w = 2.2 + random() * 2.1
    boxes.box(x, y, z, length, .96, w, 0xcee4f3)
      .box(x - length * .09, y + .56, z, length * .72, 1.14, w * 1.18, 0xf7f6ea)
      .box(x + length * .12, y + 1.30, z - .07, length * .38, .78, w * .88, 0xfffcf2)
      .box(x - length * .30, y + .78, z + .17, length * .37, .49, w * .76, 0xe9f2f1)
    if (i % 3 === 0) boxes.box(x + length * .76, y - .17, z + .13, length * .23, .51, w * .48, 0xeff3ed)
  }
  const cloud = boxes.mesh()
  cloud.castShadow = cloud.receiveShadow = false
  return cloud
}

export class View {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.PerspectiveCamera(44, 1, .08, 440)
  readonly renderer: THREE.WebGLRenderer
  private readonly sun = new THREE.DirectionalLight()
  private readonly fill = new THREE.HemisphereLight()
  private readonly sky = new THREE.Mesh(new THREE.SphereGeometry(385, 24, 12), new THREE.ShaderMaterial({
    uniforms: { high: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunset: { value: new THREE.Color() } },
    vertexShader: skyVertex, fragmentShader: skyFragment, side: THREE.BackSide, depthWrite: false, toneMapped: false,
  }))
  private readonly clouds = cloudField()
  private viewportWidth = 0
  private viewportHeight = 0
  private pixelRatio = 0
  private performanceMode = false

  constructor(readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.03
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = true
    this.followSun(new THREE.Vector3(0, 0, 10))
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -41
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 41
    this.sun.shadow.camera.near = 2
    this.sun.shadow.camera.far = 125
    this.sun.shadow.normalBias = .027
    this.sun.shadow.bias = -.00018
    this.sun.shadow.radius = 2
    this.sky.renderOrder = -100
    this.sky.frustumCulled = false
    this.scene.add(this.sun, this.sun.target, this.fill, this.sky, this.clouds)
    this.setTheme(0)
  }

  setTheme(index: number): void {
    const t = themes[index] ?? themes[0]
    this.sun.color.setHex(t.sun)
    this.sun.intensity = t.sunPower
    this.fill.color.setHex(t.hemiSky)
    this.fill.groundColor.setHex(t.hemiGround)
    this.fill.intensity = t.fill
    this.scene.fog = new THREE.Fog(t.fog, index === 2 ? 24 : 40, index === 2 ? 332 : 390)
    this.sky.material.uniforms.high.value.setHex(t.sky)
    this.sky.material.uniforms.low.value.setHex(t.horizon)
    this.sky.material.uniforms.sunset.value.setHex(t.warm)
    this.clouds.material.color.setHex(index === 2 ? 0x8892bb : index === 1 ? 0xffdcad : 0xffffff)
  }

  followSun(at: THREE.Vector3): void {
    this.sun.target.position.copy(at)
    this.sun.position.copy(at).add(sunOffset)
  }

  setPerformance(on: boolean): void {
    if (on === this.performanceMode) return
    this.performanceMode = on
    this.renderer.shadowMap.enabled = !on
    this.sun.castShadow = !on
    this.resize()
  }

  resize(): void {
    const width = Math.max(1, this.canvas.clientWidth), height = Math.max(1, this.canvas.clientHeight)
    const ratio = Math.min(window.devicePixelRatio || 1, this.performanceMode ? 1 : 1.7)
    if (width === this.viewportWidth && height === this.viewportHeight && ratio === this.pixelRatio) return
    this.viewportWidth = width
    this.viewportHeight = height
    this.pixelRatio = ratio
    this.renderer.setDrawingBufferSize(width, height, ratio)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  readyPose(at: THREE.Vector3, position: THREE.Vector3, target: THREE.Vector3, kind: Kind) {
    const a = this.camera.aspect, extra = Math.max(0, 1.5 / a - 1)
    const van = kind === 'van', pickup = kind === 'pickup'
    position.set(at.x - 1.46, 2.43 + extra * .34 + (van ? 1.25 : pickup ? .31 : 0), at.z + 7.98 + extra * 1.22 + (van ? 1.95 : 0))
    target.set(at.x, 1.31 + (van ? .89 : pickup ? .23 : 0), at.z + .65)
    return 45 + Math.min(14, extra * 11) + (van ? 1 : 0)
  }

  render(): void {
    this.sky.position.copy(this.camera.position)
    this.clouds.position.z = this.camera.position.z
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    disposeMeshes(this.sky, this.clouds)
    this.sun.shadow.dispose()
    this.renderer.dispose()
  }
}
