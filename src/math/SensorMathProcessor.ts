import * as THREE from 'three';
import type { TuningConfig } from '../config/tuningConfig';

export interface ProcessedOrientation {
  rollDeg: number;
  yawDeg: number;
  rollNormalized: number;
  pulse: number;
  quality: number;
  isWaggle: boolean;
  lastIntervalSec: number;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;
const WORLD_Z_AXIS = new THREE.Vector3(0, 0, 1);
const SCREEN_ADJUST_Q = new THREE.Quaternion();
const EULER_TMP = new THREE.Euler();
const DEVICE_Q = new THREE.Quaternion();
const REL_Q = new THREE.Quaternion();
const CAMERA_FIX_Q = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5));

/**
 * World-gravity quaternion processor that decouples Roll (seesaw lean)
 * from Yaw (horizontal cross-twist) even when the phone is tilted left.
 */
export class SensorMathProcessor {
  private zeroInvQ = new THREE.Quaternion();
  private hasZero = false;
  private filteredRollDeg = 0;
  private filteredYawDeg = 0;

  // Cadence state
  private lastYawSign: -1 | 0 | 1 = 0;
  private lastStrokeTimeSec = -10;
  private lastIntervalSec = 0;
  private currentQuality = 0;
  private waggleTimerSec = 0;

  public calibrateZero(): void {
    this.hasZero = false;
    this.filteredRollDeg = 0;
    this.filteredYawDeg = 0;
    this.lastYawSign = 0;
  }

  public resetCadence(): void {
    this.lastYawSign = 0;
    this.lastStrokeTimeSec = -10;
    this.lastIntervalSec = 0;
    this.currentQuality = 0;
    this.waggleTimerSec = 0;
  }

  /** Converts W3C DeviceOrientation Euler (alpha, beta, gamma) to world quaternion */
  public static deviceEulerToQuaternion(
    alphaDeg: number,
    betaDeg: number,
    gammaDeg: number,
    screenAngleDeg: number,
  ): THREE.Quaternion {
    // W3C spec: intrinsic Z-X'-Y'' order -> Three.js 'YXZ' with (beta, alpha, -gamma)
    EULER_TMP.set(betaDeg * DEG2RAD, alphaDeg * DEG2RAD, -gammaDeg * DEG2RAD, 'YXZ');
    DEVICE_Q.setFromEuler(EULER_TMP);
    DEVICE_Q.multiply(CAMERA_FIX_Q);
    SCREEN_ADJUST_Q.setFromAxisAngle(WORLD_Z_AXIS, -screenAngleDeg * DEG2RAD);
    DEVICE_Q.multiply(SCREEN_ADJUST_Q);
    return DEVICE_Q.clone();
  }

  public processQuaternion(
    deviceQ: THREE.Quaternion,
    nowSec: number,
    dt: number,
    cfg: TuningConfig,
  ): ProcessedOrientation {
    if (!this.hasZero) {
      this.zeroInvQ.copy(deviceQ).invert();
      this.hasZero = true;
    }

    REL_Q.copy(this.zeroInvQ).multiply(deviceQ);

    // Extract Roll (around local forward Z) and Yaw (around world gravity Y) independently
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(REL_Q);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(REL_Q);

    // Seesaw roll: vertical component of the right-hand vector
    const rawRollDeg = Math.asin(THREE.MathUtils.clamp(right.y, -1, 1)) * RAD2DEG;
    // Gravity-axis yaw: horizontal azimuth of the forward vector
    const rawYawDeg = Math.atan2(-forward.x, -forward.z) * RAD2DEG;

    return this.applyFilteringAndCadence(rawRollDeg, rawYawDeg, nowSec, dt, cfg);
  }

  /** Direct angle path for keyboard / simulated input */
  public processDirectAngles(
    rawRollDeg: number,
    rawYawDeg: number,
    nowSec: number,
    dt: number,
    cfg: TuningConfig,
  ): ProcessedOrientation {
    return this.applyFilteringAndCadence(rawRollDeg, rawYawDeg, nowSec, dt, cfg);
  }

  private applyFilteringAndCadence(
    rawRollDeg: number,
    rawYawDeg: number,
    nowSec: number,
    dt: number,
    cfg: TuningConfig,
  ): ProcessedOrientation {
    const a = THREE.MathUtils.clamp(cfg.lowPassAlpha, 0.05, 1.0);
    this.filteredRollDeg = THREE.MathUtils.lerp(this.filteredRollDeg, rawRollDeg, a);
    this.filteredYawDeg = THREE.MathUtils.lerp(this.filteredYawDeg, rawYawDeg, a);

    const rollDeg = this.applyDeadzone(this.filteredRollDeg, cfg.rollDeadzoneDeg);
    const yawDeg = this.applyDeadzone(this.filteredYawDeg, cfg.yawDeadzoneDeg);
    const rollNormalized = THREE.MathUtils.clamp(rollDeg / Math.max(1, cfg.rollMaxDeg), -1.5, 1.5);

    let pulse = 0;
    if (this.waggleTimerSec > 0) {
      this.waggleTimerSec = Math.max(0, this.waggleTimerSec - dt);
    }

    const thresh = cfg.yawCadenceThresholdDeg;
    const sign: -1 | 0 | 1 = yawDeg > thresh ? 1 : yawDeg < -thresh ? -1 : 0;

    if (sign !== 0 && sign !== this.lastYawSign) {
      const interval = nowSec - this.lastStrokeTimeSec;
      this.lastYawSign = sign;
      this.lastStrokeTimeSec = nowSec;

      if (interval > 0 && interval < cfg.minCadenceIntervalSec) {
        // Too fast -> Waggle abuse detected! Zero thrust + brief penalty window
        this.waggleTimerSec = 0.35;
        this.currentQuality = 0;
        this.lastIntervalSec = interval;
      } else if (interval >= cfg.minCadenceIntervalSec && interval <= cfg.maxCadenceIntervalSec) {
        const ideal = (cfg.minCadenceIntervalSec + cfg.maxCadenceIntervalSec) * 0.45;
        const dist = Math.abs(interval - ideal) / ideal;
        this.currentQuality = THREE.MathUtils.clamp(1 - dist * 0.55, 0.35, 1);
        pulse = this.currentQuality;
        this.lastIntervalSec = interval;
      } else {
        // First stroke after pause
        this.currentQuality = 0.55;
        pulse = 0.55;
        this.lastIntervalSec = interval;
      }
    }

    if (nowSec - this.lastStrokeTimeSec > cfg.maxCadenceIntervalSec) {
      this.currentQuality = Math.max(0, this.currentQuality - dt * 1.5);
    }

    return {
      rollDeg,
      yawDeg,
      rollNormalized,
      pulse,
      quality: this.currentQuality,
      isWaggle: this.waggleTimerSec > 0,
      lastIntervalSec: this.lastIntervalSec,
    };
  }

  private applyDeadzone(val: number, deadzone: number): number {
    if (Math.abs(val) <= deadzone) return 0;
    return val > 0 ? val - deadzone : val + deadzone;
  }
}
