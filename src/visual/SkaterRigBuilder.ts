import * as THREE from 'three';
import {
  buildPelvisMesh,
  buildTorsoAndHead,
  createSkaterMaterials,
  type SkaterMaterials,
} from './SkaterVisualParts';

export interface LimbJoints {
  hip: THREE.Group;
  knee: THREE.Group;
  ankle: THREE.Group;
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
}

export function buildSkaterRig(): SkaterRig {
  const mats = createSkaterMaterials();

  const bodyTiltGroup = new THREE.Group();
  bodyTiltGroup.scale.setScalar(1.12); // ~1.74m authentic adult athlete height

  const pelvis = new THREE.Group();
  pelvis.name = 'pelvis';
  pelvis.position.set(0, 0.74, 0);
  bodyTiltGroup.add(pelvis);
  buildPelvisMesh(pelvis, mats);

  const torsoPivot = new THREE.Group();
  torsoPivot.name = 'torsoPivot';
  torsoPivot.position.set(0, 0.06, 0);
  pelvis.add(torsoPivot);
  buildTorsoAndHead(torsoPivot, mats);

  // Articulated Arms (+X is skater's left in Three.js Object3D.lookAt +Z forward)
  const leftArm = createArm(0.22, mats, true, 'left');
  const rightArm = createArm(-0.22, mats, false, 'right');
  torsoPivot.add(leftArm.shoulder, rightArm.shoulder);

  // Articulated Legs (Hip -> Knee -> Ankle -> Boot & Blade)
  const leftLeg = createLeg(0.105, mats, 'left');
  const rightLeg = createLeg(-0.105, mats, 'right');
  pelvis.add(leftLeg.hip, rightLeg.hip);

  return {
    bodyTiltGroup,
    pelvis,
    torsoPivot,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
  };
}

function createArm(
  xOffset: number,
  mats: SkaterMaterials,
  hasEpoxyTips: boolean,
  side: 'left' | 'right',
): ArmJoints {
  const shoulder = new THREE.Group();
  shoulder.name = `${side}Shoulder`;
  shoulder.position.set(xOffset, 0.42, 0);

  const shoulderSphere = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 10), mats.suitNavy);
  shoulder.add(shoulderSphere);

  const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.042, 0.28, 12), mats.suitNavy);
  upper.position.set(0, -0.14, 0);
  upper.castShadow = true;
  shoulder.add(upper);

  const elbow = new THREE.Group();
  elbow.name = `${side}Elbow`;
  elbow.position.set(0, -0.28, 0);
  shoulder.add(elbow);

  const elbowSphere = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.suitNavy);
  elbow.add(elbowSphere);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.031, 0.26, 12), mats.suitNavy);
  forearm.position.set(0, -0.13, 0.008);
  forearm.castShadow = true;
  elbow.add(forearm);

  const wrist = new THREE.Group();
  wrist.position.set(0, -0.28, 0.02);
  elbow.add(wrist);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 10), mats.glove);
  palm.scale.set(hasEpoxyTips ? 1.15 : 0.92, 0.95, hasEpoxyTips ? 0.68 : 0.95);
  palm.position.set(0, -0.012, 0.006);
  wrist.add(palm);

  if (hasEpoxyTips) {
    // Splayed 4 fingers + thumb ONLY on left ice-touching hand, tips aligned at y = -0.065
    const fingerSpecs = [
      { x: -0.036, y: -0.038, zRot: -0.26, len: 0.044 },
      { x: -0.012, y: -0.036, zRot: -0.09, len: 0.046 },
      { x: 0.012, y: -0.036, zRot: 0.09, len: 0.046 },
      { x: 0.036, y: -0.038, zRot: 0.26, len: 0.044 },
    ];
    for (const spec of fingerSpecs) {
      const f = new THREE.Mesh(new THREE.CapsuleGeometry(0.009, spec.len, 4, 6), mats.epoxy);
      f.position.set(spec.x, spec.y, 0.014);
      f.rotation.set(0.22, 0, spec.zRot);
      wrist.add(f);
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.036, 4, 6), mats.epoxy);
    thumb.position.set(-0.046, -0.034, 0.022);
    thumb.rotation.set(0.24, 0, -0.45);
    wrist.add(thumb);
  } else {
    // Right hand: compact closed/cupped racing glove (no splayed fingers)
    const closedFingers = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 10), mats.glove);
    closedFingers.position.set(0, -0.034, 0.014);
    closedFingers.scale.set(0.92, 1.05, 0.85);
    wrist.add(closedFingers);
  }

  const fingerTipMarker = new THREE.Object3D();
  fingerTipMarker.position.set(0, -0.068, 0.024);
  wrist.add(fingerTipMarker);

  return { shoulder, elbow, wrist, fingerTipMarker };
}

function createLeg(xOffset: number, mats: SkaterMaterials, side: 'left' | 'right'): LimbJoints {
  const hip = new THREE.Group();
  hip.name = `${side}Hip`;
  hip.position.set(xOffset, -0.02, 0);

  const hipSphere = new THREE.Mesh(new THREE.SphereGeometry(0.082, 12, 10), mats.suitNavy);
  hip.add(hipSphere);

  // Muscular tapered thigh
  const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.056, 0.36, 14), mats.suitNavy);
  thigh.position.set(0, -0.18, 0);
  thigh.castShadow = true;
  hip.add(thigh);

  const knee = new THREE.Group();
  knee.name = `${side}Knee`;
  knee.position.set(0, -0.36, 0);
  hip.add(knee);

  const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 10), mats.suitWhite);
  kneeJoint.scale.set(0.95, 1.0, 1.05);
  knee.add(kneeJoint);

  // Tapered athletic calf
  const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.038, 0.36, 14), mats.suitNavy);
  shin.position.set(0, -0.18, 0);
  shin.castShadow = true;
  knee.add(shin);

  // Ankle joint for realistic skate lift & toe-off pitch
  const ankle = new THREE.Group();
  ankle.name = `${side}Ankle`;
  ankle.position.set(0, -0.36, 0);
  knee.add(ankle);

  const bootHeel = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 10), mats.boot);
  bootHeel.position.set(0, -0.01, -0.02);
  bootHeel.scale.set(0.92, 1.0, 1.25);
  ankle.add(bootHeel);

  const bootFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.13, 6, 10), mats.boot);
  bootFore.rotation.x = Math.PI * 0.5;
  bootFore.position.set(0, -0.025, 0.065);
  bootFore.scale.set(1.0, 1.0, 0.85);
  bootFore.castShadow = true;
  ankle.add(bootFore);

  // Blade mounting posts + long short-track steel blade
  for (const zPost of [-0.04, 0.11]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.04, 6), mats.suitWhite);
    post.position.set(0, -0.055, zPost);
    ankle.add(post);
  }

  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.032, 0.44), mats.steel);
  blade.position.set(0, -0.078, 0.055);
  ankle.add(blade);

  const bladeMarker = new THREE.Object3D();
  bladeMarker.position.set(0, -0.09, 0.04);
  ankle.add(bladeMarker);

  return { hip, knee, ankle, bladeMarker };
}
