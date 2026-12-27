/**
 * Spatial Web Audio Soundscape for the Tide District (潮汐街区):
 * - Rainy street hiss dynamically low-passed when stepping INSIDE Ember Cafe or Repair Bay!
 * - Distant urban traffic drone & ventilation hum
 * - Localized HRTF Ramen Stall broth simmering / cooking sizzle
 * - Warm lo-fi cafe felt-piano jazz loop fading softly inside 微光咖啡馆
 * - High-altitude wind & clearer distant Cathedral bell when standing on the Elevated Skywalk!
 * - Subtle elevator chime & wet pavement / wood footsteps
 */
export class DistrictAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private trafficGain: GainNode | null = null;
  private cafeGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private bellBuf: AudioBuffer | null = null;
  private chimeBuf: AudioBuffer | null = null;
  private masterVolume = 0.85;
  private musicVolume = 0.72;
  private bellTimer: number | null = null;
  private cafeTimer: number | null = null;
  private chordIdx = 0;

  private initialized = false;
  private active = false;
  private enabled = true;
  private sources: AudioBufferSourceNode[] = [];

  private readonly cafeChords: number[][] = [
    [220.0, 261.63, 329.63, 392.0], // Am7
    [174.61, 220.0, 261.63, 329.63], // Fmaj7
    [196.0, 246.94, 293.66, 349.23], // G7
    [164.81, 196.0, 246.94, 293.66], // Em7
  ];

  async init(): Promise<void> {
    if (this.initialized) {
      if (this.ctx?.state === 'suspended') await this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    if (this.ctx.state === 'suspended') await this.ctx.resume();

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0;
    this.masterGain.connect(this.ctx.destination);

    // 1. Continuous stereo pink-noise rain
    const rainBuf = this.makeNoise(4.0);
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 340;
    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 2600;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.30;
    rainSrc.connect(hp);
    hp.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.masterGain);
    rainSrc.start();
    this.sources.push(rainSrc);

    // 2. Distant city traffic / ventilation drone
    const trSrc = this.ctx.createBufferSource();
    trSrc.buffer = rainBuf;
    trSrc.loop = true;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 185;
    this.trafficGain = this.ctx.createGain();
    this.trafficGain.gain.value = 0.24;
    trSrc.connect(lp);
    lp.connect(this.trafficGain);
    this.trafficGain.connect(this.masterGain);
    trSrc.start();
    this.sources.push(trSrc);

    // 3. HRTF-localized Ramen Stall cooking sizzle (at X=-8.4, Y=1.4, Z=+16.2)
    const sizSrc = this.ctx.createBufferSource();
    sizSrc.buffer = this.makeNoise(2.0);
    sizSrc.loop = true;
    const sbp = this.ctx.createBiquadFilter();
    sbp.type = 'bandpass';
    sbp.frequency.value = 3800;
    sbp.Q.value = 1.4;
    const spanner = this.ctx.createPanner();
    spanner.panningModel = 'HRTF';
    spanner.refDistance = 2.6;
    spanner.maxDistance = 16;
    spanner.positionX.value = -8.4;
    spanner.positionY.value = 1.4;
    spanner.positionZ.value = 16.2;
    const sg = this.ctx.createGain();
    sg.gain.value = 0.22;
    sizSrc.connect(sbp);
    sbp.connect(sg);
    sg.connect(spanner);
    spanner.connect(this.masterGain);
    sizSrc.start();
    this.sources.push(sizSrc);

    // 4. Ember Cafe cozy warm piano-jazz bed (spatialized inside cafe X=-14.6, Z=+5.0!)
    this.cafeGain = this.ctx.createGain();
    this.cafeGain.gain.value = 0.0;
    this.cafeGain.connect(this.masterGain);
    const playCafeChord = () => {
      if (!this.ctx || !this.cafeGain || !this.active || !this.enabled) return;
      const now = this.ctx.currentTime;
      const notes = this.cafeChords[this.chordIdx % this.cafeChords.length];
      this.chordIdx++;
      notes.forEach((f, i) => {
        const osc = this.ctx!.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = f;
        const flt = this.ctx!.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.value = 920;
        const g = this.ctx!.createGain();
        const st = now + i * 0.22;
        g.gain.setValueAtTime(0.0001, st);
        g.gain.linearRampToValueAtTime(0.095, st + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, st + 3.6);
        osc.connect(flt);
        flt.connect(g);
        g.connect(this.cafeGain!);
        osc.start(st);
        osc.stop(st + 3.9);
      });
    };
    this.cafeTimer = window.setInterval(playCafeChord, 4200);

    // 5. Real CC0 night wind, distant cathedral bell & full St. Nicholas Cathedral chime recordings!
    const [windBuf, bellBuf, chimeBuf] = await Promise.all([
      this.loadUrl('/audio/ambience_wind_night.ogg'),
      this.loadUrl('/audio/bell_downs.ogg'),
      this.loadUrl('/audio/bell_cathedral_chime.ogg'),
    ]);
    this.bellBuf = bellBuf;
    this.chimeBuf = chimeBuf;
    if (windBuf) {
      const wSrc = this.ctx.createBufferSource();
      wSrc.buffer = windBuf;
      wSrc.loop = true;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.14;
      wSrc.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      wSrc.start();
      this.sources.push(wSrc);
    }

    this.bellTimer = window.setInterval(() => {
      if (this.active && this.enabled) this.playBell(0.16);
    }, 36000);

    this.initialized = true;
    this.setActive(this.active);
  }

  private async loadUrl(url: string): Promise<AudioBuffer | null> {
    try {
      const r = await fetch(url);
      if (!r.ok) return null;
      return await this.ctx!.decodeAudioData(await r.arrayBuffer());
    } catch {
      return null;
    }
  }

  private makeNoise(sec: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.18) * 0.22;
      }
    }
    return buf;
  }

  setVolumes(master: number, music: number): void {
    this.masterVolume = Math.max(0, Math.min(1, master));
    this.musicVolume = Math.max(0, Math.min(1, music));
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(this.active && this.enabled ? 0.72 * this.masterVolume : 0.0, this.ctx.currentTime, 0.15);
  }

  setActive(active: boolean): void {
    this.active = active;
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(active && this.enabled ? 0.72 * this.masterVolume : 0.0, this.ctx.currentTime, 0.65);
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!this.initialized || !this.ctx || !this.masterGain) return;
    this.masterGain.gain.setTargetAtTime(this.active && on ? 0.72 * this.masterVolume : 0.0, this.ctx.currentTime, 0.4);
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  updateZone(pos: { x: number; y: number; z: number }, fwd: { x: number; y: number; z: number }): void {
    if (!this.initialized || !this.ctx || !this.active) return;
    const l = this.ctx.listener;
    if (l.positionX) {
      l.positionX.value = pos.x;
      l.positionY.value = pos.y;
      l.positionZ.value = pos.z;
      l.forwardX.value = fwd.x;
      l.forwardY.value = fwd.y;
      l.forwardZ.value = fwd.z;
    }

    const inCafe = pos.x < -8.8 && pos.x > -20.5 && pos.z > -2.0 && pos.z < 12.0;
    const inRepair = pos.x > 8.8 && pos.x < 22.8 && pos.z > 17.5 && pos.z < 31.5;
    const inLobby = Math.abs(pos.x) < 7.0 && pos.z > 64.0;
    const inAlley = pos.x < -20.5;
    const onSkywalk = pos.y > 5.8;
    const nearCathedral = pos.z < -30.0;

    const t = this.ctx.currentTime;
    const rainCutoff = inCafe || inLobby ? 560 : inRepair ? 1150 : inAlley ? 1850 : 2800;
    const rainVol = inCafe || inLobby ? 0.10 : inRepair ? 0.16 : inAlley ? 0.24 : nearCathedral ? 0.20 : 0.30;
    const trVol = inCafe || inLobby ? 0.06 : nearCathedral ? 0.12 : onSkywalk ? 0.30 : 0.22;
    const cafeVol = inCafe ? 0.65 : (Math.hypot(pos.x + 8.8, pos.z - 6.5) < 7.0 ? 0.14 : 0.0);
    const windVol = onSkywalk ? 0.42 : inCafe || inLobby ? 0.02 : nearCathedral ? 0.28 : 0.14;

    this.rainFilter?.frequency.setTargetAtTime(rainCutoff, t, 0.35);
    this.rainGain?.gain.setTargetAtTime(rainVol, t, 0.35);
    this.trafficGain?.gain.setTargetAtTime(trVol, t, 0.35);
    this.cafeGain?.gain.setTargetAtTime(cafeVol * this.musicVolume, t, 0.45);
    this.windGain?.gain.setTargetAtTime(windVol, t, 0.45);
  }

  playStep(inInterior = false): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime((inInterior ? 96 : 138) + Math.random() * 20, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.07);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(inInterior ? 0.036 : 0.048, now + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  playChime(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    for (const [f, delay] of [[523.25, 0.0], [659.25, 0.16]]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(0.09, now + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + 1.1);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 1.2);
    }
  }

  playBell(vol = 0.18): void {
    if (!this.initialized || !this.ctx || !this.bellBuf || !this.masterGain) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.bellBuf;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    s.connect(g);
    g.connect(this.masterGain);
    s.start();
  }

  playBreakerSpark(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.16);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.4);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 1.6;
    const g = this.ctx.createGain(); g.gain.value = 0.16;
    src.connect(bp); bp.connect(g); g.connect(this.masterGain);
    src.start(now);
  }

  playPowerRestore(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Satisfying rising low transformer hum + warm relay lock chime!
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(64, now);
    osc.frequency.exponentialRampToValueAtTime(142, now + 0.72);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    osc.connect(lp); lp.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 1.0);
    window.setTimeout(() => this.playChime(), 360);
  }

  /** Nora's cafe cassette reveal: quiet relay test motif (D-A-E-D) echoed by faint distant chime! */
  playTapeClue(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    const motif = [293.66, 440.0, 329.63, 293.66];
    motif.forEach((freq, i) => {
      const st = now + 0.35 + i * 0.58;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const flt = this.ctx!.createBiquadFilter();
      flt.type = 'bandpass'; flt.frequency.value = 1050; flt.Q.value = 0.9;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.095, st + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.95);
      osc.connect(flt); flt.connect(g); g.connect(this.masterGain!);
      osc.start(st); osc.stop(st + 1.0);
    });
    if (this.chimeBuf) {
      window.setTimeout(() => {
        if (!this.ctx || !this.chimeBuf || !this.masterGain) return;
        const s = this.ctx.createBufferSource();
        s.buffer = this.chimeBuf;
        const flt = this.ctx.createBiquadFilter();
        flt.type = 'lowpass'; flt.frequency.value = 980;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.11, this.ctx.currentTime + 0.8);
        g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + 7.5);
        s.connect(flt); flt.connect(g); g.connect(this.masterGain);
        s.start();
        s.stop(this.ctx.currentTime + 8.0);
      }, 2500);
    }
  }

  /** Unforgettable Skywalk climax: 4-note reply signal -> pause -> real Cathedral bell chime + warm low swell! */
  playSkywalkClimax(): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const now = this.ctx.currentTime;
    [293.66, 440.0, 329.63, 293.66].forEach((freq, i) => {
      const st = now + i * 0.42;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle'; osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(0.11, st + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, st + 0.85);
      osc.connect(g); g.connect(this.masterGain!);
      osc.start(st); osc.stop(st + 0.9);
    });
    // Real St. Nicholas Cathedral bells rolling back across the rainy night sky!
    window.setTimeout(() => {
      if (!this.ctx || !this.masterGain) return;
      const buf = this.chimeBuf || this.bellBuf;
      if (buf) {
        const s = this.ctx.createBufferSource();
        s.buffer = buf;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, this.ctx.currentTime);
        g.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 0.6);
        g.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 11.5);
        s.connect(g); g.connect(this.masterGain);
        s.start();
        s.stop(this.ctx.currentTime + 12.0);
      }
      // Subtle warm D-major chord bloom behind the bells
      const t0 = this.ctx.currentTime;
      [146.83, 220.0, 293.66, 369.99].forEach((f) => {
        const o = this.ctx!.createOscillator();
        o.type = 'sine'; o.frequency.value = f;
        const g = this.ctx!.createGain();
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(0.045, t0 + 1.8);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 8.5);
        o.connect(g); g.connect(this.masterGain!);
        o.start(t0); o.stop(t0 + 9.0);
      });
    }, 2100);
  }

  playDialogueVoice(npcId?: string): void {
    if (!this.initialized || !this.ctx || !this.masterGain || !this.enabled) return;
    const base = npcId === 'master_lin' ? 148 : npcId === 'mechanic_kai' ? 196 : npcId === 'barista_nora' ? 292 : 244;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(base + (Math.random() - 0.5) * 28, now);
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = base * 3.1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(flt); flt.connect(g); g.connect(this.masterGain);
    osc.start(now); osc.stop(now + 0.06);
  }

  dispose(): void {
    if (this.bellTimer !== null) clearInterval(this.bellTimer);
    if (this.cafeTimer !== null) clearInterval(this.cafeTimer);
    this.sources.forEach((s) => { try { s.stop(); } catch {} });
    this.ctx?.close().catch(() => {});
  }
}
