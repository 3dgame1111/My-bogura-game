export class BoguraAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(m ? 0 : this.engineGain.gain.value, this.ctx.currentTime, 0.05);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx && typeof window !== 'undefined') {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        this.ctx = new AC();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private tone(freq: number, endFreq: number, dur: number, vol: number, type: OscillatorType = 'triangle'): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playChop(): void {
    const pitchVar = 0.92 + Math.random() * 0.16;
    this.tone(175 * pitchVar, 62, 0.12, 0.22, 'sawtooth');
    this.tone(320 * pitchVar, 110, 0.06, 0.12, 'triangle');
  }

  public playTreeFall(): void {
    this.tone(110, 38, 0.55, 0.24, 'sawtooth');
    setTimeout(() => this.tone(85, 32, 0.35, 0.18, 'triangle'), 220);
  }

  public playPlant(): void {
    this.tone(280, 420, 0.11, 0.12, 'sine');
  }

  public playWater(): void {
    this.tone(520, 340, 0.18, 0.1, 'sine');
    setTimeout(() => this.tone(620, 400, 0.16, 0.08, 'sine'), 80);
  }

  public playHarvest(): void {
    this.tone(523, 659, 0.1, 0.13, 'triangle');
    setTimeout(() => this.tone(659, 880, 0.16, 0.14, 'triangle'), 80);
  }

  public playCash(): void {
    this.tone(880, 1175, 0.11, 0.14, 'sine');
    setTimeout(() => this.tone(1319, 1568, 0.22, 0.16, 'triangle'), 85);
  }

  public playMissionComplete(): void {
    const notes = [523, 659, 784, 1046];
    notes.forEach((n, i) => {
      setTimeout(() => this.tone(n, n * 1.02, 0.2, 0.14, 'triangle'), i * 95);
    });
  }

  public playEnterVehicle(): void {
    this.tone(150, 220, 0.12, 0.12, 'square');
  }

  public playHorn(heavy = false): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (heavy) {
      // Classic Bangladeshi truck/bus dual air horn
      this.tone(220, 215, 0.38, 0.14, 'sawtooth');
      this.tone(277, 272, 0.38, 0.14, 'sawtooth');
    } else {
      // CNG / bike double beep
      this.tone(480, 470, 0.11, 0.11, 'square');
      setTimeout(() => this.tone(510, 495, 0.14, 0.11, 'square'), 140);
    }
  }

  public playBump(): void {
    this.tone(110, 45, 0.15, 0.16, 'triangle');
  }

  public playJump(): void {
    this.tone(200, 390, 0.12, 0.1, 'sine');
  }

  public updateEngine(active: boolean, speedRatio: number): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (active && !this.muted) {
      if (!this.engineOsc || !this.engineGain) {
        this.engineOsc = this.ctx.createOscillator();
        this.engineGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 240;
        this.engineOsc.type = 'sawtooth';
        this.engineOsc.frequency.value = 54;
        this.engineGain.gain.value = 0.001;
        this.engineOsc.connect(filter);
        filter.connect(this.engineGain);
        this.engineGain.connect(this.ctx.destination);
        this.engineOsc.start();
      }
      const clamped = Math.max(0, Math.min(1.2, speedRatio));
      this.engineOsc.frequency.setTargetAtTime(48 + clamped * 95, this.ctx.currentTime, 0.08);
      this.engineGain.gain.setTargetAtTime(0.025 + clamped * 0.04, this.ctx.currentTime, 0.08);
    } else if (this.engineGain) {
      this.engineGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.08);
    }
  }

  public dispose(): void {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
