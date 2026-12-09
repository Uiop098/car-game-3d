/**
 * Browser storage (localStorage with safe fallback) and memory-managed object pools.
 */

const STORAGE_KEY = "turbo_horizon_3d_save_v2";
const MAX_GHOST_SAMPLES = 420; // Cap per-track ghost memory footprint

const DEFAULT_SAVE = {
  version: 2,
  coins: 250,
  selectedVehicle: "apex-gt",
  unlockedVehicles: ["apex-gt"],
  selectedTrack: "neon-skyline",
  unlockedTracks: ["neon-skyline"],
  upgrades: {
    "apex-gt": { speed: 0, accel: 0, handling: 0, nitro: 0 },
  },
  unlockedCosmetics: [],
  activeCosmetics: {
    confetti: false,
    "big-wheels": false,
    "rubber-duck": false,
    "silly-horn": false,
  },
  mutators: {
    "low-gravity": false,
    "ice-tires": false,
    "turbo-traffic": false,
  },
  achievements: [],
  bestScores: {},
  ghosts: {},
  settings: {
    muted: false,
    cameraMode: 0,
    autoAccelMobile: true,
  },
};

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class SaveManager {
  constructor() {
    this.cache = null;
    this.memoryFallback = false;
  }

  load() {
    if (this.cache) return this.cache;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this.cache = deepClone(DEFAULT_SAVE);
        this.save();
        return this.cache;
      }
      const parsed = JSON.parse(raw);
      this.cache = {
        ...deepClone(DEFAULT_SAVE),
        ...parsed,
        activeCosmetics: { ...DEFAULT_SAVE.activeCosmetics, ...(parsed.activeCosmetics || {}) },
        mutators: { ...DEFAULT_SAVE.mutators, ...(parsed.mutators || {}) },
        settings: { ...DEFAULT_SAVE.settings, ...(parsed.settings || {}) },
      };
    } catch {
      this.memoryFallback = true;
      this.cache = deepClone(DEFAULT_SAVE);
    }
    return this.cache;
  }

  save() {
    if (!this.cache || this.memoryFallback) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.cache));
    } catch {
      // If storage quota is tight, prune oldest ghost runs first and retry.
      try {
        const trackIds = Object.keys(this.cache.ghosts || {});
        if (trackIds.length > 1) {
          delete this.cache.ghosts[trackIds[0]];
        } else {
          this.cache.ghosts = {};
        }
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.cache));
      } catch {
        this.memoryFallback = true;
      }
    }
  }

  saveGhost(trackId, score, samples) {
    const data = this.load();
    const prevBest = data.bestScores[trackId] || 0;
    if (score >= prevBest && samples.length > 4) {
      // Downsample evenly so browser storage stays compact.
      const step = Math.max(1, Math.ceil(samples.length / MAX_GHOST_SAMPLES));
      const compact = [];
      for (let i = 0; i < samples.length; i += step) {
        compact.push(samples[i]);
      }
      data.ghosts[trackId] = compact;
    }
    if (score > prevBest) {
      data.bestScores[trackId] = Math.floor(score);
    }
    this.save();
  }

  getCacheStats() {
    let bytes = 0;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY) || "";
      bytes = raw.length * 2;
    } catch {
      bytes = 0;
    }
    return {
      storageMode: this.memoryFallback ? "memory" : "localStorage",
      bytes,
      ghostTracks: Object.keys(this.load().ghosts || {}).length,
    };
  }
}

/**
 * Reusable object pool to prevent GC stutter when spawning particles, skid marks, or popups.
 */
export class ObjectPool {
  constructor(factory, maxSize = 120) {
    this.factory = factory;
    this.maxSize = maxSize;
    this.free = [];
    this.active = [];
  }

  acquire() {
    const item = this.free.length > 0 ? this.free.pop() : this.factory();
    if (this.active.length >= this.maxSize) {
      const oldest = this.active.shift();
      this.free.push(oldest);
    }
    this.active.push(item);
    return item;
  }

  release(item) {
    const idx = this.active.indexOf(item);
    if (idx !== -1) this.active.splice(idx, 1);
    if (this.free.length < this.maxSize) {
      this.free.push(item);
    }
  }

  releaseAll(onRelease) {
    while (this.active.length > 0) {
      const item = this.active.pop();
      if (onRelease) onRelease(item);
      if (this.free.length < this.maxSize) {
        this.free.push(item);
      }
    }
  }
}
