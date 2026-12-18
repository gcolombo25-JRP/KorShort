import * as THREE from 'three';
import type { TuningConfig } from '../config/tuningConfig';
import { SensorMathProcessor } from '../math/SensorMathProcessor';
import type {
  GyroPermissionState,
  ISkaterInputProvider,
  SkaterControlInput,
} from './ISkaterInputProvider';

export interface DemoTrackContext {
  isCorner: boolean;
  lateralOffset: number;
  speedMps: number;
}

/**
 * Automated balance-testing driver.
 * Steers into corner sweet-spot angles and generates rhythmic Yaw cadence
 * through SensorMathProcessor so tuning sliders directly affect demo behavior.
 */
export class DemoInputProvider implements ISkaterInputProvider {
  public readonly name = 'DemoMode';
  private readonly math = new SensorMathProcessor();
  private readonly getConfig: () => TuningConfig;
  private readonly getContext: () => DemoTrackContext;

  private simRollDeg = 0;
  private simYawDeg = 0;
  private simPitchDeg = 0;
  private phaseSec = 0;
  private crouchOverride = false;
  private lungePending = false;

  constructor(getConfig: () => TuningConfig, getContext: () => DemoTrackContext) {
    this.getConfig = getConfig;
    this.getContext = getContext;
  }

  public async start(): Promise<GyroPermissionState> {
    this.math.resetCadence();
    return 'granted';
  }

  public stop(): void {
    this.simRollDeg = 0;
    this.simYawDeg = 0;
    this.simPitchDeg = 0;
  }

  public calibrateZero(): void {
    this.math.calibrateZero();
  }

  public setCrouchHeld(held: boolean): void {
    this.crouchOverride = held;
  }

  public triggerLunge(): void {
    this.lungePending = true;
  }

  public getVisualAngles(): { rollDeg: number; pitchDeg: number; yawDeg: number } {
    return {
      rollDeg: this.simRollDeg,
      pitchDeg: this.simPitchDeg,
      yawDeg: this.simYawDeg,
    };
  }

  public sample(dt: number): SkaterControlInput {
    const cfg = this.getConfig();
    const ctx = this.getContext();
    const nowSec = performance.now() / 1000;
    this.phaseSec += dt;

    // 1. Roll: corner sweet-spot vs straight line centering
    let targetRoll = 0;
    if (ctx.isCorner) {
      const sweetCenter = (cfg.cornerSweetSpotMinDeg + cfg.cornerSweetSpotMaxDeg) * 0.5;
      targetRoll = -sweetCenter;
    } else {
      const laneErr = 0.85 - ctx.lateralOffset;
      targetRoll = THREE.MathUtils.clamp(laneErr * 4.5, -cfg.rollMaxDeg * 0.45, cfg.rollMaxDeg * 0.45);
    }
    this.simRollDeg = THREE.MathUtils.lerp(this.simRollDeg, targetRoll, Math.min(1, dt * 6));

    // 2. Rhythmic Yaw cadence (~1.35 Hz -> ~0.37s per half-stroke)
    const idealInterval = (cfg.minCadenceIntervalSec + cfg.maxCadenceIntervalSec) * 0.42;
    const freqHz = 0.5 / Math.max(0.22, idealInterval);
    const amp = cfg.yawCadenceThresholdDeg * 1.85 + cfg.yawDeadzoneDeg;
    this.simYawDeg = Math.sin(this.phaseSec * Math.PI * 2 * freqHz) * amp;

    // Slight forward pitch when tucked
    const autoCrouch = !ctx.isCorner && ctx.speedMps > 11.2;
    this.simPitchDeg = THREE.MathUtils.lerp(this.simPitchDeg, autoCrouch ? 12 : 4, Math.min(1, dt * 5));

    const processed = this.math.processDirectAngles(
      this.simRollDeg,
      this.simYawDeg,
      nowSec,
      dt,
      cfg,
    );

    const lungeTriggered = this.lungePending;
    this.lungePending = false;

    return {
      rollDeg: processed.rollDeg,
      yawDeg: processed.yawDeg,
      rollNormalized: processed.rollNormalized,
      crouchHeld: this.crouchOverride || autoCrouch,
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
