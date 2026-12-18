import * as THREE from 'three';
import type { ArmJoints } from './SkaterRigBuilder';

const UPPER_ARM_LEN = 0.28;
const FOREARM_TO_TIP_LEN = 0.345;
const ICE_TOUCH_Y = 0.02;

const _shoulderWorld = new THREE.Vector3();
const _targetWorld = new THREE.Vector3();
const _targetLocal = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _poleDir = new THREE.Vector3(0.55, 0.30, -0.78).normalize();
const _poleOrtho = new THREE.Vector3();
const _upperDir = new THREE.Vector3();
const _awayFromPole = new THREE.Vector3();
const _localX = new THREE.Vector3();
const _localY = new THREE.Vector3();
const _localZ = new THREE.Vector3();
const _basisMat = new THREE.Matrix4();
const _ikShoulderQuat = new THREE.Quaternion();
const _restShoulderQuat = new THREE.Quaternion();
const _restEuler = new THREE.Euler();
const _rootLeft = new THREE.Vector3();
const _rootFwd = new THREE.Vector3();
const _wristX = new THREE.Vector3();
const _wristY = new THREE.Vector3();
const _wristZ = new THREE.Vector3();
const _wristMat = new THREE.Matrix4();
const _wristWorldQuat = new THREE.Quaternion();
const _elbowWorldQuat = new THREE.Quaternion();
const _identityQuat = new THREE.Quaternion();

/**
 * Analytic 2-bone IK solver for the skater's left arm during cornering.
 * Blends smoothly from the rest pose to an exact world-space ice touch at y = 0.02m.
 */
export function solveLeftArmIceTouchIK(
  root: THREE.Object3D,
  torsoPivot: THREE.Object3D,
  leftArm: ArmJoints,
  blend: number,
  restShoulderX: number,
  restShoulderZ: number,
  restElbowX: number,
): void {
  _restEuler.set(restShoulderX, 0, restShoulderZ, 'XYZ');
  _restShoulderQuat.setFromEuler(_restEuler);

  if (blend <= 0.001) {
    leftArm.shoulder.quaternion.copy(_restShoulderQuat);
    leftArm.elbow.rotation.set(restElbowX, 0, 0);
    leftArm.wrist.rotation.set(0, 0, 0);
    return;
  }

  root.updateMatrixWorld(true);
  leftArm.shoulder.getWorldPosition(_shoulderWorld);

  // Extract skater's horizontal forward (+Z) and left/inside (+X) in world space
  _rootLeft.set(1, 0, 0).transformDirection(root.matrixWorld).setY(0).normalize();
  _rootFwd.set(0, 0, 1).transformDirection(root.matrixWorld).setY(0).normalize();

  // Target point on ice: spread wide inside (+X) and slightly ahead (+Z) for stable corner bracing
  _targetWorld
    .copy(_shoulderWorld)
    .addScaledVector(_rootLeft, 0.28)
    .addScaledVector(_rootFwd, 0.14);
  _targetWorld.y = ICE_TOUCH_Y;

  _targetLocal.copy(_targetWorld);
  torsoPivot.worldToLocal(_targetLocal);

  _toTarget.subVectors(_targetLocal, leftArm.shoulder.position);
  const rawDist = _toTarget.length();
  if (rawDist < 1e-4) return;

  _dir.copy(_toTarget).divideScalar(rawDist);

  const minReach = Math.abs(UPPER_ARM_LEN - FOREARM_TO_TIP_LEN) + 0.02;
  const maxReach = UPPER_ARM_LEN + FOREARM_TO_TIP_LEN - 0.004;
  const d = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

  // Law of cosines for 2-bone IK
  const l1Sq = UPPER_ARM_LEN * UPPER_ARM_LEN;
  const l2Sq = FOREARM_TO_TIP_LEN * FOREARM_TO_TIP_LEN;
  const dSq = d * d;

  const cosAlpha = THREE.MathUtils.clamp((l1Sq + dSq - l2Sq) / (2 * UPPER_ARM_LEN * d), -1, 1);
  const alpha = Math.acos(cosAlpha);

  const cosBeta = THREE.MathUtils.clamp((l1Sq + l2Sq - dSq) / (2 * UPPER_ARM_LEN * FOREARM_TO_TIP_LEN), -1, 1);
  const beta = Math.acos(cosBeta);

  // Orthogonalize pole vector (elbow points backward -Z, slightly left/up) against target dir
  _poleOrtho.copy(_poleDir).addScaledVector(_dir, -_poleDir.dot(_dir));
  if (_poleOrtho.lengthSq() < 1e-6) {
    _poleOrtho.set(0, 0, -1);
  } else {
    _poleOrtho.normalize();
  }

  // Upper arm direction in torsoPivot space
  _upperDir
    .copy(_dir)
    .multiplyScalar(Math.cos(alpha))
    .addScaledVector(_poleOrtho, Math.sin(alpha))
    .normalize();

  // Direction perpendicular to upperArm pointing toward target (shoulder +Z axis)
  _awayFromPole
    .copy(_dir)
    .multiplyScalar(Math.sin(alpha))
    .addScaledVector(_poleOrtho, -Math.cos(alpha))
    .normalize();

  _localY.copy(_upperDir).negate();
  _localZ.copy(_awayFromPole);
  _localX.crossVectors(_localY, _localZ).normalize();
  _localZ.crossVectors(_localX, _localY).normalize();

  _basisMat.makeBasis(_localX, _localY, _localZ);
  _ikShoulderQuat.setFromRotationMatrix(_basisMat);

  const ikElbowX = -(Math.PI - beta);

  leftArm.shoulder.quaternion.copy(_restShoulderQuat).slerp(_ikShoulderQuat, blend);
  leftArm.elbow.rotation.set(THREE.MathUtils.lerp(restElbowX, ikElbowX, blend), 0, 0);

  // Align wrist in world space so all 5 splayed fingertips sit horizontally on y = 0.02m
  leftArm.elbow.updateMatrixWorld(true);
  leftArm.elbow.getWorldQuaternion(_elbowWorldQuat);

  _wristY.set(0, 0.96, 0).addScaledVector(_rootFwd, -0.28).normalize();
  _wristX.copy(_rootLeft).setY(0).normalize();
  _wristZ.crossVectors(_wristX, _wristY).normalize();
  _wristX.crossVectors(_wristY, _wristZ).normalize();
  _wristMat.makeBasis(_wristX, _wristY, _wristZ);
  _wristWorldQuat.setFromRotationMatrix(_wristMat);

  _elbowWorldQuat.invert().multiply(_wristWorldQuat);
  leftArm.wrist.quaternion.copy(_identityQuat).slerp(_elbowWorldQuat, blend);
}
