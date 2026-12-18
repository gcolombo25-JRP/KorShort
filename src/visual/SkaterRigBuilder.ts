import * as THREE from 'three';

export interface LimbJoints {
  hip: THREE.Group;
  knee: THREE.Group;
  bladeMarker: THREE.Object3D;
}

export interface ArmJoints {
  shoulder: THREE.Group;
  elbow: THREE.Group;
  wrist: THREE.Group;
  fingerTipMarker: THREE.Object3D;
}

export interface SkaterRig {
  bodyTiltGroup: THREE.Group;
  pelvis: THREE.Group;
  torsoPivot: THREE.Group;
  leftLeg: LimbJoints;
  rightLeg: LimbJoints;
  leftArm: ArmJoints;
  rightArm: ArmJoints;
  bladeGlowMat: THREE.MeshBasicMaterial;
  statusRing: THREE.Mesh;
}

export function buildSkaterRig(): SkaterRig {
  const suitBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.42 });
  const suitRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.42 });
  const suitWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.35 });
  const helmetMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.2, metalness: 0.1 });
  const visorMat = new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.08, metalness: 0.75 });
  const gloveMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.7 });
  const steelMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.15, metalness: 0.9 });
  const bladeGlowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

  const bodyTiltGroup = new THREE.Group();
  bodyTiltGroup.scale.setScalar(1.12); // ~1.74m authentic adult athlete height
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.74, 0);
  bodyTiltGroup.add(pelvis);

  // Pelvis hip block
  const hipMesh = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.22), suitBlue);
  hipMesh.castShadow = true;
  pelvis.add(hipMesh);

  // Torso + Helmet
  const torsoPivot = new THREE.Group();
  torsoPivot.position.set(0, 0.06, 0);
  pelvis.add(torsoPivot);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.46, 0.24), suitRed);
  chest.position.set(0, 0.25, 0);
  chest.castShadow = true;
  torsoPivot.add(chest);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.10, 0.25), suitWhite);
  stripe.position.set(0, 0.26, 0);
  torsoPivot.add(stripe);

  const backNumber = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.16), suitWhite);
  backNumber.position.set(0, 0.26, -0.125);
  backNumber.rotation.y = Math.PI;
  torsoPivot.add(backNumber);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), helmetMat);
  helmet.position.set(0, 0.60, 0.06);
  helmet.scale.set(0.95, 1.0, 1.15);
  helmet.castShadow = true;
  torsoPivot.add(helmet);

  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.085, 0.12), visorMat);
  visor.position.set(0, 0.59, 0.17);
  torsoPivot.add(visor);

  // Articulated Arms (+X is skater's left in Three.js Object3D.lookAt +Z forward)
  const leftArm = createArm(0.23, suitBlue, gloveMat);
  const rightArm = createArm(-0.23, suitBlue, gloveMat);
  torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Articulated Legs (Thigh -> Knee -> Shin -> Boot -> Long Steel Blade)
  const leftLeg = createLeg(0.11, suitBlue, suitWhite, gloveMat, steelMat);
  const rightLeg = createLeg(-0.11, suitBlue, suitWhite, gloveMat, steelMat);
  pelvis.add(leftLeg.hip, rightLeg.hip);

  // Ice contact indicator ring
  const statusRing = new THREE.Mesh(new THREE.RingGeometry(0.34, 0.43, 28), bladeGlowMat);
  statusRing.rotation.x = -Math.PI / 2;
  statusRing.position.y = 0.015;

  return {
    bodyTiltGroup,
    pelvis,
    torsoPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    bladeGlowMat,
    statusRing,
  };
}

function createArm(
  xOffset: number,
  sleeveMat: THREE.Material,
  gloveMat: THREE.Material,
): ArmJoints {
  const shoulder = new THREE.Group();
  shoulder.position.set(xOffset, 0.42, 0);

  const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.20, 6, 10), sleeveMat);
  upper.position.set(0, -0.14, 0);
  upper.castShadow = true;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.position.set(0, -0.28, 0);
  shoulder.add(elbow);

  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.18, 6, 10), sleeveMat);
  forearm.position.set(0, -0.12, 0);
  forearm.castShadow = true;
  elbow.add(forearm);

  const glove = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.09), gloveMat);
  glove.position.set(0, -0.24, 0.02);
  elbow.add(glove);

  const wrist = new THREE.Group();
  wrist.position.set(0, -0.28, 0.02);
  elbow.add(wrist);

  // Epoxy-coated short-track finger tips (3 primary ice-touching fingers)
  const epoxyMat = new THREE.MeshStandardMaterial({
    color: '#e0f2fe',
    roughness: 0.15,
    metalness: 0.2,
  });
  const fingerOffsets = [-0.024, 0, 0.024];
  for (let i = 0; i < fingerOffsets.length; i++) {
    const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.042, 4, 6), epoxyMat);
    f.position.set(fingerOffsets[i], -0.032, 0.015);
    f.rotation.x = 0.22;
    wrist.add(f);
  }

  const fingerTipMarker = new THREE.Object3D();
  fingerTipMarker.position.set(0, -0.065, 0.025);
  wrist.add(fingerTipMarker);

  return { shoulder, elbow, wrist, fingerTipMarker };
}

function createLeg(
  xOffset: number,
  suitMat: THREE.Material,
  accentMat: THREE.Material,
  bootMat: THREE.Material,
  steelMat: THREE.Material,
): LimbJoints {
  const hip = new THREE.Group();
  hip.position.set(xOffset, -0.02, 0);

  const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.24, 6, 10), suitMat);
  thigh.position.set(0, -0.18, 0);
  thigh.castShadow = true;
  hip.add(thigh);

  const knee = new THREE.Group();
  knee.position.set(0, -0.36, 0);
  hip.add(knee);

  const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), accentMat);
  knee.add(kneePad);

  const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.24, 6, 10), suitMat);
  shin.position.set(0, -0.18, 0);
  shin.castShadow = true;
  knee.add(shin);

  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.10, 0.24), bootMat);
  boot.position.set(0, -0.36, 0.05);
  boot.castShadow = true;
  knee.add(boot);

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.045, 0.44), steelMat);
  blade.position.set(0, -0.43, 0.07);
  knee.add(blade);

  const bladeMarker = new THREE.Object3D();
  bladeMarker.position.set(0, -0.45, 0.04);
  knee.add(bladeMarker);

  return { hip, knee, bladeMarker };
}
