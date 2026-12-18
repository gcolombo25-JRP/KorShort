import * as THREE from 'three';

export interface TrackSample {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  inwardNormal: THREE.Vector3;
  outwardNormal: THREE.Vector3;
  curvature: number;
  isCorner: boolean;
  cornerProgress: number;
  s: number;
}

/**
 * Standard 111.12m ISU Short-Track Oval:
 * Two 28.85m straights + two 180-degree curves of radius ~8.502m.
 * Racing direction is strictly counter-clockwise (left turns in Three.js Y-up).
 */
export class TrackModel {
  public readonly straightLength = 28.85;
  public readonly totalLength = 111.12;
  public readonly curveRadius = (111.12 - 2 * 28.85) / (2 * Math.PI); // ~8.502m
  public readonly curveArcLength = Math.PI * this.curveRadius;
  public readonly trackWidth = 6.5;

  public wrapS(s: number): number {
    const m = s % this.totalLength;
    return m < 0 ? m + this.totalLength : m;
  }

  public sampleAt(rawS: number, lateralOffset = 0): TrackSample {
    const s = this.wrapS(rawS);
    const halfStraight = this.straightLength * 0.5;
    const R = this.curveRadius;
    const L = this.straightLength;
    const C = this.curveArcLength;

    const centerPos = new THREE.Vector3();
    const tangent = new THREE.Vector3();
    const inward = new THREE.Vector3();
    let curvature = 0;
    let isCorner = false;
    let cornerProgress = 0;

    if (s < L) {
      // Straight 1 (Home straight, moving -Z so left turn is -X)
      const z = halfStraight - s;
      centerPos.set(R, 0, z);
      tangent.set(0, 0, -1);
      inward.set(-1, 0, 0);
    } else if (s < L + C) {
      // Corner 1 (Top curve, turning left counter-clockwise)
      cornerProgress = (s - L) / C;
      const theta = cornerProgress * Math.PI;
      centerPos.set(R * Math.cos(theta), 0, -halfStraight - R * Math.sin(theta));
      tangent.set(-Math.sin(theta), 0, -Math.cos(theta)).normalize();
      inward.set(-Math.cos(theta), 0, Math.sin(theta)).normalize();
      curvature = 1 / R;
      isCorner = true;
    } else if (s < 2 * L + C) {
      // Straight 2 (Back straight, moving +Z so left turn is +X)
      const z = -halfStraight + (s - (L + C));
      centerPos.set(-R, 0, z);
      tangent.set(0, 0, 1);
      inward.set(1, 0, 0);
    } else {
      // Corner 2 (Bottom curve, turning left counter-clockwise)
      cornerProgress = (s - (2 * L + C)) / C;
      const theta = Math.PI + cornerProgress * Math.PI;
      centerPos.set(R * Math.cos(theta), 0, halfStraight - R * Math.sin(theta));
      tangent.set(-Math.sin(theta), 0, -Math.cos(theta)).normalize();
      inward.set(-Math.cos(theta), 0, Math.sin(theta)).normalize();
      curvature = 1 / R;
      isCorner = true;
    }

    const outward = inward.clone().negate();
    const position = centerPos.clone().addScaledVector(outward, lateralOffset);

    return {
      position,
      tangent,
      inwardNormal: inward,
      outwardNormal: outward,
      curvature,
      isCorner,
      cornerProgress,
      s,
    };
  }
}
