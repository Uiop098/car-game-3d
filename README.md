# Turbo Horizon 3D (`car-game-3d`)

A lightweight, high-FPS WebGL 3D arcade racing game featuring **cars & racing bikes up to 1000 KM/H**, curved tracks with random branching paths, nitro jumps, magnet & shield supplements, ghost car replays, a full upgrade garage, and mobile orientation-aware touch controls.

## Highlights
- **Cars & Bikes (up to 1000 KM/H):** Unlock and upgrade `Apex GT`, `Volt Superbike`, `Baja Titan`, `Cyber Moto X`, and `Phantom 1000`.
- **Maps, Curves & Random Paths:** 4 unlockable levels (`Neon Skyline`, `Sunset Canyon`, `Alpine Frost`, `Hyper Void 1000`) with sweeping left/right turns, jump ramps, boost pads, and randomized path forks.
- **Supplements & Power-Ups:** Collect Coins, Nitro Cells, **Magnet** (10s pull field + baseline proximity magnetism), and **Shield** (absorbs a collision).
- **Diegetic "Eyes-on-the-Road" UI:** Curved boost gauge behind the bumper, drift-charge exhaust flame colors, asphalt-painted starting prompts, and a minimal 4-item peripheral HUD.
- **Game Juice & Ghost Cars:** Dynamic speed FOV + drift camera spring lag, chassis roll/pitch & landing squash-and-stretch, pooled skid marks/smoke/sparks/confetti, forgiving wall-glancing bounce, coyote time, playful horn (`H`), and translucent **Ghost Car** replay of your best run.
- **Garage, Cosmetics, Mutators & Achievements:** Upgrade Top Speed, Acceleration, Handling, and Nitro; unlock Confetti Exhaust, Oversized Wheels, Rubber Duck Topper, and Silly Horn; toggle `Low Gravity`, `Ice Tires`, and `Turbo Traffic`; earn coin rewards from 9 achievements.
- **Browser & Mobile Polish:** `localStorage` persistence + pooled object cache, `Arrow`/`Space` scroll lock, `touch-action: none`, orientation detection, auto-accelerate on touch screens, and `visibilitychange` auto-pause with a 3-2-1 return countdown.

## Controls
| Desktop | Mobile | Action |
| --- | --- | --- |
| `W` / `↑` | Auto-accelerate (toggleable) | Accelerate |
| `S` / `↓` | — | Brake |
| `A` `D` / `←` `→` | Bottom-left thumb buttons | Steer |
| `Space` | `DRIFT` button | Drift & charge mini-turbo |
| `Shift` / `N` | `BOOST` button | Nitro Boost |
| `H` | `📯` button | Horn |
| `C` / `P` / `M` / `R` | Top-right HUD icons | Camera / Pause / Mute / Instant Restart |

## Run Locally
```bash
python3 -m http.server 8000
```
Open `http://localhost:8000` in your browser.
