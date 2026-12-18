import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';
import { buildSkaterRig, type LimbJoints, type SkaterRig } from './SkaterRigBuilder';

export interface BladeWorldPositions {
  left: THREE.Vector3;
  right: THREE.Vector3;
  leftPushing: boolean;
  rightPushing: boolean;
}

export class SkaterVisualController {
  public readonly root = new THREE.Group();
  private readonly rig: SkaterRig;
  private stridePhase = 0;
  private leftPushAmount = 0;
  private rightPushAmount = 0;

  constructor() {
    this.rig = buildSkaterRig();
    this.root.add(this.rig.bodyTiltGroup, this.rig.statusRing);
  }

  public update(dt: number, state: SkaterState): void {
    const { position, tangent } = state.sample;
    this.root.position.copy(position);
    this.root.lookAt(position.clone().add(tangent));

    // Bank tilt ONLY on skater model (Horizon Lock keeps camera level)
    // In Object3D.lookAt (+Z forward, +Y up), +X is LEFT, so negative rotation.z leans LEFT (inside).
    this.rig.bodyTiltGroup.rotation.z = THREE.MathUtils.degToRad(state.bankAngleDeg);

    // Sync stride cycle with active cadence push-foot or steady glide
    const speedNorm = THREE.MathUtils.clamp((state.speedMps - 2) / 12, 0.15, 1.2);
    const activePulse = state.pushImpulseAgeSec < 0.38;
    if (activePulse) {
      const targetPhase = state.activePushFoot === 'left' ? Math.PI * 0.5 : Math.PI * 1.5;
      const diff = Math.atan2(Math.sin(targetPhase - this.stridePhase), Math.cos(targetPhase - this.stridePhase));
      this.stridePhase += diff * Math.min(1, dt * 11);
    } else {
      this.stridePhase += dt * (2.6 + state.speedMps * 0.36);
    }

    const cycle = Math.sin(this.stridePhase); // +1 = left pushing, -1 = right pushing
    this.leftPushAmount = THREE.MathUtils.clamp(cycle, 0, 1);
    this.rightPushAmount = THREE.MathUtils.clamp(-cycle, 0, 1);

    // 1. Torso crouch, twist & lunge
    const crouchDrop = state.crouching ? 0.10 : 0;
    this.rig.pelvis.position.y = 0.72 - crouchDrop - Math.abs(cycle) * 0.03;
    this.rig.torsoPivot.rotation.x = state.crouching ? 0.78 : 0.54;
    this.rig.torsoPivot.rotation.z = cycle * 0.09 * speedNorm;
    this.rig.torsoPivot.position.z = state.lungeActive ? 0.22 : 0;

    // 2. Left / Right leg push-off & corner crossover kinematics
    if (state.isCrossover && state.sample.isCorner) {
      this.applyCrossoverPose(cycle);
    } else {
      this.applyLegPushPose(this.rig.leftLeg, 1, this.leftPushAmount, state.crouching);
      this.applyLegPushPose(this.rig.rightLeg, -1, this.rightPushAmount, state.crouching);
    }

    // 3. Left hand ice-touch on corner lean (+X is left) + right arm rear swing
    const leanFactor = THREE.MathUtils.clamp(-state.bankAngleDeg / 35, 0, 1);
    this.rig.leftArm.shoulder.rotation.z = -THREE.MathUtils.lerp(0.22, 0.92, leanFactor);
    this.rig.leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(-0.35, -0.55, leanFactor);
    this.rig.leftArm.elbow.rotation.x = THREE.MathUtils.lerp(-0.75, -0.18, leanFactor);

    this.rig.rightArm.shoulder.rotation.x = 0.85 + cycle * 0.28;
    this.rig.rightArm.shoulder.rotation.z = 0.25;
    this.rig.rightArm.elbow.rotation.x = -0.55;

    // 4. Status ring feedback
    if (state.slipWarning > 0.1) {
      this.rig.bladeGlowMat.color.set('#ef4444');
    } else if (state.isCrossover) {
      this.rig.bladeGlowMat.color.set('#facc15');
    } else if (state.inSweetSpot) {
      this.rig.bladeGlowMat.color.set('#22c55e');
    } else {
      this.rig.bladeGlowMat.color.set('#38bdf8');
    }
  }

  public getBladeWorldPositions(): BladeWorldPositions {
    this.root.updateMatrixWorld(true);
    const left = new THREE.Vector3();
    const right = new THREE.Vector3();
    this.rig.leftLeg.bladeMarker.getWorldPosition(left);
    this.rig.rightLeg.bladeMarker.getWorldPosition(right);
    return {
      left,
      right,
      leftPushing: this.leftPushAmount > 0.35,
      rightPushing: this.rightPushAmount > 0.35,
    };
  }

  private applyLegPushPose(
    leg: LimbJoints,
    sideSign: -1 | 1,
    push: number,
    crouching: boolean,
  ): void {
    const glideFlex = crouching ? -0.92 : -0.76;
    const glideKnee = crouching ? 1.25 : 1.02;

    // Push-off: abduct outward (-sideSign around +Z), extend backward (+0.44), straighten knee
    leg.hip.rotation.x = THREE.MathUtils.lerp(glideFlex, 0.44, push);
    leg.hip.rotation.z = -sideSign * THREE.MathUtils.lerp(0.06, 0.54, push);
    leg.hip.rotation.y = sideSign * THREE.MathUtils.lerp(0, 0.25, push);
    leg.knee.rotation.x = THREE.MathUtils.lerp(glideKnee, 0.22, push);
  }

  private applyCrossoverPose(cycle: number): void {
    const cross = (cycle + 1) * 0.5; // 0..1
    // Right leg (-X) steps across in front of left leg (+X)
    this.rig.rightLeg.hip.rotation.x = THREE.MathUtils.lerp(-0.55, -0.98, cross);
    this.rig.rightLeg.hip.rotation.z = THREE.MathUtils.lerp(-0.28, 0.36, cross);
    this.rig.rightLeg.knee.rotation.x = THREE.MathUtils.lerp(0.85, 1.15, cross);

    // Left leg (+X) pushes underneath toward outside (-X)
    this.rig.leftLeg.hip.rotation.x = THREE.MathUtils.lerp(-0.72, 0.35, cross);
    this.rig.leftLeg.hip.rotation.z = THREE.MathUtils.lerp(0.1, 0.45, cross);
    this.rig.leftLeg.knee.rotation.x = THREE.MathUtils.lerp(1.05, 0.35, cross);
  }
}
