import type { SensitivityPresetId, TuningConfig } from '../config/tuningConfig';
import type { SkaterControlInput } from '../input/ISkaterInputProvider';
import type { SkaterState } from '../physics/SkaterPhysics';

export interface HudCallbacks {
  onCalibrate: () => void;
  onRequestGyro: () => void;
  onLockLandscape: () => void;
  onToggleCamera: () => void;
  onToggleDemo: () => void;
  onToggleVirtualPhone: () => void;
  onTogglePreset: () => void;
  onToggleInputSource: () => void;
  onToggleSound: () => boolean;
  onResetRace: () => void;
  onCrouchChange: (held: boolean) => void;
  onLungeTap: () => void;
  onTuningChange: (patch: Partial<TuningConfig>) => void;
}

export class DebugHud {
  private readonly root: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly lapEl: HTMLElement;
  private readonly timeEl: HTMLElement;
  private readonly modeBtn: HTMLButtonElement;
  private readonly presetBtn: HTMLButtonElement;
  private readonly camBtn: HTMLButtonElement;
  private readonly demoBtn: HTMLButtonElement;
  private readonly vphoneBtn: HTMLButtonElement;
  private readonly gyroBtn: HTMLButtonElement;
  private readonly soundBtn: HTMLButtonElement;
  private readonly rollValEl: HTMLElement;
  private readonly yawValEl: HTMLElement;
  private readonly rollBarEl: HTMLElement;
  private readonly cadenceBarEl: HTMLElement;
  private readonly statusTagEl: HTMLElement;
  private readonly tuningPanel: HTMLElement;

  constructor(container: HTMLElement, cfg: TuningConfig, cb: HudCallbacks) {
    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = `
      <div class="hud-top">
        <div class="hud-stat"><span class="lbl">SPEED</span><strong id="hud-speed">0.0 km/h</strong></div>
        <div class="hud-stat"><span class="lbl">LAP</span><strong id="hud-lap">1</strong></div>
        <div class="hud-stat"><span class="lbl">TIME</span><strong id="hud-time">0.00s</strong></div>
        <div class="hud-actions">
          <button id="btn-demo" class="btn">데모: OFF</button>
          <button id="btn-vphone" class="btn">가상폰</button>
          <button id="btn-gyro" class="btn accent">자이로 켜기</button>
          <button id="btn-landscape" class="btn">가로 고정</button>
          <button id="btn-cam" class="btn">시점: 추적</button>
          <button id="btn-cal" class="btn">영점 보정</button>
          <button id="btn-preset" class="btn">휴대 5-15°</button>
          <button id="btn-mode" class="btn">KEY</button>
          <button id="btn-sound" class="btn">소리: ON</button>
          <button id="btn-tune" class="btn">튜닝</button>
          <button id="btn-reset" class="btn">리셋</button>
        </div>
      </div>

      <div id="tuning-panel" class="tuning-panel hidden">
        <label>최대 기울기 각도 (<span id="val-rollmax">${cfg.rollMaxDeg}</span>°)
          <input id="sl-rollmax" type="range" min="8" max="40" step="1" value="${cfg.rollMaxDeg}" />
        </label>
        <label>데드존 (<span id="val-deadzone">${cfg.rollDeadzoneDeg}</span>°)
          <input id="sl-deadzone" type="range" min="0.5" max="6" step="0.5" value="${cfg.rollDeadzoneDeg}" />
        </label>
        <label>케이던스 Yaw 임계 (<span id="val-yawth">${cfg.yawCadenceThresholdDeg}</span>°)
          <input id="sl-yawth" type="range" min="3" max="20" step="1" value="${cfg.yawCadenceThresholdDeg}" />
        </label>
        <label>Waggle 차단 간격 (<span id="val-mincad">${cfg.minCadenceIntervalSec}</span>s)
          <input id="sl-mincad" type="range" min="0.10" max="0.40" step="0.02" value="${cfg.minCadenceIntervalSec}" />
        </label>
        <label class="chk-row">
          <input id="chk-auto" type="checkbox" ${cfg.autoAccelerate ? 'checked' : ''} />
          기울임 단독 모드 (자동 가속)
        </label>
      </div>

      <div class="hud-touch-zones">
        <button id="touch-crouch" class="touch-pad left">자세 낮추기<br/><small>(Shift / 홀드)</small></button>
        <button id="touch-lunge" class="touch-pad right">날 들이밀기<br/><small>(Space / 탭)</small></button>
      </div>

      <div class="hud-bottom">
        <div class="gauge-row">
          <span>ROLL <strong id="hud-roll">0.0°</strong></span>
          <div class="bar-track"><div id="bar-roll" class="bar-fill center"></div></div>
          <span id="hud-status" class="status-tag">READY</span>
        </div>
        <div class="gauge-row">
          <span>YAW <strong id="hud-yaw">0.0°</strong></span>
          <div class="bar-track"><div id="bar-cadence" class="bar-fill"></div></div>
          <span class="hint">A/D 기울기 · J/L 교차가속</span>
        </div>
      </div>
    `;
    container.appendChild(this.root);

    this.speedEl = this.q('#hud-speed');
    this.lapEl = this.q('#hud-lap');
    this.timeEl = this.q('#hud-time');
    this.modeBtn = this.q('#btn-mode');
    this.presetBtn = this.q('#btn-preset');
    this.camBtn = this.q('#btn-cam');
    this.demoBtn = this.q('#btn-demo');
    this.vphoneBtn = this.q('#btn-vphone');
    this.gyroBtn = this.q('#btn-gyro');
    this.soundBtn = this.q('#btn-sound');
    this.rollValEl = this.q('#hud-roll');
    this.yawValEl = this.q('#hud-yaw');
    this.rollBarEl = this.q('#bar-roll');
    this.cadenceBarEl = this.q('#bar-cadence');
    this.statusTagEl = this.q('#hud-status');
    this.tuningPanel = this.q('#tuning-panel');

    this.q('#btn-cal').addEventListener('click', cb.onCalibrate);
    this.gyroBtn.addEventListener('click', cb.onRequestGyro);
    this.q('#btn-landscape').addEventListener('click', cb.onLockLandscape);
    this.camBtn.addEventListener('click', cb.onToggleCamera);
    this.demoBtn.addEventListener('click', cb.onToggleDemo);
    this.vphoneBtn.addEventListener('click', cb.onToggleVirtualPhone);
    this.presetBtn.addEventListener('click', cb.onTogglePreset);
    this.modeBtn.addEventListener('click', cb.onToggleInputSource);
    this.soundBtn.addEventListener('click', () => {
      const muted = cb.onToggleSound();
      this.soundBtn.textContent = muted ? '소리: OFF' : '소리: ON';
      this.soundBtn.classList.toggle('active', !muted);
    });
    this.q('#btn-reset').addEventListener('click', cb.onResetRace);
    this.q('#btn-tune').addEventListener('click', () => {
      this.tuningPanel.classList.toggle('hidden');
    });

    const crouchBtn = this.q('#touch-crouch');
    crouchBtn.addEventListener('pointerdown', () => cb.onCrouchChange(true));
    crouchBtn.addEventListener('pointerup', () => cb.onCrouchChange(false));
    crouchBtn.addEventListener('pointerleave', () => cb.onCrouchChange(false));
    this.q('#touch-lunge').addEventListener('pointerdown', cb.onLungeTap);

    this.bindSlider('#sl-rollmax', '#val-rollmax', (v) => cb.onTuningChange({ rollMaxDeg: v }));
    this.bindSlider('#sl-deadzone', '#val-deadzone', (v) => cb.onTuningChange({ rollDeadzoneDeg: v }));
    this.bindSlider('#sl-yawth', '#val-yawth', (v) => cb.onTuningChange({ yawCadenceThresholdDeg: v }));
    this.bindSlider('#sl-mincad', '#val-mincad', (v) => cb.onTuningChange({ minCadenceIntervalSec: v }));
    this.q<HTMLInputElement>('#chk-auto').addEventListener('change', (e) => {
      cb.onTuningChange({ autoAccelerate: (e.target as HTMLInputElement).checked });
    });
  }

  public syncPresetLabel(presetId: SensitivityPresetId, inputName: string): void {
    this.presetBtn.textContent = presetId === 'handheld' ? '휴대 5-15°' : 'TV 15-35°';
    const modeLabel =
      inputName === 'LocalGyro'
        ? 'GYRO'
        : inputName === 'VirtualPhone'
          ? 'MOUSE'
          : inputName === 'DemoMode'
            ? 'DEMO'
            : 'KEY';
    this.modeBtn.textContent = modeLabel;
  }

  public syncDemoButton(active: boolean): void {
    this.demoBtn.textContent = active ? '데모: ON' : '데모: OFF';
    this.demoBtn.classList.toggle('active', active);
  }

  public syncVirtualPhoneButton(visible: boolean): void {
    this.vphoneBtn.classList.toggle('active', visible);
  }

  public syncCameraLabel(mode: 'chase' | 'bladeFocus'): void {
    this.camBtn.textContent = mode === 'bladeFocus' ? '시점: 발동작' : '시점: 추적';
  }

  public update(state: SkaterState, input: SkaterControlInput): void {
    const kmh = state.speedMps * 3.6;
    this.speedEl.textContent = `${kmh.toFixed(1)} km/h`;
    const best = state.bestLapSec !== null ? ` (Best ${state.bestLapSec.toFixed(2)}s)` : '';
    this.lapEl.textContent = `${state.lap}${best}`;
    this.timeEl.textContent = `${state.lapTimeSec.toFixed(2)}s`;

    this.rollValEl.textContent = `${input.rollDeg.toFixed(1)}°`;
    this.yawValEl.textContent = `${input.yawDeg.toFixed(1)}°`;

    const rollPct = Math.max(-50, Math.min(50, input.rollNormalized * 50));
    this.rollBarEl.style.left = `${50 + Math.min(0, rollPct)}%`;
    this.rollBarEl.style.width = `${Math.max(4, Math.abs(rollPct))}%`;

    const cadPct = Math.round(input.cadence.quality * 100);
    this.cadenceBarEl.style.width = `${cadPct}%`;
    this.cadenceBarEl.style.background = input.cadence.isWaggle ? '#ef4444' : '#22c55e';

    if (state.racePhase === 'ready') {
      this.statusTagEl.textContent = 'START READY';
      this.statusTagEl.className = 'status-tag gold';
    } else if (state.racePhase === 'finished') {
      this.statusTagEl.textContent = '500m FINISH!';
      this.statusTagEl.className = 'status-tag good';
    } else if (state.racePhase === 'startDash') {
      this.statusTagEl.textContent = 'START DASH!';
      this.statusTagEl.className = 'status-tag gold';
    } else if (input.cadence.isWaggle) {
      this.statusTagEl.textContent = 'WAGGLE!';
      this.statusTagEl.className = 'status-tag warn';
    } else if (state.slipWarning > 0.1) {
      this.statusTagEl.textContent = 'SLIP OUT!';
      this.statusTagEl.className = 'status-tag warn';
    } else if (state.isCrossover) {
      this.statusTagEl.textContent = 'CROSSOVER!';
      this.statusTagEl.className = 'status-tag gold';
    } else if (state.inSweetSpot) {
      this.statusTagEl.textContent = 'SWEET SPOT';
      this.statusTagEl.className = 'status-tag good';
    } else {
      this.statusTagEl.textContent = state.sample.isCorner ? 'CORNER' : 'STRAIGHT';
      this.statusTagEl.className = 'status-tag';
    }

    if (input.hasGyroSignal) {
      this.gyroBtn.textContent = '자이로 활성';
      this.gyroBtn.classList.remove('accent');
    }
  }

  private bindSlider(slSel: string, valSel: string, onChange: (val: number) => void): void {
    const sl = this.q<HTMLInputElement>(slSel);
    const val = this.q(valSel);
    sl.addEventListener('input', () => {
      const num = parseFloat(sl.value);
      val.textContent = String(num);
      onChange(num);
    });
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T {
    const el = this.root.querySelector(sel);
    if (!el) throw new Error(`Missing HUD element: ${sel}`);
    return el as T;
  }
}
