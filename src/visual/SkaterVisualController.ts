import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';
import { buildSkaterRig, type LimbJoints, type SkaterRig } from './SkaterRigBuilder';

export interface BladeWorldPositions {
  left: THREE.Vector3;
  right: THREE.Vector3;
  leftFinger: THREE.Vector3;
  leftPushing: boolean;
  rightPushing: boolean;
  fingerTouching: boolean;
}

export class SkaterVisualController {
  public readonly root = new THREE.Group();
  private readonly rig: SkaterRig;
  private stridePhase = 0;
  private leftPushAmount = 0;
  private rightPushAmount = 0;
  private fingerTouchBlend = 0;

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

    // 0. Start Ready Stance (stationary at start line)
    if (state.racePhase === 'ready') {
      this.applyReadyPose();
      this.rig.bladeGlowMat.color.set('#facc15');
      return;
    }

    // Sync stride cycle: rapid short-pitch running in startDash, long glide in racing
    const isDash = state.racePhase === 'startDash';
    const speedNorm = THREE.MathUtils.clamp((state.speedMps - 2) / 12, 0.15, 1.2);
    const activePulse = state.pushImpulseAgeSec < 0.38;
    if (activePulse && !isDash) {
      const targetPhase = state.activePushFoot === 'left' ? Math.PI * 0.5 : Math.PI * 1.5;
      const diff = Math.atan2(Math.sin(targetPhase - this.stridePhase), Math.cos(targetPhase - this.stridePhase));
      this.stridePhase += diff * Math.min(1, dt * 11);
    } else {
      const freq = isDash ? 9.0 + state.speedMps * 0.5 : 2.3 + state.speedMps * 0.32;
      this.stridePhase += dt * freq;
    }

    const cycle = Math.sin(this.stridePhase); // +1 = left pushing, -1 = right pushing
    this.leftPushAmount = THREE.MathUtils.clamp(cycle, 0, 1);
    this.rightPushAmount = THREE.MathUtils.clamp(-cycle, 0, 1);

    // 1. Torso crouch, twist & lunge
    const crouchDrop = state.crouching ? 0.10 : 0;
    this.rig.pelvis.position.y = (isDash ? 0.64 : 0.72) - crouchDrop - Math.abs(cycle) * 0.03;
    this.rig.torsoPivot.rotation.x = isDash ? 0.74 : state.crouching ? 0.78 : 0.54;
    this.rig.torsoPivot.rotation.z = cycle * (isDash ? 0.05 : 0.09) * speedNorm;
    this.rig.torsoPivot.position.z = state.lungeActive ? 0.22 : 0;

    // 2. Left / Right leg push-off, start-dash sprint, & corner-always crossover kinematics
    if (isDash) {
      this.applyStartDashLeg(this.rig.leftLeg, 1, this.leftPushAmount);
      this.applyStartDashLeg(this.rig.rightLeg, -1, this.rightPushAmount);
    } else if (state.sample.isCorner) {
      this.applyCrossoverPose(cycle, state.isCrossover ? 1.0 : 0.72);
    } else {
      this.applyLegPushPose(this.rig.leftLeg, 1, this.leftPushAmount, state.crouching);
      this.applyLegPushPose(this.rig.rightLeg, -1, this.rightPushAmount, state.crouching);
    }

    // 3. Arms: pumping in startDash, speed+angle finger-touch IK on corners
    if (isDash) {
      this.fingerTouchBlend = 0;
      this.rig.leftArm.shoulder.rotation.z = 0.22;
      this.rig.leftArm.shoulder.rotation.x = -0.35 - cycle * 0.65;
      this.rig.leftArm.elbow.rotation.x = -1.1;
      this.rig.leftArm.wrist.rotation.set(0, 0, 0);
      this.rig.rightArm.shoulder.rotation.z = -0.22;
      this.rig.rightArm.shoulder.rotation.x = -0.35 + cycle * 0.65;
      this.rig.rightArm.elbow.rotation.x = -1.1;
    } else {
      const leanTouch = THREE.MathUtils.clamp((-state.bankAngleDeg - 13) / 22, 0, 1);
      const speedTouch = THREE.MathUtils.clamp((state.speedMps - 7.5) / 5.5, 0, 1);
      const targetTouch = state.bankAngleDeg < -10 ? THREE.MathUtils.clamp(leanTouch * 0.68 + speedTouch * 0.42, 0, 1) : 0;
      this.fingerTouchBlend = THREE.MathUtils.lerp(this.fingerTouchBlend, targetTouch, Math.min(1, dt * 10));

      this.rig.leftArm.shoulder.rotation.z = -THREE.MathUtils.lerp(0.20, 1.08, this.fingerTouchBlend);
      this.rig.leftArm.shoulder.rotation.x = THREE.MathUtils.lerp(-0.35, -0.78, this.fingerTouchBlend);
      this.rig.leftArm.elbow.rotation.x = THREE.MathUtils.lerp(-0.75, -0.10, this.fingerTouchBlend);
      this.rig.leftArm.wrist.rotation.z = THREE.MathUtils.lerp(0, 0.48, this.fingerTouchBlend);
      this.rig.leftArm.wrist.rotation.x = THREE.MathUtils.lerp(0, -0.24, this.fingerTouchBlend);

      this.rig.rightArm.shoulder.rotation.x = 0.85 + cycle * 0.28;
      this.rig.rightArm.shoulder.rotation.z = 0.25;
      this.rig.rightArm.elbow.rotation.x = -0.55;
    }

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
    const leftFinger = new THREE.Vector3();
    this.rig.leftLeg.bladeMarker.getWorldPosition(left);
    this.rig.rightLeg.bladeMarker.getWorldPosition(right);
    this.rig.leftArm.fingerTipMarker.getWorldPosition(leftFinger);
    const fingerTouching = this.fingerTouchBlend > 0.42 || leftFinger.y < 0.14;
    return {
      left,
      right,
      leftFinger,
      leftPushing: this.leftPushAmount > 0.35,
      rightPushing: this.rightPushAmount > 0.35,
      fingerTouching,
    };
  }

  private applyReadyPose(): void {
    this.rig.pelvis.position.y = 0.58;
    this.rig.torsoPivot.rotation.x = 0.82;
    this.rig.torsoPivot.rotation.z = 0;
    this.rig.torsoPivot.position.z = 0;

    // Left leg planted forward, right leg braced behind at diagonal push angle
    this.rig.leftLeg.hip.rotation.set(-0.98, 0, 0.10);
    this.rig.leftLeg.knee.rotation.set(1.32, 0, 0);
    this.rig.rightLeg.hip.rotation.set(0.32, 0, -0.26);
    this.rig.rightLeg.knee.rotation.set(0.68, 0, 0);

    this.rig.leftArm.shoulder.rotation.set(-0.65, 0, 0.22);
    this.rig.leftArm.elbow.rotation.set(-0.95, 0, 0);
    this.rig.rightArm.shoulder.rotation.set(0.45, 0, -0.22);
    this.rig.rightArm.elbow.rotation.set(-0.85, 0, 0);
  }

  private applyStartDashLeg(leg: LimbJoints, sideSign: -1 | 1, push: number): void {
    // Rapid short-pitch running push: backward (-Z) + slight outward (+sideSign around +Z)
    leg.hip.rotation.x = THREE.MathUtils.lerp(-0.95, 0.42, push);
    leg.hip.rotation.z = sideSign * THREE.MathUtils.lerp(0.08, 0.28, push);
    leg.hip.rotation.y = 0;
    leg.knee.rotation.x = THREE.MathUtils.lerp(1.25, 0.28, push);
  }

  private applyLegPushPose(
    leg: LimbJoints,
    sideSign: -1 | 1,
    push: number,
    crouching: boolean,
  ): void {
    const glideFlex = crouching ? -0.92 : -0.76;
    const glideKnee = crouching ? 1.25 : 1.02;

    // Push-off: kick backward (+X rot -> -Z) and slightly outward (+sideSign around +Z)
    leg.hip.rotation.x = THREE.MathUtils.lerp(glideFlex, 0.52, push);
    leg.hip.rotation.z = sideSign * THREE.MathUtils.lerp(0.05, 0.46, push);
    leg.hip.rotation.y = -sideSign * THREE.MathUtils.lerp(0, 0.22, push);
    leg.knee.rotation.x = THREE.MathUtils.lerp(glideKnee, 0.22, push);
  }

  private applyCrossoverPose(cycle: number, intensity: number): void {
    const cross = (cycle + 1) * 0.5; // 0..1
    // Right leg (-X) steps across in front toward left (+X -> positive Z rotation)
    this.rig.rightLeg.hip.rotation.x = THREE.MathUtils.lerp(-0.55, -0.98 * intensity, cross);
    this.rig.rightLeg.hip.rotation.z = THREE.MathUtils.lerp(-0.18, 0.36 * intensity, cross);
    this.rig.rightLeg.knee.rotation.x = THREE.MathUtils.lerp(0.85, 1.18, cross);

    // Left leg (+X) pushes underneath toward left/outward (+X -> positive Z rotation)
    this.rig.leftLeg.hip.rotation.x = THREE.MathUtils.lerp(-0.72, 0.38 * intensity, cross);
    this.rig.leftLeg.hip.rotation.z = THREE.MathUtils.lerp(0.08, 0.44 * intensity, cross);
    this.rig.leftLeg.knee.rotation.x = THREE.MathUtils.lerp(1.05, 0.32, cross);
  }
}
