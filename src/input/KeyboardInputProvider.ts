import * as THREE from 'three';
import type { TuningConfig } from '../config/tuningConfig';
import { SensorMathProcessor } from '../math/SensorMathProcessor';
import type {
  GyroPermissionState,
  ISkaterInputProvider,
  SkaterControlInput,
} from './ISkaterInputProvider';

export class KeyboardInputProvider implements ISkaterInputProvider {
  public readonly name = 'KeyboardFallback';
  private readonly math = new SensorMathProcessor();
  private readonly getConfig: () => TuningConfig;
  private readonly keys = new Set<string>();

  private simRollDeg = 0;
  private simYawDeg = 0;
  private crouchHeld = false;
  private lungePending = false;
  private listening = false;

  constructor(getConfig: () => TuningConfig) {
    this.getConfig = getConfig;
  }

  public async start(): Promise<GyroPermissionState> {
    if (!this.listening) {
      window.addEventListener('keydown', this.onKeyDown);
      window.addEventListener('keyup', this.onKeyUp);
      this.listening = true;
    }
    return 'granted';
  }

  public stop(): void {
    if (this.listening) {
      window.removeEventListener('keydown', this.onKeyDown);
      window.removeEventListener('keyup', this.onKeyUp);
      this.listening = false;
    }
    this.keys.clear();
  }

  public calibrateZero(): void {
    this.simRollDeg = 0;
    this.simYawDeg = 0;
    this.math.calibrateZero();
  }

  public setCrouchHeld(held: boolean): void {
    this.crouchHeld = held;
  }

  public triggerLunge(): void {
    this.lungePending = true;
  }

  public sample(dt: number): SkaterControlInput {
    const cfg = this.getConfig();
    const nowSec = performance.now() / 1000;

    // A/D or ArrowLeft/ArrowRight -> Roll lean
    let targetRoll = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) {
      targetRoll = -cfg.rollMaxDeg * 0.72;
    } else if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) {
      targetRoll = cfg.rollMaxDeg * 0.72;
    }
    this.simRollDeg = THREE.MathUtils.lerp(this.simRollDeg, targetRoll, Math.min(1, dt * 8));

    // J / L -> Alternating Yaw twist for stride & crossover
    if (this.keys.has('KeyJ')) {
      this.simYawDeg = -(cfg.yawCadenceThresholdDeg * 2.5 + cfg.yawDeadzoneDeg);
    } else if (this.keys.has('KeyL')) {
      this.simYawDeg = cfg.yawCadenceThresholdDeg * 2.5 + cfg.yawDeadzoneDeg;
    } else {
      this.simYawDeg = THREE.MathUtils.lerp(this.simYawDeg, 0, Math.min(1, dt * 14));
    }

    const processed = this.math.processDirectAngles(
      this.simRollDeg,
      this.simYawDeg,
      nowSec,
      dt,
      cfg,
    );

    const isShift = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const lungeTriggered = this.lungePending;
    this.lungePending = false;

    return {
      rollDeg: processed.rollDeg,
      yawDeg: processed.yawDeg,
      rollNormalized: processed.rollNormalized,
      crouchHeld: this.crouchHeld || isShift,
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

  private readonly onKeyDown = (ev: KeyboardEvent): void => {
    this.keys.add(ev.code);
    const cfg = this.getConfig();
    if (ev.code === 'KeyJ' && !ev.repeat) {
      this.simYawDeg = -(cfg.yawCadenceThresholdDeg * 2.5 + cfg.yawDeadzoneDeg);
    } else if (ev.code === 'KeyL' && !ev.repeat) {
      this.simYawDeg = cfg.yawCadenceThresholdDeg * 2.5 + cfg.yawDeadzoneDeg;
    } else if (ev.code === 'Space' && !ev.repeat) {
      this.lungePending = true;
    } else if (ev.code === 'KeyC' && !ev.repeat) {
      this.calibrateZero();
    }
  };

  private readonly onKeyUp = (ev: KeyboardEvent): void => {
    this.keys.delete(ev.code);
  };
}
