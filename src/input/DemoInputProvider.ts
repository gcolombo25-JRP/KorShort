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
  private yawPhaseRad = 0;
  private tempoScale = 1.0;
  private targetTempoScale = 1.0;
  private nextTempoSwitchSec = 2.0;
  private laneTarget = 0.85;
  private elapsedSec = 0;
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
    this.elapsedSec += dt;

    // Periodically switch between fast sprint bursts and slower gliding phases
    if (this.elapsedSec >= this.nextTempoSwitchSec) {
      const isSlowGlide = Math.random() < 0.38;
      this.targetTempoScale = isSlowGlide
        ? 0.45 + Math.random() * 0.30
        : 1.05 + Math.random() * 0.45;
      this.laneTarget = 0.55 + Math.random() * 0.95;
      this.nextTempoSwitchSec = this.elapsedSec + 1.8 + Math.random() * 2.4;
    }
    this.tempoScale = THREE.MathUtils.lerp(this.tempoScale, this.targetTempoScale, Math.min(1, dt * 2.2));

    // 1. Roll: corner sweet-spot (with organic variation) vs straight line centering
    let targetRoll = 0;
    if (ctx.isCorner) {
      const sweetCenter = (cfg.cornerSweetSpotMinDeg + cfg.cornerSweetSpotMaxDeg) * 0.5;
      const leanMod = Math.sin(this.elapsedSec * 1.4) * 1.2;
      targetRoll = -(sweetCenter + leanMod);
    } else {
      const laneErr = this.laneTarget - ctx.lateralOffset;
      targetRoll = THREE.MathUtils.clamp(laneErr * 4.5, -cfg.rollMaxDeg * 0.45, cfg.rollMaxDeg * 0.45);
    }
    this.simRollDeg = THREE.MathUtils.lerp(this.simRollDeg, targetRoll, Math.min(1, dt * 5.5));

    // 2. Variable-tempo rhythmic Yaw cadence (fast sprints vs slow glides)
    const idealInterval = (cfg.minCadenceIntervalSec + cfg.maxCadenceIntervalSec) * 0.42;
    const baseFreqHz = 0.5 / Math.max(0.22, idealInterval);
    this.yawPhaseRad += dt * Math.PI * 2 * baseFreqHz * this.tempoScale;
    const ampScale = this.tempoScale < 0.72 ? 0.72 : 1.05;
    const amp = (cfg.yawCadenceThresholdDeg * 1.85 + cfg.yawDeadzoneDeg) * ampScale;
    this.simYawDeg = Math.sin(this.yawPhaseRad) * amp;

    // Slight forward pitch when tucked
    const autoCrouch = !ctx.isCorner && ctx.speedMps > 10.6 && this.tempoScale < 0.85;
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
