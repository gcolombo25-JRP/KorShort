import type { TuningConfig } from '../config/tuningConfig';
import { SensorMathProcessor } from '../math/SensorMathProcessor';
import type {
  GyroPermissionState,
  ISkaterInputProvider,
  SkaterControlInput,
} from './ISkaterInputProvider';

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export class LocalGyroInputProvider implements ISkaterInputProvider {
  public readonly name = 'LocalGyro';
  private readonly math = new SensorMathProcessor();
  private readonly getConfig: () => TuningConfig;

  private permissionState: GyroPermissionState = 'unknown';
  private hasSignal = false;
  private latestAlpha = 0;
  private latestBeta = 0;
  private latestGamma = 0;
  private crouchHeld = false;
  private lungePending = false;
  private listening = false;

  constructor(getConfig: () => TuningConfig) {
    this.getConfig = getConfig;
  }

  public async start(): Promise<GyroPermissionState> {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      this.permissionState = 'unsupported';
      return this.permissionState;
    }

    const DOE = window.DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };

    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        this.permissionState = res === 'granted' ? 'granted' : 'denied';
      } catch {
        this.permissionState = 'denied';
      }
    } else {
      this.permissionState = 'granted';
    }

    if (this.permissionState === 'granted' && !this.listening) {
      window.addEventListener('deviceorientation', this.onOrientation, true);
      this.listening = true;
    }
    return this.permissionState;
  }

  public stop(): void {
    if (this.listening) {
      window.removeEventListener('deviceorientation', this.onOrientation, true);
      this.listening = false;
    }
  }

  public calibrateZero(): void {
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
    const screenAngle =
      typeof window.screen?.orientation?.angle === 'number'
        ? window.screen.orientation.angle
        : 0;

    let processed = {
      rollDeg: 0,
      yawDeg: 0,
      rollNormalized: 0,
      pulse: 0,
      quality: 0,
      isWaggle: false,
      lastIntervalSec: 0,
    };

    if (this.hasSignal) {
      const q = SensorMathProcessor.deviceEulerToQuaternion(
        this.latestAlpha,
        this.latestBeta,
        this.latestGamma,
        screenAngle,
      );
      processed = this.math.processQuaternion(q, nowSec, dt, cfg);
    }

    const lungeTriggered = this.lungePending;
    this.lungePending = false;

    return {
      rollDeg: processed.rollDeg,
      yawDeg: processed.yawDeg,
      rollNormalized: processed.rollNormalized,
      crouchHeld: this.crouchHeld,
      lungeTriggered,
      cadence: {
        pulse: processed.pulse,
        quality: processed.quality,
        isWaggle: processed.isWaggle,
        lastIntervalSec: processed.lastIntervalSec,
      },
      hasGyroSignal: this.hasSignal,
      permissionState: this.permissionState,
    };
  }

  private readonly onOrientation = (ev: DeviceOrientationEventWithPermission): void => {
    if (ev.alpha === null || ev.beta === null || ev.gamma === null) return;
    this.latestAlpha = ev.alpha;
    this.latestBeta = ev.beta;
    this.latestGamma = ev.gamma;
    this.hasSignal = true;
  };
}
