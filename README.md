# ARCANE · Three.js Magic Showcase

A cinematic, interactive showcase of **Three.js** capabilities — cast as five magical realms.

**Live site:** [https://enerjadez.github.io/threejs-magic-showcase/](https://enerjadez.github.io/threejs-magic-showcase/)

## Realms

| # | Realm | Capabilities |
|---|--------|----------------|
| 1 | **The Eternal Portal** | Custom `ShaderMaterial`, fog, UnrealBloom, orbital motion |
| 2 | **Crystal Sanctum** | `MeshPhysicalMaterial`, transmission, env maps, PBR metals |
| 3 | **Stardust Constellation** | GPU particles, buffer attributes, pointer forces |
| 4 | **Living Runes** | Vertex/fragment GLSL, simplex noise, Fresnel, glyph UVs |
| 5 | **Weaving Light** | Point/spot lights, soft shadows, volumetric cones |

## Controls

- **Drag** — orbit the camera  
- **Scroll** — zoom  
- **1–5** or **nav** — switch realms  
- **← / →** — previous / next realm  

## Stack

- [Three.js](https://threejs.org/) r185  
- [Vite](https://vitejs.dev/)  
- Post-processing: `EffectComposer` + `UnrealBloomPass`  
- Deployed via [GitHub Pages](https://pages.github.com/) (`gh-pages`)

## Local development

```bash
npm install
npm run dev
```

## Build & deploy

```bash
npm run build
npm run deploy
```

## License

MIT
