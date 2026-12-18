import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';

export type CameraViewMode = 'chase' | 'bladeFocus';

/**
 * Strict Horizon-Lock 3rd-person low-angle camera.
 * Never rolls with the skater; shifts toward the outcourse (right)
 * on corner entry so the skater's bank angle and blade work remain clearly readable.
 */
export class CameraRigController {
  private readonly camera: THREE.PerspectiveCamera;
  private readonly currentPos = new THREE.Vector3();
  private readonly currentLook = new THREE.Vector3();
  private outcourseOffset = 0;
  private initialized = false;
  private viewMode: CameraViewMode = 'chase';

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
    this.camera.up.set(0, 1, 0);
  }

  public toggleViewMode(): CameraViewMode {
    this.viewMode = this.viewMode === 'chase' ? 'bladeFocus' : 'chase';
    return this.viewMode;
  }

  public update(dt: number, state: SkaterState): void {
    const { position, tangent, outwardNormal, isCorner } = state.sample;

    const isBlade = this.viewMode === 'bladeFocus';
    const targetOutOffset = isBlade ? (isCorner ? 1.85 : 1.35) : isCorner ? 1.15 : 0.0;
    this.outcourseOffset = THREE.MathUtils.lerp(
      this.outcourseOffset,
      targetOutOffset,
      Math.min(1, dt * 3.5),
    );

    const followDist = isBlade ? -3.1 : -4.4;
    const camHeight = isBlade ? 1.12 : 1.65;
    const lookY = isBlade ? 0.42 : 0.85;

    const desiredPos = position
      .clone()
      .addScaledVector(tangent, followDist)
      .addScaledVector(outwardNormal, this.outcourseOffset);
    desiredPos.y = camHeight;

    const desiredLook = position
      .clone()
      .addScaledVector(tangent, isBlade ? 3.0 : 6.5)
      .addScaledVector(outwardNormal, this.outcourseOffset * 0.2);
    desiredLook.y = lookY;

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
