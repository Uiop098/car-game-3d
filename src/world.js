import * as THREE from "three";
import { ObjectPool } from "./storage.js";

export const ROAD_WIDTH = 16;
export const LANE_OFFSETS = [-5.7, -1.9, 1.9, 5.7];
const SEGMENT_LENGTH = 40;
const SEGMENT_COUNT = 15; // 600 m forward horizon for 1000 km/h visibility

function createAsphaltPromptTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, 512, 512);
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.font = "900 44px system-ui, sans-serif";
  ctx.fillText("WASD / ARROWS", 256, 130);

  ctx.fillStyle = "rgba(0, 229, 255, 0.92)";
  ctx.font = "800 32px system-ui, sans-serif";
  ctx.fillText("SPACE DRIFT   SHIFT NITRO", 256, 210);

  ctx.fillStyle = "rgba(250, 204, 21, 0.9)";
  ctx.font = "900 38px system-ui, sans-serif";
  ctx.fillText("▲  ▲  ▲", 256, 320);
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText("H: HORN   R: RESTART", 256, 405);

  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Endless curved 3D track with left/right turns, random branching paths, ramps, and pooled FX.
 */
export class TrackWorld {
  constructor(scene) {
    this.scene = scene;
    this.seed = Math.random() * 100;
    this.track = null;
    this.segments = [];
    this.ramps = [];
    this.boostPads = [];
    this.forkZones = []; // { zStart, zEnd, leftKind, rightKind }

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
    scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0x93c5fd, 1.3);
    this.sunLight.position.set(22, 38, 18);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 140;
    const d = 38;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    scene.add(this.sunLight);

    this.roadMat = new THREE.MeshStandardMaterial({ color: 0x151b2c, roughness: 0.85 });
    this.groundMat = new THREE.MeshStandardMaterial({ color: 0x08101d, roughness: 0.95 });
    this.railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.6, roughness: 0.35 });
    this.propMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 });
    this.dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.lampMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });

    // Ground plane that tracks the player continuously
    const groundGeo = new THREE.PlaneGeometry(900, 900);
    groundGeo.rotateX(-Math.PI / 2);
    this.groundMesh = new THREE.Mesh(groundGeo, this.groundMat);
    this.groundMesh.position.y = -0.08;
    this.groundMesh.receiveShadow = true;
    scene.add(this.groundMesh);

    // Asphalt starting prompt decal
    const promptGeo = new THREE.PlaneGeometry(12, 12);
    promptGeo.rotateX(-Math.PI / 2);
    const promptMat = new THREE.MeshBasicMaterial({
      map: createAsphaltPromptTexture(),
      transparent: true,
      depthWrite: false,
    });
    this.startPromptMesh = new THREE.Mesh(promptGeo, promptMat);
    this.startPromptMesh.position.set(0, 0.03, -18);
    scene.add(this.startPromptMesh);

    this._buildSegments();
    this._initFxPools();
  }

  _buildSegments() {
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH + 0.6);
    roadGeo.rotateX(-Math.PI / 2);
    const railGeo = new THREE.BoxGeometry(0.35, 0.78, SEGMENT_LENGTH + 0.4);
    const edgeGeo = new THREE.PlaneGeometry(0.24, SEGMENT_LENGTH + 0.4);
    edgeGeo.rotateX(-Math.PI / 2);
    const dashGeo = new THREE.PlaneGeometry(0.22, 4.2);
    dashGeo.rotateX(-Math.PI / 2);
    const poleGeo = new THREE.CylinderGeometry(0.11, 0.14, 6.2, 7);
    const bulbGeo = new THREE.BoxGeometry(0.75, 0.15, 0.3);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 });

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();

      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.receiveShadow = true;
      seg.add(road);

      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(edgeGeo, this.edgeMat);
        edge.position.set(side * (ROAD_WIDTH / 2 - 0.35), 0.02, 0);
        seg.add(edge);

        const rail = new THREE.Mesh(railGeo, this.railMat);
        rail.position.set(side * (ROAD_WIDTH / 2 + 0.45), 0.42, 0);
        rail.castShadow = true;
        seg.add(rail);

        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(side * (ROAD_WIDTH / 2 + 1.1), 3.1, 0);
        seg.add(pole);

        const bulb = new THREE.Mesh(bulbGeo, this.lampMat);
        bulb.position.set(side * (ROAD_WIDTH / 2 + 0.3), 6.0, 0);
        seg.add(bulb);

        const h = 10 + ((i * 7) % 18);
        const prop = new THREE.Mesh(new THREE.BoxGeometry(6.5, h, 8), this.propMat);
        prop.position.set(side * (24 + (i % 3) * 6), h / 2, -6);
        seg.add(prop);
      }

      for (const lx of [-3.8, 0, 3.8]) {
        for (const dz of [-12, 4]) {
          const dash = new THREE.Mesh(dashGeo, this.dashMat);
          dash.position.set(lx, 0.02, dz);
          seg.add(dash);
        }
      }

      this.scene.add(seg);
      this.segments.push({ group: seg, zBase: 0 });
    }
  }

  _initFxPools() {
    const skidGeo = new THREE.PlaneGeometry(0.32, 1.35);
    skidGeo.rotateX(-Math.PI / 2);
    this.skidPool = new ObjectPool(() => {
      const m = new THREE.Mesh(
        skidGeo,
        new THREE.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0.65, depthWrite: false })
      );
      m.visible = false;
      this.scene.add(m);
      return { mesh: m, life: 0 };
    }, 110);

    const smokeGeo = new THREE.SphereGeometry(0.36, 7, 6);
    this.smokePool = new ObjectPool(() => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0, transparent: true, opacity: 0.65 });
      const m = new THREE.Mesh(smokeGeo, mat);
      m.visible = false;
      this.scene.add(m);
      return { mesh: m, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.5 };
    }, 70);

    const sparkGeo = new THREE.BoxGeometry(0.14, 0.14, 0.28);
    this.sparkPool = new ObjectPool(() => {
      const mat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 1 });
      const m = new THREE.Mesh(sparkGeo, mat);
      m.visible = false;
      this.scene.add(m);
      return { mesh: m, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 };
    }, 80);

    const confettiColors = [0x00e5ff, 0xff2e63, 0xfacc15, 0x38e58d, 0xd946ef];
    const confGeo = new THREE.BoxGeometry(0.2, 0.08, 0.24);
    this.confettiPool = new ObjectPool(() => {
      const color = confettiColors[Math.floor(Math.random() * confettiColors.length)];
      const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95 });
      const m = new THREE.Mesh(confGeo, mat);
      m.visible = false;
      this.scene.add(m);
      return { mesh: m, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.55 };
    }, 90);
  }

  configureTrack(track, newSeed = true) {
    this.track = track;
    if (newSeed) {
      this.seed = Math.random() * 1000;
    }

    this.scene.background = new THREE.Color(track.sky);
    this.scene.fog = new THREE.Fog(track.fog, 160, 520);
    this.roadMat.color.setHex(track.road);
    this.groundMat.color.setHex(track.ground);
    this.railMat.color.setHex(track.rail);
    this.lampMat.color.setHex(track.lamp);
    this.propMat.color.setHex(track.propColor);
    this.sunLight.color.setHex(track.sun);

    this.resetWorldEntities();
    this._generateRandomForks(track.lengthMeters);
    this.update(0);
  }

  _generateRandomForks(lengthMeters) {
    this.forkZones = [];
    let z = -380;
    const limit = -(lengthMeters + 1800);
    while (z > limit) {
      this.forkZones.push({
        zStart: z,
        zEnd: z - 160,
        leftReward: Math.random() < 0.5 ? "boost" : "coins",
      });
      z -= 460 + Math.random() * 260;
    }
  }

  /**
   * Smooth S-curve center X coordinate along -Z, giving real left/right turns.
   */
  roadCenterX(z) {
    if (z > -40) return 0;
    const scale = this.track ? this.track.curveScale : 1.0;
    const d = Math.max(0, -z - 40);
    const ramp = Math.min(1, d / 90);
    const wave =
      Math.sin(d * 0.0085 + this.seed) * 26 +
      Math.sin(d * 0.019 + this.seed * 1.7) * 12;
    return wave * scale * ramp;
  }

  roadHeadingYaw(z) {
    const x0 = this.roadCenterX(z);
    const x1 = this.roadCenterX(z - 4);
    return Math.atan2(-(x1 - x0), 4);
  }

  isInFork(z) {
    for (const f of this.forkZones) {
      if (z <= f.zStart && z >= f.zEnd) return f;
    }
    return null;
  }

  resetWorldEntities() {
    for (const r of this.ramps) this.scene.remove(r.mesh);
    for (const b of this.boostPads) this.scene.remove(b.mesh);
    this.ramps = [];
    this.boostPads = [];

    this.skidPool.releaseAll((item) => (item.mesh.visible = false));
    this.smokePool.releaseAll((item) => (item.mesh.visible = false));
    this.sparkPool.releaseAll((item) => (item.mesh.visible = false));
    this.confettiPool.releaseAll((item) => (item.mesh.visible = false));

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      this.segments[i].zBase = 20 - i * SEGMENT_LENGTH;
      this._placeSegment(this.segments[i]);
    }
  }

  _placeSegment(segObj) {
    const z0 = segObj.zBase;
    const z1 = z0 - SEGMENT_LENGTH;
    const x0 = this.roadCenterX(z0);
    const x1 = this.roadCenterX(z1);
    const midX = (x0 + x1) * 0.5;
    const midZ = (z0 + z1) * 0.5;
    const yaw = Math.atan2(-(x1 - x0), SEGMENT_LENGTH);

    segObj.group.position.set(midX, 0, midZ);
    segObj.group.rotation.y = yaw;
  }

  spawnRampAt(z, laneOffset) {
    const x = this.roadCenterX(z) + laneOffset;
    const yaw = this.roadHeadingYaw(z);
    const group = new THREE.Group();

    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(3.5, 0.25, 7.5),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.45 })
    );
    deck.rotation.x = 0.22;
    deck.position.y = 0.72;
    deck.castShadow = true;
    group.add(deck);

    const stripe = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 5.5),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    stripe.rotation.x = -Math.PI / 2 + 0.22;
    stripe.position.set(0, 0.87, 0);
    group.add(stripe);

    group.position.set(x, 0, z);
    group.rotation.y = yaw;
    this.scene.add(group);
    this.ramps.push({ mesh: group, x, z, laneOffset, hit: false });
  }

  spawnBoostPadAt(z, laneOffset) {
    const x = this.roadCenterX(z) + laneOffset;
    const yaw = this.roadHeadingYaw(z);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 6.5),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.85 })
    );
    mesh.rotation.order = "YXZ";
    mesh.rotation.y = yaw;
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(x, 0.04, z);
    this.scene.add(mesh);
    this.boostPads.push({ mesh, x, z, hit: false });
  }

  emitSkid(x, z, yaw) {
    const item = this.skidPool.acquire();
    item.mesh.position.set(x, 0.03, z);
    item.mesh.rotation.set(0, yaw, 0);
    item.mesh.visible = true;
    item.life = 2.6;
  }

  emitSmoke(x, y, z, colorHex = 0xe2e8f0) {
    const item = this.smokePool.acquire();
    item.mesh.position.set(x + (Math.random() - 0.5) * 0.5, y + 0.25, z);
    item.mesh.scale.setScalar(0.6);
    item.mat.color.setHex(colorHex);
    item.mat.opacity = 0.65;
    item.vx = (Math.random() - 0.5) * 2.5;
    item.vy = 1.6 + Math.random() * 1.4;
    item.vz = (Math.random() - 0.5) * 2.5;
    item.life = 0.48;
    item.maxLife = 0.48;
    item.mesh.visible = true;
  }

  emitSparks(x, y, z, dirX) {
    for (let i = 0; i < 6; i++) {
      const item = this.sparkPool.acquire();
      item.mesh.position.set(x, y + 0.5, z);
      item.mat.opacity = 1;
      item.vx = dirX * (4 + Math.random() * 8);
      item.vy = 3 + Math.random() * 6;
      item.vz = (Math.random() - 0.5) * 8;
      item.life = 0.34;
      item.maxLife = 0.34;
      item.mesh.visible = true;
    }
  }

  emitConfetti(x, y, z) {
    for (let i = 0; i < 2; i++) {
      const item = this.confettiPool.acquire();
      item.mesh.position.set(x + (Math.random() - 0.5) * 0.7, y + 0.55, z + 1.4);
      item.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      item.mat.opacity = 0.95;
      item.vx = (Math.random() - 0.5) * 5;
      item.vy = 2.5 + Math.random() * 4;
      item.vz = 4 + Math.random() * 6;
      item.life = 0.55;
      item.maxLife = 0.55;
      item.mesh.visible = true;
    }
  }

  updateParticles(dt) {
    for (let i = this.skidPool.active.length - 1; i >= 0; i--) {
      const s = this.skidPool.active[i];
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        this.skidPool.release(s);
      }
    }

    const updateDyn = (pool, gravity) => {
      for (let i = pool.active.length - 1; i >= 0; i--) {
        const p = pool.active[i];
        p.life -= dt;
        if (p.life <= 0) {
          p.mesh.visible = false;
          pool.release(p);
          continue;
        }
        p.vy -= gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mat.opacity = Math.max(0, p.life / p.maxLife);
        if (pool === this.smokePool) {
          p.mesh.scale.addScalar(dt * 2.2);
        }
      }
    };
    updateDyn(this.smokePool, -1.2);
    updateDyn(this.sparkPool, 18);
    updateDyn(this.confettiPool, 9);
  }

  update(playerZ) {
    const totalLen = SEGMENT_LENGTH * SEGMENT_COUNT;
    for (const seg of this.segments) {
      if (seg.zBase - playerZ > SEGMENT_LENGTH * 1.5) {
        seg.zBase -= totalLen;
        this._placeSegment(seg);
      }
    }

    this.groundMesh.position.set(this.roadCenterX(playerZ - 120), -0.08, playerZ - 180);
    this.sunLight.position.set(this.roadCenterX(playerZ) + 24, 38, playerZ + 18);
    this.sunLight.target.position.set(this.roadCenterX(playerZ - 20), 0, playerZ - 20);
    this.sunLight.target.updateMatrixWorld();

    // Cull passed ramps & boost pads
    for (let i = this.ramps.length - 1; i >= 0; i--) {
      if (this.ramps[i].z > playerZ + 35) {
        this.scene.remove(this.ramps[i].mesh);
        this.ramps.splice(i, 1);
      }
    }
    for (let i = this.boostPads.length - 1; i >= 0; i--) {
      if (this.boostPads[i].z > playerZ + 35) {
        this.scene.remove(this.boostPads[i].mesh);
        this.boostPads.splice(i, 1);
      }
    }
  }
}
