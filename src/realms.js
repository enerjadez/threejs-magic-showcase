import * as THREE from 'three'
import {
  portalVertex,
  portalFragment,
  runeVertex,
  runeFragment,
  particleVertex,
  particleFragment,
} from './shaders.js'

const COLORS = {
  amethyst: new THREE.Color('#a78bfa'),
  violet: new THREE.Color('#7c3aed'),
  magenta: new THREE.Color('#e879f9'),
  cyan: new THREE.Color('#67e8f9'),
  gold: new THREE.Color('#fbbf24'),
  deep: new THREE.Color('#1a0a2e'),
  ink: new THREE.Color('#05030a'),
}

function disposeObject(obj) {
  obj.traverse((child) => {
    if (child.geometry) child.geometry.dispose()
    if (child.material) {
      const mats = Array.isArray(child.material) ? child.material : [child.material]
      mats.forEach((m) => {
        if (m.map) m.map.dispose()
        if (m.envMap) m.envMap.dispose()
        m.dispose()
      })
    }
  })
}

/** Soft radial sprite for points / glows */
function makeGlowTexture(size = 128) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.25, 'rgba(255,255,255,0.55)')
  g.addColorStop(0.55, 'rgba(255,255,255,0.12)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function makeEnvMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer)
  const scene = new THREE.Scene()
  const geo = new THREE.SphereGeometry(1, 32, 32)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      c0: { value: new THREE.Color('#1a0530') },
      c1: { value: new THREE.Color('#0a2040') },
      c2: { value: new THREE.Color('#2a1048') },
    },
    vertexShader: `varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 c0,c1,c2;varying vec3 vP;void main(){
      float y=vP.y*0.5+0.5;
      float a=atan(vP.z,vP.x)*0.5+0.5;
      vec3 col=mix(c0,c1,y);
      col=mix(col,c2,a*0.4);
      gl_FragColor=vec4(col,1.);
    }`,
  })
  scene.add(new THREE.Mesh(geo, mat))
  const env = pmrem.fromScene(scene, 0.04).texture
  geo.dispose()
  mat.dispose()
  pmrem.dispose()
  return env
}

/* ═══════════════════════════════════════════
   REALM 0 — Eternal Portal
   ═══════════════════════════════════════════ */
export function createPortalRealm() {
  const group = new THREE.Group()
  const uniforms = {
    uTime: { value: 0 },
    uColorA: { value: COLORS.violet.clone() },
    uColorB: { value: COLORS.magenta.clone() },
    uColorC: { value: COLORS.cyan.clone() },
  }

  const portalMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: portalVertex,
    fragmentShader: portalFragment,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const portal = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.55, 64, 128), portalMat)
  portal.rotation.x = Math.PI * 0.5
  group.add(portal)

  const inner = new THREE.Mesh(
    new THREE.TorusGeometry(1.4, 0.12, 32, 100),
    new THREE.MeshBasicMaterial({
      color: COLORS.gold,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    }),
  )
  inner.rotation.x = Math.PI * 0.5
  group.add(inner)

  // Core orb
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 3),
    new THREE.MeshStandardMaterial({
      color: COLORS.deep,
      emissive: COLORS.magenta,
      emissiveIntensity: 1.8,
      metalness: 0.6,
      roughness: 0.2,
    }),
  )
  group.add(core)

  // Orbiting shards
  const shards = new THREE.Group()
  const shardGeo = new THREE.OctahedronGeometry(0.12, 0)
  for (let i = 0; i < 24; i++) {
    const m = new THREE.Mesh(
      shardGeo,
      new THREE.MeshStandardMaterial({
        color: i % 2 ? COLORS.cyan : COLORS.amethyst,
        emissive: i % 2 ? COLORS.cyan : COLORS.violet,
        emissiveIntensity: 0.8,
        metalness: 0.9,
        roughness: 0.15,
      }),
    )
    const a = (i / 24) * Math.PI * 2
    const r = 3.2 + (i % 3) * 0.35
    m.userData = { a, r, speed: 0.4 + (i % 5) * 0.08, y: (i % 7) * 0.15 - 0.5 }
    m.position.set(Math.cos(a) * r, m.userData.y, Math.sin(a) * r)
    shards.add(m)
  }
  group.add(shards)

  // Ambient dust
  const count = 800
  const pos = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 18
    pos[i * 3 + 1] = (Math.random() - 0.5) * 12
    pos[i * 3 + 2] = (Math.random() - 0.5) * 18
  }
  const dustGeo = new THREE.BufferGeometry()
  dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      size: 0.035,
      color: COLORS.amethyst,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      map: makeGlowTexture(64),
    }),
  )
  group.add(dust)

  const light = new THREE.PointLight(COLORS.magenta, 40, 20)
  group.add(light)
  const light2 = new THREE.PointLight(COLORS.cyan, 25, 16)
  light2.position.set(2, 1, -2)
  group.add(light2)

  return {
    group,
    update(t, pointer) {
      uniforms.uTime.value = t
      portal.rotation.z = t * 0.15
      inner.rotation.z = -t * 0.35
      core.rotation.x = t * 0.4
      core.rotation.y = t * 0.6
      core.scale.setScalar(1 + Math.sin(t * 2) * 0.06)
      shards.children.forEach((s, i) => {
        const d = s.userData
        const a = d.a + t * d.speed
        s.position.x = Math.cos(a) * d.r
        s.position.z = Math.sin(a) * d.r
        s.position.y = d.y + Math.sin(t + i) * 0.25
        s.rotation.x = t + i
        s.rotation.y = t * 0.5
      })
      dust.rotation.y = t * 0.02
      light.intensity = 35 + Math.sin(t * 3) * 10
      if (pointer) {
        group.rotation.y += (pointer.x * 0.15 - group.rotation.y) * 0.03
        group.rotation.x += (-pointer.y * 0.1 - group.rotation.x) * 0.03
      }
    },
    dispose() {
      disposeObject(group)
    },
  }
}

/* ═══════════════════════════════════════════
   REALM 1 — Crystal Sanctum
   ═══════════════════════════════════════════ */
export function createCrystalRealm(renderer) {
  const group = new THREE.Group()
  const envMap = makeEnvMap(renderer)

  const crystals = []
  const shapes = [
    () => new THREE.OctahedronGeometry(1, 0),
    () => new THREE.IcosahedronGeometry(0.9, 0),
    () => new THREE.DodecahedronGeometry(0.85, 0),
    () => new THREE.TetrahedronGeometry(1.1, 0),
  ]

  const palette = [
    { color: '#c4b5fd', emissive: '#7c3aed' },
    { color: '#a5f3fc', emissive: '#0891b2' },
    { color: '#fbcfe8', emissive: '#db2777' },
    { color: '#fde68a', emissive: '#d97706' },
    { color: '#ddd6fe', emissive: '#6d28d9' },
  ]

  for (let i = 0; i < 14; i++) {
    const geo = shapes[i % shapes.length]()
    const p = palette[i % palette.length]
    const mat = new THREE.MeshPhysicalMaterial({
      color: p.color,
      metalness: 0.05,
      roughness: 0.08,
      transmission: 0.92,
      thickness: 1.4,
      ior: 1.6,
      envMap,
      envMapIntensity: 1.4,
      transparent: true,
      opacity: 0.95,
      emissive: new THREE.Color(p.emissive),
      emissiveIntensity: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    })
    const mesh = new THREE.Mesh(geo, mat)
    const a = (i / 14) * Math.PI * 2
    const r = 2.2 + (i % 3) * 0.9
    mesh.position.set(Math.cos(a) * r, (i % 5) * 0.4 - 0.8, Math.sin(a) * r)
    mesh.scale.setScalar(0.35 + (i % 4) * 0.18)
    mesh.rotation.set(Math.random(), Math.random(), Math.random())
    mesh.userData = {
      baseY: mesh.position.y,
      spin: 0.3 + Math.random() * 0.6,
      bob: 0.5 + Math.random(),
      phase: Math.random() * Math.PI * 2,
    }
    group.add(mesh)
    crystals.push(mesh)
  }

  // Central golden crystal
  const hero = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.3, 0),
    new THREE.MeshPhysicalMaterial({
      color: '#fef3c7',
      metalness: 0.2,
      roughness: 0.05,
      transmission: 0.85,
      thickness: 2,
      ior: 2.2,
      envMap,
      envMapIntensity: 1.8,
      emissive: COLORS.gold,
      emissiveIntensity: 0.35,
      clearcoat: 1,
    }),
  )
  hero.userData = { baseY: 0, spin: 0.25, bob: 0.8, phase: 0 }
  group.add(hero)
  crystals.push(hero)

  // Reflective ground disc
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(8, 64),
    new THREE.MeshStandardMaterial({
      color: '#0a0614',
      metalness: 0.95,
      roughness: 0.25,
      envMap,
      envMapIntensity: 0.8,
    }),
  )
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -2.2
  group.add(ground)

  // Ring of metal orbs
  const orbGeo = new THREE.SphereGeometry(0.12, 24, 24)
  for (let i = 0; i < 20; i++) {
    const orb = new THREE.Mesh(
      orbGeo,
      new THREE.MeshStandardMaterial({
        color: i % 2 ? '#e879f9' : '#67e8f9',
        metalness: 1,
        roughness: 0.1,
        envMap,
        emissive: i % 2 ? COLORS.magenta : COLORS.cyan,
        emissiveIntensity: 0.5,
      }),
    )
    const a = (i / 20) * Math.PI * 2
    orb.position.set(Math.cos(a) * 5.5, -1.9, Math.sin(a) * 5.5)
    orb.userData = { a, r: 5.5 }
    group.add(orb)
    crystals.push(orb)
  }

  const hemi = new THREE.HemisphereLight('#c4b5fd', '#1a0530', 0.8)
  group.add(hemi)
  const key = new THREE.DirectionalLight('#fff0e8', 2.2)
  key.position.set(4, 8, 3)
  group.add(key)
  const fill = new THREE.PointLight(COLORS.cyan, 30, 25)
  fill.position.set(-3, 2, 2)
  group.add(fill)

  return {
    group,
    update(t) {
      crystals.forEach((c, i) => {
        const d = c.userData
        if (d.spin) {
          c.rotation.y = t * d.spin
          c.rotation.x = Math.sin(t * 0.3 + d.phase) * 0.2
          c.position.y = d.baseY + Math.sin(t * d.bob + d.phase) * 0.25
        }
        if (d.r) {
          const a = d.a + t * 0.15
          c.position.x = Math.cos(a) * d.r
          c.position.z = Math.sin(a) * d.r
          c.position.y = -1.9 + Math.sin(t * 2 + i) * 0.15
        }
      })
      hero.rotation.y = t * 0.35
      hero.rotation.z = Math.sin(t * 0.5) * 0.1
    },
    dispose() {
      disposeObject(group)
      envMap.dispose()
    },
  }
}

/* ═══════════════════════════════════════════
   REALM 2 — Stardust Constellation
   ═══════════════════════════════════════════ */
export function createStardustRealm() {
  const group = new THREE.Group()
  const COUNT = 12000
  const positions = new Float32Array(COUNT * 3)
  const colors = new Float32Array(COUNT * 3)
  const sizes = new Float32Array(COUNT)
  const phases = new Float32Array(COUNT)
  const base = new Float32Array(COUNT * 3)

  const cA = COLORS.amethyst
  const cB = COLORS.cyan
  const cC = COLORS.magenta
  const cD = COLORS.gold

  for (let i = 0; i < COUNT; i++) {
    // Galaxy disc + arms
    const arm = i % 3
    const radius = Math.pow(Math.random(), 0.55) * 7
    const spin = radius * 0.85 + arm * ((Math.PI * 2) / 3)
    const angle = spin + (Math.random() - 0.5) * 0.5
    const y = (Math.random() - 0.5) * (1.2 - radius * 0.08)

    positions[i * 3] = Math.cos(angle) * radius
    positions[i * 3 + 1] = y
    positions[i * 3 + 2] = Math.sin(angle) * radius
    base[i * 3] = positions[i * 3]
    base[i * 3 + 1] = positions[i * 3 + 1]
    base[i * 3 + 2] = positions[i * 3 + 2]

    const mix = Math.random()
    let col
    if (mix < 0.35) col = cA
    else if (mix < 0.65) col = cB
    else if (mix < 0.9) col = cC
    else col = cD
    colors[i * 3] = col.r
    colors[i * 3 + 1] = col.g
    colors[i * 3 + 2] = col.b
    sizes[i] = 0.4 + Math.random() * 2.2
    phases[i] = Math.random() * Math.PI * 2
  }

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('aColor', new THREE.BufferAttribute(colors, 3))
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1))

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio, 2) },
    },
    vertexShader: particleVertex,
    fragmentShader: particleFragment,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })

  const points = new THREE.Points(geo, mat)
  group.add(points)

  // Bright center
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.35, 32, 32),
    new THREE.MeshBasicMaterial({
      color: COLORS.gold,
      transparent: true,
      opacity: 0.9,
    }),
  )
  group.add(core)

  const coreGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(128),
      color: COLORS.magenta,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  coreGlow.scale.set(3, 3, 1)
  group.add(coreGlow)

  return {
    group,
    update(t, pointer) {
      mat.uniforms.uTime.value = t
      points.rotation.y = t * 0.05
      core.scale.setScalar(1 + Math.sin(t * 2.5) * 0.15)
      coreGlow.material.opacity = 0.5 + Math.sin(t * 3) * 0.2

      // Mouse gravity field
      if (pointer) {
        const px = pointer.x * 4
        const py = pointer.y * 3
        const posAttr = geo.attributes.position
        for (let i = 0; i < COUNT; i += 8) {
          const ix = i * 3
          const bx = base[ix]
          const by = base[ix + 1]
          const bz = base[ix + 2]
          const dx = bx - px
          const dy = by - py
          const dist = Math.sqrt(dx * dx + dy * dy + bz * bz) + 0.01
          const force = Math.min(1.2 / dist, 0.8)
          posAttr.array[ix] = bx + dx * force * 0.35
          posAttr.array[ix + 1] = by + dy * force * 0.35
          posAttr.array[ix + 2] = bz
        }
        posAttr.needsUpdate = true
      }
    },
    dispose() {
      disposeObject(group)
    },
  }
}

/* ═══════════════════════════════════════════
   REALM 3 — Living Runes
   ═══════════════════════════════════════════ */
export function createRuneRealm() {
  const group = new THREE.Group()
  const uniforms = {
    uTime: { value: 0 },
    uBase: { value: new THREE.Color('#1e0b3a') },
    uGlow: { value: COLORS.cyan.clone() },
  }

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: runeVertex,
    fragmentShader: runeFragment,
    transparent: true,
    side: THREE.DoubleSide,
  })

  const sphere = new THREE.Mesh(new THREE.IcosahedronGeometry(1.8, 4), mat)
  group.add(sphere)

  // Outer wire shells
  const wireMat = new THREE.MeshBasicMaterial({
    color: COLORS.amethyst,
    wireframe: true,
    transparent: true,
    opacity: 0.25,
  })
  const shell1 = new THREE.Mesh(new THREE.IcosahedronGeometry(2.3, 1), wireMat)
  const shell2 = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.8, 0),
    new THREE.MeshBasicMaterial({
      color: COLORS.magenta,
      wireframe: true,
      transparent: true,
      opacity: 0.18,
    }),
  )
  group.add(shell1, shell2)

  // Floating rune tablets
  const tablets = []
  const tabletGeo = new THREE.BoxGeometry(0.7, 1.0, 0.08)
  for (let i = 0; i < 8; i++) {
    const tMat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: uniforms.uTime,
        uBase: { value: new THREE.Color('#12061f') },
        uGlow: {
          value: i % 2 ? COLORS.gold.clone() : COLORS.magenta.clone(),
        },
      },
      vertexShader: runeVertex,
      fragmentShader: runeFragment,
      transparent: true,
    })
    const tab = new THREE.Mesh(tabletGeo, tMat)
    const a = (i / 8) * Math.PI * 2
    tab.userData = { a, r: 4.2, phase: i }
    tab.position.set(Math.cos(a) * 4.2, Math.sin(a * 2) * 0.5, Math.sin(a) * 4.2)
    group.add(tab)
    tablets.push(tab)
  }

  // Energy rings
  const rings = []
  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(2.6 + i * 0.45, 0.02, 8, 100),
      new THREE.MeshBasicMaterial({
        color: i === 1 ? COLORS.cyan : COLORS.violet,
        transparent: true,
        opacity: 0.5,
        blending: THREE.AdditiveBlending,
      }),
    )
    ring.rotation.x = Math.PI / 2 + i * 0.3
    ring.rotation.y = i * 0.5
    group.add(ring)
    rings.push(ring)
  }

  const light = new THREE.PointLight(COLORS.cyan, 50, 30)
  group.add(light)

  return {
    group,
    update(t) {
      uniforms.uTime.value = t
      sphere.rotation.y = t * 0.2
      sphere.rotation.x = Math.sin(t * 0.3) * 0.15
      shell1.rotation.y = -t * 0.15
      shell1.rotation.z = t * 0.08
      shell2.rotation.y = t * 0.1
      shell2.rotation.x = -t * 0.05
      tablets.forEach((tab) => {
        const d = tab.userData
        const a = d.a + t * 0.25
        tab.position.x = Math.cos(a) * d.r
        tab.position.z = Math.sin(a) * d.r
        tab.position.y = Math.sin(t * 0.8 + d.phase) * 0.8
        tab.lookAt(0, tab.position.y, 0)
      })
      rings.forEach((r, i) => {
        r.rotation.z = t * (0.2 + i * 0.1) * (i % 2 ? 1 : -1)
      })
      light.intensity = 40 + Math.sin(t * 4) * 15
    },
    dispose() {
      disposeObject(group)
    },
  }
}

/* ═══════════════════════════════════════════
   REALM 4 — Weaving Light
   ═══════════════════════════════════════════ */
export function createLightRealm() {
  const group = new THREE.Group()

  // Stage floor
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(7, 64),
    new THREE.MeshStandardMaterial({
      color: '#0a0612',
      metalness: 0.7,
      roughness: 0.4,
    }),
  )
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -1.5
  floor.receiveShadow = true
  group.add(floor)

  // Central sculpture
  const sculpture = new THREE.Group()
  const forms = [
    new THREE.TorusKnotGeometry(0.9, 0.28, 128, 24, 2, 3),
    new THREE.TorusKnotGeometry(0.55, 0.12, 100, 16, 3, 5),
  ]
  forms.forEach((geo, i) => {
    const mesh = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: i ? '#ddd6fe' : '#1e1035',
        metalness: 0.85,
        roughness: 0.2,
        emissive: i ? COLORS.violet : COLORS.deep,
        emissiveIntensity: i ? 0.3 : 0.1,
      }),
    )
    mesh.castShadow = true
    mesh.receiveShadow = true
    sculpture.add(mesh)
  })
  sculpture.position.y = 0.2
  group.add(sculpture)

  // Orbiting light sources + volumetric cones
  const orbs = []
  const lightColors = [COLORS.magenta, COLORS.cyan, COLORS.gold, COLORS.amethyst]

  lightColors.forEach((color, i) => {
    const light = new THREE.PointLight(color, 60, 18, 2)
    light.castShadow = true
    light.shadow.mapSize.set(512, 512)
    light.shadow.bias = -0.001

    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 16),
      new THREE.MeshBasicMaterial({ color }),
    )

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeGlowTexture(64),
        color,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    glow.scale.set(1.4, 1.4, 1)

    // Volumetric beam (transparent cone)
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(0.6, 3.5, 32, 1, true),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.08,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    )
    beam.rotation.x = Math.PI
    beam.position.y = -1.75

    const holder = new THREE.Group()
    holder.add(light, bulb, glow, beam)
    holder.userData = {
      a: (i / lightColors.length) * Math.PI * 2,
      r: 3.5,
      speed: 0.4 + i * 0.1,
      yAmp: 0.8,
      phase: i,
    }
    group.add(holder)
    orbs.push(holder)
  })

  // Spot from above
  const spot = new THREE.SpotLight(COLORS.amethyst, 80, 30, Math.PI / 6, 0.4, 1.5)
  spot.position.set(0, 8, 0)
  spot.target.position.set(0, 0, 0)
  spot.castShadow = true
  group.add(spot, spot.target)

  const ambient = new THREE.AmbientLight('#1a1028', 0.35)
  group.add(ambient)

  // Columns
  for (let i = 0; i < 6; i++) {
    const col = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.2, 4, 8),
      new THREE.MeshStandardMaterial({
        color: '#150a22',
        metalness: 0.5,
        roughness: 0.55,
      }),
    )
    const a = (i / 6) * Math.PI * 2
    col.position.set(Math.cos(a) * 5.5, 0.5, Math.sin(a) * 5.5)
    col.castShadow = true
    col.receiveShadow = true
    group.add(col)

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.22, 16, 16),
      new THREE.MeshStandardMaterial({
        color: COLORS.gold,
        emissive: COLORS.gold,
        emissiveIntensity: 0.6,
        metalness: 0.8,
        roughness: 0.2,
      }),
    )
    cap.position.copy(col.position)
    cap.position.y = 2.6
    group.add(cap)
  }

  return {
    group,
    update(t) {
      sculpture.rotation.y = t * 0.3
      sculpture.children[1].rotation.x = t * 0.5
      orbs.forEach((o) => {
        const d = o.userData
        const a = d.a + t * d.speed
        o.position.x = Math.cos(a) * d.r
        o.position.z = Math.sin(a) * d.r
        o.position.y = Math.sin(t * 1.2 + d.phase) * d.yAmp + 0.5
        o.lookAt(0, 0, 0)
      })
      spot.intensity = 70 + Math.sin(t * 2) * 20
    },
    dispose() {
      disposeObject(group)
    },
  }
}

export const REALM_META = [
  { name: 'Portal', fog: 0x05030a, fogDensity: 0.035, camDist: 7.5, bloom: 1.2 },
  { name: 'Crystals', fog: 0x08041a, fogDensity: 0.02, camDist: 9, bloom: 0.7 },
  { name: 'Stardust', fog: 0x020108, fogDensity: 0.045, camDist: 10, bloom: 1.5 },
  { name: 'Runes', fog: 0x060210, fogDensity: 0.03, camDist: 8, bloom: 1.0 },
  { name: 'Light', fog: 0x05030c, fogDensity: 0.025, camDist: 9, bloom: 0.9 },
]

export function createRealm(index, renderer) {
  switch (index) {
    case 0:
      return createPortalRealm()
    case 1:
      return createCrystalRealm(renderer)
    case 2:
      return createStardustRealm()
    case 3:
      return createRuneRealm()
    case 4:
      return createLightRealm()
    default:
      return createPortalRealm()
  }
}
