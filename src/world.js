import * as THREE from "three";

export const ROAD_WIDTH = 16;
export const LANE_WIDTH = 4;
export const LANE_CENTERS = [-6, -2, 2, 6];
const SEGMENT_LENGTH = 60;
const SEGMENT_COUNT = 8;

const THEMES = {
  neon: {
    sky: 0x070b18,
    fog: 0x0a1126,
    road: 0x161b28,
    shoulder: 0x0f172a,
    ground: 0x09131e,
    lampGlow: 0x00e5ff,
    ambientIntensity: 0.75,
    sunColor: 0x93c5fd,
    sunIntensity: 1.25,
  },
  day: {
    sky: 0x7dd3fc,
    fog: 0xbae6fd,
    road: 0x2b303b,
    shoulder: 0x475569,
    ground: 0x1e5631,
    lampGlow: 0xfef08a,
    ambientIntensity: 1.05,
    sunColor: 0xfffbeb,
    sunIntensity: 1.65,
  },
};

/**
 * Manages the endless 3D highway, roadside props, lighting, and Day/Neon theme.
 */
export class HighwayWorld {
  constructor(scene) {
    this.scene = scene;
    this.themeName = "neon";
    this.segments = [];

    this.ambientLight = new THREE.AmbientLight(0xffffff, 0.75);
    scene.add(this.ambientLight);

    this.sunLight = new THREE.DirectionalLight(0x93c5fd, 1.25);
    this.sunLight.position.set(18, 32, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 120;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    scene.add(this.sunLight);

    this.roadMat = new THREE.MeshStandardMaterial({ color: THEMES.neon.road, roughness: 0.85 });
    this.groundMat = new THREE.MeshStandardMaterial({ color: THEMES.neon.ground, roughness: 0.95 });
    this.railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.35 });
    this.dashMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    this.edgeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    this.lampBulbMat = new THREE.MeshBasicMaterial({ color: THEMES.neon.lampGlow });

    this._buildSegments();
    this.applyTheme("neon");
  }

  _buildSegments() {
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, SEGMENT_LENGTH);
    roadGeo.rotateX(-Math.PI / 2);

    const groundGeo = new THREE.PlaneGeometry(180, SEGMENT_LENGTH);
    groundGeo.rotateX(-Math.PI / 2);

    const railGeo = new THREE.BoxGeometry(0.32, 0.75, SEGMENT_LENGTH);
    const edgeGeo = new THREE.PlaneGeometry(0.24, SEGMENT_LENGTH);
    edgeGeo.rotateX(-Math.PI / 2);
    const dashGeo = new THREE.PlaneGeometry(0.22, 4.5);
    dashGeo.rotateX(-Math.PI / 2);

    const poleGeo = new THREE.CylinderGeometry(0.1, 0.14, 6.2, 8);
    const armGeo = new THREE.BoxGeometry(1.8, 0.12, 0.12);
    const bulbGeo = new THREE.BoxGeometry(0.65, 0.14, 0.28);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5 });

    const treeTrunkGeo = new THREE.CylinderGeometry(0.26, 0.35, 2.2, 7);
    const treeCrownGeo = new THREE.ConeGeometry(1.65, 4.4, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 });
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.85 });

    const bldgMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.7,
      metalness: 0.25,
    });

    for (let i = 0; i < SEGMENT_COUNT; i++) {
      const seg = new THREE.Group();
      seg.position.z = -i * SEGMENT_LENGTH;

      const ground = new THREE.Mesh(groundGeo, this.groundMat);
      ground.position.y = -0.04;
      ground.receiveShadow = true;
      seg.add(ground);

      const road = new THREE.Mesh(roadGeo, this.roadMat);
      road.receiveShadow = true;
      seg.add(road);

      for (const side of [-1, 1]) {
        const edge = new THREE.Mesh(edgeGeo, this.edgeMat);
        edge.position.set(side * (ROAD_WIDTH / 2 - 0.35), 0.015, 0);
        seg.add(edge);

        const rail = new THREE.Mesh(railGeo, this.railMat);
        rail.position.set(side * (ROAD_WIDTH / 2 + 0.45), 0.42, 0);
        rail.castShadow = true;
        seg.add(rail);

        // Streetlamps every 30m
        for (const lz of [-15, 15]) {
          const pole = new THREE.Mesh(poleGeo, poleMat);
          pole.position.set(side * (ROAD_WIDTH / 2 + 1.15), 3.1, lz);
          seg.add(pole);

          const arm = new THREE.Mesh(armGeo, poleMat);
          arm.position.set(side * (ROAD_WIDTH / 2 + 0.3), 6.1, lz);
          seg.add(arm);

          const bulb = new THREE.Mesh(bulbGeo, this.lampBulbMat);
          bulb.position.set(side * (ROAD_WIDTH / 2 - 0.35), 5.98, lz);
          seg.add(bulb);
        }

        // Roadside trees and distant skyline blocks
        for (let t = 0; t < 3; t++) {
          const zPos = -20 + t * 20;
          const xTree = side * (ROAD_WIDTH / 2 + 4.5 + ((i + t) % 3) * 2.2);
          const trunk = new THREE.Mesh(treeTrunkGeo, trunkMat);
          trunk.position.set(xTree, 1.1, zPos);
          const crown = new THREE.Mesh(treeCrownGeo, crownMat);
          crown.position.set(xTree, 3.8, zPos);
          crown.castShadow = true;
          seg.add(trunk, crown);

          const h = 10 + ((i * 7 + t * 5) % 18);
          const bldg = new THREE.Mesh(new THREE.BoxGeometry(6, h, 8), bldgMat);
          bldg.position.set(side * (24 + ((i + t) % 4) * 5), h / 2, zPos);
          seg.add(bldg);
        }
      }

      // Dashed lane dividers
      for (const lx of [-4, 0, 4]) {
        for (let dz = -24; dz <= 24; dz += 12) {
          const dash = new THREE.Mesh(dashGeo, this.dashMat);
          dash.position.set(lx, 0.015, dz);
          seg.add(dash);
        }
      }

      this.scene.add(seg);
      this.segments.push(seg);
    }
  }

  applyTheme(name) {
    this.themeName = name === "day" ? "day" : "neon";
    const t = THEMES[this.themeName];
    this.scene.background = new THREE.Color(t.sky);
    this.scene.fog = new THREE.Fog(t.fog, 55, 220);
    this.roadMat.color.setHex(t.road);
    this.groundMat.color.setHex(t.ground);
    this.lampBulbMat.color.setHex(t.lampGlow);
    this.ambientLight.intensity = t.ambientIntensity;
    this.sunLight.color.setHex(t.sunColor);
    this.sunLight.intensity = t.sunIntensity;
    return this.themeName;
  }

  toggleTheme() {
    return this.applyTheme(this.themeName === "neon" ? "day" : "neon");
  }

  update(playerZ) {
    const totalLen = SEGMENT_LENGTH * SEGMENT_COUNT;
    for (const seg of this.segments) {
      if (seg.position.z - playerZ > SEGMENT_LENGTH) {
        seg.position.z -= totalLen;
      }
    }
    this.sunLight.position.z = playerZ + 16;
    this.sunLight.target.position.set(0, 0, playerZ - 15);
    this.sunLight.target.updateMatrixWorld();
  }
}
