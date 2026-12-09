import * as THREE from "three";
import { SoundEngine } from "./audio.js";
import { ACHIEVEMENTS, TRACKS, getVehicleStats } from "./data.js";
import { ObjectPool, SaveManager } from "./storage.js";
import { GameUI } from "./ui.js";
import { createPickupMesh, createVehicleMesh } from "./vehicles.js";
import { LANE_OFFSETS, ROAD_WIDTH, TrackWorld } from "./world.js";

const TRAFFIC_COLORS = [0xef4444, 0xf97316, 0xa855f7, 0x22c55e, 0xeab308, 0xec4899, 0x3b82f6];
const CAMERA_MODES = ["chase", "hood", "far"];

const container = document.getElementById("game-container");
const hudEl = document.getElementById("hud");
const menuOverlay = document.getElementById("menu-overlay");
const finishCard = document.getElementById("finish-card");
const heroTitle = document.getElementById("hero-title");
const restartHint = document.getElementById("restart-hint");
const countdownOverlay = document.getElementById("countdown-overlay");
const countdownNumEl = document.getElementById("countdown-num");
const popupsLayer = document.getElementById("popups-layer");
const forkBannerEl = document.getElementById("fork-banner");

const hudLevelEl = document.getElementById("hud-level");
const hudProgressPctEl = document.getElementById("hud-progress-pct");
const hudProgressFillEl = document.getElementById("hud-progress-fill");
const hudScoreEl = document.getElementById("hud-score");
const hudComboEl = document.getElementById("hud-combo");
const hudCoinsEl = document.getElementById("hud-coins");
const hudBuffsEl = document.getElementById("hud-buffs");
const hudSpeedEl = document.getElementById("hud-speed");
const btnPlay = document.getElementById("btn-play");
const btnMute = document.getElementById("btn-mute");

// Three.js Renderer, Scene & Camera
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 620);

const saveManager = new SaveManager();
const sound = new SoundEngine();
const world = new TrackWorld(scene);

// Pooled DOM floating popups
const popupPool = new ObjectPool(() => {
  const el = document.createElement("div");
  el.className = "world-popup hidden";
  popupsLayer.appendChild(el);
  return { el, wx: 0, wy: 0, wz: 0, life: 0, maxLife: 0.9 };
}, 18);

let playerMesh = null;
let ghostMesh = null;
let currentVehicleStats = getVehicleStats("apex-gt");
let currentTrack = TRACKS[0];

const keys = new Set();
const touchInput = { left: false, right: false, drift: false, boost: false };
let gameState = "menu"; // "menu" | "playing" | "paused" | "countdown" | "gameover"
let countdownTimer = 0;
let countdownTimerId = null;

const run = {
  z: 0,
  prevZ: 0,
  laneOffset: 0,
  lateralVel: 0,
  y: 0,
  vy: 0,
  speed: 0,
  steerAngle: 0,
  driftCharge: 0,
  driftMiniTurbo: 0,
  boostBuffer: 0,
  coyoteTimer: 0,
  squashScaleY: 1,
  airtime: 0,
  nitro: 100,
  magnetTimer: 0,
  shieldActive: false,
  invulnTimer: 0,
  score: 0,
  runCoins: 0,
  maxKphReached: 0,
  combo: 1,
  comboTimer: 0,
  nearMissCount: 0,
  levelCleared: false,
  traffic: [],
  pickups: [],
  nextTrafficZ: -65,
  nextPickupZ: -45,
  nextRampZ: -115,
  nextBoostZ: -90,
  forkSpawnedIdx: new Set(),
  ghostSamples: [],
  ghostSampleTimer: 0,
  ghostPlayback: [],
  ghostPlayIdx: 0,
  camLagOffset: 0,
};

const ui = new GameUI(saveManager, {
  onVehicleChanged: () => rebuildVehicles(),
  onTrackChanged: () => applySelectedTrack(),
  onPlayRequested: () => startRace(true),
});

function rebuildVehicles() {
  const save = saveManager.load();
  currentVehicleStats = getVehicleStats(
    save.selectedVehicle,
    save.upgrades[save.selectedVehicle] || {}
  );

  if (playerMesh) scene.remove(playerMesh.root);
  playerMesh = createVehicleMesh({
    kind: currentVehicleStats.kind,
    bodyColor: currentVehicleStats.color,
    accentColor: currentVehicleStats.accent,
    isPlayer: true,
    bigWheels: !!save.activeCosmetics["big-wheels"],
    rubberDuck: !!save.activeCosmetics["rubber-duck"],
  });
  scene.add(playerMesh.root);

  if (ghostMesh) scene.remove(ghostMesh.root);
  ghostMesh = createVehicleMesh({
    kind: currentVehicleStats.kind,
    isGhost: true,
    bigWheels: !!save.activeCosmetics["big-wheels"],
  });
  ghostMesh.root.visible = false;
  scene.add(ghostMesh.root);

  ui.refreshHeader();
}

function applySelectedTrack() {
  const save = saveManager.load();
  currentTrack = TRACKS.find((t) => t.id === save.selectedTrack) || TRACKS[0];
  world.configureTrack(currentTrack, true);
  ui.refreshHeader();
}

function awardAchievement(id) {
  const save = saveManager.load();
  if (save.achievements.includes(id)) return;
  const ach = ACHIEVEMENTS.find((a) => a.id === id);
  if (!ach) return;
  save.achievements.push(id);
  save.coins += ach.reward;
  saveManager.save();
  ui.showToast(`🏆 ${ach.name} (+${ach.reward} coins)`);
}

function spawnWorldPopup(text, color = "#ffd166") {
  const p = popupPool.acquire();
  p.el.textContent = text;
  p.el.style.color = color;
  p.el.classList.remove("hidden");
  p.wx = world.roadCenterX(run.z) + run.laneOffset;
  p.wy = run.y + 2.3;
  p.wz = run.z;
  p.life = 0.9;
  p.maxLife = 0.9;
}

function clearDynamicEntities() {
  for (const t of run.traffic) scene.remove(t.mesh.root);
  for (const p of run.pickups) scene.remove(p.mesh);
  run.traffic = [];
  run.pickups = [];
  popupPool.releaseAll((p) => p.el.classList.add("hidden"));
}

function resetRaceState(newSeed = true) {
  clearDynamicEntities();
  world.configureTrack(currentTrack, newSeed);

  const save = saveManager.load();
  run.z = 0;
  run.prevZ = 0;
  run.laneOffset = 0;
  run.lateralVel = 0;
  run.y = 0;
  run.vy = 0;
  run.speed = 24;
  run.steerAngle = 0;
  run.driftCharge = 0;
  run.driftMiniTurbo = 0;
  run.boostBuffer = 0;
  run.coyoteTimer = 0.12;
  run.squashScaleY = 1;
  run.airtime = 0;
  run.nitro = 100;
  run.magnetTimer = 0;
  run.shieldActive = false;
  run.invulnTimer = 0;
  run.score = 0;
  run.runCoins = 0;
  run.maxKphReached = 0;
  run.combo = 1;
  run.comboTimer = 0;
  run.nearMissCount = 0;
  run.levelCleared = false;
  run.nextTrafficZ = -68;
  run.nextPickupZ = -42;
  run.nextRampZ = -125;
  run.nextBoostZ = -95;
  run.forkSpawnedIdx = new Set();
  run.ghostSamples = [];
  run.ghostSampleTimer = 0;
  run.ghostPlayback = save.ghosts[currentTrack.id] || [];
  run.ghostPlayIdx = 0;
  run.camLagOffset = 0;

  playerMesh.root.position.set(0, 0, 0);
  playerMesh.root.rotation.set(0, 0, 0);
  playerMesh.squashGroup.scale.set(1, 1, 1);
  playerMesh.root.visible = true;
  if (playerMesh.shieldMesh) playerMesh.shieldMesh.visible = false;
  ghostMesh.root.visible = false;
  forkBannerEl.classList.add("hidden");
}

function startRace(fresh = true) {
  sound.unlock();
  ui.closeDrawer();
  if (fresh) {
    resetRaceState(true);
    if (currentVehicleStats.kind === "bike") {
      awardAchievement("bike-rider");
    }
  }
  gameState = "playing";
  menuOverlay.classList.add("hidden");
  finishCard.classList.add("hidden");
  restartHint.classList.add("hidden");
  countdownOverlay.classList.add("hidden");
  hudEl.classList.remove("hidden");
}

function endRace(reasonTitle = "WIPEOUT!") {
  gameState = "gameover";
  sound.updateEngine(0, false, false);

  const save = saveManager.load();
  const bonusCoins = Math.floor(run.score / 180);
  const totalEarned = run.runCoins + bonusCoins;
  save.coins += totalEarned;
  saveManager.saveGhost(currentTrack.id, run.score, run.ghostSamples);
  ui.refreshHeader();

  heroTitle.textContent = reasonTitle;
  document.getElementById("fin-score").textContent = Math.floor(run.score).toLocaleString();
  document.getElementById("fin-kph").textContent = `${Math.round(run.maxKphReached)}`;
  document.getElementById("fin-coins").textContent = `+${totalEarned}`;
  finishCard.classList.remove("hidden");
  restartHint.classList.remove("hidden");
  btnPlay.textContent = "RACE AGAIN";
  hudEl.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
}

function startResumeCountdown() {
  clearInterval(countdownTimerId);
  gameState = "countdown";
  countdownTimer = 3;
  countdownNumEl.textContent = "3";
  countdownOverlay.classList.remove("hidden");

  countdownTimerId = setInterval(() => {
    countdownTimer -= 1;
    if (countdownTimer <= 0) {
      clearInterval(countdownTimerId);
      countdownOverlay.classList.add("hidden");
      if (!document.hidden) {
        gameState = "playing";
      }
    } else {
      countdownNumEl.textContent = String(countdownTimer);
    }
  }, 700);
}

function pauseForVisibilityOrUser(manual = false) {
  if (gameState !== "playing") return;
  gameState = "paused";
  sound.updateEngine(0, false, false);
  if (manual) {
    heroTitle.textContent = "PAUSED";
    btnPlay.textContent = "RESUME";
    finishCard.classList.add("hidden");
    restartHint.classList.remove("hidden");
    menuOverlay.classList.remove("hidden");
    hudEl.classList.add("hidden");
  }
}

function spawnTrafficCar() {
  const z = run.z - 420 - Math.random() * 80;
  const lane = LANE_OFFSETS[Math.floor(Math.random() * LANE_OFFSETS.length)];
  const x = world.roadCenterX(z) + lane;
  const isBike = Math.random() < 0.22;
  const color = TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];
  const mesh = createVehicleMesh({ kind: isBike ? "bike" : "car", bodyColor: color });
  mesh.root.position.set(x, 0, z);
  mesh.root.rotation.y = world.roadHeadingYaw(z);
  scene.add(mesh.root);

  const turboOn = saveManager.load().mutators["turbo-traffic"];
  run.traffic.push({
    mesh,
    laneOffset: lane,
    z,
    speed: (18 + Math.random() * 16) * (turboOn ? 1.55 : 1.0),
    nearMissed: false,
  });
}

function spawnPickup(forcedType = null, forcedLane = null, forcedZ = null) {
  const z = forcedZ ?? run.z - 390 - Math.random() * 50;
  const lane = forcedLane ?? LANE_OFFSETS[Math.floor(Math.random() * LANE_OFFSETS.length)];
  let type = forcedType;
  if (!type) {
    const r = Math.random();
    type = r < 0.68 ? "coin" : r < 0.82 ? "nitro" : r < 0.92 ? "magnet" : "shield";
  }
  const mesh = createPickupMesh(type);
  mesh.position.set(world.roadCenterX(z) + lane, 0.95, z);
  scene.add(mesh);
  run.pickups.push({ mesh, laneOffset: lane, z, type });
}

function checkForkSpawns() {
  for (let idx = 0; idx < world.forkZones.length; idx++) {
    if (run.forkSpawnedIdx.has(idx)) continue;
    const f = world.forkZones[idx];
    if (run.z - 460 <= f.zStart) {
      run.forkSpawnedIdx.add(idx);
      // Left lane = Jump Ramp + Nitro; Right lane = Coin Line + Shield/Magnet
      world.spawnRampAt(f.zStart - 35, -4.8);
      world.spawnBoostPadAt(f.zStart - 15, -4.8);
      spawnPickup("nitro", -4.8, f.zStart - 52);

      for (let c = 0; c < 4; c++) {
        spawnPickup("coin", 4.8, f.zStart - 20 - c * 14);
      }
      spawnPickup(Math.random() < 0.5 ? "shield" : "magnet", 4.8, f.zStart - 80);
    }
  }
}

function updatePhysics(dt) {
  const save = saveManager.load();
  const env = ui.detectEnvironment();
  const autoGas = env.isTouch && save.settings.autoAccelMobile;

  const gas = keys.has("KeyW") || keys.has("ArrowUp") || autoGas;
  const brake = keys.has("KeyS") || keys.has("ArrowDown");
  const left = keys.has("KeyA") || keys.has("ArrowLeft") || touchInput.left;
  const right = keys.has("KeyD") || keys.has("ArrowRight") || touchInput.right;
  const drifting = keys.has("Space") || touchInput.drift;
  const wantBoost = keys.has("ShiftLeft") || keys.has("ShiftRight") || keys.has("KeyN") || touchInput.boost;

  if (wantBoost) run.boostBuffer = 0.12;
  else run.boostBuffer = Math.max(0, run.boostBuffer - dt);

  const wasGrounded = run.y <= 0.01;
  if (wasGrounded) run.coyoteTimer = 0.12;
  else run.coyoteTimer = Math.max(0, run.coyoteTimer - dt);

  const boosting = (wantBoost || run.boostBuffer > 0) && run.nitro > 1 && !brake;
  if (boosting && run.driftMiniTurbo <= 0 && wantBoost && run.speed < currentVehicleStats.maxSpeedMps * 0.9) {
    if (Math.random() < dt * 8) sound.playBoostThump();
  }

  const maxAllowed =
    currentVehicleStats.maxSpeedMps *
    (boosting || run.driftMiniTurbo > 0 ? 1.0 : 0.82);

  if (boosting) {
    run.nitro = Math.max(0, run.nitro - currentVehicleStats.nitroDrainRate * dt);
    run.speed = Math.min(
      currentVehicleStats.maxSpeedMps,
      run.speed + currentVehicleStats.accelMps2 * currentVehicleStats.nitroMult * dt
    );
  } else {
    run.nitro = Math.min(100, run.nitro + 8 * dt);
    if (run.driftMiniTurbo > 0) {
      run.driftMiniTurbo -= dt;
      run.speed = Math.min(currentVehicleStats.maxSpeedMps, run.speed + currentVehicleStats.accelMps2 * 1.4 * dt);
    } else if (gas) {
      run.speed = Math.min(maxAllowed, run.speed + currentVehicleStats.accelMps2 * dt);
    } else if (brake) {
      run.speed = Math.max(8, run.speed - currentVehicleStats.accelMps2 * 1.6 * dt);
    } else {
      run.speed = Math.max(14, run.speed - 12 * dt);
    }
  }

  // Steering & Drift Charge
  const steerInput = (left ? -1 : 0) + (right ? 1 : 0);
  const iceMode = !!save.mutators["ice-tires"];
  const steerAgility =
    currentVehicleStats.handlingMult *
    (drifting ? 1.38 : 1.0) *
    (iceMode ? 1.18 : 1.0) *
    (11.5 + Math.min(10, run.speed * 0.06));

  const targetLatVel = steerInput * steerAgility;
  const gripLerp = iceMode ? 4.5 : drifting ? 7.5 : 13.5;
  run.lateralVel += (targetLatVel - run.lateralVel) * Math.min(1, dt * gripLerp);
  run.laneOffset += run.lateralVel * dt;

  // Drift charge & release mini-turbo
  if (drifting && Math.abs(steerInput) > 0 && wasGrounded && run.speed > 20) {
    run.driftCharge = Math.min(1, run.driftCharge + dt * 0.72);
    if (Math.random() < dt * 28) {
      const wx = world.roadCenterX(run.z) + run.laneOffset;
      world.emitSkid(wx - 0.55, run.z + 1.2, world.roadHeadingYaw(run.z));
      world.emitSkid(wx + 0.55, run.z + 1.2, world.roadHeadingYaw(run.z));
      world.emitSmoke(wx, run.y, run.z + 1.4, run.driftCharge > 0.7 ? 0xfef08a : 0xe2e8f0);
    }
  } else if (run.driftCharge > 0) {
    if (run.driftCharge >= 0.45) {
      run.driftMiniTurbo = 0.75;
      run.nitro = Math.min(100, run.nitro + 22);
      run.combo = Math.min(8, run.combo + 1);
      run.comboTimer = 3.2;
      const pts = Math.round(100 * run.combo);
      run.score += pts;
      sound.playBoostThump();
      spawnWorldPopup(`+${pts} DRIFT!`, "#00e5ff");
      awardAchievement("first-drift");
    }
    run.driftCharge = 0;
  }

  // Confetti cosmetic trail
  if (save.activeCosmetics.confetti && run.speed > 25 && Math.random() < dt * 24) {
    world.emitConfetti(world.roadCenterX(run.z) + run.laneOffset, run.y, run.z);
  }

  // Forgiving Wall-Glancing Bounce
  const halfBound = ROAD_WIDTH / 2 - (currentVehicleStats.kind === "bike" ? 0.8 : 1.2);
  if (Math.abs(run.laneOffset) > halfBound) {
    const sign = Math.sign(run.laneOffset);
    run.laneOffset = sign * (halfBound - 0.35);
    run.lateralVel = -sign * 9.5;
    run.speed = Math.max(15, run.speed * 0.92);
    world.emitSparks(world.roadCenterX(run.z) + sign * halfBound, run.y, run.z, -sign);
  }

  // Forward movement + Vertical jump physics (with coyote time & low-gravity mutator)
  run.prevZ = run.z;
  run.z -= run.speed * dt;
  const gravity = save.mutators["low-gravity"] ? 21 : 38;

  if (run.y > 0 || run.vy > 0) {
    run.airtime += dt;
    run.vy -= gravity * dt;
    run.y += run.vy * dt;
    if (run.y <= 0) {
      run.y = 0;
      run.vy = 0;
      run.squashScaleY = 0.72; // Squash bounce on landing
      if (run.airtime >= 0.65) {
        const airPts = Math.round(180 * run.combo);
        run.score += airPts;
        spawnWorldPopup(`+${airPts} AIRTIME!`, "#38e58d");
      }
      if (run.airtime >= 1.2) awardAchievement("airtime");
      run.airtime = 0;
    }
  }

  // Ease squash-and-stretch back to 1
  run.squashScaleY += (1 - run.squashScaleY) * Math.min(1, dt * 11);
  const xzScale = 1 + (1 - run.squashScaleY) * 0.45;
  playerMesh.squashGroup.scale.set(xzScale, run.squashScaleY, xzScale);

  // Chassis tilt, pitch & bike lean
  run.steerAngle += (steerInput * 0.42 - run.steerAngle) * Math.min(1, dt * 12);
  const leanMult = currentVehicleStats.kind === "bike" ? 0.55 : 0.12;
  const targetRoll = -steerInput * leanMult * (drifting ? 1.35 : 1);
  const targetPitch = run.y > 0.1 ? 0.22 : boosting ? -0.055 : brake ? 0.045 : 0;

  playerMesh.bodyGroup.rotation.z += (targetRoll - playerMesh.bodyGroup.rotation.z) * Math.min(1, dt * 11);
  playerMesh.bodyGroup.rotation.x += (targetPitch - playerMesh.bodyGroup.rotation.x) * Math.min(1, dt * 11);

  const roadX = world.roadCenterX(run.z);
  const roadYaw = world.roadHeadingYaw(run.z);
  playerMesh.root.position.set(roadX + run.laneOffset, run.y, run.z);
  playerMesh.root.rotation.y = roadYaw - run.steerAngle * 0.36;

  for (const pivot of playerMesh.frontPivots) pivot.rotation.y = -run.steerAngle;
  for (const w of playerMesh.wheels) w.rotation.x -= run.speed * dt * 2.0;

  // Diegetic boost arc + drift flame colors
  playerMesh.tailMat.emissiveIntensity = brake ? 3.2 : 1.0;
  const flameColor =
    run.driftCharge > 0.75 ? 0xd946ef : run.driftCharge > 0.35 ? 0xfacc15 : 0x00e5ff;
  if (playerMesh.flameMat) playerMesh.flameMat.color.setHex(flameColor);
  for (const f of playerMesh.flames) {
    f.visible = boosting || run.driftMiniTurbo > 0 || run.driftCharge > 0.25;
    if (f.visible) f.scale.set(1, 0.8 + Math.random() * 0.65, 1);
  }
  if (playerMesh.boostArc) {
    const ratio = Math.max(0.05, run.nitro / 100);
    playerMesh.boostArc.fillMesh.scale.set(ratio, 1, ratio);
    playerMesh.boostArc.fillMat.color.setHex(flameColor);
  }
  if (playerMesh.shieldMesh) {
    playerMesh.shieldMesh.visible = run.shieldActive;
    playerMesh.shieldMesh.rotation.y += dt * 1.8;
  }

  // Score, KPH achievements & level completion
  const kph = run.speed * 3.6;
  run.maxKphReached = Math.max(run.maxKphReached, kph);
  if (kph >= 300) awardAchievement("speed-300");
  if (kph >= 600) awardAchievement("speed-600");
  if (kph >= 995) awardAchievement("speed-1000");

  const distMeters = -run.z;
  const mutBonus = save.mutators["turbo-traffic"] ? 1.25 : 1.0;
  run.score += run.speed * dt * 1.8 * run.combo * mutBonus;

  if (!run.levelCleared && distMeters >= currentTrack.lengthMeters) {
    run.levelCleared = true;
    run.runCoins += 250;
    spawnWorldPopup("LEVEL CLEAR! +250 🪙", "#38e58d");
    sound.playPowerup();
    awardAchievement("level-clear");
  }

  // Combo decay & active power-up timers
  if (run.comboTimer > 0) {
    run.comboTimer -= dt;
    if (run.comboTimer <= 0) run.combo = 1;
  }
  if (run.magnetTimer > 0) run.magnetTimer = Math.max(0, run.magnetTimer - dt);
  if (run.invulnTimer > 0) {
    run.invulnTimer -= dt;
    playerMesh.root.visible = Math.floor(run.invulnTimer * 14) % 2 === 0;
  } else {
    playerMesh.root.visible = true;
  }

  // Fork warning banner
  const fork = world.isInFork(run.z - 80);
  forkBannerEl.classList.toggle("hidden", !fork);

  // Record Ghost sample
  run.ghostSampleTimer += dt;
  if (run.ghostSampleTimer >= 0.12) {
    run.ghostSampleTimer = 0;
    run.ghostSamples.push([
      Math.round(run.z * 10) / 10,
      Math.round(run.laneOffset * 100) / 100,
      Math.round(run.y * 100) / 100,
      Math.round(playerMesh.root.rotation.y * 100) / 100,
    ]);
  }

  sound.updateEngine(
    Math.min(1, run.speed / 278),
    boosting || run.driftMiniTurbo > 0,
    true,
    currentVehicleStats.kind,
    run.driftCharge
  );
}

function updateWorldInteractions(dt) {
  checkForkSpawns();

  // Spawn traffic, pickups, ramps, boost pads ahead (swept-friendly distances)
  const density = currentTrack.trafficDensity;
  if (run.z < run.nextTrafficZ) {
    spawnTrafficCar();
    if (Math.random() < 0.35 * density) spawnTrafficCar();
    run.nextTrafficZ = run.z - Math.max(26, 48 / density) - Math.random() * 24;
  }
  if (run.z < run.nextPickupZ) {
    spawnPickup();
    run.nextPickupZ = run.z - 24 - Math.random() * 26;
  }
  if (run.z < run.nextRampZ) {
    world.spawnRampAt(run.z - 420, LANE_OFFSETS[Math.floor(Math.random() * LANE_OFFSETS.length)]);
    run.nextRampZ = run.z - 160 - Math.random() * 140;
  }
  if (run.z < run.nextBoostZ) {
    world.spawnBoostPadAt(run.z - 400, LANE_OFFSETS[Math.floor(Math.random() * LANE_OFFSETS.length)]);
    run.nextBoostZ = run.z - 110 - Math.random() * 110;
  }

  const playerX = world.roadCenterX(run.z) + run.laneOffset;
  const sweptWindow = Math.max(3.4, run.speed * dt * 1.15);

  // Ramps (with coyote & boost buffer support)
  for (const r of world.ramps) {
    if (r.hit) continue;
    if (Math.abs(r.z - run.z) < sweptWindow + 2.2 && Math.abs(r.x - playerX) < 2.4 && run.y < 1.5) {
      r.hit = true;
      run.vy = 16 + Math.min(12, run.speed * 0.08);
      run.y = Math.max(run.y, 0.2);
      if (run.boostBuffer > 0) run.vy += 4;
      sound.playJump();
      spawnWorldPopup("LAUNCH!", "#f97316");
    }
  }

  // Boost pads
  for (const b of world.boostPads) {
    if (b.hit) continue;
    if (Math.abs(b.z - run.z) < sweptWindow + 2.0 && Math.abs(b.x - playerX) < 2.2 && run.y < 1.2) {
      b.hit = true;
      run.nitro = Math.min(100, run.nitro + 35);
      run.driftMiniTurbo = Math.max(run.driftMiniTurbo, 0.85);
      sound.playBoostThump();
      spawnWorldPopup("TURBO PAD!", "#00e5ff");
    }
  }

  // AI Traffic
  for (let i = run.traffic.length - 1; i >= 0; i--) {
    const t = run.traffic[i];
    t.z -= t.speed * dt;
    const tx = world.roadCenterX(t.z) + t.laneOffset;
    t.mesh.root.position.set(tx, 0, t.z);
    t.mesh.root.rotation.y = world.roadHeadingYaw(t.z);
    for (const w of t.mesh.wheels) w.rotation.x -= t.speed * dt * 2.0;

    const dx = Math.abs(tx - playerX);
    const dz = Math.abs(t.z - run.z);

    if (dx < 1.75 && dz < Math.max(3.8, sweptWindow) && run.y < 1.6 && run.invulnTimer <= 0) {
      if (run.shieldActive) {
        run.shieldActive = false;
        run.invulnTimer = 1.2;
        sound.playShieldBlock();
        spawnWorldPopup("SHIELDED!", "#38e58d");
      } else {
        sound.playCrash();
        scene.remove(t.mesh.root);
        run.traffic.splice(i, 1);
        endRace("WIPEOUT!");
        return;
      }
      scene.remove(t.mesh.root);
      run.traffic.splice(i, 1);
      continue;
    }

    if (!t.nearMissed && t.z > run.z + 2 && dz < 7.5 && dx < 3.4) {
      t.nearMissed = true;
      run.nearMissCount += 1;
      run.combo = Math.min(8, run.combo + 1);
      run.comboTimer = 3.2;
      run.nitro = Math.min(100, run.nitro + 14);
      const pts = 150 * run.combo;
      run.score += pts;
      sound.playNearMiss();
      spawnWorldPopup(`CLOSE CALL! +${pts}`, "#ffd166");
      if (run.nearMissCount >= 5) awardAchievement("close-call-5");
    }

    if (t.z > run.z + 35) {
      scene.remove(t.mesh.root);
      run.traffic.splice(i, 1);
    }
  }

  // Pickups + Subtle Magnetism / Magnet Powerup
  const pullRadius = run.magnetTimer > 0 ? 19.0 : 4.2;
  for (let i = run.pickups.length - 1; i >= 0; i--) {
    const p = run.pickups[i];
    p.mesh.rotation.y += dt * 3.4;
    let px = world.roadCenterX(p.z) + p.laneOffset;
    const dist = Math.hypot(px - playerX, p.z - run.z);

    if (dist < pullRadius) {
      const pull = (run.magnetTimer > 0 ? 28 : 14) * dt;
      p.laneOffset += Math.sign(run.laneOffset - p.laneOffset) * Math.min(Math.abs(run.laneOffset - p.laneOffset), pull);
      p.z += Math.sign(run.z - p.z) * Math.min(Math.abs(run.z - p.z), pull * 2.2);
      px = world.roadCenterX(p.z) + p.laneOffset;
    }
    p.mesh.position.set(px, 0.95, p.z);

    if (Math.abs(px - playerX) < 2.0 && Math.abs(p.z - run.z) < Math.max(2.6, sweptWindow)) {
      if (p.type === "coin") {
        run.runCoins += 15;
        run.score += 75 * run.combo;
        sound.playCoin();
      } else if (p.type === "nitro") {
        run.nitro = Math.min(100, run.nitro + 40);
        run.score += 100;
        sound.playPowerup();
        spawnWorldPopup("NITRO +40%", "#00e5ff");
      } else if (p.type === "magnet") {
        run.magnetTimer = 10.0;
        sound.playPowerup();
        spawnWorldPopup("MAGNET 10s!", "#f43f5e");
      } else if (p.type === "shield") {
        run.shieldActive = true;
        sound.playPowerup();
        spawnWorldPopup("SHIELD UP!", "#38e58d");
      }
      scene.remove(p.mesh);
      run.pickups.splice(i, 1);
      continue;
    }

    if (p.z > run.z + 24) {
      scene.remove(p.mesh);
      run.pickups.splice(i, 1);
    }
  }

  // Ghost playback
  if (run.ghostPlayback.length > 0) {
    while (
      run.ghostPlayIdx + 1 < run.ghostPlayback.length &&
      run.ghostPlayback[run.ghostPlayIdx + 1][0] >= run.z
    ) {
      run.ghostPlayIdx += 1;
    }
    const sample = run.ghostPlayback[run.ghostPlayIdx];
    if (sample) {
      ghostMesh.root.visible = true;
      ghostMesh.root.position.set(world.roadCenterX(sample[0]) + sample[1], sample[2], sample[0]);
      ghostMesh.root.rotation.y = sample[3];
    }
  }
}

function updateCameraAndPopups(dt) {
  const save = saveManager.load();
  const mode = CAMERA_MODES[save.settings.cameraMode || 0];
  const speedRatio = Math.min(1, run.speed / 278);
  const env = ui.detectEnvironment();
  const portraitBoost = env.isPortrait ? 12 : 0;

  const targetFov = (mode === "hood" ? 72 : 62) + speedRatio * 24 + portraitBoost;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
  camera.updateProjectionMatrix();

  // Subtle spring lag during drifts so players see further around bends
  run.camLagOffset += (run.lateralVel * 0.14 - run.camLagOffset) * Math.min(1, dt * 5);

  const px = world.roadCenterX(run.z) + run.laneOffset;
  const roadYaw = world.roadHeadingYaw(run.z);
  const lookAheadZ = run.z - 26;
  const lookAheadX = world.roadCenterX(lookAheadZ) + run.laneOffset * 0.45;

  if (mode === "hood") {
    camera.position.set(px, run.y + 1.55, run.z - 0.5);
    camera.lookAt(lookAheadX, run.y + 1.1, lookAheadZ);
  } else {
    const distBack = mode === "far" ? 13 : 8.2;
    const height = mode === "far" ? 6.4 : 3.8;
    const targetCamX = px - Math.sin(-roadYaw) * distBack - run.camLagOffset;
    camera.position.x += (targetCamX - camera.position.x) * Math.min(1, dt * 9);
    camera.position.y += (run.y + height - camera.position.y) * Math.min(1, dt * 9);
    camera.position.z = run.z + distBack;
    camera.lookAt(lookAheadX, run.y + 1.15, lookAheadZ);
  }

  // Project 3D popups onto screen
  const vec = new THREE.Vector3();
  for (let i = popupPool.active.length - 1; i >= 0; i--) {
    const p = popupPool.active[i];
    p.life -= dt;
    if (p.life <= 0) {
      p.el.classList.add("hidden");
      popupPool.release(p);
      continue;
    }
    p.wy += dt * 2.2;
    vec.set(p.wx, p.wy, p.wz).project(camera);
    const sx = (vec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-vec.y * 0.5 + 0.5) * window.innerHeight;
    p.el.style.left = `${sx}px`;
    p.el.style.top = `${sy}px`;
    p.el.style.opacity = String(Math.min(1, p.life / p.maxLife * 1.3));
  }
}

function updateHUD() {
  const kph = Math.round(run.speed * 3.6);
  const pct = Math.min(100, Math.round((-run.z / currentTrack.lengthMeters) * 100));

  hudLevelEl.textContent = `LVL ${currentTrack.level}`;
  hudProgressPctEl.textContent = `${pct}%`;
  hudProgressFillEl.style.width = `${pct}%`;
  hudScoreEl.textContent = Math.floor(run.score).toLocaleString();
  hudCoinsEl.textContent = `🪙 ${run.runCoins}`;

  hudComboEl.textContent = `x${run.combo}`;
  hudComboEl.classList.toggle("hidden", run.combo <= 1);

  const buffs = [];
  if (run.magnetTimer > 0) buffs.push(`🧲${Math.ceil(run.magnetTimer)}s`);
  if (run.shieldActive) buffs.push("🛡");
  hudBuffsEl.textContent = buffs.join(" ");

  hudSpeedEl.textContent = String(kph);
  hudSpeedEl.classList.toggle("hyper", kph >= 650);
}

// Browser Defaults Lock & Keyboard Controls
window.addEventListener("keydown", (e) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
    e.preventDefault();
  }
  keys.add(e.code);
  ui.updateKeycaps(keys);

  if (e.code === "KeyR" && (gameState === "playing" || gameState === "gameover" || gameState === "paused")) {
    startRace(true);
  }
  if ((e.code === "KeyP" || e.code === "Escape") && gameState === "playing") {
    pauseForVisibilityOrUser(true);
  }
  if (e.code === "KeyC") {
    const save = saveManager.load();
    save.settings.cameraMode = ((save.settings.cameraMode || 0) + 1) % CAMERA_MODES.length;
    saveManager.save();
  }
  if (e.code === "KeyM") {
    const save = saveManager.load();
    save.settings.muted = !save.settings.muted;
    sound.setMuted(save.settings.muted);
    btnMute.textContent = save.settings.muted ? "🔇" : "🔊";
    saveManager.save();
  }
  if (e.code === "KeyH") {
    sound.unlock();
    sound.playHorn(!!saveManager.load().activeCosmetics["silly-horn"]);
  }
});

window.addEventListener("keyup", (e) => {
  keys.delete(e.code);
  ui.updateKeycaps(keys);
});

// Smart Auto-Pause on Tab Switch with 3-2-1 Countdown on Return
document.addEventListener("visibilitychange", () => {
  if (document.hidden && gameState === "playing") {
    pauseForVisibilityOrUser(false);
  } else if (!document.hidden && gameState === "paused" && menuOverlay.classList.contains("hidden")) {
    startResumeCountdown();
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Button & Touch wiring
btnPlay.addEventListener("click", () => {
  startRace(gameState !== "paused");
});
document.getElementById("btn-pause").addEventListener("click", () => pauseForVisibilityOrUser(true));
document.getElementById("btn-cam").addEventListener("click", () => {
  const save = saveManager.load();
  save.settings.cameraMode = ((save.settings.cameraMode || 0) + 1) % CAMERA_MODES.length;
  saveManager.save();
});
btnMute.addEventListener("click", () => {
  sound.unlock();
  const save = saveManager.load();
  save.settings.muted = !save.settings.muted;
  sound.setMuted(save.settings.muted);
  btnMute.textContent = save.settings.muted ? "🔇" : "🔊";
  saveManager.save();
});
document.getElementById("btn-horn").addEventListener("click", () => {
  sound.unlock();
  sound.playHorn(!!saveManager.load().activeCosmetics["silly-horn"]);
});

function bindTouchButton(id, field, onPress) {
  const el = document.getElementById(id);
  const start = (ev) => {
    ev.preventDefault();
    sound.unlock();
    if (ev.touches && ev.touches[0]) {
      ui.spawnTouchRipple(ev.touches[0].clientX, ev.touches[0].clientY);
    } else if (ev.clientX) {
      ui.spawnTouchRipple(ev.clientX, ev.clientY);
    }
    if (field) touchInput[field] = true;
    if (onPress) onPress();
  };
  const end = (ev) => {
    ev.preventDefault();
    if (field) touchInput[field] = false;
  };
  el.addEventListener("touchstart", start, { passive: false });
  el.addEventListener("touchend", end, { passive: false });
  el.addEventListener("touchcancel", end, { passive: false });
  el.addEventListener("mousedown", start);
  el.addEventListener("mouseup", end);
  el.addEventListener("mouseleave", end);
}

bindTouchButton("touch-left", "left");
bindTouchButton("touch-right", "right");
bindTouchButton("touch-drift", "drift");
bindTouchButton("touch-boost", "boost");
bindTouchButton("touch-horn", null, () => {
  sound.playHorn(!!saveManager.load().activeCosmetics["silly-horn"]);
});

// Initialize Scene
rebuildVehicles();
applySelectedTrack();
const initSave = saveManager.load();
sound.setMuted(!!initSave.settings.muted);
btnMute.textContent = initSave.settings.muted ? "🔇" : "🔊";

let lastFrame = performance.now();
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;

  if (gameState === "playing") {
    updatePhysics(dt);
    world.update(run.z);
    world.updateParticles(dt);
    updateWorldInteractions(dt);
    updateCameraAndPopups(dt);
    updateHUD();
  } else if (gameState === "menu" || gameState === "gameover") {
    // Live animated starting-grid showcase
    const t = now * 0.0004;
    playerMesh.root.position.set(0, Math.sin(now * 0.004) * 0.03, 0);
    playerMesh.root.rotation.y = Math.sin(t * 0.7) * 0.2;
    camera.position.set(Math.sin(t) * 6.8, 3.1, Math.cos(t) * 7.2);
    camera.lookAt(0, 0.85, -2.5);
    sound.updateEngine(0, false, false);
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
