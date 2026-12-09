import * as THREE from "three";

const CAR_WHEEL_POSITIONS = [
  [-0.95, 0.36, -1.35],
  [0.95, 0.36, -1.35],
  [-0.95, 0.36, 1.32],
  [0.95, 0.36, 1.32],
];

const BIKE_WHEEL_POSITIONS = [
  [0, 0.42, -1.18],
  [0, 0.42, 1.18],
];

function createRubberDuckTopper() {
  const duck = new THREE.Group();
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 });
  const orange = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
  const black = new THREE.MeshBasicMaterial({ color: 0x0f172a });

  const body = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), yellow);
  body.scale.set(0.9, 0.78, 1.25);
  duck.add(body);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), yellow);
  head.position.set(0, 0.22, -0.18);
  duck.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.16, 8), orange);
  beak.rotation.x = -Math.PI / 2;
  beak.position.set(0, 0.2, -0.36);
  duck.add(beak);

  for (const ex of [-0.07, 0.07]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), black);
    eye.position.set(ex, 0.26, -0.3);
    duck.add(eye);
  }
  return duck;
}

/**
 * Create a curved diegetic boost meter attached right behind the rear bumper.
 */
function createDiegeticBoostArc() {
  const group = new THREE.Group();
  group.position.set(0, 0.16, 2.38);

  const bgGeo = new THREE.RingGeometry(0.85, 1.05, 28, 1, Math.PI * 0.15, Math.PI * 0.7);
  bgGeo.rotateX(-Math.PI / 2);
  const bgMat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
  });
  group.add(new THREE.Mesh(bgGeo, bgMat));

  const fillGeo = new THREE.RingGeometry(0.87, 1.03, 28, 1, Math.PI * 0.15, Math.PI * 0.7);
  fillGeo.rotateX(-Math.PI / 2);
  const fillMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const fillMesh = new THREE.Mesh(fillGeo, fillMat);
  fillMesh.position.y = 0.01;
  group.add(fillMesh);

  return { group, fillMesh, fillMat };
}

/**
 * Build a procedural 3D Car or Racing Bike with diegetic boost arc, flames, shield, and toys.
 */
export function createVehicleMesh({
  kind = "car",
  bodyColor = 0x00e5ff,
  accentColor = 0x0f172a,
  isPlayer = false,
  isGhost = false,
  bigWheels = false,
  rubberDuck = false,
} = {}) {
  const root = new THREE.Group();
  const squashGroup = new THREE.Group();
  const bodyGroup = new THREE.Group();
  squashGroup.add(bodyGroup);
  root.add(squashGroup);

  const paintMat = isGhost
    ? new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.34,
        wireframe: false,
      })
    : new THREE.MeshStandardMaterial({
        color: bodyColor,
        metalness: 0.58,
        roughness: 0.24,
      });

  const trimMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({ color: accentColor, metalness: 0.35, roughness: 0.55 });
  const glassMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.9, roughness: 0.1 });

  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2e43,
    emissive: 0xff1e38,
    emissiveIntensity: isGhost ? 0.2 : 1.1,
    transparent: isGhost,
    opacity: isGhost ? 0.35 : 1,
  });

  if (kind === "bike") {
    // Sleek racing motorcycle body + rider fairing
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 2.15), paintMat);
    frame.position.set(0, 0.68, 0);
    frame.castShadow = !isGhost;
    bodyGroup.add(frame);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.95, 8), paintMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0.78, -1.25);
    bodyGroup.add(nose);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.55), glassMat);
    screen.position.set(0, 1.04, -0.72);
    screen.rotation.x = 0.45;
    bodyGroup.add(screen);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.9), trimMat);
    seat.position.set(0, 0.96, 0.35);
    bodyGroup.add(seat);

    // Rider torso + helmet silhouette
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.48), trimMat);
    torso.position.set(0, 1.28, 0.15);
    torso.rotation.x = 0.48;
    bodyGroup.add(torso);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), paintMat);
    helmet.position.set(0, 1.56, -0.14);
    bodyGroup.add(helmet);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.12), tailMat);
    tail.position.set(0, 0.85, 1.12);
    bodyGroup.add(tail);

    if (rubberDuck && !isGhost) {
      const duck = createRubberDuckTopper();
      duck.position.set(0, 1.84, -0.14);
      duck.scale.setScalar(0.8);
      bodyGroup.add(duck);
    }
  } else {
    // 4-wheel sports/hyper/baja car chassis
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.52, 4.3), paintMat);
    lowerBody.position.set(0, 0.58, 0);
    lowerBody.castShadow = !isGhost;
    lowerBody.receiveShadow = !isGhost;
    bodyGroup.add(lowerBody);

    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.14, 0.58), trimMat);
    splitter.position.set(0, 0.32, -2.02);
    bodyGroup.add(splitter);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 2.05), glassMat);
    cabin.position.set(0, 1.04, 0.15);
    cabin.castShadow = !isGhost;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 1.45), paintMat);
    roof.position.set(0, 1.31, 0.2);
    bodyGroup.add(roof);

    if (isPlayer || isGhost) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.08, 0.38), trimMat);
      wing.position.set(0, 1.1, 1.98);
      bodyGroup.add(wing);
      for (const sx of [-0.55, 0.55]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.18), trimMat);
        strut.position.set(sx, 0.94, 1.96);
        bodyGroup.add(strut);
      }
    }

    if (!isGhost) {
      const headMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xdbeafe,
        emissiveIntensity: 1.4,
      });
      for (const hx of [-0.66, 0.66]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.08), headMat);
        lamp.position.set(hx, 0.62, -2.16);
        bodyGroup.add(lamp);
      }
    }

    for (const tx of [-0.66, 0.66]) {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailMat);
      tail.position.set(tx, 0.66, 2.16);
      bodyGroup.add(tail);
    }

    if (rubberDuck && !isGhost) {
      const duck = createRubberDuckTopper();
      duck.position.set(0, 1.56, 0.18);
      bodyGroup.add(duck);
    }
  }

  // Boost exhaust flames (player only)
  const flames = [];
  let flameMat = null;
  if (isPlayer && !isGhost) {
    flameMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.88,
    });
    const xs = kind === "bike" ? [0] : [-0.46, 0.46];
    const zBack = kind === "bike" ? 1.48 : 2.55;
    for (const fx of xs) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.95, 8), flameMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(fx, 0.44, zBack);
      cone.visible = false;
      bodyGroup.add(cone);
      flames.push(cone);
    }
  }

  // Wheels
  const wheelScale = bigWheels ? 1.42 : 1.0;
  const wheelPositions = kind === "bike" ? BIKE_WHEEL_POSITIONS : CAR_WHEEL_POSITIONS;
  const tireMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });
  const rimMat = isGhost
    ? paintMat
    : new THREE.MeshStandardMaterial({
        color: kind === "bike" ? bodyColor : 0xd1d5db,
        metalness: 0.8,
        roughness: 0.2,
      });

  const radius = (kind === "bike" ? 0.42 : 0.36) * wheelScale;
  const width = (kind === "bike" ? 0.22 : 0.28) * (bigWheels ? 1.3 : 1.0);
  const wheelGeo = new THREE.CylinderGeometry(radius, radius, width, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheels = [];
  const frontPivots = [];
  wheelPositions.forEach(([wx, wy, wz], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx * (bigWheels && kind === "car" ? 1.08 : 1), radius, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = !isGhost;
    tire.add(new THREE.Mesh(rimGeo, rimMat));
    pivot.add(tire);
    squashGroup.add(pivot);
    wheels.push(tire);
    if ((kind === "bike" && idx === 0) || (kind === "car" && idx < 2)) {
      frontPivots.push(pivot);
    }
  });

  // Diegetic curved boost arc behind the rear bumper + energy shield dome
  let boostArc = null;
  let shieldMesh = null;
  if (isPlayer && !isGhost) {
    boostArc = createDiegeticBoostArc();
    if (kind === "bike") boostArc.group.position.z = 1.65;
    squashGroup.add(boostArc.group);

    shieldMesh = new THREE.Mesh(
      new THREE.SphereGeometry(kind === "bike" ? 1.65 : 2.55, 20, 14),
      new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      })
    );
    shieldMesh.position.y = 0.85;
    shieldMesh.visible = false;
    squashGroup.add(shieldMesh);
  }

  return {
    root,
    squashGroup,
    bodyGroup,
    tailMat,
    flames,
    flameMat,
    wheels,
    frontPivots,
    boostArc,
    shieldMesh,
  };
}

/**
 * Create a pickup mesh (`coin`, `nitro`, `magnet`, or `shield`).
 */
export function createPickupMesh(type = "coin") {
  const configs = {
    coin: { geo: new THREE.CylinderGeometry(0.5, 0.5, 0.16, 16), color: 0xffd166, emissive: 0xd97706, rotX: Math.PI / 2 },
    nitro: { geo: new THREE.OctahedronGeometry(0.58, 0), color: 0x00e5ff, emissive: 0x0284c7, rotX: 0 },
    magnet: { geo: new THREE.TorusGeometry(0.45, 0.15, 10, 18, Math.PI), color: 0xf43f5e, emissive: 0xe11d48, rotX: 0 },
    shield: { geo: new THREE.IcosahedronGeometry(0.56, 0), color: 0x38e58d, emissive: 0x059669, rotX: 0 },
  };
  const cfg = configs[type] || configs.coin;
  if (cfg.rotX) cfg.geo.rotateX(cfg.rotX);

  const mat = new THREE.MeshStandardMaterial({
    color: cfg.color,
    emissive: cfg.emissive,
    emissiveIntensity: 0.9,
    metalness: 0.7,
    roughness: 0.2,
  });
  const mesh = new THREE.Mesh(cfg.geo, mat);
  mesh.position.y = 0.95;
  mesh.castShadow = true;
  return mesh;
}
