const MUTE_KEY = 'gemgrid_muted_v1';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        this.muted = localStorage.getItem(MUTE_KEY) === 'true';
      } catch {
        this.muted = false;
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem(MUTE_KEY, String(this.muted));
    } catch {
      // Ignore storage error
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore resume rejection
      });
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainValue = 0.08,
    delay = 0,
    slideTo?: number
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainValue, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPickup(): void {
    this.playTone(320, 0.06, 'triangle', 0.055, 0, 420);
  }

  public playPlace(): void {
    this.playTone(190, 0.09, 'triangle', 0.1, 0, 125);
    this.playTone(440, 0.05, 'sine', 0.035, 0.01, 360);
  }

  public playInvalid(): void {
    this.playTone(150, 0.1, 'sine', 0.06, 0, 115);
  }

  public playLineClear(lines: number, streak: number): void {
    const baseNotes = [392.0, 493.88, 587.33, 659.25, 783.99, 987.77];
    const pitchBoost = Math.min(streak - 1, 5) * 35;
    const noteCount = Math.min(2 + lines, baseNotes.length);

    for (let i = 0; i < noteCount; i++) {
      this.playTone(baseNotes[i] + pitchBoost, 0.24, 'triangle', 0.075, i * 0.045);
    }
  }

  public playGemCollect(): void {
    this.playTone(880, 0.18, 'sine', 0.075, 0.02, 1174.66);
    this.playTone(1318.5, 0.28, 'sine', 0.06, 0.08);
  }

  public playHint(): void {
    this.playTone(523.25, 0.12, 'sine', 0.05, 0);
    this.playTone(659.25, 0.16, 'sine', 0.05, 0.09);
  }

  public playStageClear(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5];
    fanfare.forEach((freq, idx) => {
      this.playTone(freq, 0.34, 'triangle', 0.09, idx * 0.09);
    });
  }

  public playGameOver(): void {
    const notes = [392.0, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.28, 'sine', 0.065, idx * 0.11);
    });
  }
}

export const sound = new SoundManager();
