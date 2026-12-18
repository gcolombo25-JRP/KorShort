import * as THREE from 'three';

export interface LegPose {
  hipX: number;
  hipY: number;
  hipZ: number;
  kneeX: number;
  ankleX: number;
  ankleZ: number;
}

export function computeStraightLegPose(
  phase: number,
  sideSign: -1 | 1,
  crouching: boolean,
  aeroBlend = 0,
): LegPose {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const push = THREE.MathUtils.clamp(s, 0, 1);
  const lift = Math.max(0, c);
  const glideFlex = crouching ? -0.90 : -0.74;
  const glideKnee = crouching ? 1.22 : 1.02;

  // Standard sprint stride
  const stdHipX = THREE.MathUtils.lerp(glideFlex, 0.40, push) - 0.24 * lift;
  const stdHipZ = sideSign * THREE.MathUtils.lerp(0.05, 0.38, push) * (1 - 0.65 * lift);
  const stdHipY = -sideSign * THREE.MathUtils.lerp(0, 0.16, push);
  const stdKneeX = THREE.MathUtils.lerp(glideKnee, 0.38, push) + 0.44 * lift;
  const stdAnkleX = -(stdHipX + stdKneeX) * 0.48 + 0.24 * lift;
  const stdAnkleZ = -sideSign * push * 0.20;

  if (aeroBlend <= 0.01) {
    return { hipX: stdHipX, hipY: stdHipY, hipZ: stdHipZ, kneeX: stdKneeX, ankleX: stdAnkleX, ankleZ: stdAnkleZ };
  }

  // Long-stride aero skate: deep front glide + long trailing leg extension in the air
  const aeroExtend = THREE.MathUtils.smoothstep((s + 0.2) * 0.85, 0, 1);
  const aeroHipX = THREE.MathUtils.lerp(-0.92, 0.60, aeroExtend) - 0.18 * lift;
  const aeroHipZ = sideSign * THREE.MathUtils.lerp(0.04, 0.20, aeroExtend);
  const aeroHipY = -sideSign * 0.10 * aeroExtend;
  const aeroKneeX = THREE.MathUtils.lerp(1.24, 0.46, aeroExtend) + 0.34 * lift;
  const aeroAnkleX = THREE.MathUtils.lerp(-0.32, -0.18, aeroExtend) + 0.18 * lift;
  const aeroAnkleZ = -sideSign * aeroExtend * 0.14;

  return {
    hipX: THREE.MathUtils.lerp(stdHipX, aeroHipX, aeroBlend),
    hipY: THREE.MathUtils.lerp(stdHipY, aeroHipY, aeroBlend),
    hipZ: THREE.MathUtils.lerp(stdHipZ, aeroHipZ, aeroBlend),
    kneeX: THREE.MathUtils.lerp(stdKneeX, aeroKneeX, aeroBlend),
    ankleX: THREE.MathUtils.lerp(stdAnkleX, aeroAnkleX, aeroBlend),
    ankleZ: THREE.MathUtils.lerp(stdAnkleZ, aeroAnkleZ, aeroBlend),
  };
}

export function computeCornerRightLeg(phase: number, intensity: number): LegPose {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const cross = (s + 1) * 0.5;
  const rightLift = Math.max(0, c);

  const hipX = THREE.MathUtils.lerp(-0.24, -1.16 * intensity, cross) - 0.22 * rightLift;
  const hipZ = THREE.MathUtils.lerp(-0.12, 0.42 * intensity, cross);
  const hipY = THREE.MathUtils.lerp(-0.08, 0.22 * intensity, cross);
  const kneeX = THREE.MathUtils.lerp(0.86, 1.14, cross) + 0.40 * rightLift;
  const ankleX = -(hipX + kneeX) * 0.42 + 0.24 * rightLift;
  const ankleZ = -0.22 * cross;

  return { hipX, hipY, hipZ, kneeX, ankleX, ankleZ };
}

export function computeCornerLeftLeg(phase: number, intensity: number): LegPose {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const cross = (s + 1) * 0.5;
  const leftRecover = Math.max(0, -c);

  const hipX = THREE.MathUtils.lerp(-0.92, 0.10 * intensity, cross) - 0.18 * leftRecover;
  const hipZ = THREE.MathUtils.lerp(0.14, -0.38 * intensity, cross);
  const hipY = THREE.MathUtils.lerp(0.05, -0.16 * intensity, cross);
  const kneeX = THREE.MathUtils.lerp(1.22, 0.64, cross) + 0.36 * leftRecover;
  const ankleX = -(hipX + kneeX) * 0.42 + 0.22 * leftRecover;
  const ankleZ = 0.18 * cross;

  return { hipX, hipY, hipZ, kneeX, ankleX, ankleZ };
}
