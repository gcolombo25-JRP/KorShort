import * as THREE from 'three';
import type { TuningConfig } from '../config/tuningConfig';
import { SensorMathProcessor } from '../math/SensorMathProcessor';
import type {
  GyroPermissionState,
  ISkaterInputProvider,
  SkaterControlInput,
} from './ISkaterInputProvider';

export type VirtualShakeMode = 'none' | 'rhythm' | 'waggle';

/**
 * PC mouse-driven virtual smartphone sensor simulator.
 * Lets the user tilt Roll (L/R), Pitch (Forward/Back), twist Yaw (Cross),
 * and test rhythmic vs waggle shaking with live sensor readouts.
 */
export class VirtualPhoneInputProvider implements ISkaterInputProvider {
  public readonly name = 'VirtualPhone';
  private readonly math = new SensorMathProcessor();
  private readonly getConfig: () => TuningConfig;

  private targetRollDeg = 0;
  private targetPitchDeg = 0;
  private targetYawDeg = 0;
  private currentRollDeg = 0;
  private currentPitchDeg = 0;
  private currentYawDeg = 0;

  private shakeMode: VirtualShakeMode = 'none';
  private shakePhase = 0;
  private crouchHeld = false;
  private lungePending = false;

  constructor(getConfig: () => TuningConfig) {
    this.getConfig = getConfig;
  }

  public async start(): Promise<GyroPermissionState> {
    return 'granted';
  }

  public stop(): void {
    this.shakeMode = 'none';
  }

  public calibrateZero(): void {
    this.targetRollDeg = 0;
    this.targetPitchDeg = 0;
    this.targetYawDeg = 0;
    this.currentRollDeg = 0;
    this.currentPitchDeg = 0;
    this.currentYawDeg = 0;
    this.shakeMode = 'none';
    this.math.calibrateZero();
  }

  public setCrouchHeld(held: boolean): void {
    this.crouchHeld = held;
  }

  public triggerLunge(): void {
    this.lungePending = true;
  }

  public setManualAngles(rollDeg: number, pitchDeg: number, yawDeg?: number): void {
    this.targetRollDeg = rollDeg;
    this.targetPitchDeg = pitchDeg;
    if (typeof yawDeg === 'number') {
      this.targetYawDeg = yawDeg;
    }
  }

  public setYawDeg(yawDeg: number): void {
    this.targetYawDeg = yawDeg;
  }

  public setShakeMode(mode: VirtualShakeMode): void {
    this.shakeMode = mode;
  }

  public getShakeMode(): VirtualShakeMode {
    return this.shakeMode;
  }

  public getVisualAngles(): { rollDeg: number; pitchDeg: number; yawDeg: number } {
    return {
      rollDeg: this.currentRollDeg,
      pitchDeg: this.currentPitchDeg,
      yawDeg: this.currentYawDeg,
    };
  }

  public sample(dt: number): SkaterControlInput {
    const cfg = this.getConfig();
    const nowSec = performance.now() / 1000;
    this.shakePhase += dt;

    let effectiveYawTarget = this.targetYawDeg;
    let effectivePitchTarget = this.targetPitchDeg;

    if (this.shakeMode === 'rhythm') {
      const amp = cfg.yawCadenceThresholdDeg * 1.9 + cfg.yawDeadzoneDeg;
      effectiveYawTarget = Math.sin(this.shakePhase * Math.PI * 2 * 1.4) * amp;
    } else if (this.shakeMode === 'waggle') {
      const amp = cfg.yawCadenceThresholdDeg * 2.1 + cfg.yawDeadzoneDeg;
      effectiveYawTarget = Math.sin(this.shakePhase * Math.PI * 2 * 7.5) * amp;
      effectivePitchTarget = this.targetPitchDeg + Math.cos(this.shakePhase * Math.PI * 2 * 7.5) * 10;
    }

    const follow = Math.min(1, dt * 18);
    this.currentRollDeg = THREE.MathUtils.lerp(this.currentRollDeg, this.targetRollDeg, follow);
    this.currentPitchDeg = THREE.MathUtils.lerp(this.currentPitchDeg, effectivePitchTarget, follow);
    this.currentYawDeg = THREE.MathUtils.lerp(this.currentYawDeg, effectiveYawTarget, Math.min(1, dt * 24));

    const processed = this.math.processDirectAngles(
      this.currentRollDeg,
      this.currentYawDeg,
      nowSec,
      dt,
      cfg,
    );

    const pitchCrouch = this.currentPitchDeg > 14;
    const lungeTriggered = this.lungePending;
    this.lungePending = false;

    return {
      rollDeg: processed.rollDeg,
      yawDeg: processed.yawDeg,
      rollNormalized: processed.rollNormalized,
      crouchHeld: this.crouchHeld || pitchCrouch,
      lungeTriggered,
      cadence: {
        pulse: processed.pulse,
        quality: processed.quality,
        isWaggle: processed.isWaggle,
        lastIntervalSec: processed.lastIntervalSec,
      },
      hasGyroSignal: false,
      permissionState: 'granted',
    };
  }
}
