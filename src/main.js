import * as THREE from "three";
import { SoundEngine } from "./audio.js";
import { createCarMesh, createPickupMesh } from "./car.js";
import { HighwayWorld, LANE_CENTERS, ROAD_WIDTH } from "./world.js";

const BEST_SCORE_KEY = "turbo_horizon_3d_best_v1";
const TRAFFIC_COLORS = [0xef4444, 0xf97316, 0xa855f7, 0x22c55e, 0xeab308, 0xec4899, 0x3b82f6];
const CAMERA_MODES = ["chase", "hood", "far"];

const container = document.getElementById("game-container");
const hudEl = document.getElementById("hud");
const overlayEl = document.getElementById("overlay");
const modalTitleEl = document.getElementById("modal-title");
const modalSubEl = document.getElementById("modal-subtitle");
const finalStatsEl = document.getElementById("final-stats");
const finalScoreEl = document.getElementById("final-score");
const finalDistEl = document.getElementById("final-distance");
const finalBestEl = document.getElementById("final-best");
const scoreEl = document.getElementById("score-value");
const distEl = document.getElementById("distance-value");
const bestEl = document.getElementById("best-value");
const speedEl = document.getElementById("speed-value");
const nitroPctEl = document.getElementById("nitro-pct");
const nitroBarEl = document.getElementById("nitro-bar-fill");
const livesDotsEl = document.getElementById("lives-dots");
const comboBannerEl = document.getElementById("combo-banner");
const btnStart = document.getElementById("btn-start");
const btnPause = document.getElementById("btn-pause");
const btnCamera = document.getElementById("btn-camera");
const btnTheme = document.getElementById("btn-theme");
const btnMute = document.getElementById("btn-mute");

// Renderer & Scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 320);
const world = new HighwayWorld(scene);
const sound = new SoundEngine();

const playerCar = createCarMesh({ bodyColor: 0x00d4ff, accentColor: 0x0f172a, isPlayer: true });
scene.add(playerCar.root);

// Game state
const keys = new Set();
const touchState = { left: false, right: false, gas: false, brake: false, nitro: false };
let gameState = "menu"; // "menu" | "playing" | "paused" | "gameover"
let cameraModeIdx = 0;
let bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || "0");

const state = {
  x: 0,
  z: 0,
  speed: 0, // m/s forward
  steerAngle: 0,
  score: 0,
  distance: 0,
  nitro: 100,
  lives: 3,
  invulnTimer: 0,
  comboTimer: 0,
  traffic: [],
  pickups: [],
  nextTrafficZ: -45,
  nextPickupZ: -35,
};

function renderLives() {
  livesDotsEl.innerHTML = "";
  for (let i = 0; i < 3; i++) {
    const dot = document.createElement("span");
    dot.className = i < state.lives ? "life-dot" : "life-dot lost";
    livesDotsEl.appendChild(dot);
  }
}

function clearEntities() {
  for (const item of state.traffic) scene.remove(item.mesh.root);
  for (const item of state.pickups) scene.remove(item.mesh);
  state.traffic = [];
  state.pickups = [];
}

function resetRace() {
  clearEntities();
  state.x = 0;
  state.z = 0;
  state.speed = 18;
  state.steerAngle = 0;
  state.score = 0;
  state.distance = 0;
  state.nitro = 100;
  state.lives = 3;
  state.invulnTimer = 0;
  state.comboTimer = 0;
  state.nextTrafficZ = -48;
  state.nextPickupZ = -32;

  playerCar.root.position.set(0, 0, 0);
  playerCar.root.rotation.set(0, 0, 0);
  playerCar.root.visible = true;
  for (const seg of world.segments) {
    const idx = world.segments.indexOf(seg);
    seg.position.z = -idx * 60;
  }
  renderLives();
  comboBannerEl.classList.add("hidden");
}

function showOverlay(mode) {
  overlayEl.classList.remove("hidden");
  if (mode === "paused") {
    modalTitleEl.textContent = "RACE PAUSED";
    modalSubEl.textContent = "Take a breather or switch theme/camera anytime.";
    finalStatsEl.classList.add("hidden");
    btnStart.textContent = "RESUME RACE";
  } else if (mode === "gameover") {
    modalTitleEl.textContent = "WIPEOUT!";
    modalSubEl.textContent = "Your hull gave out. Ready for another run?";
    finalStatsEl.classList.remove("hidden");
    finalScoreEl.textContent = Math.floor(state.score).toLocaleString();
    finalDistEl.textContent = `${Math.floor(state.distance)} m`;
    finalBestEl.textContent = Math.floor(bestScore).toLocaleString();
    btnStart.textContent = "RACE AGAIN";
  } else {
    modalTitleEl.textContent = "TURBO HORIZON 3D";
    modalSubEl.textContent =
      "Weave through highway traffic, trigger near-miss combos, collect coins, and fire nitro boost.";
    finalStatsEl.classList.add("hidden");
    btnStart.textContent = "START RACE";
  }
}

function startOrResume() {
  sound.init();
  if (gameState === "menu" || gameState === "gameover") {
    resetRace();
  }
  gameState = "playing";
  overlayEl.classList.add("hidden");
  hudEl.classList.remove("hidden");
}

function togglePause() {
  if (gameState === "playing") {
    gameState = "paused";
    sound.updateEngine(0, false, false);
    showOverlay("paused");
  } else if (gameState === "paused") {
    startOrResume();
  }
}

function spawnTrafficRow() {
  const laneIdx = Math.floor(Math.random() * LANE_CENTERS.length);
  const laneX = LANE_CENTERS[laneIdx];
  const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
  const mesh = createCarMesh({ bodyColor: color, accentColor: 0x0f172a, isPlayer: false });
  const z = state.z - 175 - Math.random() * 25;
  mesh.root.position.set(laneX, 0, z);
  scene.add(mesh.root);
  state.traffic.push({
    mesh,
    x: laneX,
    z,
    speed: 14 + Math.random() * 14,
    nearMissed: false,
  });
}

function spawnPickup() {
  const laneX = LANE_CENTERS[Math.floor(Math.random() * LANE_CENTERS.length)];
  const type = Math.random() < 0.28 ? "nitro" : "coin";
  const mesh = createPickupMesh(type);
  const z = state.z - 160 - Math.random() * 20;
  mesh.position.set(laneX, 0.85, z);
  scene.add(mesh);
  state.pickups.push({ mesh, x: laneX, z, type });
}

function showBanner(text) {
  comboBannerEl.textContent = text;
  comboBannerEl.classList.remove("hidden");
  state.comboTimer = 1.1;
}

function updateInput(dt) {
  const gas = keys.has("KeyW") || keys.has("ArrowUp") || touchState.gas;
  const brake = keys.has("KeyS") || keys.has("ArrowDown") || touchState.brake;
  const left = keys.has("KeyA") || keys.has("ArrowLeft") || touchState.left;
  const right = keys.has("KeyD") || keys.has("ArrowRight") || touchState.right;
  const drift = keys.has("Space");
  const wantNitro = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyN") || touchState.nitro;
  const boosting = wantNitro && state.nitro > 1 && gas;

  const maxSpeed = boosting ? 76 : 54;
  if (boosting) {
    state.nitro = Math.max(0, state.nitro - 28 * dt);
    state.speed = Math.min(maxSpeed, state.speed + 42 * dt);
  } else {
    state.nitro = Math.min(100, state.nitro + 7 * dt);
    if (gas) {
      state.speed = Math.min(maxSpeed, state.speed + 24 * dt);
    } else if (brake) {
      state.speed = Math.max(6, state.speed - 36 * dt);
    } else {
      state.speed = Math.max(12, state.speed - 8 * dt);
    }
  }

  const steerInput = (left ? -1 : 0) + (right ? 1 : 0);
  const steerSpeed = (drift ? 16 : 11.5) * (0.45 + Math.min(1, state.speed / 45) * 0.55);
  state.x += steerInput * steerSpeed * dt;
  const halfBound = ROAD_WIDTH / 2 - 1.25;
  state.x = Math.max(-halfBound, Math.min(halfBound, state.x));

  // Smooth visual chassis roll, pitch, and wheel steering
  state.steerAngle += (steerInput * 0.42 - state.steerAngle) * Math.min(1, dt * 12);
  const targetRoll = -steerInput * (drift ? 0.14 : 0.08);
  const targetPitch = boosting ? -0.045 : brake ? 0.04 : 0;
  playerCar.bodyGroup.rotation.z += (targetRoll - playerCar.bodyGroup.rotation.z) * Math.min(1, dt * 10);
  playerCar.bodyGroup.rotation.x += (targetPitch - playerCar.bodyGroup.rotation.x) * Math.min(1, dt * 10);
  playerCar.root.rotation.y = -state.steerAngle * 0.35;

  for (const pivot of playerCar.frontPivots) {
    pivot.rotation.y = -state.steerAngle;
  }
  for (const w of playerCar.wheels) {
    w.rotation.x -= state.speed * dt * 2.1;
  }

  playerCar.tailMat.emissiveIntensity = brake ? 3.2 : 1.1;
  for (const flame of playerCar.flames) {
    flame.visible = boosting;
    if (boosting) {
      flame.scale.set(1, 0.8 + Math.random() * 0.6, 1);
    }
  }

  return { boosting };
}

function updateEntities(dt) {
  // Spawn traffic & pickups ahead of the player
  const difficultyGap = Math.max(24, 44 - state.distance * 0.004);
  if (state.z < state.nextTrafficZ) {
    spawnTrafficRow();
    if (Math.random() < 0.35) spawnTrafficRow();
    state.nextTrafficZ = state.z - difficultyGap - Math.random() * 18;
  }
  if (state.z < state.nextPickupZ) {
    spawnPickup();
    state.nextPickupZ = state.z - 28 - Math.random() * 24;
  }

  // Update AI traffic & check collisions / near-misses
  for (let i = state.traffic.length - 1; i >= 0; i--) {
    const car = state.traffic[i];
    car.z -= car.speed * dt;
    car.mesh.root.position.set(car.x, 0, car.z);
    for (const w of car.mesh.wheels) w.rotation.x -= car.speed * dt * 2.0;

    const dx = Math.abs(car.x - state.x);
    const dz = Math.abs(car.z - state.z);

    if (dx < 1.75 && dz < 3.9 && state.invulnTimer <= 0) {
      sound.playCrash();
      state.lives -= 1;
      state.speed = Math.max(12, state.speed * 0.45);
      state.invulnTimer = 1.6;
      renderLives();
      showBanner("COLLISION!");

      scene.remove(car.mesh.root);
      state.traffic.splice(i, 1);

      if (state.lives <= 0) {
        gameState = "gameover";
        sound.updateEngine(0, false, false);
        if (state.score > bestScore) {
          bestScore = Math.floor(state.score);
          localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
        }
        showOverlay("gameover");
        return;
      }
      continue;
    }

    // Near miss bonus when overtaking closely
    if (!car.nearMissed && car.z > state.z + 2.5 && dz < 6.5 && dx < 3.2) {
      car.nearMissed = true;
      state.score += 150;
      state.nitro = Math.min(100, state.nitro + 12);
      sound.playNearMiss();
      showBanner("NEAR MISS! +150");
    }

    if (car.z > state.z + 30) {
      scene.remove(car.mesh.root);
      state.traffic.splice(i, 1);
    }
  }

  // Update pickups
  for (let i = state.pickups.length - 1; i >= 0; i--) {
    const p = state.pickups[i];
    p.mesh.rotation.y += dt * 3.2;
    const dx = Math.abs(p.x - state.x);
    const dz = Math.abs(p.z - state.z);
    if (dx < 1.7 && dz < 2.6) {
      if (p.type === "nitro") {
        state.nitro = Math.min(100, state.nitro + 35);
        state.score += 100;
        showBanner("NITRO +35%");
      } else {
        state.score += 75;
      }
      sound.playCoin();
      scene.remove(p.mesh);
      state.pickups.splice(i, 1);
      continue;
    }
    if (p.z > state.z + 20) {
      scene.remove(p.mesh);
      state.pickups.splice(i, 1);
    }
  }
}

function updateCamera(dt, boosting) {
  const mode = CAMERA_MODES[cameraModeIdx];
  const targetFov = boosting ? 78 : mode === "hood" ? 72 : 64;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
  camera.updateProjectionMatrix();

  if (mode === "hood") {
    camera.position.set(state.x * 0.96, 1.55, state.z - 0.6);
    camera.lookAt(state.x * 0.9, 1.15, state.z - 28);
  } else if (mode === "far") {
    camera.position.x += (state.x * 0.6 - camera.position.x) * Math.min(1, dt * 6);
    camera.position.y = 6.6;
    camera.position.z = state.z + 12.5;
    camera.lookAt(state.x * 0.4, 1.0, state.z - 20);
  } else {
    camera.position.x += (state.x * 0.72 - camera.position.x) * Math.min(1, dt * 8);
    camera.position.y = 3.6;
    camera.position.z = state.z + 7.4;
    camera.lookAt(state.x * 0.5, 1.15, state.z - 16);
  }
}

function updateHUD() {
  const kmh = Math.round(state.speed * 3.6);
  scoreEl.textContent = Math.floor(state.score).toLocaleString();
  distEl.textContent = `${Math.floor(state.distance)} m`;
  bestEl.textContent = Math.floor(Math.max(bestScore, state.score)).toLocaleString();
  speedEl.textContent = String(kmh);
  nitroPctEl.textContent = `${Math.round(state.nitro)}%`;
  nitroBarEl.style.width = `${state.nitro}%`;
}

// Event listeners
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "KeyP" || e.code === "Escape") togglePause();
  if (e.code === "KeyC") cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
  if (e.code === "KeyT") world.toggleTheme();
  if (e.code === "KeyM") {
    sound.setMuted(!sound.muted);
    btnMute.textContent = sound.muted ? "Muted" : "Audio";
  }
  if (e.code === "KeyR" && gameState === "gameover") startOrResume();
});

window.addEventListener("keyup", (e) => keys.delete(e.code));

btnStart.addEventListener("click", startOrResume);
btnPause.addEventListener("click", togglePause);
btnCamera.addEventListener("click", () => {
  cameraModeIdx = (cameraModeIdx + 1) % CAMERA_MODES.length;
});
btnTheme.addEventListener("click", () => world.toggleTheme());
btnMute.addEventListener("click", () => {
  sound.init();
  sound.setMuted(!sound.muted);
  btnMute.textContent = sound.muted ? "Muted" : "Audio";
});

function bindTouch(id, field) {
  const el = document.getElementById(id);
  const on = (ev) => {
    ev.preventDefault();
    touchState[field] = true;
  };
  const off = (ev) => {
    ev.preventDefault();
    touchState[field] = false;
  };
  el.addEventListener("touchstart", on, { passive: false });
  el.addEventListener("touchend", off, { passive: false });
  el.addEventListener("touchcancel", off, { passive: false });
  el.addEventListener("mousedown", on);
  el.addEventListener("mouseup", off);
  el.addEventListener("mouseleave", off);
}

bindTouch("touch-steer-left", "left");
bindTouch("touch-steer-right", "right");
bindTouch("touch-gas", "gas");
bindTouch("touch-brake", "brake");
bindTouch("touch-nitro", "nitro");

// Main loop
let lastTime = performance.now();
resetRace();
bestEl.textContent = Math.floor(bestScore).toLocaleString();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  if (gameState === "playing") {
    const { boosting } = updateInput(dt);
    const step = state.speed * dt;
    state.z -= step;
    state.distance += step;
    state.score += step * (boosting ? 3.0 : 1.5);

    playerCar.root.position.set(state.x, 0, state.z);
    if (state.invulnTimer > 0) {
      state.invulnTimer -= dt;
      playerCar.root.visible = Math.floor(state.invulnTimer * 12) % 2 === 0;
    } else {
      playerCar.root.visible = true;
    }

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) comboBannerEl.classList.add("hidden");
    }

    world.update(state.z);
    updateEntities(dt);
    updateCamera(dt, boosting);
    updateHUD();
    sound.updateEngine(Math.min(1, state.speed / 72), boosting, true);
  } else {
    // Gentle idle showcase orbit in menu
    if (gameState === "menu") {
      const t = now * 0.00035;
      camera.position.set(Math.sin(t) * 6.5, 3.2, Math.cos(t) * 7.2);
      camera.lookAt(0, 0.8, 0);
    }
    sound.updateEngine(0, false, false);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
