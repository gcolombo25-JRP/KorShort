import * as THREE from 'three';

export interface SkaterMaterials {
  suitNavy: THREE.MeshStandardMaterial;
  suitRed: THREE.MeshStandardMaterial;
  suitWhite: THREE.MeshStandardMaterial;
  helmet: THREE.MeshStandardMaterial;
  visor: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  glove: THREE.MeshStandardMaterial;
  boot: THREE.MeshStandardMaterial;
  steel: THREE.MeshStandardMaterial;
  epoxy: THREE.MeshStandardMaterial;
  bladeGlow: THREE.MeshBasicMaterial;
}

export function createSkaterMaterials(): SkaterMaterials {
  return {
    suitNavy: new THREE.MeshStandardMaterial({ color: '#102a5c', roughness: 0.44, metalness: 0.05 }),
    suitRed: new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.40, metalness: 0.05 }),
    suitWhite: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.34 }),
    helmet: new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.16, metalness: 0.15 }),
    visor: new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.06, metalness: 0.85 }),
    skin: new THREE.MeshStandardMaterial({ color: '#ecc19c', roughness: 0.62 }),
    glove: new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.65 }),
    boot: new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.28, metalness: 0.22 }),
    steel: new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.12, metalness: 0.94 }),
    epoxy: new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.15, metalness: 0.2 }),
    bladeGlow: new THREE.MeshBasicMaterial({ color: '#38bdf8' }),
  };
}

export function buildPelvisMesh(pelvis: THREE.Group, mats: SkaterMaterials): void {
  const hipCore = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), mats.suitNavy);
  hipCore.scale.set(1.18, 0.72, 0.86);
  hipCore.castShadow = true;
  pelvis.add(hipCore);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.135, 0.06, 16), mats.suitWhite);
  belt.scale.set(1.12, 1, 0.82);
  belt.position.y = 0.05;
  pelvis.add(belt);
}

export function buildTorsoAndHead(torsoPivot: THREE.Group, mats: SkaterMaterials): void {
  // Sculpted anatomical torso profile via LatheGeometry (waist -> ribcage -> chest -> shoulders)
  const profile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.118, 0.03),
    new THREE.Vector2(0.112, 0.13),
    new THREE.Vector2(0.148, 0.26),
    new THREE.Vector2(0.168, 0.39),
    new THREE.Vector2(0.140, 0.46),
    new THREE.Vector2(0.058, 0.49),
    new THREE.Vector2(0.01, 0.49),
  ];
  const torsoGeo = new THREE.LatheGeometry(profile, 20);
  const torsoMesh = new THREE.Mesh(torsoGeo, mats.suitRed);
  torsoMesh.scale.set(1.16, 1.0, 0.78);
  torsoMesh.castShadow = true;
  torsoPivot.add(torsoMesh);

  // Lower navy racing suit wrap & white chest/back aero band (offset outward to avoid z-fighting)
  const waistWrap = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.122, 0.16, 18), mats.suitNavy);
  waistWrap.scale.set(1.18, 1, 0.81);
  waistWrap.position.y = 0.09;
  torsoPivot.add(waistWrap);

  const chestBand = new THREE.Mesh(new THREE.CylinderGeometry(0.161, 0.145, 0.075, 20), mats.suitWhite);
  chestBand.scale.set(1.18, 1, 0.81);
  chestBand.position.y = 0.27;
  torsoPivot.add(chestBand);

  // Shoulder deltoid caps for smooth arm-to-torso silhouette
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 12, 10), mats.suitRed);
    cap.position.set(side * 0.21, 0.405, 0);
    cap.scale.set(1.02, 0.92, 0.92);
    torsoPivot.add(cap);
  }

  // Neck + Jawline
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.09, 12), mats.skin);
  neck.position.set(0, 0.50, 0.02);
  neck.rotation.x = 0.18;
  torsoPivot.add(neck);

  const chin = new THREE.Mesh(new THREE.SphereGeometry(0.078, 14, 12), mats.skin);
  chin.position.set(0, 0.56, 0.065);
  chin.scale.set(0.88, 0.95, 1.02);
  torsoPivot.add(chin);

  // Aerodynamic short-track helmet + rear tail + wrap-around visor
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.122, 18, 14), mats.helmet);
  helmet.position.set(0, 0.61, 0.055);
  helmet.scale.set(0.92, 0.98, 1.18);
  helmet.castShadow = true;
  torsoPivot.add(helmet);

  const aeroTail = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.14, 14), mats.helmet);
  aeroTail.position.set(0, 0.60, -0.085);
  aeroTail.rotation.x = -Math.PI * 0.54;
  aeroTail.scale.set(0.92, 1.0, 0.72);
  torsoPivot.add(aeroTail);

  const visor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.114, 0.114, 0.065, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
    mats.visor,
  );
  visor.position.set(0, 0.59, 0.082);
  visor.scale.set(0.92, 1.0, 1.05);
  torsoPivot.add(visor);
}
