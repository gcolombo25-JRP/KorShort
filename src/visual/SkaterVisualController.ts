import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';
import { solveLeftArmIceTouchIK } from './ArmIKSolver';
import { tryLoadGlbSkater, type LoadedGlbSkater, type SkaterClipName } from './GlbSkaterLoader';
import { buildProceduralSkaterClips } from './SkaterAnimationClips';
import { buildSkaterRig, type ArmJoints, type SkaterRig } from './SkaterRigBuilder';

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
  private mixer: THREE.AnimationMixer;
  private actions: Record<SkaterClipName, THREE.AnimationAction>;
  private glbSkater: LoadedGlbSkater | null = null;
  private activeGroup: THREE.Group;

  private fingerTouchBlend = 0;
  private cornerBlend = 0;
  private aeroGlideBlend = 0;
  private readonly tmpLeftBlade = new THREE.Vector3();
  private readonly tmpRightBlade = new THREE.Vector3();

  constructor() {
    this.rig = buildSkaterRig();
    this.activeGroup = this.rig.bodyTiltGroup;
    this.root.add(this.activeGroup);

    this.mixer = new THREE.AnimationMixer(this.activeGroup);
    const clips = buildProceduralSkaterClips();
    this.actions = this.createActions(this.mixer, clips);

    void this.attachExternalGlbIfPresent();
  }

  public update(dt: number, state: SkaterState): void {
    const { position, tangent } = state.sample;
    this.root.position.copy(position);
    this.root.lookAt(position.clone().add(tangent));

    this.activeGroup.rotation.z = THREE.MathUtils.degToRad(state.bankAngleDeg);

    const isReady = state.racePhase === 'ready';
    const isDash = state.racePhase === 'startDash';
    const isFinished = state.racePhase === 'finished';

    this.cornerBlend = THREE.MathUtils.lerp(
      this.cornerBlend,
      !isDash && !isReady && !isFinished && state.sample.isCorner ? 1 : 0,
      Math.min(1, dt * 4.5),
    );
    const wantsAero =
      !isDash && !isReady && !isFinished && !state.sample.isCorner && (state.pushImpulseAgeSec > 0.42 || state.speedMps < 10.2);
    this.aeroGlideBlend = THREE.MathUtils.lerp(this.aeroGlideBlend, wantsAero ? 1 : 0, Math.min(1, dt * 3.2));

    // Blend weights across the 6 AnimationActions
    const raceWeight = isReady || isDash || isFinished ? 0 : 1;
    const straightWeight = raceWeight * (1 - this.cornerBlend);
    const weights: Record<SkaterClipName, number> = {
      ready: isReady ? 1 : 0,
      dash: isDash ? 1 : 0,
      stride: straightWeight * (1 - this.aeroGlideBlend),
      glide: straightWeight * this.aeroGlideBlend,
      crossover: raceWeight * this.cornerBlend,
      cheer: isFinished ? 1 : 0,
    };

    const blendRate = Math.min(1, dt * 8);
    for (const key of Object.keys(this.actions) as SkaterClipName[]) {
      const action = this.actions[key];
      action.setEffectiveWeight(THREE.MathUtils.lerp(action.getEffectiveWeight(), weights[key], blendRate));
    }

    const speedRatio = THREE.MathUtils.clamp(state.speedMps / 11.5, 0.55, 1.45);
    this.actions.dash.setEffectiveTimeScale(0.95 + speedRatio * 0.35);
    this.actions.stride.setEffectiveTimeScale(0.85 + speedRatio * 0.45);
    this.actions.glide.setEffectiveTimeScale(0.75 + speedRatio * 0.25);
    this.actions.crossover.setEffectiveTimeScale(0.90 + speedRatio * 0.35);

    this.mixer.update(dt);

    // Post-mixer adjustments (bank compensation, lunge, crouch, & floor clamp)
    const bankRad = THREE.MathUtils.degToRad(Math.abs(state.bankAngleDeg));
    const activeHips = this.glbSkater ? this.glbSkater.hips : this.rig.pelvis;
    const activeTorso = this.glbSkater ? this.glbSkater.torsoPivot : this.rig.torsoPivot;
    activeHips.position.y += 0.08 * Math.sin(bankRad) * this.cornerBlend;
    if (state.crouching) activeHips.position.y -= 0.04;
    if (!this.glbSkater) {
      activeTorso.position.z = THREE.MathUtils.lerp(
        activeTorso.position.z,
        state.lungeActive ? 0.22 : 0,
        Math.min(1, dt * 12),
      );
    }

    this.clampSkatesAboveIce();

    // Post-mixer left-arm analytic IK for corner ice touch
    if (isReady || isDash || isFinished) {
      this.fingerTouchBlend = THREE.MathUtils.lerp(this.fingerTouchBlend, 0, Math.min(1, dt * 10));
    } else {
      const autoCornerTouch =
        state.sample.isCorner && state.sample.cornerProgress >= 0.35 && state.bankAngleDeg < -6;
      const leanTouch = THREE.MathUtils.clamp((-state.bankAngleDeg - 12) / 14, 0, 1);
      const speedTouch = THREE.MathUtils.clamp((state.speedMps - 6.5) / 5.0, 0, 1);
      const targetTouch = autoCornerTouch
        ? 1.0
        : state.bankAngleDeg < -10
          ? THREE.MathUtils.clamp(leanTouch * 0.75 + speedTouch * 0.35, 0, 1)
          : 0;
      this.fingerTouchBlend = THREE.MathUtils.lerp(this.fingerTouchBlend, targetTouch, Math.min(1, dt * 7));
    }

    const ikTorso = this.glbSkater ? this.glbSkater.torsoPivot : this.rig.torsoPivot;
    const ikArm: ArmJoints | null = this.glbSkater ? this.glbSkater.leftArm : this.rig.leftArm;
    if (ikArm && this.fingerTouchBlend > 0.005) {
      solveLeftArmIceTouchIK(this.root, ikTorso, ikArm, this.fingerTouchBlend, -0.35, 0.20, -0.75);
    }
  }

  public getBladeWorldPositions(): BladeWorldPositions {
    this.root.updateMatrixWorld(true);
    const left = new THREE.Vector3();
    const right = new THREE.Vector3();
    const leftFinger = new THREE.Vector3();
    if (this.glbSkater) {
      this.glbSkater.leftBladeMarker.getWorldPosition(left);
      this.glbSkater.rightBladeMarker.getWorldPosition(right);
      this.glbSkater.fingerTipMarker.getWorldPosition(leftFinger);
    } else {
      this.rig.leftLeg.bladeMarker.getWorldPosition(left);
      this.rig.rightLeg.bladeMarker.getWorldPosition(right);
      this.rig.leftArm.fingerTipMarker.getWorldPosition(leftFinger);
    }
    const fingerTouching = this.fingerTouchBlend > 0.42 || leftFinger.y < 0.14;
    return {
      left,
      right,
      leftFinger,
      leftPushing: left.y < 0.09,
      rightPushing: right.y < 0.09,
      fingerTouching,
    };
  }

  private createActions(
    mixer: THREE.AnimationMixer,
    clips: Record<SkaterClipName, THREE.AnimationClip>,
  ): Record<SkaterClipName, THREE.AnimationAction> {
    const out = {} as Record<SkaterClipName, THREE.AnimationAction>;
    for (const key of Object.keys(clips) as SkaterClipName[]) {
      const action = mixer.clipAction(clips[key]);
      action.enabled = true;
      action.setEffectiveWeight(key === 'ready' ? 1 : 0);
      action.play();
      out[key] = action;
    }
    return out;
  }

  private async attachExternalGlbIfPresent(): Promise<void> {
    const loaded = await tryLoadGlbSkater('/models/skater.glb');
    if (!loaded) return;
    const fallbackClips = buildProceduralSkaterClips();
    const merged: Record<SkaterClipName, THREE.AnimationClip> = {
      ready: loaded.clips.ready ?? fallbackClips.ready,
      dash: loaded.clips.dash ?? fallbackClips.dash,
      stride: loaded.clips.stride ?? fallbackClips.stride,
      glide: loaded.clips.glide ?? fallbackClips.glide,
      crossover: loaded.clips.crossover ?? fallbackClips.crossover,
      cheer: loaded.clips.cheer ?? fallbackClips.cheer,
    };
    this.root.remove(this.activeGroup);
    this.glbSkater = loaded;
    this.activeGroup = loaded.root;
    this.root.add(this.activeGroup);
    this.mixer = new THREE.AnimationMixer(this.activeGroup);
    this.actions = this.createActions(this.mixer, merged);
  }

  private clampSkatesAboveIce(): void {
    this.root.updateMatrixWorld(true);
    if (this.glbSkater) {
      this.glbSkater.leftBladeMarker.getWorldPosition(this.tmpLeftBlade);
      this.glbSkater.rightBladeMarker.getWorldPosition(this.tmpRightBlade);
      const minY = Math.min(this.tmpLeftBlade.y, this.tmpRightBlade.y);
      if (minY < 0.014) this.glbSkater.hips.position.y += (0.014 - minY) / 1.12;
      return;
    }
    this.rig.leftLeg.bladeMarker.getWorldPosition(this.tmpLeftBlade);
    this.rig.rightLeg.bladeMarker.getWorldPosition(this.tmpRightBlade);
    const minBladeY = Math.min(this.tmpLeftBlade.y, this.tmpRightBlade.y);
    if (minBladeY < 0.014) {
      this.rig.pelvis.position.y += (0.014 - minBladeY) / 1.12;
    }
  }
}
