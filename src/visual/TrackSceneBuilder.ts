import * as THREE from 'three';
import { TrackModel } from '../physics/TrackModel';

export function buildTrackScene(scene: THREE.Scene, track: TrackModel): void {
  scene.background = new THREE.Color('#0a1526');
  scene.fog = new THREE.Fog('#0a1526', 45, 115);

  const hemi = new THREE.HemisphereLight('#d9eeff', '#1b2c44', 1.1);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight('#ffffff', 1.35);
  dir.position.set(18, 32, 14);
  dir.castShadow = true;
  dir.shadow.mapSize.set(1024, 1024);
  dir.shadow.camera.near = 5;
  dir.shadow.camera.far = 90;
  dir.shadow.camera.left = -32;
  dir.shadow.camera.right = 32;
  dir.shadow.camera.top = 36;
  dir.shadow.camera.bottom = -36;
  scene.add(dir);

  // Ice sheet
  const iceGeo = new THREE.PlaneGeometry(42, 68);
  const iceMat = new THREE.MeshStandardMaterial({
    color: '#d8eef9',
    roughness: 0.18,
    metalness: 0.08,
  });
  const ice = new THREE.Mesh(iceGeo, iceMat);
  ice.rotation.x = -Math.PI / 2;
  ice.receiveShadow = true;
  scene.add(ice);

  // Subtle ice grid for speed sensation
  const grid = new THREE.GridHelper(64, 32, '#8fb8d6', '#b8d7eb');
  grid.position.y = 0.005;
  scene.add(grid);

  // 111.12m centerline & outer track boundary lines
  addTrackLine(scene, track, 0, '#2563eb', 0.015);
  addTrackLine(scene, track, 6.0, '#dc2626', 0.015);

  // Corner rubber track blocks (7 per corner)
  const blockGeo = new THREE.CylinderGeometry(0.14, 0.18, 0.16, 12);
  const blockMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 });
  const L = track.straightLength;
  const C = track.curveArcLength;
  for (let corner = 0; corner < 2; corner++) {
    const startS = corner === 0 ? L : 2 * L + C;
    for (let i = 0; i <= 6; i++) {
      const s = startS + (C * i) / 6;
      const sample = track.sampleAt(s, -0.35);
      const block = new THREE.Mesh(blockGeo, blockMat);
      block.position.copy(sample.position).setY(0.08);
      block.castShadow = true;
      scene.add(block);
    }
  }

  // Finish line at s = 0
  const finishSample = track.sampleAt(0, 2.8);
  const finishGeo = new THREE.PlaneGeometry(6.2, 0.45);
  const finishMat = new THREE.MeshBasicMaterial({ color: '#e11d48' });
  const finishMesh = new THREE.Mesh(finishGeo, finishMat);
  finishMesh.position.copy(finishSample.position).setY(0.02);
  finishMesh.rotation.x = -Math.PI / 2;
  scene.add(finishMesh);

  // Outer safety pads (stylized rink walls)
  const padMat = new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.5 });
  const padSegments = 64;
  for (let i = 0; i < padSegments; i++) {
    const s0 = (track.totalLength * i) / padSegments;
    const s1 = (track.totalLength * (i + 1)) / padSegments;
    const p0 = track.sampleAt(s0, 6.45).position;
    const p1 = track.sampleAt(s1, 6.45).position;
    const segLen = p0.distanceTo(p1) + 0.08;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.95, segLen), padMat);
    wall.position.copy(p0).lerp(p1, 0.5).setY(0.475);
    wall.lookAt(p1.x, 0.475, p1.z);
    scene.add(wall);
  }
}

function addTrackLine(
  scene: THREE.Scene,
  track: TrackModel,
  lateralOffset: number,
  color: string,
  y: number,
): void {
  const pts: THREE.Vector3[] = [];
  const steps = 120;
  for (let i = 0; i <= steps; i++) {
    const s = (track.totalLength * i) / steps;
    pts.push(track.sampleAt(s, lateralOffset).position.setY(y));
  }
  const geo = new THREE.BufferGeometry().setFromPoints(pts);
  const mat = new THREE.LineBasicMaterial({ color });
  scene.add(new THREE.Line(geo, mat));
}
