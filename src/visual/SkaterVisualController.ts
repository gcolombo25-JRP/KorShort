import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';

export class SkaterVisualController {
  public readonly root = new THREE.Group();
  private readonly bodyTiltGroup = new THREE.Group();
  private readonly torso: THREE.Mesh;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly bladeGlowMat: THREE.MeshBasicMaterial;
  private stridePhase = 0;

  constructor() {
    const suitBlue = new THREE.MeshStandardMaterial({ color: '#1d4ed8', roughness: 0.45 });
    const suitRed = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45 });
    const helmetWhite = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.25 });
    const skateMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.4 });
    this.bladeGlowMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });

    // Torso & Helmet
    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.26), suitRed);
    this.torso.position.set(0, 0.92, 0);
    this.torso.castShadow = true;

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 14), helmetWhite);
    helmet.position.set(0, 0.42, 0.08);
    helmet.castShadow = true;
    this.torso.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.09, 0.12),
      new THREE.MeshStandardMaterial({ color: '#020617', roughness: 0.1, metalness: 0.6 }),
    );
    visor.position.set(0, 0.41, 0.18);
    this.torso.add(visor);

    // Legs + Skates
    const legGeo = new THREE.BoxGeometry(0.15, 0.52, 0.16);
    this.leftLeg = new THREE.Mesh(legGeo, suitBlue);
    this.leftLeg.position.set(-0.12, 0.38, 0);
    this.leftLeg.castShadow = true;

    this.rightLeg = new THREE.Mesh(legGeo, suitBlue);
    this.rightLeg.position.set(0.12, 0.38, 0);
    this.rightLeg.castShadow = true;

    const bladeGeo = new THREE.BoxGeometry(0.04, 0.06, 0.42);
    const lBlade = new THREE.Mesh(bladeGeo, skateMat);
    lBlade.position.set(0, -0.32, 0.05);
    this.leftLeg.add(lBlade);

    const rBlade = new THREE.Mesh(bladeGeo, skateMat);
    rBlade.position.set(0, -0.32, 0.05);
    this.rightLeg.add(rBlade);

    // Arms
    const armGeo = new THREE.BoxGeometry(0.11, 0.44, 0.11);
    this.leftArm = new THREE.Mesh(armGeo, suitBlue);
    this.leftArm.position.set(-0.27, 0.85, 0.06);
    this.rightArm = new THREE.Mesh(armGeo, suitBlue);
    this.rightArm.position.set(0.27, 0.88, -0.14);

    // Ice contact indicator ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.42, 24), this.bladeGlowMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;

    this.bodyTiltGroup.add(this.torso, this.leftLeg, this.rightLeg, this.leftArm, this.rightArm);
    this.root.add(this.bodyTiltGroup, ring);
  }

  public update(dt: number, state: SkaterState): void {
    const { position, tangent } = state.sample;
    this.root.position.copy(position);

    const lookTarget = position.clone().add(tangent);
    this.root.lookAt(lookTarget);

    // Bank tilt ONLY on skater model (Horizon Lock keeps camera level)
    // Negative bankAngleDeg = leaning left (+Z rotation in local lookAt frame)
    this.bodyTiltGroup.rotation.z = THREE.MathUtils.degToRad(-state.bankAngleDeg);

    // Stride animation
    this.stridePhase += dt * (2.2 + state.speedMps * 0.45);
    const swing = Math.sin(this.stridePhase) * 0.28;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;

    // Aerodynamic crouch & finish lunge
    const crouchY = state.crouching ? -0.14 : 0;
    const lungeZ = state.lungeActive ? 0.22 : 0;
    this.torso.position.y = 0.92 + crouchY;
    this.torso.position.z = lungeZ;
    this.torso.rotation.x = state.crouching ? 0.58 : 0.36;

    // Left hand reaches toward ice on deep corner lean
    const cornerReach = state.bankAngleDeg < -12 ? 0.65 : 0.15;
    this.leftArm.rotation.z = cornerReach;
    this.rightArm.rotation.x = 0.55 - swing * 0.4;

    // Feedback ring color: Red = slip warning, Gold = crossover, Green = sweet spot, Cyan = normal
    if (state.slipWarning > 0.1) {
      this.bladeGlowMat.color.set('#ef4444');
    } else if (state.isCrossover) {
      this.bladeGlowMat.color.set('#facc15');
    } else if (state.inSweetSpot) {
      this.bladeGlowMat.color.set('#22c55e');
    } else {
      this.bladeGlowMat.color.set('#38bdf8');
    }
  }
}
