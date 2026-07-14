import './style.css'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { createRealm, REALM_META } from './realms.js'

/* ── DOM ── */
const canvas = document.getElementById('canvas')
const loader = document.getElementById('loader')
const loaderBar = document.querySelector('.loader-bar span')
const navBtns = [...document.querySelectorAll('.nav-btn')]
const copies = [...document.querySelectorAll('.realm-copy')]
const progressFill = document.querySelector('.progress-fill')

/* ── Renderer ── */
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  alpha: false,
})
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
renderer.setSize(window.innerWidth, window.innerHeight)
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.05
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFSoftShadowMap

/* ── Scene / Camera ── */
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x05030a)
scene.fog = new THREE.FogExp2(0x05030a, 0.035)

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100)
camera.position.set(0, 1.2, 7.5)

const controls = new OrbitControls(camera, canvas)
controls.enableDamping = true
controls.dampingFactor = 0.05
controls.minDistance = 3
controls.maxDistance = 20
controls.maxPolarAngle = Math.PI * 0.9
controls.autoRotate = true
controls.autoRotateSpeed = 0.4
controls.enablePan = false

/* ── Post-processing ── */
const composer = new EffectComposer(renderer)
const renderPass = new RenderPass(scene, camera)
composer.addPass(renderPass)

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  1.2,
  0.4,
  0.85,
)
composer.addPass(bloomPass)
composer.addPass(new OutputPass())

/* ── Soft ambient starfield (always on) ── */
function createBackgroundStars() {
  const n = 2000
  const pos = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    const r = 30 + Math.random() * 40
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    pos[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    pos[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
    pos[i * 3 + 2] = r * Math.cos(phi)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const stars = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      size: 0.08,
      color: 0xc4b5fd,
      transparent: true,
      opacity: 0.6,
      depthWrite: false,
    }),
  )
  scene.add(stars)
  return stars
}
const bgStars = createBackgroundStars()

/* ── Realm state ── */
let currentIndex = 0
let currentRealm = null
let transitioning = false
const pointer = new THREE.Vector2(0, 0)
const clock = new THREE.Clock()

function setLoader(p) {
  if (loaderBar) loaderBar.style.width = `${Math.round(p * 100)}%`
}

function switchCopy(index) {
  copies.forEach((el) => {
    const match = Number(el.dataset.copy) === index
    el.hidden = !match
    if (match) {
      el.style.animation = 'none'
      // reflow
      void el.offsetWidth
      el.style.animation = ''
    }
  })
}

function applyRealmMeta(index) {
  const meta = REALM_META[index]
  scene.background = new THREE.Color(meta.fog)
  scene.fog.color.set(meta.fog)
  scene.fog.density = meta.fogDensity
  bloomPass.strength = meta.bloom
  progressFill.style.width = `${((index + 1) / REALM_META.length) * 100}%`

  // Ease camera distance
  const dir = camera.position.clone().normalize()
  if (dir.lengthSq() < 0.01) dir.set(0, 0.2, 1)
  const targetPos = dir.multiplyScalar(meta.camDist)
  targetPos.y = Math.max(0.8, targetPos.y)
  // store for lerp in animate
  camera.userData.targetPos = targetPos
}

function loadRealm(index, { animateCam = true } = {}) {
  if (transitioning && currentRealm) return
  transitioning = true

  if (currentRealm) {
    scene.remove(currentRealm.group)
    currentRealm.dispose()
    currentRealm = null
  }

  currentIndex = index
  currentRealm = createRealm(index, renderer)
  scene.add(currentRealm.group)

  navBtns.forEach((b) => b.classList.toggle('active', Number(b.dataset.realm) === index))
  switchCopy(index)
  applyRealmMeta(index)

  if (!animateCam) {
    const meta = REALM_META[index]
    camera.position.set(0, 1.2, meta.camDist)
    controls.target.set(0, 0, 0)
  }

  // Brief auto-rotate boost on switch
  controls.autoRotateSpeed = 1.2
  setTimeout(() => {
    controls.autoRotateSpeed = 0.4
    transitioning = false
  }, 400)
}

/* ── Events ── */
navBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    const i = Number(btn.dataset.realm)
    if (i !== currentIndex) loadRealm(i)
  })
})

window.addEventListener('keydown', (e) => {
  if (e.key >= '1' && e.key <= '5') {
    const i = Number(e.key) - 1
    if (i !== currentIndex) loadRealm(i)
  }
  if (e.key === 'ArrowRight') loadRealm((currentIndex + 1) % 5)
  if (e.key === 'ArrowLeft') loadRealm((currentIndex + 4) % 5)
})

window.addEventListener('pointermove', (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1
})

// Pause auto-rotate while dragging
controls.addEventListener('start', () => {
  controls.autoRotate = false
})
controls.addEventListener('end', () => {
  controls.autoRotate = true
})

function onResize() {
  const w = window.innerWidth
  const h = window.innerHeight
  camera.aspect = w / h
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
  composer.setSize(w, h)
  bloomPass.resolution.set(w, h)
}
window.addEventListener('resize', onResize)

/* ── Animate ── */
function animate() {
  requestAnimationFrame(animate)
  const t = clock.getElapsedTime()

  controls.update()
  bgStars.rotation.y = t * 0.01

  if (camera.userData.targetPos) {
    camera.position.lerp(camera.userData.targetPos, 0.04)
  }

  if (currentRealm) currentRealm.update(t, pointer)

  composer.render()
}

/* ── Boot ── */
async function boot() {
  setLoader(0.15)
  await new Promise((r) => setTimeout(r, 200))
  setLoader(0.45)
  loadRealm(0, { animateCam: false })
  setLoader(0.85)
  await new Promise((r) => setTimeout(r, 350))
  setLoader(1)
  await new Promise((r) => setTimeout(r, 250))
  loader.classList.add('done')
  animate()
}

boot()
