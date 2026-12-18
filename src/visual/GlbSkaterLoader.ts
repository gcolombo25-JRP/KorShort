import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { ArmJoints } from './SkaterRigBuilder';

export type SkaterClipName = 'ready' | 'dash' | 'stride' | 'glide' | 'crossover' | 'cheer';

export interface LoadedGlbSkater {
  root: THREE.Group;
  clips: Partial<Record<SkaterClipName, THREE.AnimationClip>>;
  hips: THREE.Object3D;
  torsoPivot: THREE.Object3D;
  leftArm: ArmJoints | null;
  leftBladeMarker: THREE.Object3D;
  rightBladeMarker: THREE.Object3D;
  fingerTipMarker: THREE.Object3D;
}

const CLIP_ALIASES: Record<SkaterClipName, string[]> = {
  ready: ['ready', 'idle', 'stance'],
  dash: ['dash', 'start', 'sprint'],
  stride: ['stride', 'skate', 'run', 'straight'],
  glide: ['glide', 'aero', 'coast'],
  crossover: ['crossover', 'corner', 'turn'],
  cheer: ['cheer', 'victory', 'celebrate', 'finish'],
};

/**
 * Attempts to load a Blender/Mixamo skeletal skater from /models/skater.glb.
 * Returns null gracefully when no external GLB asset is staged yet.
 */
export async function tryLoadGlbSkater(url = '/models/skater.glb'): Promise<LoadedGlbSkater | null> {
  try {
    const probe = await fetch(url, { method: 'HEAD' });
    if (!probe.ok) return null;
  } catch {
    return null;
  }

  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(url);
    const root = gltf.scene;
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
      }
    });

    const clips: Partial<Record<SkaterClipName, THREE.AnimationClip>> = {};
    for (const clip of gltf.animations) {
      const lower = clip.name.toLowerCase();
      for (const [key, aliases] of Object.entries(CLIP_ALIASES) as [SkaterClipName, string[]][]) {
        if (aliases.some((a) => lower.includes(a)) && !clips[key]) {
          clips[key] = clip;
        }
      }
    }

    const findBone = (names: string[]): THREE.Object3D | undefined => {
      for (const n of names) {
        const hit = root.getObjectByName(n) ?? root.getObjectByName(`mixamorig${n}`);
        if (hit) return hit;
      }
      return undefined;
    };

    const hips = findBone(['Hips', 'pelvis']) ?? root;
    const torsoPivot = findBone(['Spine', 'Spine1', 'Hips']) ?? root;
    const leftFoot = findBone(['LeftFoot', 'LeftToeBase', 'leftAnkle']) ?? root;
    const rightFoot = findBone(['RightFoot', 'RightToeBase', 'rightAnkle']) ?? root;
    const lShoulder = findBone(['LeftArm', 'leftShoulder']);
    const lElbow = findBone(['LeftForeArm', 'leftElbow']);
    const lWrist = findBone(['LeftHand', 'leftWrist']);

    const leftBladeMarker = new THREE.Object3D();
    leftBladeMarker.position.set(0, -0.09, 0.04);
    leftFoot.add(leftBladeMarker);

    const rightBladeMarker = new THREE.Object3D();
    rightBladeMarker.position.set(0, -0.09, 0.04);
    rightFoot.add(rightBladeMarker);

    const fingerTipMarker = new THREE.Object3D();
    fingerTipMarker.position.set(0, -0.065, 0.025);
    (lWrist ?? root).add(fingerTipMarker);

    const leftArm: ArmJoints | null =
      lShoulder && lElbow && lWrist
        ? {
            shoulder: lShoulder as THREE.Group,
            elbow: lElbow as THREE.Group,
            wrist: lWrist as THREE.Group,
            fingerTipMarker,
          }
        : null;

    return {
      root,
      clips,
      hips,
      torsoPivot,
      leftArm,
      leftBladeMarker,
      rightBladeMarker,
      fingerTipMarker,
    };
  } catch {
    return null;
  }
}
