import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';
import type { BladeWorldPositions } from './SkaterVisualController';

const TRAIL_POINTS = 70;

export class IceEffectsController {
  private readonly leftTrailBuf = new Float32Array(TRAIL_POINTS * 3);
  private readonly rightTrailBuf = new Float32Array(TRAIL_POINTS * 3);
  private readonly fingerTrailBuf = new Float32Array(TRAIL_POINTS * 3);
  private readonly leftGeo = new THREE.BufferGeometry();
  private readonly rightGeo = new THREE.BufferGeometry();
  private readonly fingerGeo = new THREE.BufferGeometry();
  private trailCount = 0;
  private fingerCount = 0;
  private lastSampleDist = 0;

  constructor(scene: THREE.Scene) {
    this.leftGeo.setAttribute('position', new THREE.BufferAttribute(this.leftTrailBuf, 3));
    this.rightGeo.setAttribute('position', new THREE.BufferAttribute(this.rightTrailBuf, 3));
    this.fingerGeo.setAttribute('position', new THREE.BufferAttribute(this.fingerTrailBuf, 3));

    const leftLine = new THREE.Line(
      this.leftGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.65 }),
    );
    const rightLine = new THREE.Line(
      this.rightGeo,
      new THREE.LineBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.72 }),
    );
    const fingerLine = new THREE.Line(
      this.fingerGeo,
      new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.55 }),
    );
    leftLine.frustumCulled = false;
    rightLine.frustumCulled = false;
    fingerLine.frustumCulled = false;
    scene.add(leftLine, rightLine, fingerLine);
  }

  public reset(): void {
    this.trailCount = 0;
    this.fingerCount = 0;
    this.lastSampleDist = 0;
    this.leftGeo.setDrawRange(0, 0);
    this.rightGeo.setDrawRange(0, 0);
    this.fingerGeo.setDrawRange(0, 0);
  }

  public update(_dt: number, state: SkaterState, blades: BladeWorldPositions): void {
    if (state.totalDistanceM - this.lastSampleDist < 0.16) return;
    this.lastSampleDist = state.totalDistanceM;

    if (this.trailCount < TRAIL_POINTS) {
      this.trailCount += 1;
    } else {
      this.leftTrailBuf.copyWithin(0, 3);
      this.rightTrailBuf.copyWithin(0, 3);
    }

    const idx = (this.trailCount - 1) * 3;
    this.leftTrailBuf[idx] = blades.left.x;
    this.leftTrailBuf[idx + 1] = 0.015;
    this.leftTrailBuf[idx + 2] = blades.left.z;

    this.rightTrailBuf[idx] = blades.right.x;
    this.rightTrailBuf[idx + 1] = 0.015;
    this.rightTrailBuf[idx + 2] = blades.right.z;

    this.leftGeo.attributes.position.needsUpdate = true;
    this.rightGeo.attributes.position.needsUpdate = true;
    this.leftGeo.setDrawRange(0, this.trailCount);
    this.rightGeo.setDrawRange(0, this.trailCount);

    if (blades.fingerTouching) {
      if (this.fingerCount < TRAIL_POINTS) {
        this.fingerCount += 1;
      } else {
        this.fingerTrailBuf.copyWithin(0, 3);
      }
      const fIdx = (this.fingerCount - 1) * 3;
      this.fingerTrailBuf[fIdx] = blades.leftFinger.x;
      this.fingerTrailBuf[fIdx + 1] = 0.015;
      this.fingerTrailBuf[fIdx + 2] = blades.leftFinger.z;
      this.fingerGeo.attributes.position.needsUpdate = true;
      this.fingerGeo.setDrawRange(0, this.fingerCount);
    }
  }
}
