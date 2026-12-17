export type GyroPermissionState = 'unknown' | 'granted' | 'denied' | 'unsupported';

export interface CadenceEvent {
  /** 0..1 strength of a valid stride/crossover pulse this frame */
  pulse: number;
  /** 0..1 rhythm quality */
  quality: number;
  /** True when user is shaking too fast (anti-waggle triggered) */
  isWaggle: boolean;
  /** Last valid half-stroke interval in seconds */
  lastIntervalSec: number;
}

export interface SkaterControlInput {
  /** Roll angle in degrees: negative = leaning left (inside corner), positive = leaning right */
  rollDeg: number;
  /** Yaw twist angle in degrees around gravity axis */
  yawDeg: number;
  /** Normalized steering/lean (-1..1) after deadzone */
  rollNormalized: number;
  /** Left thumb hold: aerodynamic crouch */
  crouchHeld: boolean;
  /** Right thumb tap: finish lunge */
  lungeTriggered: boolean;
  /** Cadence / anti-waggle evaluation */
  cadence: CadenceEvent;
  /** Whether real gyro sensor data is actively arriving */
  hasGyroSignal: boolean;
  permissionState: GyroPermissionState;
}

export interface ISkaterInputProvider {
  readonly name: string;
  start(): Promise<GyroPermissionState>;
  stop(): void;
  calibrateZero(): void;
  setCrouchHeld(held: boolean): void;
  triggerLunge(): void;
  sample(dt: number): SkaterControlInput;
}
