import * as THREE from 'three';
import type { SkaterState } from '../physics/SkaterPhysics';
import type { BladeWorldPositions } from './SkaterVisualController';

const TRAIL_POINTS = 70;
const MAX_PARTICLES = 150;

interface IceParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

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

  private readonly particles: IceParticle[] = [];
  private readonly particlePositions = new Float32Array(MAX_PARTICLES * 3);
  private readonly particleGeo = new THREE.BufferGeometry();
  private readonly particleMat: THREE.PointsMaterial;
  private particleCursor = 0;

  constructor(scene: THREE.Scene) {
    this.leftGeo.setAttribute('position', new THREE.BufferAttribute(this.leftTrailBuf, 3));
    this.rightGeo.setAttribute('position', new THREE.BufferAttribute(this.rightTrailBuf, 3));
    this.fingerGeo.setAttribute('position', new THREE.BufferAttribute(this.fingerTrailBuf, 3));

    const leftLine = new THREE.Line(
      this.leftGeo,
      new THREE.LineBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.78 }),
    );
    const rightLine = new THREE.Line(
      this.rightGeo,
      new THREE.LineBasicMaterial({ color: '#f8fafc', transparent: true, opacity: 0.85 }),
    );
    const fingerLine = new THREE.Line(
      this.fingerGeo,
      new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.65 }),
    );
    leftLine.frustumCulled = false;
    rightLine.frustumCulled = false;
    fingerLine.frustumCulled = false;
    scene.add(leftLine, rightLine, fingerLine);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1 });
      this.particlePositions[i * 3 + 1] = -10;
    }
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    this.particleMat = new THREE.PointsMaterial({
      color: '#e0f2fe',
      size: 0.12,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const points = new THREE.Points(this.particleGeo, this.particleMat);
    points.frustumCulled = false;
    scene.add(points);
  }

  public reset(): void {
    this.trailCount = 0;
    this.fingerCount = 0;
    this.lastSampleDist = 0;
    this.leftGeo.setDrawRange(0, 0);
    this.rightGeo.setDrawRange(0, 0);
    this.fingerGeo.setDrawRange(0, 0);
  }

  public update(dt: number, state: SkaterState, blades: BladeWorldPositions): void {
    this.updateTrails(state, blades);
    this.emitSpray(state, blades);
    this.updateParticles(dt, state.slipWarning > 0.1);
  }

  private updateTrails(state: SkaterState, blades: BladeWorldPositions): void {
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
    this.leftTrailBuf[idx + 1] = 0.018;
    this.leftTrailBuf[idx + 2] = blades.left.z;

    this.rightTrailBuf[idx] = blades.right.x;
    this.rightTrailBuf[idx + 1] = 0.018;
    this.rightTrailBuf[idx + 2] = blades.right.z;

    this.leftGeo.setDrawRange(0, this.trailCount);
    this.rightGeo.setDrawRange(0, this.trailCount);
    (this.leftGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.rightGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;

    if (blades.fingerTouching) {
      if (this.fingerCount < TRAIL_POINTS) {
        this.fingerCount += 1;
      } else {
        this.fingerTrailBuf.copyWithin(0, 3);
      }
      const fIdx = (this.fingerCount - 1) * 3;
      this.fingerTrailBuf[fIdx] = blades.leftFinger.x;
      this.fingerTrailBuf[fIdx + 1] = 0.016;
      this.fingerTrailBuf[fIdx + 2] = blades.leftFinger.z;
      this.fingerGeo.setDrawRange(0, this.fingerCount);
      (this.fingerGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else if (this.fingerCount > 0) {
      this.fingerCount = 0;
      this.fingerGeo.setDrawRange(0, 0);
    }
  }

  private emitSpray(state: SkaterState, blades: BladeWorldPositions): void {
    const burst = state.pushImpulseAgeSec < 0.2 ? 3 : 1;
    const { tangent, outwardNormal } = state.sample;

    if (blades.leftPushing || state.slipWarning > 0.1) {
      for (let i = 0; i < burst; i++) {
        this.spawnParticle(blades.left, tangent, outwardNormal, -1, state.speedMps);
      }
    }
    if (blades.rightPushing || state.isCrossover) {
      for (let i = 0; i < burst; i++) {
        this.spawnParticle(blades.right, tangent, outwardNormal, 1, state.speedMps);
      }
    }
    if (blades.fingerTouching) {
      this.spawnParticle(blades.leftFinger, tangent, outwardNormal, -0.4, state.speedMps * 0.45);
    }
  }

  private spawnParticle(
    origin: THREE.Vector3,
    tangent: THREE.Vector3,
    outward: THREE.Vector3,
    sideSign: number,
    speedMps: number,
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;

    const spread = (Math.random() - 0.5) * 1.6;
    const kick = 1.2 + speedMps * 0.15;
    p.x = origin.x + (Math.random() - 0.5) * 0.08;
    p.y = 0.04;
    p.z = origin.z + (Math.random() - 0.5) * 0.08;
    p.vx = -tangent.x * kick + outward.x * sideSign * 1.1 + spread;
    p.vy = 0.8 + Math.random() * 1.4;
    p.vz = -tangent.z * kick + outward.z * sideSign * 1.1 + spread;
    p.maxLife = 0.25 + Math.random() * 0.22;
    p.life = p.maxLife;
  }

  private updateParticles(dt: number, isSlip: boolean): void {
    this.particleMat.color.set(isSlip ? '#fb923c' : '#e0f2fe');
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (p.life <= 0) {
        this.particlePositions[i * 3 + 1] = -10;
        continue;
      }
      p.life -= dt;
      p.vy -= 6.5 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;
      this.particlePositions[i * 3] = p.x;
      this.particlePositions[i * 3 + 1] = p.y;
      this.particlePositions[i * 3 + 2] = p.z;
    }
    (this.particleGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }
}
