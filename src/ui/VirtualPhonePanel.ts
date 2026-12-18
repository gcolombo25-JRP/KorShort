import type { VirtualPhoneInputProvider, VirtualShakeMode } from '../input/VirtualPhoneInputProvider';

export class VirtualPhonePanel {
  public readonly root: HTMLElement;
  private readonly provider: VirtualPhoneInputProvider;
  private readonly onActivateMouseMode: () => void;

  private readonly phoneBody: HTMLElement;
  private readonly tiltPad: HTMLElement;
  private readonly tiltDot: HTMLElement;
  private readonly yawRange: HTMLInputElement;
  private readonly autoReturnChk: HTMLInputElement;
  private readonly rhythmBtn: HTMLButtonElement;
  private readonly waggleBtn: HTMLButtonElement;
  private readonly readoutEl: HTMLElement;

  private draggingTilt = false;

  constructor(
    container: HTMLElement,
    provider: VirtualPhoneInputProvider,
    onActivateMouseMode: () => void,
  ) {
    this.provider = provider;
    this.onActivateMouseMode = onActivateMouseMode;

    this.root = document.createElement('div');
    this.root.className = 'vphone-panel hidden';
    this.root.innerHTML = `
      <div class="vp-head">
        <strong>가상 폰 센서 컨트롤 (마우스)</strong>
        <button id="vp-zero" class="btn-mini">수평 초기화</button>
      </div>
      <div class="vp-preview-stage">
        <div id="vp-phone" class="vp-phone">
          <div class="vp-screen">
            <span>KOR SHORT</span>
            <small id="vp-readout">R 0.0° · P 0.0° · Y 0.0°</small>
          </div>
        </div>
      </div>
      <div class="vp-pad-wrap">
        <div class="vp-lbl">좌/우 기울임(Roll) · 앞/뒤 기울임(Pitch) 드래그</div>
        <div id="vp-tilt-pad" class="vp-tilt-pad">
          <div class="vp-cross-h"></div>
          <div class="vp-cross-v"></div>
          <div id="vp-tilt-dot" class="vp-tilt-dot"></div>
        </div>
        <label class="vp-chk"><input id="vp-autoret" type="checkbox" /> 놓으면 수평 복귀</label>
      </div>
      <div class="vp-yaw-wrap">
        <div class="vp-lbl">앞/뒤 교차 비틀기 (Yaw 좌우 드래그)</div>
        <input id="vp-yaw-range" type="range" min="-25" max="25" step="0.5" value="0" />
      </div>
      <div class="vp-actions">
        <button id="vp-rhythm" class="btn-mini">리듬 흔들기</button>
        <button id="vp-waggle" class="btn-mini warn">고속 떨기(Waggle)</button>
      </div>
    `;
    container.appendChild(this.root);

    this.phoneBody = this.q('#vp-phone');
    this.tiltPad = this.q('#vp-tilt-pad');
    this.tiltDot = this.q('#vp-tilt-dot');
    this.yawRange = this.q<HTMLInputElement>('#vp-yaw-range');
    this.autoReturnChk = this.q<HTMLInputElement>('#vp-autoret');
    this.rhythmBtn = this.q('#vp-rhythm');
    this.waggleBtn = this.q('#vp-waggle');
    this.readoutEl = this.q('#vp-readout');

    this.bindEvents();
  }

  public setVisible(visible: boolean): void {
    this.root.classList.toggle('hidden', !visible);
  }

  public toggleVisible(): boolean {
    const next = this.root.classList.contains('hidden');
    this.setVisible(next);
    return next;
  }

  public updateVisual(angles: { rollDeg: number; pitchDeg: number; yawDeg: number }): void {
    this.phoneBody.style.transform = `perspective(280px) rotateX(${(-angles.pitchDeg).toFixed(1)}deg) rotateY(${angles.yawDeg.toFixed(1)}deg) rotateZ(${angles.rollDeg.toFixed(1)}deg)`;
    this.readoutEl.textContent = `R ${angles.rollDeg.toFixed(1)}° · P ${angles.pitchDeg.toFixed(1)}° · Y ${angles.yawDeg.toFixed(1)}°`;

    const dotX = 50 + (Math.max(-25, Math.min(25, angles.rollDeg)) / 25) * 44;
    const dotY = 50 + (Math.max(-25, Math.min(25, angles.pitchDeg)) / 25) * 44;
    this.tiltDot.style.left = `${dotX}%`;
    this.tiltDot.style.top = `${dotY}%`;
  }

  private bindEvents(): void {
    this.tiltPad.addEventListener('pointerdown', (e) => {
      this.onActivateMouseMode();
      this.draggingTilt = true;
      this.tiltPad.setPointerCapture(e.pointerId);
      this.updateTiltFromPointer(e);
    });
    this.tiltPad.addEventListener('pointermove', (e) => {
      if (this.draggingTilt) this.updateTiltFromPointer(e);
    });
    const endDrag = () => {
      if (!this.draggingTilt) return;
      this.draggingTilt = false;
      if (this.autoReturnChk.checked) {
        this.provider.setManualAngles(0, 0);
      }
    };
    this.tiltPad.addEventListener('pointerup', endDrag);
    this.tiltPad.addEventListener('pointercancel', endDrag);

    this.yawRange.addEventListener('input', () => {
      this.onActivateMouseMode();
      this.setShake('none');
      this.provider.setYawDeg(parseFloat(this.yawRange.value));
    });
    this.yawRange.addEventListener('pointerup', () => {
      if (this.autoReturnChk.checked) {
        this.yawRange.value = '0';
        this.provider.setYawDeg(0);
      }
    });

    this.rhythmBtn.addEventListener('click', () => {
      this.onActivateMouseMode();
      const next: VirtualShakeMode = this.provider.getShakeMode() === 'rhythm' ? 'none' : 'rhythm';
      this.setShake(next);
    });

    this.waggleBtn.addEventListener('click', () => {
      this.onActivateMouseMode();
      const next: VirtualShakeMode = this.provider.getShakeMode() === 'waggle' ? 'none' : 'waggle';
      this.setShake(next);
    });

    this.q('#vp-zero').addEventListener('click', () => {
      this.onActivateMouseMode();
      this.yawRange.value = '0';
      this.setShake('none');
      this.provider.calibrateZero();
    });
  }

  private setShake(mode: VirtualShakeMode): void {
    this.provider.setShakeMode(mode);
    this.rhythmBtn.classList.toggle('active', mode === 'rhythm');
    this.waggleBtn.classList.toggle('active', mode === 'waggle');
  }

  private updateTiltFromPointer(e: PointerEvent): void {
    const rect = this.tiltPad.getBoundingClientRect();
    const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1));
    const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1));
    this.provider.setManualAngles(nx * 20, ny * 22);
  }

  private q<T extends HTMLElement = HTMLElement>(sel: string): T {
    const el = this.root.querySelector(sel);
    if (!el) throw new Error(`Missing VirtualPhone element: ${sel}`);
    return el as T;
  }
}
