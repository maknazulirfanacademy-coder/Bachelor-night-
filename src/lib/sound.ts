class GameSoundEngine {
  private ctx: AudioContext | null = null;
  public muted = false;

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(freq: number, duration = 0.12, type: OscillatorType = 'sine', volume = 0.08, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  playTick(urgent = false) {
    this.playTone(urgent ? 880 : 620, 0.06, 'triangle', urgent ? 0.07 : 0.035);
  }

  playLockIn() {
    this.playTone(523.25, 0.08, 'sine', 0.08, 0);
    this.playTone(659.25, 0.12, 'sine', 0.08, 0.06);
  }

  playJoin() {
    this.playTone(587.33, 0.09, 'triangle', 0.07, 0);
    this.playTone(880, 0.15, 'triangle', 0.07, 0.07);
  }

  playReveal(success = true) {
    if (success) {
      this.playTone(523.25, 0.12, 'triangle', 0.09, 0);
      this.playTone(659.25, 0.12, 'triangle', 0.09, 0.08);
      this.playTone(783.99, 0.22, 'triangle', 0.1, 0.16);
    } else {
      this.playTone(349.23, 0.16, 'sawtooth', 0.05, 0);
      this.playTone(293.66, 0.22, 'sawtooth', 0.05, 0.12);
    }
  }

  playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, idx === notes.length - 1 ? 0.45 : 0.15, 'triangle', 0.09, idx * 0.1);
    });
  }
}

export const soundEngine = new GameSoundEngine();
