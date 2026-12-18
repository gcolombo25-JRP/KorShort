import * as THREE from 'three';
import type { TuningConfig } from '../config/tuningConfig';
import type { SkaterControlInput } from '../input/ISkaterInputProvider';
import { TrackModel, type TrackSample } from './TrackModel';

export type RacePhase = 'ready' | 'startDash' | 'racing' | 'finished';

export interface SkaterState {
  s: number;
  lateralOffset: number;
  speedMps: number;
  bankAngleDeg: number;
  lap: number;
  totalDistanceM: number;
  lapTimeSec: number;
  bestLapSec: number | null;
  inSweetSpot: boolean;
  slipWarning: number;
  isCrossover: boolean;
  crouching: boolean;
  lungeActive: boolean;
  activePushFoot: 'left' | 'right';
  pushImpulseAgeSec: number;
  racePhase: RacePhase;
  sample: TrackSample;
}

export class SkaterPhysics {
  private readonly track: TrackModel;

  private s = 0;
  private lateralOffset = 1.2;
  private lateralVel = 0;
  private speedMps = 0;
  private bankAngleDeg = 0;
  private lap = 1;
  private totalDistanceM = 0;
  private lapTimeSec = 0;
  private bestLapSec: number | null = null;
  private lungeTimerSec = 0;
  private crossoverTimerSec = 0;
  private inSweetSpot = false;
  private slipWarning = 0;
  private activePushFoot: 'left' | 'right' = 'right';
  private pushImpulseAgeSec = 1.0;
  private racePhase: RacePhase = 'ready';
  private startDashTimerSec = 0;

  constructor(track: TrackModel) {
    this.track = track;
    this.reset();
  }

  public reset(): void {
    this.s = 0.2;
    this.lateralOffset = 1.2;
    this.lateralVel = 0;
    this.speedMps = 0;
    this.bankAngleDeg = 0;
    this.lap = 1;
    this.totalDistanceM = 0;
    this.lapTimeSec = 0;
    this.bestLapSec = null;
    this.lungeTimerSec = 0;
    this.crossoverTimerSec = 0;
    this.inSweetSpot = false;
    this.slipWarning = 0;
    this.activePushFoot = 'right';
    this.pushImpulseAgeSec = 1.0;
    this.racePhase = 'ready';
    this.startDashTimerSec = 0;
  }

  public update(dt: number, input: SkaterControlInput, cfg: TuningConfig): SkaterState {
    const safeDt = Math.min(dt, 0.05);
    if (this.lungeTimerSec > 0) this.lungeTimerSec = Math.max(0, this.lungeTimerSec - safeDt);
    if (this.crossoverTimerSec > 0) this.crossoverTimerSec = Math.max(0, this.crossoverTimerSec - safeDt);
    this.pushImpulseAgeSec += safeDt;

    const currentSample = this.track.sampleAt(this.s, this.lateralOffset);

    if (this.racePhase === 'ready') {
      const startTrigger =
        input.cadence.pulse > 0 ||
        input.lungeTriggered ||
        Math.abs(input.yawDeg) > cfg.yawDeadzoneDeg + 1.5 ||
        cfg.autoAccelerate;

      if (startTrigger) {
        this.racePhase = 'startDash';
        this.startDashTimerSec = 2.4;
        this.speedMps = 3.4;
        this.pushImpulseAgeSec = 0;
      } else {
        return {
          s: this.s,
          lateralOffset: this.lateralOffset,
          speedMps: 0,
          bankAngleDeg: 0,
          lap: this.lap,
          totalDistanceM: 0,
          lapTimeSec: 0,
          bestLapSec: this.bestLapSec,
          inSweetSpot: false,
          slipWarning: 0,
          isCrossover: false,
          crouching: true,
          lungeActive: false,
          activePushFoot: this.activePushFoot,
          pushImpulseAgeSec: this.pushImpulseAgeSec,
          racePhase: 'ready',
          sample: currentSample,
        };
      }
    }

    this.lapTimeSec += safeDt;
    if (this.racePhase === 'finished') {
      this.speedMps = Math.max(0, this.speedMps - 2.6 * safeDt);
      this.lateralVel *= Math.exp(-5.0 * safeDt);
      this.lateralOffset = THREE.MathUtils.clamp(this.lateralOffset + this.lateralVel * safeDt, -0.35, 6.0);
      const pathFactor = 1 / Math.max(0.4, 1 + currentSample.curvature * this.lateralOffset);
      this.s = this.track.wrapS(this.s + (this.speedMps * pathFactor * safeDt));
      this.bankAngleDeg = THREE.MathUtils.lerp(this.bankAngleDeg, currentSample.isCorner ? -8 : 0, Math.min(1, safeDt * 5));
      return {
        s: this.s,
        lateralOffset: this.lateralOffset,
        speedMps: this.speedMps,
        bankAngleDeg: this.bankAngleDeg,
        lap: this.lap,
        totalDistanceM: this.totalDistanceM,
        lapTimeSec: this.lapTimeSec,
        bestLapSec: this.bestLapSec,
        inSweetSpot: false,
        slipWarning: 0,
        isCrossover: false,
        crouching: false,
        lungeActive: false,
        activePushFoot: this.activePushFoot,
        pushImpulseAgeSec: this.pushImpulseAgeSec,
        racePhase: 'finished',
        sample: this.track.sampleAt(this.s, this.lateralOffset),
      };
    }

    if (this.racePhase === 'startDash') {
      this.startDashTimerSec -= safeDt;
      if (this.startDashTimerSec <= 0 || this.speedMps >= 10.8) {
        this.racePhase = 'racing';
      }
    }

    if (input.lungeTriggered && this.lungeTimerSec <= 0) {
      this.lungeTimerSec = 0.45;
      this.speedMps = Math.min(cfg.maxSpeedMps, this.speedMps + 0.55);
    }

    // 1. Propulsion & Anti-Waggle
    if (input.cadence.isWaggle) {
      this.speedMps = Math.max(2.5, this.speedMps - cfg.waggleDecelMps2 * safeDt);
    } else if (input.cadence.pulse > 0) {
      if (input.yawDeg < -0.5) this.activePushFoot = 'left';
      else if (input.yawDeg > 0.5) this.activePushFoot = 'right';
      else this.activePushFoot = this.activePushFoot === 'left' ? 'right' : 'left';
      this.pushImpulseAgeSec = 0;

      const isLeftLean = input.rollDeg < -cfg.cornerSweetSpotMinDeg * 0.6;
      const startBoost = this.racePhase === 'startDash' ? 1.45 : 1.0;
      if (currentSample.isCorner && isLeftLean) {
        this.speedMps += cfg.crossoverImpulseMps * input.cadence.pulse;
        this.crossoverTimerSec = 0.35;
      } else {
        this.speedMps += cfg.strideImpulseMps * startBoost * input.cadence.pulse;
      }
    }

    if (cfg.autoAccelerate) {
      const targetAuto = cfg.baseCruiseSpeedMps + 2.8;
      if (this.speedMps < targetAuto) {
        this.speedMps = THREE.MathUtils.lerp(this.speedMps, targetAuto, safeDt * 1.4);
      }
    }

    // 2. Ice & Aerodynamic Drag
    const dragMult = input.crouchHeld ? cfg.crouchDragMultiplier : 1.0;
    const dragDecel = cfg.iceDragCoeff * dragMult * this.speedMps * this.speedMps;
    this.speedMps = Math.max(2.0, this.speedMps - dragDecel * safeDt);
    this.speedMps = Math.min(cfg.maxSpeedMps, this.speedMps);

    // 3. Cornering, Centrifugal Force & Sweet-Spot Grip
    const absLeftLean = Math.max(0, -input.rollDeg);
    this.inSweetSpot = false;
    this.slipWarning = 0;

    if (currentSample.isCorner) {
      const centrifugal = this.speedMps * this.speedMps * currentSample.curvature * 0.22;
      let gripFactor = 0.45;

      if (absLeftLean >= cfg.cornerSweetSpotMinDeg && absLeftLean <= cfg.cornerSweetSpotMaxDeg) {
        this.inSweetSpot = true;
        gripFactor = 1.15;
        this.speedMps = Math.min(cfg.maxSpeedMps, this.speedMps + 0.35 * safeDt);
      } else if (absLeftLean > cfg.cornerCriticalSlipDeg) {
        const overRatio = (absLeftLean - cfg.cornerCriticalSlipDeg) / 5.0;
        this.slipWarning = THREE.MathUtils.clamp(overRatio, 0.2, 1.0);
        gripFactor = 0.25; // Blade edge loses bite -> slip out!
      } else if (absLeftLean > cfg.rollDeadzoneDeg) {
        gripFactor = 0.85;
      }

      const leanPull = (input.rollNormalized * 6.5) * gripFactor;
      const netLateralAccel = centrifugal + leanPull;
      this.lateralVel += netLateralAccel * safeDt;
    } else {
      // Straightaway steering
      const steerAccel = input.rollNormalized * 5.2;
      this.lateralVel += steerAccel * safeDt;
    }

    this.lateralVel *= Math.exp(-5.0 * safeDt);
    this.lateralOffset += this.lateralVel * safeDt;

    // 4. Track Bounds (Inner blocks at -0.35m, outer wall at +6.0m)
    if (this.lateralOffset < -0.35) {
      this.lateralOffset = -0.35;
      this.lateralVel = Math.max(0, this.lateralVel * -0.2);
    } else if (this.lateralOffset > 6.0) {
      this.lateralOffset = 6.0;
      this.lateralVel = Math.min(0, this.lateralVel * -0.3);
      this.speedMps *= 0.96; // Outer pad scrub
    }

    // 5. Advance along track & lap counting
    const pathFactor = 1 / Math.max(0.4, 1 + currentSample.curvature * this.lateralOffset);
    const ds = this.speedMps * pathFactor * safeDt;
    const prevS = this.s;
    this.s = this.track.wrapS(this.s + ds);
    this.totalDistanceM += this.speedMps * safeDt;
    if (this.totalDistanceM >= 500 && this.racePhase === 'racing') {
      this.racePhase = 'finished';
    }

    if (this.s < prevS) {
      if (this.bestLapSec === null || this.lapTimeSec < this.bestLapSec) {
        this.bestLapSec = this.lapTimeSec;
      }
      this.lapTimeSec = 0;
      this.lap += 1;
    }

    // Visual bank angle (skater leans into turn + user roll)
    const naturalBank = currentSample.isCorner ? -18 : 0;
    const targetBank = THREE.MathUtils.clamp(
      naturalBank + input.rollNormalized * 28,
      -52,
      30,
    );
    this.bankAngleDeg = THREE.MathUtils.lerp(this.bankAngleDeg, targetBank, Math.min(1, safeDt * 10));

    return {
      s: this.s,
      lateralOffset: this.lateralOffset,
      speedMps: this.speedMps,
      bankAngleDeg: this.bankAngleDeg,
      lap: this.lap,
      totalDistanceM: this.totalDistanceM,
      lapTimeSec: this.lapTimeSec,
      bestLapSec: this.bestLapSec,
      inSweetSpot: this.inSweetSpot,
      slipWarning: this.slipWarning,
      isCrossover: this.crossoverTimerSec > 0,
      crouching: input.crouchHeld,
      lungeActive: this.lungeTimerSec > 0,
      activePushFoot: this.activePushFoot,
      pushImpulseAgeSec: this.pushImpulseAgeSec,
      racePhase: this.racePhase,
      sample: this.track.sampleAt(this.s, this.lateralOffset),
    };
  }
}
