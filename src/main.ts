import * as THREE from 'three';
import './style.css';
import { clonePreset, type SensitivityPresetId, type TuningConfig } from './config/tuningConfig';
import type { ISkaterInputProvider } from './input/ISkaterInputProvider';
import { DemoInputProvider } from './input/DemoInputProvider';
import { KeyboardInputProvider } from './input/KeyboardInputProvider';
import { LocalGyroInputProvider } from './input/LocalGyroInputProvider';
import { VirtualPhoneInputProvider } from './input/VirtualPhoneInputProvider';
import { SkaterPhysics, type SkaterState } from './physics/SkaterPhysics';
import { TrackModel } from './physics/TrackModel';
import { CameraRigController } from './camera/CameraRigController';
import { DebugHud } from './ui/DebugHud';
import { VirtualPhonePanel } from './ui/VirtualPhonePanel';
import { IceEffectsController } from './visual/IceEffectsController';
import { SkaterVisualController } from './visual/SkaterVisualController';
import { buildTrackScene } from './visual/TrackSceneBuilder';
import { SoundManager } from './audio/SoundManager';

const rawAppEl = document.getElementById('app');
if (!rawAppEl) throw new Error('Missing #app container');
const appEl: HTMLElement = rawAppEl;

let landscapeLocked = false;

async function lockLandscapeMode(): Promise<void> {
  landscapeLocked = true;
  applyViewportSize();
  try {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen may be blocked on iOS Safari; CSS fallback handles it
  }
  try {
    const orientation = screen.orientation as ScreenOrientation & {
      lock?: (orientation: string) => Promise<void>;
    };
    if (orientation && typeof orientation.lock === 'function') {
      await orientation.lock('landscape');
    }
  } catch {
    // OS orientation lock not supported on this browser; CSS fallback keeps layout wide
  }
}

function isSoftwareRotated(): boolean {
  return landscapeLocked && window.innerHeight > window.innerWidth;
}

function applyViewportSize(): void {
  const rotated = isSoftwareRotated();
  appEl.classList.toggle('force-landscape', rotated);
  const w = rotated ? window.innerHeight : window.innerWidth;
  const h = rotated ? window.innerWidth : window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}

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
const iceEffects = new IceEffectsController(scene);
const cameraRig = new CameraRigController(camera);
const sound = new SoundManager();

const unlockAudio = (): void => sound.unlock();
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

let latestState: SkaterState | null = null;
const keyboardInput = new KeyboardInputProvider(() => config);
const gyroInput = new LocalGyroInputProvider(() => config);
const virtualPhoneInput = new VirtualPhoneInputProvider(() => config);
const demoInput = new DemoInputProvider(
  () => config,
  () => ({
    isCorner: latestState?.sample.isCorner ?? false,
    lateralOffset: latestState?.lateralOffset ?? 1.0,
    speedMps: latestState?.speedMps ?? 6.0,
  }),
);
let activeInput: ISkaterInputProvider = keyboardInput;
void keyboardInput.start();

const hud = new DebugHud(appEl, config, {
  onCalibrate: () => activeInput.calibrateZero(),
  onRequestGyro: async () => {
    await lockLandscapeMode();
    const state = await gyroInput.start();
    if (state === 'granted') {
      activeInput = gyroInput;
      gyroInput.calibrateZero();
      hud.syncDemoButton(false);
      hud.syncPresetLabel(presetId, activeInput.name);
    }
  },
  onLockLandscape: () => {
    void lockLandscapeMode();
  },
  onToggleCamera: () => {
    const mode = cameraRig.toggleViewMode();
    hud.syncCameraLabel(mode);
  },
  onToggleDemo: () => {
    if (activeInput === demoInput) {
      activeInput = keyboardInput;
      hud.syncDemoButton(false);
    } else {
      activeInput = demoInput;
      void demoInput.start();
      hud.syncDemoButton(true);
    }
    hud.syncPresetLabel(presetId, activeInput.name);
  },
  onToggleVirtualPhone: () => {
    const visible = vphonePanel.toggleVisible();
    hud.syncVirtualPhoneButton(visible);
    if (visible && activeInput !== demoInput) {
      activeInput = virtualPhoneInput;
      hud.syncPresetLabel(presetId, activeInput.name);
    }
  },
  onTogglePreset: () => {
    presetId = presetId === 'handheld' ? 'tvRemote' : 'handheld';
    config = clonePreset(presetId);
    hud.syncPresetLabel(presetId, activeInput.name);
  },
  onToggleInputSource: async () => {
    if (activeInput === demoInput) {
      hud.syncDemoButton(false);
    }
    if (activeInput === keyboardInput) {
      const state = await gyroInput.start();
      if (state === 'granted') activeInput = gyroInput;
      else activeInput = virtualPhoneInput;
    } else {
      activeInput = keyboardInput;
    }
    hud.syncPresetLabel(presetId, activeInput.name);
  },
  onToggleSound: () => {
    sound.unlock();
    return sound.toggleMute();
  },
  onResetRace: () => {
    physics.reset();
    iceEffects.reset();
  },
  onCrouchChange: (held) => activeInput.setCrouchHeld(held),
  onLungeTap: () => activeInput.triggerLunge(),
  onTuningChange: (patch) => {
    config = { ...config, ...patch };
  },
});

const vphonePanel = new VirtualPhonePanel(appEl, virtualPhoneInput, () => {
  if (activeInput !== virtualPhoneInput) {
    activeInput = virtualPhoneInput;
    hud.syncDemoButton(false);
    hud.syncPresetLabel(presetId, activeInput.name);
  }
});

hud.syncPresetLabel(presetId, activeInput.name);

window.addEventListener('resize', applyViewportSize);
window.addEventListener('orientationchange', applyViewportSize);

let lastTime = performance.now();
function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  const input = activeInput.sample(dt);
  const state = physics.update(dt, input, config);
  latestState = state;
  skaterVisual.update(dt, state);
  const bladePositions = skaterVisual.getBladeWorldPositions();
  iceEffects.update(dt, state, bladePositions);
  sound.update(state, bladePositions);
  cameraRig.update(dt, state);
  hud.update(state, input);
  if (activeInput === demoInput) {
    vphonePanel.updateVisual(demoInput.getVisualAngles());
  } else {
    vphonePanel.updateVisual(virtualPhoneInput.getVisualAngles());
  }

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
