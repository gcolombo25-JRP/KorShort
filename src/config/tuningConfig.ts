export type SensitivityPresetId = 'handheld' | 'tvRemote';

export interface TuningConfig {
  presetId: SensitivityPresetId;
  // Sensor & Deadzone
  rollDeadzoneDeg: number;
  rollMaxDeg: number;
  yawDeadzoneDeg: number;
  yawCadenceThresholdDeg: number;
  lowPassAlpha: number;
  // Anti-waggle Cadence Window
  minCadenceIntervalSec: number;
  maxCadenceIntervalSec: number;
  waggleDecelMps2: number;
  // Cornering & Slip Physics
  cornerSweetSpotMinDeg: number;
  cornerSweetSpotMaxDeg: number;
  cornerCriticalSlipDeg: number;
  // Speed & Propulsion
  baseCruiseSpeedMps: number;
  maxSpeedMps: number;
  strideImpulseMps: number;
  crossoverImpulseMps: number;
  iceDragCoeff: number;
  crouchDragMultiplier: number;
  // Accessibility
  autoAccelerate: boolean;
}

export const PRESET_HANDHELD: TuningConfig = {
  presetId: 'handheld',
  rollDeadzoneDeg: 1.5,
  rollMaxDeg: 16,
  yawDeadzoneDeg: 2.0,
  yawCadenceThresholdDeg: 6.0,
  lowPassAlpha: 0.28,
  minCadenceIntervalSec: 0.20,
  maxCadenceIntervalSec: 0.90,
  waggleDecelMps2: 2.4,
  cornerSweetSpotMinDeg: 6.0,
  cornerSweetSpotMaxDeg: 13.5,
  cornerCriticalSlipDeg: 15.0,
  baseCruiseSpeedMps: 7.5,
  maxSpeedMps: 14.5, // ~52.2 km/h
  strideImpulseMps: 1.15,
  crossoverImpulseMps: 1.45,
  iceDragCoeff: 0.012,
  crouchDragMultiplier: 0.78,
  autoAccelerate: false,
};

export const PRESET_TV_REMOTE: TuningConfig = {
  presetId: 'tvRemote',
  rollDeadzoneDeg: 3.0,
  rollMaxDeg: 35,
  yawDeadzoneDeg: 3.5,
  yawCadenceThresholdDeg: 12.0,
  lowPassAlpha: 0.25,
  minCadenceIntervalSec: 0.22,
  maxCadenceIntervalSec: 0.95,
  waggleDecelMps2: 2.4,
  cornerSweetSpotMinDeg: 15.0,
  cornerSweetSpotMaxDeg: 29.0,
  cornerCriticalSlipDeg: 33.0,
  baseCruiseSpeedMps: 7.5,
  maxSpeedMps: 14.5,
  strideImpulseMps: 1.15,
  crossoverImpulseMps: 1.45,
  iceDragCoeff: 0.012,
  crouchDragMultiplier: 0.78,
  autoAccelerate: false,
};

export function clonePreset(id: SensitivityPresetId): TuningConfig {
  return id === 'tvRemote' ? { ...PRESET_TV_REMOTE } : { ...PRESET_HANDHELD };
}
