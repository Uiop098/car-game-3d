import * as THREE from "three";

const WHEEL_POSITIONS = [
  [-0.95, 0.36, -1.35], // front-left
  [0.95, 0.36, -1.35],  // front-right
  [-0.95, 0.36, 1.32],  // rear-left
  [0.95, 0.36, 1.32],   // rear-right
];

/**
 * Build a stylized 3D sports car mesh group with steerable/spinning wheels and lights.
 */
export function createCarMesh({
  bodyColor = 0x00d4ff,
  accentColor = 0x111827,
  isPlayer = false,
} = {}) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const paintMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.55,
    roughness: 0.25,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    metalness: 0.35,
    roughness: 0.6,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.9,
    roughness: 0.1,
  });

  // Lower chassis
  const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.52, 4.3), paintMat);
  lowerBody.position.set(0, 0.58, 0);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  bodyGroup.add(lowerBody);

  // Hood slope / front splitter
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.14, 0.55), trimMat);
  splitter.position.set(0, 0.32, -2.02);
  splitter.castShadow = true;
  bodyGroup.add(splitter);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.52, 2.05), glassMat);
  cabin.position.set(0, 1.04, 0.15);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.09, 1.45), paintMat);
  roof.position.set(0, 1.31, 0.2);
  bodyGroup.add(roof);

  // Rear spoiler on player car
  if (isPlayer) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.08, 0.36), trimMat);
    wing.position.set(0, 1.08, 1.98);
    wing.castShadow = true;
    bodyGroup.add(wing);

    for (const sx of [-0.55, 0.55]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.28, 0.18), trimMat);
      strut.position.set(sx, 0.92, 1.96);
      bodyGroup.add(strut);
    }
  }

  // Headlights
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

  // Taillights
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2e43,
    emissive: 0xff1e38,
    emissiveIntensity: 1.1,
  });
  for (const tx of [-0.66, 0.66]) {
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), tailMat);
    tail.position.set(tx, 0.66, 2.16);
    bodyGroup.add(tail);
  }

  // Boost exhaust flames (player only)
  const flames = [];
  if (isPlayer) {
    const flameMat = new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.85,
    });
    for (const fx of [-0.46, 0.46]) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.85, 8), flameMat);
      cone.rotation.x = Math.PI / 2;
      cone.position.set(fx, 0.42, 2.55);
      cone.visible = false;
      bodyGroup.add(cone);
      flames.push(cone);
    }
  }

  // Wheels + steering pivots
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.2 });
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 18);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);

  const wheels = [];
  const frontPivots = [];
  WHEEL_POSITIONS.forEach(([wx, wy, wz], idx) => {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
    pivot.add(tire);
    root.add(pivot);
    wheels.push(tire);
    if (idx < 2) frontPivots.push(pivot);
  });

  return {
    root,
    bodyGroup,
    tailMat,
    flames,
    wheels,
    frontPivots,
  };
}

/**
 * Create a spinning gold coin or cyan nitro pickup mesh.
 */
export function createPickupMesh(type = "coin") {
  const isNitro = type === "nitro";
  const geo = isNitro
    ? new THREE.OctahedronGeometry(0.55, 0)
    : new THREE.CylinderGeometry(0.48, 0.48, 0.14, 18);
  if (!isNitro) geo.rotateX(Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    color: isNitro ? 0x00e5ff : 0xffd166,
    emissive: isNitro ? 0x00a8cc : 0xd97706,
    emissiveIntensity: 0.85,
    metalness: 0.7,
    roughness: 0.2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.85;
  mesh.castShadow = true;
  return mesh;
}
