import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';

/**
 * Strict Horizon-Lock 3rd-person low-angle camera.
 * Never rolls with the skater; shifts slightly toward the outcourse (right)
 * on corner entry so the skater's bank angle remains clearly readable.
 */
export class CameraRigController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private outcourseOffset = 0;
  private initialized = false;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.camera.up.set(0, 1, 0);
  }

  public update(dt: number, state: SkaterState): void {
    const { position, tangent, outwardNormal, isCorner } = state.sample;

    const targetOutOffset = isCorner ? 1.15 : 0.0;
    this.outcourseOffset = THREE.MathUtils.lerp(
      this.outcourseOffset,
      targetOutOffset,
      Math.min(1, dt * 3.5),
    );

    const desiredPos = position
      .clone()
      .addScaledVector(tangent, -4.4)
      .addScaledVector(outwardNormal, this.outcourseOffset);
    desiredPos.y = 1.65;

    const desiredLook = position
      .clone()
      .addScaledVector(tangent, 6.5)
      .addScaledVector(outwardNormal, this.outcourseOffset * 0.25);
    desiredLook.y = 0.85;

    if (!this.initialized) {
      this.currentPos.copy(desiredPos);
      this.currentLook.copy(desiredLook);
      this.initialized = true;
    } else {
      const followRate = Math.min(1, dt * 9.0);
      this.currentPos.lerp(desiredPos, followRate);
      this.currentLook.lerp(desiredLook, followRate);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.up.set(0, 1, 0); // Strict Horizon Lock
    this.camera.lookAt(this.currentLook);
  }
}
