/**
 * Game catalog: vehicles (cars & bikes), tracks, upgrades, cosmetics, mutators, achievements.
 */

export const VEHICLES = [
  {
    id: "apex-gt",
    name: "Apex GT",
    kind: "car",
    price: 0,
    color: 0x00e5ff,
    accent: 0x0f172a,
    baseMaxKph: 360,
    upgradedMaxKph: 760,
    accel: 42,
    handling: 1.0,
    nitroPower: 1.32,
    description: "Balanced street coupe built for tight drifts.",
  },
  {
    id: "volt-bike",
    name: "Volt Superbike",
    kind: "bike",
    price: 450,
    color: 0x38e58d,
    accent: 0x111827,
    baseMaxKph: 430,
    upgradedMaxKph: 880,
    accel: 54,
    handling: 1.24,
    nitroPower: 1.36,
    description: "Agile racing bike that leans hard into bends.",
  },
  {
    id: "baja-titan",
    name: "Baja Titan",
    kind: "car",
    price: 900,
    color: 0xff9f1c,
    accent: 0x1e293b,
    baseMaxKph: 390,
    upgradedMaxKph: 820,
    accel: 46,
    handling: 0.96,
    nitroPower: 1.38,
    description: "Heavy stunt truck with extra landing bounce & grip.",
  },
  {
    id: "cyber-moto",
    name: "Cyber Moto X",
    kind: "bike",
    price: 1800,
    color: 0xd946ef,
    accent: 0x090d16,
    baseMaxKph: 520,
    upgradedMaxKph: 1000,
    accel: 64,
    handling: 1.3,
    nitroPower: 1.42,
    description: "Neon hyper-bike engineered for 1000 KM/H runs.",
  },
  {
    id: "phantom-1000",
    name: "Phantom 1000",
    kind: "car",
    price: 3200,
    color: 0xff2e63,
    accent: 0x0b1020,
    baseMaxKph: 560,
    upgradedMaxKph: 1000,
    accel: 68,
    handling: 1.16,
    nitroPower: 1.45,
    description: "Experimental hypercar capable of 1000 KM/H top speed.",
  },
];

export const TRACKS = [
  {
    id: "neon-skyline",
    name: "Neon Skyline",
    level: 1,
    unlockCost: 0,
    lengthMeters: 2600,
    curveScale: 1.0,
    trafficDensity: 1.0,
    sky: 0x060916,
    fog: 0x0b132b,
    road: 0x151b2c,
    ground: 0x08101d,
    rail: 0x64748b,
    lamp: 0x00e5ff,
    propColor: 0x1e293b,
    sun: 0x93c5fd,
    description: "Glowing cyber expressway with sweeping turns & jump ramps.",
  },
  {
    id: "sunset-canyon",
    name: "Sunset Canyon",
    level: 2,
    unlockCost: 300,
    lengthMeters: 3400,
    curveScale: 1.25,
    trafficDensity: 1.15,
    sky: 0xff7b54,
    fog: 0xffb26b,
    road: 0x2d2932,
    ground: 0x9a4c28,
    rail: 0xd6d3d1,
    lamp: 0xfef08a,
    propColor: 0x7c2d12,
    sun: 0xfff7ed,
    description: "Sun-baked red rock S-bends and canyon split paths.",
  },
  {
    id: "alpine-frost",
    name: "Alpine Frost",
    level: 3,
    unlockCost: 750,
    lengthMeters: 4200,
    curveScale: 1.4,
    trafficDensity: 1.25,
    sky: 0x7dd3fc,
    fog: 0xdbeafe,
    road: 0x334155,
    ground: 0xe2e8f0,
    rail: 0x94a3b8,
    lamp: 0x38bdf8,
    propColor: 0x14532d,
    sun: 0xffffff,
    description: "Crisp mountain switchbacks, snow pines, and high jumps.",
  },
  {
    id: "hyper-void",
    name: "Hyper Void 1000",
    level: 4,
    unlockCost: 1400,
    lengthMeters: 5500,
    curveScale: 1.15,
    trafficDensity: 1.35,
    sky: 0x090418,
    fog: 0x1d0b3b,
    road: 0x120e24,
    ground: 0x0d061c,
    rail: 0xe879f9,
    lamp: 0xf472b6,
    propColor: 0x3b0764,
    sun: 0xf5d0fe,
    description: "Ultra-fast hyper-corridor built for 1000 KM/H chaos.",
  },
];

export const UPGRADE_STATS = [
  { id: "speed", label: "Top Speed", maxLevel: 5, baseCost: 150 },
  { id: "accel", label: "Acceleration", maxLevel: 5, baseCost: 130 },
  { id: "handling", label: "Handling", maxLevel: 5, baseCost: 120 },
  { id: "nitro", label: "Nitro Tank", maxLevel: 5, baseCost: 140 },
];

export const COSMETICS = [
  { id: "confetti", name: "Confetti Exhaust", price: 180, kind: "trail" },
  { id: "big-wheels", name: "Oversized Wheels", price: 220, kind: "wheels" },
  { id: "rubber-duck", name: "Rubber Duck Topper", price: 150, kind: "topper" },
  { id: "silly-horn", name: "Quack / Clown Horn", price: 100, kind: "horn" },
];

export const MUTATORS = [
  { id: "low-gravity", name: "Low Gravity", desc: "Floaty mega-jumps off every ramp." },
  { id: "ice-tires", name: "Ice Tires", desc: "Extra slidey drifts & wild cornering." },
  { id: "turbo-traffic", name: "Turbo Traffic", desc: "Faster traffic & +25% bonus coins." },
];

export const ACHIEVEMENTS = [
  { id: "first-drift", name: "Drift Spark", desc: "Complete a charged drift.", reward: 100 },
  { id: "speed-300", name: "Highway Flyer", desc: "Reach 300 KM/H.", reward: 120 },
  { id: "speed-600", name: "Supersonic", desc: "Reach 600 KM/H.", reward: 250 },
  { id: "speed-1000", name: "Mach 1000", desc: "Hit 1000 KM/H top speed!", reward: 600 },
  { id: "airtime", name: "Sky Captain", desc: "Stay airborne for 1.2s off a ramp.", reward: 160 },
  { id: "close-call-5", name: "Thread the Needle", desc: "5 near-misses in one run.", reward: 200 },
  { id: "bike-rider", name: "Two-Wheel Pro", desc: "Race on a Superbike or Cyber Moto.", reward: 150 },
  { id: "garage-mod", name: "Tinkerer", desc: "Buy an upgrade or cosmetic in the Garage.", reward: 120 },
  { id: "level-clear", name: "Track Conqueror", desc: "Finish any track distance goal.", reward: 300 },
];

export function getVehicleStats(vehicleId, upgrades = {}) {
  const v = VEHICLES.find((item) => item.id === vehicleId) || VEHICLES[0];
  const spdLv = upgrades.speed || 0;
  const accLv = upgrades.accel || 0;
  const hndLv = upgrades.handling || 0;
  const nitLv = upgrades.nitro || 0;

  const maxKph = Math.min(
    1000,
    Math.round(v.baseMaxKph + ((v.upgradedMaxKph - v.baseMaxKph) * spdLv) / 5)
  );
  return {
    ...v,
    maxKph,
    maxSpeedMps: maxKph / 3.6,
    accelMps2: v.accel * (1 + accLv * 0.12),
    handlingMult: v.handling * (1 + hndLv * 0.08),
    nitroMult: v.nitroPower + nitLv * 0.04,
    nitroDrainRate: Math.max(12, 24 - nitLv * 2.2),
  };
}

export function getUpgradeCost(statId, currentLevel) {
  const meta = UPGRADE_STATS.find((s) => s.id === statId);
  if (!meta) return 9999;
  return Math.round(meta.baseCost * (1 + currentLevel * 0.75));
}
