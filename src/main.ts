import * as THREE from 'three';
import './style.css';
import { clonePreset, type SensitivityPresetId, type TuningConfig } from './config/tuningConfig';
import type { ISkaterInputProvider } from './input/ISkaterInputProvider';
import { KeyboardInputProvider } from './input/KeyboardInputProvider';
import { LocalGyroInputProvider } from './input/LocalGyroInputProvider';
import { SkaterPhysics } from './physics/SkaterPhysics';
import { TrackModel } from './physics/TrackModel';
import { CameraRigController } from './camera/CameraRigController';
import { DebugHud } from './ui/DebugHud';
import { SkaterVisualController } from './visual/SkaterVisualController';
import { buildTrackScene } from './visual/TrackSceneBuilder';

const appEl = document.getElementById('app');
if (!appEl) throw new Error('Missing #app container');

let presetId: SensitivityPresetId = 'handheld';
let config: TuningConfig = clonePreset(presetId);

const track = new TrackModel();
const physics = new SkaterPhysics(track);

const scene = new THREE.Scene();
buildTrackScene(scene, track);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 200);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
appEl.appendChild(renderer.domElement);

const skaterVisual = new SkaterVisualController();
scene.add(skaterVisual.root);
const cameraRig = new CameraRigController(camera);

const keyboardInput = new KeyboardInputProvider(() => config);
const gyroInput = new LocalGyroInputProvider(() => config);
let activeInput: ISkaterInputProvider = keyboardInput;
void keyboardInput.start();

const hud = new DebugHud(appEl, config, {
  onCalibrate: () => activeInput.calibrateZero(),
  onRequestGyro: async () => {
    const state = await gyroInput.start();
    if (state === 'granted') {
      activeInput = gyroInput;
      gyroInput.calibrateZero();
      hud.syncPresetLabel(presetId, activeInput.name);
    }
  },
  onTogglePreset: () => {
    presetId = presetId === 'handheld' ? 'tvRemote' : 'handheld';
    config = clonePreset(presetId);
    hud.syncPresetLabel(presetId, activeInput.name);
  },
  onToggleInputSource: async () => {
    if (activeInput === keyboardInput) {
      const state = await gyroInput.start();
      if (state === 'granted') activeInput = gyroInput;
    } else {
      activeInput = keyboardInput;
    }
    hud.syncPresetLabel(presetId, activeInput.name);
  },
  onResetRace: () => physics.reset(),
  onCrouchChange: (held) => activeInput.setCrouchHeld(held),
  onLungeTap: () => activeInput.triggerLunge(),
  onTuningChange: (patch) => {
    config = { ...config, ...patch };
  },
});

hud.syncPresetLabel(presetId, activeInput.name);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const input = activeInput.sample(dt);
  const state = physics.update(dt, input, config);
  skaterVisual.update(dt, state);
  cameraRig.update(dt, state);
  hud.update(state, input);

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
