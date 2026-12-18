import * as THREE from 'three';
import type { SkaterClipName } from './GlbSkaterLoader';

const _euler = new THREE.Euler();
const _quat = new THREE.Quaternion();

function quatTrack(
  node: string,
  times: number[],
  eulers: [number, number, number][],
): THREE.QuaternionKeyframeTrack {
  const values: number[] = [];
  for (const [x, y, z] of eulers) {
    _euler.set(x, y, z, 'XYZ');
    _quat.setFromEuler(_euler);
    values.push(_quat.x, _quat.y, _quat.z, _quat.w);
  }
  return new THREE.QuaternionKeyframeTrack(`${node}.quaternion`, times, values, THREE.InterpolateLinear);
}

function posTrack(
  node: string,
  times: number[],
  positions: [number, number, number][],
): THREE.VectorKeyframeTrack {
  return new THREE.VectorKeyframeTrack(`${node}.position`, times, positions.flat(), THREE.InterpolateSmooth);
}

export function buildProceduralSkaterClips(): Record<SkaterClipName, THREE.AnimationClip> {
  return {
    ready: buildReadyClip(),
    dash: buildDashClip(),
    stride: buildStrideClip(),
    glide: buildGlideClip(),
    crossover: buildCrossoverClip(),
    cheer: buildCheerClip(),
  };
}

function buildReadyClip(): THREE.AnimationClip {
  const t = [0, 1];
  return new THREE.AnimationClip('ready', 1, [
    posTrack('pelvis', t, [[0, 0.62, 0], [0, 0.62, 0]]),
    quatTrack('torsoPivot', t, [[0.82, 0, 0], [0.82, 0, 0]]),
    quatTrack('leftHip', t, [[-0.98, 0, 0.10], [-0.98, 0, 0.10]]),
    quatTrack('leftKnee', t, [[1.32, 0, 0], [1.32, 0, 0]]),
    quatTrack('leftAnkle', t, [[-0.34, 0, 0], [-0.34, 0, 0]]),
    quatTrack('rightHip', t, [[0.32, 0, -0.26], [0.32, 0, -0.26]]),
    quatTrack('rightKnee', t, [[0.68, 0, 0], [0.68, 0, 0]]),
    quatTrack('rightAnkle', t, [[-0.22, 0, 0], [-0.22, 0, 0]]),
    quatTrack('leftShoulder', t, [[-0.65, 0, 0.22], [-0.65, 0, 0.22]]),
    quatTrack('leftElbow', t, [[-0.95, 0, 0], [-0.95, 0, 0]]),
    quatTrack('rightShoulder', t, [[0.45, 0, -0.22], [0.45, 0, -0.22]]),
    quatTrack('rightElbow', t, [[-0.85, 0, 0], [-0.85, 0, 0]]),
  ]);
}

function buildDashClip(): THREE.AnimationClip {
  const t = [0, 0.18, 0.35, 0.53, 0.70];
  return new THREE.AnimationClip('dash', 0.70, [
    posTrack('pelvis', t, [[0, 0.67, 0], [0.02, 0.67, 0], [0, 0.67, 0], [-0.02, 0.67, 0], [0, 0.67, 0]]),
    quatTrack('torsoPivot', t, [[0.74, -0.08, 0], [0.74, 0.08, 0.04], [0.74, 0.08, 0], [0.74, -0.08, -0.04], [0.74, -0.08, 0]]),
    quatTrack('leftHip', t, [[-0.95, 0, 0.08], [0.40, 0, 0.24], [-0.30, 0, 0.10], [-0.98, 0, 0.08], [-0.95, 0, 0.08]]),
    quatTrack('leftKnee', t, [[1.25, 0, 0], [0.30, 0, 0], [0.95, 0, 0], [1.30, 0, 0], [1.25, 0, 0]]),
    quatTrack('leftAnkle', t, [[-0.25, 0, 0], [-0.22, 0, -0.15], [0.05, 0, 0], [-0.20, 0, 0], [-0.25, 0, 0]]),
    quatTrack('rightHip', t, [[-0.30, 0, -0.10], [-0.98, 0, -0.08], [-0.95, 0, -0.08], [0.40, 0, -0.24], [-0.30, 0, -0.10]]),
    quatTrack('rightKnee', t, [[0.95, 0, 0], [1.30, 0, 0], [1.25, 0, 0], [0.30, 0, 0], [0.95, 0, 0]]),
    quatTrack('rightAnkle', t, [[0.05, 0, 0], [-0.20, 0, 0], [-0.25, 0, 0], [-0.22, 0, 0.15], [0.05, 0, 0]]),
    quatTrack('leftShoulder', t, [[-0.95, 0, 0.22], [0.35, 0, 0.22], [-0.35, 0, 0.22], [-0.95, 0, 0.22], [-0.95, 0, 0.22]]),
    quatTrack('leftElbow', t, [[-1.1, 0, 0], [-1.0, 0, 0], [-1.1, 0, 0], [-1.1, 0, 0], [-1.1, 0, 0]]),
    quatTrack('rightShoulder', t, [[0.35, 0, -0.22], [-0.95, 0, -0.22], [-0.95, 0, -0.22], [0.35, 0, -0.22], [0.35, 0, -0.22]]),
    quatTrack('rightElbow', t, [[-1.0, 0, 0], [-1.1, 0, 0], [-1.1, 0, 0], [-1.0, 0, 0], [-1.0, 0, 0]]),
  ]);
}

function buildStrideClip(): THREE.AnimationClip {
  // Asymmetric Snap & Glide: fast push -> long balanced glide with lateral weight shift
  const t = [0, 0.30, 0.56, 0.80, 1.10, 1.36, 1.60];
  return new THREE.AnimationClip('stride', 1.60, [
    posTrack('pelvis', t, [
      [0.06, 0.72, 0], [0.02, 0.72, 0], [-0.06, 0.72, 0],
      [-0.06, 0.72, 0], [-0.02, 0.72, 0], [0.06, 0.72, 0], [0.06, 0.72, 0],
    ]),
    quatTrack('torsoPivot', t, [
      [0.62, -0.10, -0.04], [0.62, 0.12, 0.05], [0.62, 0.10, 0.04],
      [0.62, 0.10, 0.04], [0.62, -0.12, -0.05], [0.62, -0.10, -0.04], [0.62, -0.10, -0.04],
    ]),
    quatTrack('leftHip', t, [
      [-0.72, 0, 0.05], [0.40, -0.16, 0.40], [-0.94, 0, 0.12],
      [-0.72, 0, 0.05], [-0.72, 0, 0.05], [-0.72, 0, 0.05], [-0.72, 0, 0.05],
    ]),
    quatTrack('leftKnee', t, [
      [1.00, 0, 0], [0.36, 0, 0], [1.44, 0, 0],
      [1.00, 0, 0], [1.00, 0, 0], [1.00, 0, 0], [1.00, 0, 0],
    ]),
    quatTrack('leftAnkle', t, [
      [-0.28, 0, 0], [-0.26, 0, -0.22], [0.10, 0, 0],
      [-0.28, 0, 0], [-0.28, 0, 0], [-0.28, 0, 0], [-0.28, 0, 0],
    ]),
    quatTrack('rightHip', t, [
      [-0.72, 0, -0.05], [-0.72, 0, -0.05], [-0.72, 0, -0.05],
      [-0.72, 0, -0.05], [0.40, 0.16, -0.40], [-0.94, 0, -0.12], [-0.72, 0, -0.05],
    ]),
    quatTrack('rightKnee', t, [
      [1.00, 0, 0], [1.00, 0, 0], [1.00, 0, 0],
      [1.00, 0, 0], [0.36, 0, 0], [1.44, 0, 0], [1.00, 0, 0],
    ]),
    quatTrack('rightAnkle', t, [
      [-0.28, 0, 0], [-0.28, 0, 0], [-0.28, 0, 0],
      [-0.28, 0, 0], [-0.26, 0, 0.22], [0.10, 0, 0], [-0.28, 0, 0],
    ]),
    quatTrack('leftShoulder', t, [[-0.20, 0, 0.18], [0.45, 0, 0.18], [-0.45, 0, 0.18], [0.20, 0, 0.18], [-0.45, 0, 0.18], [-0.20, 0, 0.18], [-0.20, 0, 0.18]]),
    quatTrack('leftElbow', t, [[-0.75, 0, 0], [-0.75, 0, 0], [-0.85, 0, 0], [-0.75, 0, 0], [-0.85, 0, 0], [-0.75, 0, 0], [-0.75, 0, 0]]),
    quatTrack('rightShoulder', t, [[0.45, 0, -0.14], [-0.35, 0, -0.14], [0.45, 0, -0.14], [0.20, 0, -0.14], [0.55, 0, -0.14], [0.45, 0, -0.14], [0.45, 0, -0.14]]),
    quatTrack('rightElbow', t, [[-0.80, 0, 0], [-0.85, 0, 0], [-0.78, 0, 0], [-0.78, 0, 0], [-0.80, 0, 0], [-0.80, 0, 0], [-0.80, 0, 0]]),
  ]);
}

function buildGlideClip(): THREE.AnimationClip {
  // Low-speed long-striding aero skate: long single-leg glide + trailing leg extension
  const t = [0, 0.85, 1.20, 2.05, 2.40];
  return new THREE.AnimationClip('glide', 2.40, [
    posTrack('pelvis', t, [[0.06, 0.69, 0], [0.06, 0.69, 0], [-0.06, 0.69, 0], [-0.06, 0.69, 0], [0.06, 0.69, 0]]),
    quatTrack('torsoPivot', t, [[0.86, -0.08, 0], [0.86, -0.06, 0], [0.86, 0.08, 0], [0.86, 0.06, 0], [0.86, -0.08, 0]]),
    quatTrack('leftHip', t, [[-0.88, 0, 0.04], [-0.88, 0, 0.04], [0.58, -0.10, 0.18], [0.58, -0.10, 0.18], [-0.88, 0, 0.04]]),
    quatTrack('leftKnee', t, [[1.20, 0, 0], [1.20, 0, 0], [0.48, 0, 0], [0.48, 0, 0], [1.20, 0, 0]]),
    quatTrack('leftAnkle', t, [[-0.32, 0, 0], [-0.32, 0, 0], [-0.20, 0, -0.14], [-0.20, 0, -0.14], [-0.32, 0, 0]]),
    quatTrack('rightHip', t, [[0.58, 0.10, -0.18], [0.58, 0.10, -0.18], [-0.88, 0, -0.04], [-0.88, 0, -0.04], [0.58, 0.10, -0.18]]),
    quatTrack('rightKnee', t, [[0.48, 0, 0], [0.48, 0, 0], [1.20, 0, 0], [1.20, 0, 0], [0.48, 0, 0]]),
    quatTrack('rightAnkle', t, [[-0.20, 0, 0.14], [-0.20, 0, 0.14], [-0.32, 0, 0], [-0.32, 0, 0], [-0.20, 0, 0.14]]),
    quatTrack('leftShoulder', t, [[0.60, 0, -0.25], [0.60, 0, -0.25], [0.55, 0, -0.25], [0.55, 0, -0.25], [0.60, 0, -0.25]]),
    quatTrack('leftElbow', t, [[-1.20, 0, 0], [-1.20, 0, 0], [-1.20, 0, 0], [-1.20, 0, 0], [-1.20, 0, 0]]),
    quatTrack('rightShoulder', t, [[0.62, 0, 0.34], [0.62, 0, 0.34], [0.62, 0, 0.34], [0.62, 0, 0.34], [0.62, 0, 0.34]]),
    quatTrack('rightElbow', t, [[-1.25, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0]]),
  ]);
}

function buildCrossoverClip(): THREE.AnimationClip {
  const t = [0, 0.28, 0.52, 0.78, 1.00];
  return new THREE.AnimationClip('crossover', 1.00, [
    posTrack('pelvis', t, [[0, 0.69, 0], [0, 0.69, 0], [0, 0.69, 0], [0, 0.69, 0], [0, 0.69, 0]]),
    quatTrack('torsoPivot', t, [[1.02, 0.12, -0.10], [1.02, 0.16, -0.12], [1.02, 0.12, -0.10], [1.02, 0.08, -0.08], [1.02, 0.12, -0.10]]),
    quatTrack('leftHip', t, [[-0.86, 0.04, 0.12], [-0.30, -0.06, -0.14], [0.10, -0.16, -0.38], [-0.95, 0, -0.08], [-0.86, 0.04, 0.12]]),
    quatTrack('leftKnee', t, [[1.18, 0, 0], [0.90, 0, 0], [0.64, 0, 0], [1.36, 0, 0], [1.18, 0, 0]]),
    quatTrack('leftAnkle', t, [[-0.32, 0, 0], [-0.24, 0, 0.10], [-0.20, 0, 0.18], [0.08, 0, 0], [-0.32, 0, 0]]),
    quatTrack('rightHip', t, [[-0.32, -0.06, -0.10], [-1.22, 0.18, 0.36], [-1.14, 0.22, 0.42], [-0.70, 0.10, 0.16], [-0.32, -0.06, -0.10]]),
    quatTrack('rightKnee', t, [[0.92, 0, 0], [1.38, 0, 0], [1.12, 0, 0], [1.00, 0, 0], [0.92, 0, 0]]),
    quatTrack('rightAnkle', t, [[-0.20, 0, 0], [0.06, 0, -0.16], [-0.28, 0, -0.22], [-0.25, 0, -0.10], [-0.20, 0, 0]]),
    quatTrack('rightShoulder', t, [[0.62, 0, 0.36], [0.64, 0, 0.36], [0.62, 0, 0.36], [0.60, 0, 0.36], [0.62, 0, 0.36]]),
    quatTrack('rightElbow', t, [[-1.25, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0], [-1.25, 0, 0]]),
  ]);
}

function buildCheerClip(): THREE.AnimationClip {
  const t = [0, 0.75, 1.50];
  return new THREE.AnimationClip('cheer', 1.50, [
    posTrack('pelvis', t, [[0, 0.81, 0], [0, 0.81, 0], [0, 0.81, 0]]),
    quatTrack('torsoPivot', t, [[0.08, 0, 0], [0.08, 0, 0], [0.08, 0, 0]]),
    quatTrack('leftHip', t, [[-0.26, 0, 0.10], [-0.26, 0, 0.10], [-0.26, 0, 0.10]]),
    quatTrack('leftKnee', t, [[0.44, 0, 0], [0.44, 0, 0], [0.44, 0, 0]]),
    quatTrack('leftAnkle', t, [[-0.18, 0, 0], [-0.18, 0, 0], [-0.18, 0, 0]]),
    quatTrack('rightHip', t, [[-0.26, 0, -0.10], [-0.26, 0, -0.10], [-0.26, 0, -0.10]]),
    quatTrack('rightKnee', t, [[0.44, 0, 0], [0.44, 0, 0], [0.44, 0, 0]]),
    quatTrack('rightAnkle', t, [[-0.18, 0, 0], [-0.18, 0, 0], [-0.18, 0, 0]]),
    quatTrack('leftShoulder', t, [[-2.55, 0, 0.35], [-2.55, 0, 0.52], [-2.55, 0, 0.35]]),
    quatTrack('leftElbow', t, [[-0.22, 0, 0], [-0.22, 0, 0], [-0.22, 0, 0]]),
    quatTrack('rightShoulder', t, [[-2.55, 0, -0.35], [-2.55, 0, -0.52], [-2.55, 0, -0.35]]),
    quatTrack('rightElbow', t, [[-0.22, 0, 0], [-0.22, 0, 0], [-0.22, 0, 0]]),
  ]);
}
