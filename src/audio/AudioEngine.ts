/**
 * Ember City Audio Engine — layered Web Audio atmospheric soundscape:
 * - Soft stereo rain on panoramic glass (window proximity opens high-frequency sparkle)
 * - Distant urban night canyon hum
 * - Subtle interior analog tube-amp room warmth
 * - Synchronized soft wooden footsteps
 * - Generative melancholic felt-piano & ambient pad (Journey / Sakamoto mood) + vinyl warmth
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private cityGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private vinylGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;

  private initialized = false;
  private musicEnabled = true;
  private masterVolume = 0.85;
  private musicVolume = 0.72;
  private musicTimer: number | null = null;
  private chordIndex = 0;

  // Db major / Bb minor wistful cinematic chord progressions
  private readonly chords: number[][] = [
    [277.18, 349.23, 415.30, 523.25], // Db maj7
    [233.08, 277.18, 349.23, 415.30], // Bb min7
    [185.00, 233.08, 277.18, 349.23], // Gb maj7
    [207.65, 261.63, 311.13, 392.00], // Ab maj7/6 warm drift
    [261.63, 311.13, 415.30, 523.25], // C min add b6
    [233.08, 311.13, 349.23, 466.16], // Bb sus4
  ];

  async unlock(): Promise<void> {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.72;
    this.masterGain.connect(this.ctx.destination);

    this.reverbNode = this.createImpulseReverb(3.4, 2.2);
    this.reverbNode.connect(this.masterGain);

    this.setupRainLayer();
    this.setupCityHumLayer();
    this.setupVinylCrackleLayer();
    this.setupMusicLayer();

    this.initialized = true;
  }

  private createNoiseBuffer(seconds: number, pink = true): AudioBuffer {
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const len = sr * seconds;
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        if (pink) {
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
          b6 = white * 0.115926;
        } else {
          data[i] = white * 0.05;
        }
      }
    }
    return buf;
  }

  private createImpulseReverb(duration: number, decay: number): ConvolverNode {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * duration);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    const conv = ctx.createConvolver();
    conv.buffer = impulse;
    return conv;
  }

  private setupRainLayer(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(4.0, true);
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 320;

    this.rainFilter = ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1850;
    this.rainFilter.Q.value = 0.55;

    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0.34;

    src.connect(hp);
    hp.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain!);
    src.start();
  }

  private setupCityHumLayer(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.createNoiseBuffer(4.0, true);
    src.loop = true;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 165;

    this.cityGain = ctx.createGain();
    this.cityGain.gain.value = 0.24;

    src.connect(lp);
    lp.connect(this.cityGain);
    this.cityGain.connect(this.masterGain!);
    src.start();
  }

  private setupVinylCrackleLayer(): void {
    const ctx = this.ctx!;
    const sr = ctx.sampleRate;
    const len = sr * 4;
    const buf = ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const r = Math.random();
      data[i] = r > 0.9994 ? (Math.random() * 2 - 1) * 0.22 : (Math.random() * 2 - 1) * 0.002;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200;
    bp.Q.value = 0.8;

    this.vinylGain = ctx.createGain();
    this.vinylGain.gain.value = this.musicEnabled ? 0.14 : 0.0;

    src.connect(bp);
    bp.connect(this.vinylGain);
    this.vinylGain.connect(this.masterGain!);
    src.start();
  }

  private setupMusicLayer(): void {
    const ctx = this.ctx!;
    this.musicGain = ctx.createGain();
    this.musicGain.gain.value = this.musicEnabled ? 0.42 : 0.0;
    this.musicGain.connect(this.masterGain!);
    this.musicGain.connect(this.reverbNode!);

    const playChord = () => {
      if (!this.ctx || !this.musicGain || !this.musicEnabled) return;
      const now = this.ctx.currentTime;
      const notes = this.chords[this.chordIndex % this.chords.length];
      this.chordIndex++;

      // Warm sustained low pad voice
      const padOsc = this.ctx.createOscillator();
      padOsc.type = 'sine';
      padOsc.frequency.value = notes[0] * 0.5;
      const padG = this.ctx.createGain();
      padG.gain.setValueAtTime(0.0001, now);
      padG.gain.linearRampToValueAtTime(0.095, now + 1.4);
      padG.gain.exponentialRampToValueAtTime(0.0008, now + 6.8);
      padOsc.connect(padG);
      padG.connect(this.musicGain);
      padOsc.start(now);
      padOsc.stop(now + 7.2);

      // Gentle arpeggiated felt-piano voices
      notes.forEach((freq, i) => {
        const start = now + i * 0.55 + Math.random() * 0.18;
        const osc = this.ctx!.createOscillator();
        const overtone = this.ctx!.createOscillator();
        osc.type = 'triangle';
        overtone.type = 'sine';
        osc.frequency.value = freq;
        overtone.frequency.value = freq * 2.0;

        const lp = this.ctx!.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1150, start);
        lp.frequency.exponentialRampToValueAtTime(360, start + 3.8);

        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.0001, start);
        g.gain.linearRampToValueAtTime(0.085 - i * 0.008, start + 0.045);
        g.gain.exponentialRampToValueAtTime(0.0008, start + 4.4);

        const og = this.ctx!.createGain();
        og.gain.value = 0.25;

        osc.connect(lp);
        overtone.connect(og);
        og.connect(lp);
        lp.connect(g);
        g.connect(this.musicGain!);

        osc.start(start);
        overtone.start(start);
        osc.stop(start + 4.8);
        overtone.stop(start + 4.8);
      });
    };

    playChord();
    this.musicTimer = window.setInterval(playChord, 6200);
  }

  /** Modulate rain clarity based on player distance to the panoramic window (Z = -3.85). */
  updateProximity(playerZ: number, rainStrength: number): void {
    if (!this.initialized || !this.ctx || !this.rainFilter || !this.rainGain || !this.cityGain) return;
    const distToWindow = Math.max(0, Math.min(1, (playerZ + 3.6) / 7.2)); // 0 near glass, 1 near entry
    const targetCutoff = THREE.MathUtilsLerp(3200, 1280, distToWindow);
    const t = this.ctx.currentTime;
    this.rainFilter.frequency.setTargetAtTime(targetCutoff, t, 0.25);
    this.rainGain.gain.setTargetAtTime((0.26 + (1 - distToWindow) * 0.22) * (0.35 + rainStrength * 0.75), t, 0.25);
    this.cityGain.gain.setTargetAtTime(0.18 + (1 - distToWindow) * 0.14, t, 0.25);
  }

  playFootstep(onRug = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const baseFreq = onRug ? 82 : 118;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 18, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.085);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(onRug ? 0.032 : 0.055, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.095);

    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  setVolumes(master: number, music: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.masterGain?.gain.setTargetAtTime(0.72 * this.masterVolume, t, 0.1);
    this.musicGain?.gain.setTargetAtTime(this.musicEnabled ? 0.42 * this.musicVolume : 0.0, t, 0.2);
  }

  /** Subtle warm vinyl-click / muted tone for apartment opening flicker or dialogue */
  playGridDip(): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.38);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    osc.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.5);
  }

  /** Tactile wax-seal peel sound + faint distant 4-note harbor acoustic motif! */
  playSealPeel(stage: 'tick' | 'reveal'): void {
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (stage === 'tick') {
      const len = Math.floor(this.ctx.sampleRate * 0.055);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 1850 + Math.random() * 500; bp.Q.value = 1.4;
      const g = this.ctx.createGain(); g.gain.value = 0.08;
      src.connect(bp); bp.connect(g); g.connect(this.masterGain);
      src.start(now);
      return;
    }
    // Faint eerie 4-note harbor chime echoed from the acoustic seal stamp
    [293.66, 440.0, 329.63, 293.66].forEach((freq, i) => {
      const st = now + 0.08 + i * 0.24;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.06, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.72);
      osc.connect(g); g.connect(this.masterGain!);
      osc.start(st); osc.stop(st + 0.78);
    });
  }

  setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (!this.initialized || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicGain?.gain.setTargetAtTime(enabled ? 0.42 * this.musicVolume : 0.0, t, 0.45);
    this.vinylGain?.gain.setTargetAtTime(enabled ? 0.14 * this.musicVolume : 0.0, t, 0.35);
  }

  isMusicOn(): boolean {
    return this.musicEnabled;
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.ctx?.close().catch(() => {});
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
const THREE = { MathUtilsLerp: lerp };
