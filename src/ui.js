import {
  ACHIEVEMENTS,
  COSMETICS,
  MUTATORS,
  TRACKS,
  UPGRADE_STATS,
  VEHICLES,
  getUpgradeCost,
  getVehicleStats,
} from "./data.js";

/**
 * Manages Garage, Tracks, Achievements drawers, orientation detection, ripples, and keycaps.
 */
export class GameUI {
  constructor(saveManager, { onVehicleChanged, onTrackChanged, onPlayRequested }) {
    this.saveManager = saveManager;
    this.onVehicleChanged = onVehicleChanged;
    this.onTrackChanged = onTrackChanged;
    this.onPlayRequested = onPlayRequested;

    this.drawerBackdrop = document.getElementById("drawer-backdrop");
    this.drawerTitle = document.getElementById("drawer-title");
    this.drawerBody = document.getElementById("drawer-body");
    this.drawerCoins = document.getElementById("drawer-coins");
    this.menuCoins = document.getElementById("menu-coins");
    this.heroSub = document.getElementById("hero-sub");
    this.toastEl = document.getElementById("toast");
    this.orientationPill = document.getElementById("orientation-pill");
    this.rippleLayer = document.getElementById("ripple-layer");
    this.currentTab = null;
    this.toastTimer = null;

    document.getElementById("open-garage").addEventListener("click", () => this.openDrawer("garage"));
    document.getElementById("open-tracks").addEventListener("click", () => this.openDrawer("tracks"));
    document.getElementById("open-awards").addEventListener("click", () => this.openDrawer("awards"));
    document.getElementById("drawer-close").addEventListener("click", () => this.closeDrawer());
    this.drawerBackdrop.addEventListener("click", (e) => {
      if (e.target === this.drawerBackdrop) this.closeDrawer();
    });

    this.detectEnvironment();
    window.addEventListener("resize", () => this.detectEnvironment());
    window.addEventListener("orientationchange", () => this.detectEnvironment());
  }

  detectEnvironment() {
    const isTouch =
      "ontouchstart" in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia("(pointer: coarse)").matches;
    document.body.classList.toggle("is-touch", isTouch);

    const isPortrait = window.innerHeight > window.innerWidth;
    document.body.classList.toggle("is-portrait", isPortrait);
    if (this.orientationPill) {
      this.orientationPill.classList.toggle("hidden", !(isTouch && isPortrait));
    }
    return { isTouch, isPortrait };
  }

  spawnTouchRipple(x, y) {
    const el = document.createElement("div");
    el.className = "touch-ripple";
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.rippleLayer.appendChild(el);
    setTimeout(() => el.remove(), 420);
  }

  updateKeycaps(keys) {
    document.querySelectorAll("#keycaps-bar kbd").forEach((kbd) => {
      const code = kbd.getAttribute("data-key");
      const pressed =
        keys.has(code) ||
        (code === "KeyW" && keys.has("ArrowUp")) ||
        (code === "KeyS" && keys.has("ArrowDown")) ||
        (code === "KeyA" && keys.has("ArrowLeft")) ||
        (code === "KeyD" && keys.has("ArrowRight")) ||
        (code === "ShiftLeft" && (keys.has("ShiftRight") || keys.has("KeyN")));
      kbd.classList.toggle("active", pressed);
    });
  }

  showToast(text) {
    this.toastEl.textContent = text;
    this.toastEl.classList.remove("hidden");
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add("hidden"), 2600);
  }

  refreshHeader() {
    const save = this.saveManager.load();
    this.menuCoins.textContent = save.coins.toLocaleString();
    this.drawerCoins.textContent = save.coins.toLocaleString();

    const vStats = getVehicleStats(save.selectedVehicle, save.upgrades[save.selectedVehicle] || {});
    const track = TRACKS.find((t) => t.id === save.selectedTrack) || TRACKS[0];
    this.heroSub.textContent = `${vStats.name} (${vStats.maxKph} KM/H) · ${track.name} · Level ${track.level}`;
  }

  openDrawer(tab) {
    this.currentTab = tab;
    this.drawerBackdrop.classList.remove("hidden");
    this.renderDrawer();
  }

  closeDrawer() {
    this.drawerBackdrop.classList.add("hidden");
    this.currentTab = null;
  }

  renderDrawer() {
    const save = this.saveManager.load();
    this.refreshHeader();
    this.drawerBody.innerHTML = "";

    if (this.currentTab === "garage") {
      this.drawerTitle.textContent = "Garage — Cars, Bikes & Toys";
      this._renderGarage(save);
    } else if (this.currentTab === "tracks") {
      this.drawerTitle.textContent = "Maps, Tracks & Mutators";
      this._renderTracks(save);
    } else if (this.currentTab === "awards") {
      this.drawerTitle.textContent = "Achievements & Browser Cache";
      this._renderAwards(save);
    }
  }

  _addSection(title) {
    const wrap = document.createElement("div");
    const label = document.createElement("div");
    label.className = "section-label";
    label.textContent = title;
    const grid = document.createElement("div");
    grid.className = "card-grid";
    wrap.append(label, grid);
    this.drawerBody.appendChild(wrap);
    return grid;
  }

  _renderGarage(save) {
    const vehGrid = this._addSection("Vehicles (Cars & Bikes up to 1000 KM/H)");
    for (const v of VEHICLES) {
      const owned = save.unlockedVehicles.includes(v.id);
      const selected = save.selectedVehicle === v.id;
      const stats = getVehicleStats(v.id, save.upgrades[v.id] || {});

      const card = document.createElement("div");
      card.className = `item-card ${selected ? "selected" : ""}`;
      card.innerHTML = `
        <div class="item-title"><span>${v.name}</span><span class="badge">${v.kind}</span></div>
        <div class="item-desc">${v.description}<br>Max: <b>${stats.maxKph} KM/H</b> (Potential: ${v.upgradedMaxKph})</div>
      `;
      const btn = document.createElement("button");
      btn.className = `action-btn ${selected ? "secondary" : ""}`;
      if (selected) {
        btn.textContent = "EQUIPPED";
        btn.disabled = true;
      } else if (owned) {
        btn.textContent = "SELECT";
        btn.onclick = () => {
          save.selectedVehicle = v.id;
          this.saveManager.save();
          this.onVehicleChanged();
          this.renderDrawer();
        };
      } else {
        btn.textContent = `BUY 🪙 ${v.price}`;
        btn.disabled = save.coins < v.price;
        btn.onclick = () => {
          if (save.coins < v.price) return;
          save.coins -= v.price;
          save.unlockedVehicles.push(v.id);
          save.selectedVehicle = v.id;
          this.saveManager.save();
          this.onVehicleChanged();
          this.renderDrawer();
        };
      }
      card.appendChild(btn);
      vehGrid.appendChild(card);
    }

    // Upgrades for selected vehicle
    const sel = save.selectedVehicle;
    const upgMap = (save.upgrades[sel] = save.upgrades[sel] || { speed: 0, accel: 0, handling: 0, nitro: 0 });
    const upgGrid = this._addSection(`Upgrades for ${VEHICLES.find((x) => x.id === sel)?.name}`);
    for (const stat of UPGRADE_STATS) {
      const lv = upgMap[stat.id] || 0;
      const maxed = lv >= stat.maxLevel;
      const cost = getUpgradeCost(stat.id, lv);
      const card = document.createElement("div");
      card.className = "item-card";
      card.innerHTML = `
        <div class="item-title"><span>${stat.label}</span><span class="badge">LV ${lv}/${stat.maxLevel}</span></div>
        <div class="item-desc">Boosts ${stat.label.toLowerCase()} performance.</div>
      `;
      const btn = document.createElement("button");
      btn.className = "action-btn";
      btn.textContent = maxed ? "MAXED" : `UPGRADE 🪙 ${cost}`;
      btn.disabled = maxed || save.coins < cost;
      btn.onclick = () => {
        if (maxed || save.coins < cost) return;
        save.coins -= cost;
        upgMap[stat.id] = lv + 1;
        if (!save.achievements.includes("garage-mod")) {
          save.achievements.push("garage-mod");
          save.coins += 120;
          this.showToast("🏆 Achievement: Tinkerer (+120 coins)");
        }
        this.saveManager.save();
        this.onVehicleChanged();
        this.renderDrawer();
      };
      card.appendChild(btn);
      upgGrid.appendChild(card);
    }

    // Goofy cosmetics
    const cosGrid = this._addSection("Goofy Toys & Cosmetics");
    for (const cos of COSMETICS) {
      const owned = save.unlockedCosmetics.includes(cos.id);
      const active = !!save.activeCosmetics[cos.id];
      const card = document.createElement("div");
      card.className = `item-card ${active ? "selected" : ""}`;
      card.innerHTML = `<div class="item-title"><span>${cos.name}</span><span class="badge">${cos.kind}</span></div>`;
      const btn = document.createElement("button");
      btn.className = `action-btn ${active ? "secondary" : ""}`;
      if (owned) {
        btn.textContent = active ? "ON (CLICK TO OFF)" : "EQUIP";
        btn.onclick = () => {
          save.activeCosmetics[cos.id] = !active;
          this.saveManager.save();
          this.onVehicleChanged();
          this.renderDrawer();
        };
      } else {
        btn.textContent = `UNLOCK 🪙 ${cos.price}`;
        btn.disabled = save.coins < cos.price;
        btn.onclick = () => {
          if (save.coins < cos.price) return;
          save.coins -= cos.price;
          save.unlockedCosmetics.push(cos.id);
          save.activeCosmetics[cos.id] = true;
          this.saveManager.save();
          this.onVehicleChanged();
          this.renderDrawer();
        };
      }
      card.appendChild(btn);
      cosGrid.appendChild(card);
    }
  }

  _renderTracks(save) {
    const trackGrid = this._addSection("Maps & Levels (Left/Right Curves + Random Paths)");
    for (const tr of TRACKS) {
      const owned = save.unlockedTracks.includes(tr.id);
      const selected = save.selectedTrack === tr.id;
      const best = save.bestScores[tr.id] || 0;
      const card = document.createElement("div");
      card.className = `item-card ${selected ? "selected" : ""}`;
      card.innerHTML = `
        <div class="item-title"><span>${tr.name}</span><span class="badge">LVL ${tr.level}</span></div>
        <div class="item-desc">${tr.description}<br>Goal: ${tr.lengthMeters} m · Best: ${best.toLocaleString()}</div>
      `;
      const btn = document.createElement("button");
      btn.className = `action-btn ${selected ? "secondary" : ""}`;
      if (selected) {
        btn.textContent = "ACTIVE TRACK";
        btn.onclick = () => {
          this.closeDrawer();
          this.onPlayRequested();
        };
      } else if (owned) {
        btn.textContent = "SELECT MAP";
        btn.onclick = () => {
          save.selectedTrack = tr.id;
          this.saveManager.save();
          this.onTrackChanged();
          this.renderDrawer();
        };
      } else {
        btn.textContent = `UNLOCK 🪙 ${tr.unlockCost}`;
        btn.disabled = save.coins < tr.unlockCost;
        btn.onclick = () => {
          if (save.coins < tr.unlockCost) return;
          save.coins -= tr.unlockCost;
          save.unlockedTracks.push(tr.id);
          save.selectedTrack = tr.id;
          this.saveManager.save();
          this.onTrackChanged();
          this.renderDrawer();
        };
      }
      card.appendChild(btn);
      trackGrid.appendChild(card);
    }

    const mutGrid = this._addSection("Playful Mutators");
    for (const m of MUTATORS) {
      const on = !!save.mutators[m.id];
      const card = document.createElement("div");
      card.className = `item-card ${on ? "selected" : ""}`;
      card.innerHTML = `
        <div class="item-title"><span>${m.name}</span><span class="badge">${on ? "ON" : "OFF"}</span></div>
        <div class="item-desc">${m.desc}</div>
      `;
      const btn = document.createElement("button");
      btn.className = `action-btn ${on ? "secondary" : ""}`;
      btn.textContent = on ? "DISABLE" : "ENABLE";
      btn.onclick = () => {
        save.mutators[m.id] = !on;
        this.saveManager.save();
        this.renderDrawer();
      };
      card.appendChild(btn);
      mutGrid.appendChild(card);
    }

    // Mobile Auto-Accelerate toggle
    const touchGrid = this._addSection("Controls");
    const autoCard = document.createElement("div");
    autoCard.className = `item-card ${save.settings.autoAccelMobile ? "selected" : ""}`;
    autoCard.innerHTML = `
      <div class="item-title"><span>Mobile Auto-Accelerate</span><span class="badge">${save.settings.autoAccelMobile ? "ON" : "OFF"}</span></div>
      <div class="item-desc">Auto-accelerates on touch screens so thumbs focus on steering, drifting & boosting.</div>
    `;
    const toggleBtn = document.createElement("button");
    toggleBtn.className = "action-btn";
    toggleBtn.textContent = save.settings.autoAccelMobile ? "TURN OFF" : "TURN ON";
    toggleBtn.onclick = () => {
      save.settings.autoAccelMobile = !save.settings.autoAccelMobile;
      this.saveManager.save();
      this.renderDrawer();
    };
    autoCard.appendChild(toggleBtn);
    touchGrid.appendChild(autoCard);
  }

  _renderAwards(save) {
    const achGrid = this._addSection(`Achievements (${save.achievements.length}/${ACHIEVEMENTS.length})`);
    for (const a of ACHIEVEMENTS) {
      const done = save.achievements.includes(a.id);
      const card = document.createElement("div");
      card.className = `item-card ${done ? "selected" : ""}`;
      card.innerHTML = `
        <div class="item-title"><span>${done ? "✅" : "🔒"} ${a.name}</span><span class="badge">+🪙 ${a.reward}</span></div>
        <div class="item-desc">${a.desc}</div>
      `;
      achGrid.appendChild(card);
    }

    const cacheStats = this.saveManager.getCacheStats();
    const memGrid = this._addSection("Browser Storage & Memory Cache");
    const memCard = document.createElement("div");
    memCard.className = "item-card";
    memCard.innerHTML = `
      <div class="item-title"><span>Storage Status</span><span class="badge">${cacheStats.storageMode}</span></div>
      <div class="item-desc">Saved profile: ${(cacheStats.bytes / 1024).toFixed(1)} KB<br>Ghost runs cached: ${cacheStats.ghostTracks}</div>
    `;
    const clearBtn = document.createElement("button");
    clearBtn.className = "action-btn secondary";
    clearBtn.textContent = "CLEAR GHOST CACHE";
    clearBtn.onclick = () => {
      save.ghosts = {};
      this.saveManager.save();
      this.showToast("Ghost cache cleared");
      this.renderDrawer();
    };
    memCard.appendChild(clearBtn);
    memGrid.appendChild(memCard);
  }
}
