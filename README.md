# Rail Rush — 3D WebGL Edition

A zero-build, single-page 3D endless runner built with **Three.js `r172`**, curved-world horizon shaders, procedural PBR textures, dynamic biomes, custom sculpted hoverboards, and polyphonic Web Audio music & SFX.

## Features

- **Curved-World 3D Shader:** Custom `onBeforeCompile` vertex hook bends tracks, trains, arches, and jungle ruins smoothly into the horizon (toggleable in Settings).
- **4 Dynamic Biomes:** Cycles seamlessly every 500m across *Sunlit Park*, *Sunset Dock*, *Sky City*, and *Emerald Dusk* with sky gradient domes, exponential fog, lighting, rain streaks, and floating fireflies.
- **Procedural PBR Textures:** Seamless `CanvasTexture` sets (loam railbed albedo/bump/roughness, Mayan ashlar temple stone, hazard chevrons, ramp arrows, grass verges, wood sleepers) with anisotropic filtering and `ACESFilmic` tone mapping.
- **5 Explorer Outfits & 4 Unique 3D Hoverboards:**
  - *Timber* — `SHIELD PRO` (+3s extra ride time)
  - *Jade Relic* — `COIN VORTEX` (built-in coin magnet while surfing)
  - *Amber Oak* — `SKY LEAP` (super jump + soft glide)
  - *Void Cedar* — `HYPER SURGE` (2× coins + 30m crash blast)
- **Live 3D Store Showcase:** Dedicated transparent mini WebGL stage lets you spin and inspect full-body outfits and sculpted boards in real time.
- **Progression & Arcade Polish:** Power Stones & `KEEP GOING?` revive countdown, Golden Sunburst high-score screen with confetti & share button, independent mission tiers raising your permanent score multiplier (`×1` → `×8`), Daily Gift streaks, Relic Crates, Best-Distance ghost flag, and Top-5 leaderboard stored in `localStorage`.
- **Polyphonic Web Audio:** Groovy D-Dorian jungle marimba/bass/conga/shaker loop playing simultaneously with pitch-scaling coin streaks and SFX.
- **Zero Build Step:** Vendored ES-module Three.js (`vendor/three.module.min.js` + `vendor/three.core.min.js`) — works straight from GitHub Pages or any static server.

## Controls

| Action | Keyboard | Touch / Pointer |
| --- | --- | --- |
| Move Left / Right | `←` / `→` or `A` / `D` | Swipe left/right (or tap sides in *Tap* mode) |
| Jump | `↑` or `W` | Swipe up (or tap center in *Tap* mode) |
| Roll / Fast-Drop | `↓` or `S` | Swipe down (or tap bottom-center in *Tap* mode) |
| Activate Hoverboard | `Space` | Double-tap (or tap HUD board button) |
| Pause / Resume | `P` or `Esc` | Top-left pause button |
| Toggle Music | `M` | Pause / Settings toggle |

## Run Locally

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in any modern browser.
