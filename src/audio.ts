/**
 * Felt Syndicate — Zero-dependency Web Audio Synthesizer.
 */

interface WindowWithWebkitAudio extends Window {
  webkitAudioContext?: typeof AudioContext;
}

export class SoundEffects {
  #ctx: AudioContext | null = null;
  #muted = false;

  get muted(): boolean {
    return this.#muted;
  }

  set muted(value: boolean) {
    this.#muted = value;
  }

  toggleMute(): boolean {
    this.#muted = !this.#muted;
    return this.#muted;
  }

  init(): void {
    try {
      if (!this.#ctx && typeof window !== 'undefined') {
        const AudioCtx =
          window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext;
        if (AudioCtx) {
          this.#ctx = new AudioCtx();
        }
      }
      if (this.#ctx && this.#ctx.state === 'suspended') {
        void this.#ctx.resume();
      }
    } catch {
      // AudioContext blocked or unavailable
    }
  }

  playTone(
    freq: number,
    duration = 0.09,
    type: OscillatorType = 'triangle',
    gainVal = 0.12,
    delay = 0
  ): void {
    if (this.#muted || !this.#ctx) return;
    try {
      const now = this.#ctx.currentTime + delay;
      const osc = this.#ctx.createOscillator();
      const gain = this.#ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.#ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    } catch {
      // Ignore Web Audio scheduling errors
    }
  }

  select(): void {
    this.playTone(520, 0.06, 'sine', 0.08);
  }

  swap(): void {
    this.playTone(340, 0.07, 'triangle', 0.09);
    this.playTone(440, 0.07, 'triangle', 0.07, 0.04);
  }

  invalid(): void {
    this.playTone(190, 0.1, 'sawtooth', 0.08);
    this.playTone(150, 0.12, 'sawtooth', 0.08, 0.07);
  }

  match(cascadeStep = 1): void {
    const base = 440 + Math.min(cascadeStep - 1, 6) * 75;
    this.playTone(base, 0.12, 'triangle', 0.12, 0);
    this.playTone(base * 1.25, 0.14, 'triangle', 0.12, 0.06);
    this.playTone(base * 1.5, 0.18, 'sine', 0.1, 0.12);
  }

  cardLand(): void {
    this.playTone(680, 0.06, 'sine', 0.07);
  }

  handScore(tier = 8): void {
    const notes = tier <= 4 ? [523, 659, 784, 1046] : [440, 554, 659];
    notes.forEach((n, idx) => this.playTone(n, 0.2, 'triangle', 0.14, idx * 0.08));
  }

  sleight(): void {
    this.playTone(280, 0.09, 'sawtooth', 0.07);
    this.playTone(210, 0.1, 'sawtooth', 0.06, 0.05);
  }

  bossTrigger(): void {
    this.playTone(165, 0.14, 'sawtooth', 0.09, 0);
    this.playTone(130, 0.22, 'triangle', 0.11, 0.09);
  }

  cardFlip(): void {
    this.playTone(620, 0.06, 'triangle', 0.08, 0);
    this.playTone(840, 0.07, 'sine', 0.07, 0.04);
  }

  favorClaim(): void {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => this.playTone(n, 0.16, 'triangle', 0.11, idx * 0.065));
  }
}

export const sfx = new SoundEffects();
