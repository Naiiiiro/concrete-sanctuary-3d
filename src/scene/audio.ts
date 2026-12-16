import type { SoundKind } from './types';

export class CozyAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private lastPlayed = new Map<string, number>();

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (!this.muted) this.unlock();
    return this.muted;
  }

  public unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      const length = this.ctx.sampleRate * 0.4;
      const buf = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    } catch {
      this.ctx = null;
    }
  }

  public play(kind: SoundKind, isOpen = true): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    const minGap = kind === 'leafRustle' ? 110 : kind === 'chime' ? 160 : 70;
    const prev = this.lastPlayed.get(kind) ?? 0;
    if (nowMs - prev < minGap) return;
    this.lastPlayed.set(kind, nowMs);

    const t = this.ctx.currentTime;

    switch (kind) {
      case 'woodDoor':
        this.tone(isOpen ? 190 : 145, isOpen ? 260 : 105, 0.14, 'triangle', 0.08, t);
        this.noise(550, 0.08, 0.035, t);
        break;
      case 'woodDrawer':
        this.noise(isOpen ? 700 : 480, 0.16, 0.045, t);
        this.tone(isOpen ? 160 : 120, isOpen ? 210 : 95, 0.11, 'sine', 0.055, t + 0.02);
        break;
      case 'metalDoor':
        this.tone(isOpen ? 420 : 280, isOpen ? 620 : 190, 0.09, 'sine', 0.055, t);
        this.tone(isOpen ? 880 : 520, isOpen ? 980 : 340, 0.06, 'triangle', 0.03, t + 0.02);
        break;
      case 'metalDrawer':
        this.noise(1300, 0.14, 0.035, t);
        this.tone(isOpen ? 310 : 240, isOpen ? 380 : 180, 0.1, 'triangle', 0.04, t);
        break;
      case 'glassSlide':
        this.noise(isOpen ? 1600 : 1200, 0.22, 0.03, t);
        break;
      case 'stoveDoor':
        this.tone(isOpen ? 150 : 110, isOpen ? 185 : 80, 0.15, 'triangle', 0.075, t);
        this.noise(420, 0.12, 0.04, t);
        break;
      case 'switchClick':
        this.tone(isOpen ? 680 : 460, isOpen ? 920 : 360, 0.05, 'sine', 0.05, t);
        break;
      case 'mailbox':
        this.tone(isOpen ? 520 : 390, isOpen ? 740 : 260, 0.12, 'triangle', 0.05, t);
        break;
      case 'leafRustle':
        this.noise(1900 + Math.random() * 800, 0.11, 0.024, t);
        break;
      case 'chime': {
        const notes = [523.25, 659.25, 783.99, 987.77, 1046.5];
        const f = notes[Math.floor(Math.random() * notes.length)];
        this.tone(f, f * 1.01, 0.38, 'sine', 0.045, t);
        this.tone(f * 2, f * 2.01, 0.22, 'sine', 0.018, t + 0.02);
        break;
      }
      case 'petPurr':
        this.tone(320, 420, 0.14, 'sine', 0.05, t);
        this.tone(420, 520, 0.16, 'sine', 0.045, t + 0.1);
        break;
      case 'petSqueak':
        this.tone(460, 740, 0.09, 'sine', 0.045, t);
        this.tone(620, 880, 0.1, 'sine', 0.04, t + 0.08);
        break;
      case 'petChirp':
        this.tone(920, 1480, 0.08, 'sine', 0.04, t);
        this.tone(1180, 1760, 0.09, 'sine', 0.035, t + 0.09);
        break;
      case 'roofToggle':
        this.noise(isOpen ? 380 : 280, 0.28, 0.035, t);
        this.tone(isOpen ? 220 : 320, isOpen ? 360 : 180, 0.24, 'sine', 0.045, t);
        break;
    }
  }

  private tone(
    f0: number,
    f1: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    start: number
  ): void {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), start + dur);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(freq: number, dur: number, vol: number, start: number): void {
    if (!this.ctx || !this.noiseBuf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, start);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(start);
    src.stop(start + dur + 0.02);
  }

  public dispose(): void {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
