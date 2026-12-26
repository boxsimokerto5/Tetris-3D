import { ThemeId } from './types';

// Pentatonic D major notes for uplifting, non-fatiguing harmonic progression
const PENTATONIC = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0];

export class KubusAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private lastSoftDropAt = 0;
  private muted = false;
  private musicEnabled = true;
  private theme: ThemeId = ThemeId.ATELIER;
  private ambientTimer: number | null = null;
  private chordIndex = 0;
  private isRunningAmbient = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.14 : 0, this.ctx.currentTime, 0.12);
    }
    if (enabled && !this.muted && this.ctx) {
      this.startAmbientLoop();
    } else if (!enabled) {
      this.stopAmbientLoop();
    }
  }

  setTheme(theme: ThemeId): void {
    this.theme = theme;
  }

  unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicEnabled ? 0.14 : 0;
      this.musicGain.connect(this.masterGain);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.musicEnabled && !this.isRunningAmbient) {
      this.startAmbientLoop();
    }
  }

  private startAmbientLoop(): void {
    if (this.isRunningAmbient || !this.ctx || !this.musicGain) return;
    this.isRunningAmbient = true;
    const chords = [
      [146.83, 220.0, 293.66, 369.99], // Dmaj7
      [123.47, 185.0, 246.94, 293.66], // Bm7
      [196.0, 246.94, 293.66, 369.99], // Gmaj7
      [164.81, 220.0, 277.18, 329.63], // A6
    ];

    const triggerPad = () => {
      if (!this.isRunningAmbient || !this.ctx || !this.musicGain) return;
      if (this.ctx.state === 'running' && this.musicEnabled && !this.muted) {
        const now = this.ctx.currentTime;
        const notes = chords[this.chordIndex % chords.length];
        this.chordIndex += 1;
        notes.forEach((freq, idx) => {
          if (!this.ctx || !this.musicGain) return;
          const osc = this.ctx.createOscillator();
          const filter = this.ctx.createBiquadFilter();
          const gain = this.ctx.createGain();
          osc.type = this.theme === ThemeId.GEODE ? 'sine' : 'triangle';
          osc.frequency.setValueAtTime(freq, now);
          osc.detune.setValueAtTime((idx - 1.5) * 4, now);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(this.theme === ThemeId.GEODE ? 980 : 520, now);
          gain.gain.setValueAtTime(0.0001, now);
          gain.gain.linearRampToValueAtTime(0.11 / notes.length, now + 1.4);
          gain.gain.linearRampToValueAtTime(0.08 / notes.length, now + 3.2);
          gain.gain.exponentialRampToValueAtTime(0.0001, now + 5.2);
          osc.connect(filter);
          filter.connect(gain);
          gain.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 5.4);
        });
      }
      this.ambientTimer = window.setTimeout(triggerPad, 4400);
    };
    triggerPad();
  }

  private stopAmbientLoop(): void {
    this.isRunningAmbient = false;
    if (this.ambientTimer !== null) {
      window.clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
  }

  private tone(
    freq: number,
    duration: number,
    volume: number,
    type: OscillatorType,
    endFreq?: number,
    delay = 0,
  ): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t + duration);
    }
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  private ensureNoiseBuffer(): AudioBuffer | null {
    if (!this.ctx) return null;
    if (this.noiseBuffer) return this.noiseBuffer;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * 0.06));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.28));
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  private clickNoise(volume: number, cutoff: number, duration: number): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const buffer = this.ensureNoiseBuffer();
    if (!buffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = cutoff;
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    const t = this.ctx.currentTime;
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(t);
    src.stop(t + duration + 0.01);
  }

  playMove(): void {
    if (this.theme === ThemeId.TERMINAL) {
      this.clickNoise(0.16, 1750, 0.028);
      this.tone(240, 0.032, 0.08, 'triangle', 140);
    } else if (this.theme === ThemeId.GEODE) {
      this.tone(680, 0.045, 0.045, 'sine', 560);
    } else {
      this.tone(310, 0.04, 0.06, 'triangle', 220);
      this.clickNoise(0.06, 950, 0.022);
    }
  }

  playRotate(): void {
    if (this.theme === ThemeId.TERMINAL) {
      this.clickNoise(0.22, 2300, 0.032);
      this.tone(420, 0.045, 0.09, 'square', 280);
    } else if (this.theme === ThemeId.GEODE) {
      this.tone(760, 0.09, 0.07, 'sine', 960);
    } else {
      this.tone(392, 0.055, 0.09, 'triangle', 470);
      this.clickNoise(0.08, 1250, 0.025);
    }
  }

  playHold(): void {
    this.tone(330, 0.08, 0.09, 'triangle', 494);
    this.tone(494, 0.11, 0.07, 'sine', 587, 0.045);
  }

  playSoftDrop(): void {
    const now = performance.now();
    if (now - this.lastSoftDropAt < 48) return;
    this.lastSoftDropAt = now;
    if (this.theme === ThemeId.TERMINAL) {
      this.clickNoise(0.09, 1300, 0.02);
    } else {
      this.tone(185, 0.03, 0.035, 'sine', 130);
    }
  }

  playHardDrop(): void {
    if (this.theme === ThemeId.TERMINAL) {
      this.clickNoise(0.32, 820, 0.055);
      this.tone(165, 0.09, 0.28, 'triangle', 62);
    } else if (this.theme === ThemeId.GEODE) {
      this.tone(240, 0.11, 0.22, 'sine', 90);
      this.tone(980, 0.14, 0.06, 'sine', 740, 0.01);
    } else {
      this.tone(175, 0.11, 0.3, 'triangle', 58);
      this.clickNoise(0.22, 680, 0.048);
    }
  }

  playLock(): void {
    this.tone(155, 0.075, 0.16, 'triangle', 74);
    this.clickNoise(0.1, 740, 0.03);
  }

  playLineClear(lineCount: number, combo: number, isTSpin: boolean, isPerfect: boolean): void {
    const baseIdx = Math.min(PENTATONIC.length - 4, Math.max(0, combo));
    const wave: OscillatorType = this.theme === ThemeId.GEODE ? 'sine' : 'triangle';

    if (lineCount >= 4 || isPerfect) {
      // Joyful ascending chord fanfare for Tetris or All Clear
      const fanfare = [293.66, 369.99, 440.0, 587.33, 739.99, 880.0];
      fanfare.forEach((f, i) => {
        this.tone(f, 0.42, 0.16, wave, undefined, i * 0.045);
        if (this.theme === ThemeId.GEODE) {
          this.tone(f * 2, 0.3, 0.05, 'sine', undefined, i * 0.045 + 0.02);
        }
      });
      this.tone(146.83, 0.35, 0.22, 'triangle', 73.42);
      return;
    }

    const chordSize = Math.min(lineCount + (isTSpin ? 1 : 0), 4);
    for (let i = 0; i < chordSize; i++) {
      const f = PENTATONIC[(baseIdx + i) % PENTATONIC.length];
      this.tone(f, 0.28 + lineCount * 0.06, 0.14, wave, undefined, i * 0.04);
      if (this.theme === ThemeId.GEODE || isTSpin) {
        this.tone(f * 1.5, 0.22, 0.045, 'sine', undefined, i * 0.04 + 0.015);
      }
    }
  }

  playLevelUp(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, i) => this.tone(f, 0.26, 0.11, 'triangle', undefined, i * 0.055));
  }

  playGameOver(): void {
    const notes = [329.63, 293.66, 246.94, 185.0];
    notes.forEach((f, i) => this.tone(f, 0.34, 0.14, 'triangle', f * 0.96, i * 0.11));
  }

  playVictory(): void {
    const notes = [293.66, 369.99, 440, 587.33, 440, 739.99, 880];
    notes.forEach((f, i) => this.tone(f, 0.38, 0.15, 'triangle', undefined, i * 0.08));
  }

  dispose(): void {
    this.stopAmbientLoop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
