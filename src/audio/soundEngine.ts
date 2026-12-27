import type { AudioSettings } from '../types/arcade';

export type SoundEffect =
  | 'click'
  | 'coin'
  | 'start'
  | 'gameover'
  | 'shoot'
  | 'collision'
  | 'achievement'
  | 'powerup'
  | 'levelup'
  | 'bounce'
  | 'eat'
  | 'flip'
  | 'match'
  | 'unlock'
  | 'purchase';

class ArcadeSoundEngine {
  private ctx: AudioContext | null = null;
  private settings: AudioSettings = {
    muted: false,
    sfxVolume: 0.7,
    musicVolume: 0.3,
    musicEnabled: false,
  };
  private musicTimer: number | null = null;
  private musicStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    if (this.settings.muted || !this.settings.musicEnabled || this.settings.musicVolume <= 0.01) {
      this.stopMusic();
    } else if (this.settings.musicEnabled && this.musicTimer === null) {
      this.startMusic();
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volumeMultiplier = 1,
    delay = 0,
    slideToFreq?: number
  ): void {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const peak = Math.max(0.001, Math.min(0.45, this.settings.sfxVolume * 0.28 * volumeMultiplier));

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideToFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideToFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoiseBurst(duration: number, volumeMultiplier = 0.8): void {
    if (this.settings.muted || this.settings.sfxVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1100;

    const gain = ctx.createGain();
    const peak = Math.max(0.001, Math.min(0.4, this.settings.sfxVolume * 0.25 * volumeMultiplier));
    gain.gain.setValueAtTime(peak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
  }

  public play(effect: SoundEffect): void {
    switch (effect) {
      case 'click':
        this.playTone(640, 0.045, 'square', 0.45, 0, 820);
        break;
      case 'coin':
        this.playTone(987.77, 0.07, 'square', 0.65, 0);
        this.playTone(1318.51, 0.16, 'square', 0.65, 0.065);
        break;
      case 'eat':
        this.playTone(440, 0.06, 'triangle', 0.7, 0, 680);
        break;
      case 'start':
        this.playTone(392, 0.09, 'square', 0.6, 0);
        this.playTone(523.25, 0.09, 'square', 0.65, 0.09);
        this.playTone(659.25, 0.09, 'square', 0.7, 0.18);
        this.playTone(783.99, 0.2, 'square', 0.75, 0.27);
        break;
      case 'gameover':
        this.playTone(392, 0.14, 'sawtooth', 0.7, 0, 311);
        this.playTone(311, 0.16, 'sawtooth', 0.7, 0.15, 246);
        this.playTone(233, 0.34, 'sawtooth', 0.75, 0.32, 130);
        break;
      case 'shoot':
        this.playTone(880, 0.09, 'sawtooth', 0.48, 0, 210);
        break;
      case 'collision':
        this.playNoiseBurst(0.18, 0.9);
        this.playTone(160, 0.16, 'sawtooth', 0.65, 0, 55);
        break;
      case 'bounce':
        this.playTone(520, 0.055, 'triangle', 0.6, 0, 620);
        break;
      case 'powerup':
        this.playTone(523.25, 0.07, 'triangle', 0.7, 0);
        this.playTone(659.25, 0.07, 'triangle', 0.7, 0.06);
        this.playTone(783.99, 0.07, 'triangle', 0.7, 0.12);
        this.playTone(1046.5, 0.16, 'triangle', 0.8, 0.18);
        break;
      case 'achievement':
        this.playTone(587.33, 0.09, 'square', 0.6, 0);
        this.playTone(739.99, 0.09, 'square', 0.65, 0.09);
        this.playTone(880, 0.09, 'square', 0.7, 0.18);
        this.playTone(1174.66, 0.28, 'triangle', 0.85, 0.27);
        break;
      case 'levelup':
        this.playTone(440, 0.08, 'square', 0.6, 0);
        this.playTone(554.37, 0.08, 'square', 0.65, 0.08);
        this.playTone(659.25, 0.08, 'square', 0.7, 0.16);
        this.playTone(880, 0.24, 'square', 0.8, 0.24);
        break;
      case 'flip':
        this.playTone(480, 0.04, 'sine', 0.5, 0, 660);
        break;
      case 'match':
        this.playTone(659.25, 0.07, 'triangle', 0.7, 0);
        this.playTone(987.77, 0.14, 'triangle', 0.75, 0.07);
        break;
      case 'unlock':
        this.playTone(523.25, 0.08, 'square', 0.65, 0);
        this.playTone(783.99, 0.08, 'square', 0.7, 0.08);
        this.playTone(1046.5, 0.18, 'square', 0.75, 0.16);
        break;
      case 'purchase':
        this.playTone(783.99, 0.07, 'triangle', 0.7, 0);
        this.playTone(1046.5, 0.07, 'triangle', 0.7, 0.07);
        this.playTone(1567.98, 0.18, 'triangle', 0.75, 0.14);
        break;
    }
  }

  public startMusic(): void {
    if (typeof window === 'undefined') return;
    if (this.musicTimer !== null) return;
    if (this.settings.muted || !this.settings.musicEnabled) return;

    // Original retro chiptune arpeggio sequence (C minor pentatonic / synthwave pulse)
    const leadPattern = [
      261.63, 311.13, 392.0, 523.25,
      392.0, 311.13, 349.23, 466.16,
      233.08, 293.66, 349.23, 466.16,
      349.23, 293.66, 311.13, 392.0,
    ];
    const bassPattern = [130.81, 130.81, 155.56, 155.56, 116.54, 116.54, 146.83, 146.83];

    this.musicTimer = window.setInterval(() => {
      if (this.settings.muted || !this.settings.musicEnabled || this.settings.musicVolume <= 0.01) {
        this.stopMusic();
        return;
      }
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const step = this.musicStep % leadPattern.length;
      const freq = leadPattern[step];
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const vol = this.settings.musicVolume * 0.085;
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.22);

      if (step % 2 === 0) {
        const bassFreq = bassPattern[(step / 2) % bassPattern.length];
        const bOsc = ctx.createOscillator();
        const bGain = ctx.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(bassFreq, now);
        bGain.gain.setValueAtTime(0.0001, now);
        bGain.gain.linearRampToValueAtTime(vol * 1.1, now + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);
        bOsc.connect(bGain);
        bGain.connect(ctx.destination);
        bOsc.start(now);
        bOsc.stop(now + 0.38);
      }

      this.musicStep += 1;
    }, 240);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const soundEngine = new ArcadeSoundEngine();
