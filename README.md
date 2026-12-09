# Turbo Horizon 3D (`car-game-3d`)

An endless 3D highway car racing game built with Three.js, WebGL, and procedural Web Audio — zero build step required.

## Features
- **3D Sports Car & Physics**: Steerable front wheels, spinning tires, body roll/pitch on turns/braking, brake lights, and nitro exhaust flames.
- **Endless 4-Lane Highway**: Dynamic traffic cars, gold coins, nitro pickups, near-miss combo bonuses, and progressive speed/difficulty.
- **Themes & Cameras**: Toggle **Neon Night / Sunny Day** (`T`) and cycle **Chase / Hood / Far** camera views (`C`).
- **Procedural Audio**: Web Audio engine hum, pickup chimes, near-miss whoosh, and collision SFX (`M` to mute).
- **Desktop & Mobile Ready**: Keyboard controls plus responsive on-screen touch buttons and persistent high score (`localStorage`).

## Controls
| Key | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / Slow down |
| `A` `D` / `←` `→` | Steer |
| `Shift` / `N` | Nitro Boost |
| `Space` | Drift steering |
| `C` | Switch camera view |
| `T` | Toggle Day / Neon theme |
| `M` | Mute / Unmute audio |
| `P` / `Esc` | Pause / Resume |

## Run Locally
Serve the repository with any static HTTP server:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000` in your browser.
