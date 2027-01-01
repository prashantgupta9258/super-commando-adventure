import { BiomeId, WeaponId } from './types';

class GameAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicEchoSend: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private muted = false;
  private jetpackOsc: OscillatorNode | null = null;
  private jetpackGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private currentBiome: BiomeId = 'jungle';
  private musicPlaying = false;
  private musicPaused = false;
  private backgroundSuspended = false;
  private lastShootSfxMs = 0;
  private bossMode = false;

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      // Gentle master compressor keeps cinematic brass, drums, and explosions punchy without clipping
      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.16;
      compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;
      this.masterGain.connect(compressor);

      // Warm music bus with subtle low-pass polish
      const musicTone = this.ctx.createBiquadFilter();
      musicTone.type = 'lowpass';
      musicTone.frequency.value = 4800;
      musicTone.Q.value = 0.5;
      musicTone.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(musicTone);

      // Spacious adventure echo / slapback reverb bus for brass, pads, and snare
      this.musicEchoSend = this.ctx.createGain();
      this.musicEchoSend.gain.value = 0.28;
      const delay = this.ctx.createDelay(0.6);
      delay.delayTime.value = 0.27;
      const echoFilter = this.ctx.createBiquadFilter();
      echoFilter.type = 'lowpass';
      echoFilter.frequency.value = 1900;
      const echoFeedback = this.ctx.createGain();
      echoFeedback.gain.value = 0.34;
      this.musicEchoSend.connect(delay);
      delay.connect(echoFilter);
      echoFilter.connect(echoFeedback);
      echoFeedback.connect(delay);
      echoFilter.connect(this.musicGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.55;
      this.sfxGain.connect(this.masterGain);

      // Generate reusable noise buffer
      const length = this.ctx.sampleRate * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }
    if (muted) {
      this.setJetpackActive(false);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setBiome(biome: BiomeId, bossMode = false): void {
    this.currentBiome = biome;
    this.bossMode = bossMode;
  }

  startMusic(): void {
    this.musicPaused = false;
    if (this.musicPlaying) return;
    this.musicPlaying = true;
    this.musicStep = 0;
    const tick = () => {
      if (!this.musicPlaying) return;
      if (
        this.ctx &&
        this.ctx.state === 'running' &&
        !this.muted &&
        !this.musicPaused &&
        !this.backgroundSuspended &&
        (typeof document === 'undefined' || !document.hidden)
      ) {
        this.playMusicStep();
      }
      // 16th-note grid tempos: steady heroic mission march (~122-144 BPM feel)
      const tempoMs = this.bossMode
        ? 112
        : this.currentBiome === 'spaceship' || this.currentBiome === 'final_world'
          ? 122
          : this.currentBiome === 'cave' || this.currentBiome === 'dark_base'
            ? 136
            : 128;
      this.musicTimer = window.setTimeout(tick, tempoMs);
    };
    tick();
  }

  pauseMusic(): void {
    this.musicPaused = true;
    this.setJetpackActive(false);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.03);
    }
  }

  /** Immediately silence and suspend Web Audio when phone locks, app switches, or tab hides. */
  suspendForBackground(): void {
    this.backgroundSuspended = true;
    this.setJetpackActive(false);
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setValueAtTime(0, this.ctx.currentTime);
    }
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  /** Restore Web Audio when returning to the active foreground tab/app. */
  resumeFromBackground(shouldResumeMusic: boolean): void {
    this.backgroundSuspended = false;
    if (this.muted) return;
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (shouldResumeMusic && !this.musicPaused && this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0.24, this.ctx.currentTime, 0.04);
    }
  }

  resumeMusic(): void {
    if (!this.musicPlaying) {
      this.startMusic();
      return;
    }
    this.musicPaused = false;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0.24, this.ctx.currentTime, 0.04);
    }
  }

  stopMusic(): void {
    this.musicPlaying = false;
    this.musicPaused = false;
    if (this.musicTimer !== null) {
      window.clearTimeout(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(0.24, this.ctx.currentTime, 0.02);
    }
    this.setJetpackActive(false);
  }

  private midiToFreq(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  /** Cinematic brass/horn voice: dual detuned sawtooth through an enveloped low-pass filter */
  private playBrassNote(midi: number, duration: number, volume: number, time: number, bright = 1): void {
    if (!this.ctx || !this.musicGain) return;
    const freq = this.midiToFreq(midi);

    const oscA = this.ctx.createOscillator();
    const oscB = this.ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, time);
    oscB.frequency.setValueAtTime(freq * 1.0045, time); // slight heroic chorus detune

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 1.8;
    const peakCutoff = Math.min(4400, freq * (4.2 * bright));
    filter.frequency.setValueAtTime(Math.max(260, freq * 1.15), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, peakCutoff), time + 0.032);
    filter.frequency.exponentialRampToValueAtTime(Math.max(280, freq * 1.6), time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.022);
    gain.gain.setValueAtTime(volume * 0.78, time + Math.max(0.03, duration * 0.65));
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.04);

    oscA.connect(filter);
    oscB.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.musicEchoSend) {
      gain.connect(this.musicEchoSend);
    }

    oscA.start(time);
    oscB.start(time);
    oscA.stop(time + duration + 0.06);
    oscB.stop(time + duration + 0.06);
  }

  /** Warm sustained adventure string/pad chord bed */
  private playPadChord(midis: number[], duration: number, volume: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, time);
    filter.frequency.linearRampToValueAtTime(1180, time + duration * 0.45);
    filter.frequency.linearRampToValueAtTime(640, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + Math.min(0.22, duration * 0.2));
    gain.gain.setValueAtTime(volume * 0.85, time + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.08);

    filter.connect(gain);
    gain.connect(this.musicGain);
    if (this.musicEchoSend) {
      gain.connect(this.musicEchoSend);
    }

    for (const midi of midis) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.midiToFreq(midi), time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + duration + 0.1);
    }
  }

  /** Tight driving mission bass (triangle sub + subtle filtered saw edge) */
  private playMissionBass(midi: number, duration: number, volume: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const freq = this.midiToFreq(midi);

    const sub = this.ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(freq, time);

    const edge = this.ctx.createOscillator();
    edge.type = 'sawtooth';
    edge.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(1100, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(110, freq * 1.6), time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration + 0.02);

    const edgeGain = this.ctx.createGain();
    edgeGain.gain.value = 0.42;

    sub.connect(gain);
    edge.connect(edgeGain);
    edgeGain.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);

    sub.start(time);
    edge.start(time);
    sub.stop(time + duration + 0.03);
    edge.stop(time + duration + 0.03);
  }

  /** Light tactical pulse arpeggio for forward momentum */
  private playPulseArp(midi: number, volume: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(this.midiToFreq(midi), time);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1600, time);
    filter.frequency.exponentialRampToValueAtTime(520, time + 0.08);

    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.09);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.1);
  }

  /** Punchy action kick drum */
  private playKick(volume: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(142, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  /** Deep war timpani / tom hit for cinematic bar downbeats */
  private playTimpani(midi: number, volume: number, time: number): void {
    if (!this.ctx || !this.musicGain) return;
    const freq = this.midiToFreq(midi);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq * 1.18, time);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, time + 0.28);
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.36);
    osc.connect(gain);
    gain.connect(this.musicGain);
    if (this.musicEchoSend) {
      gain.connect(this.musicEchoSend);
    }
    osc.start(time);
    osc.stop(time + 0.38);
  }

  /** Military marching snare drum (crisp noise + body tone) */
  private playSnare(volume: number, time: number, tight = false): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = tight ? 2400 : 1750;
    filter.Q.value = 0.85;
    const nGain = this.ctx.createGain();
    nGain.gain.setValueAtTime(volume, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + (tight ? 0.055 : 0.11));
    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.musicGain);
    if (!tight && this.musicEchoSend) {
      nGain.connect(this.musicEchoSend);
    }
    src.start(time);
    src.stop(time + 0.12);

    // Drum shell body
    const body = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195, time);
    body.frequency.exponentialRampToValueAtTime(115, time + 0.055);
    bGain.gain.setValueAtTime(volume * 0.45, time);
    bGain.gain.exponentialRampToValueAtTime(0.001, time + 0.065);
    body.connect(bGain);
    bGain.connect(this.musicGain);
    body.start(time);
    body.stop(time + 0.07);
  }

  /** Crisp hi-hat / tactical shaker */
  private playHat(volume: number, time: number, open = false): void {
    if (!this.ctx || !this.musicGain || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6200;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + (open ? 0.085 : 0.028));
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    src.start(time);
    src.stop(time + 0.095);
  }

  private playMusicStep(): void {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const step = this.musicStep % 64;
    const barStep = step % 16;
    const barIndex = Math.floor(step / 16); // 0..3 (4 full cinematic bars)
    this.musicStep++;

    // Each biome defines a root MIDI key, 4-bar chord progression (offsets from root),
    // and a heroic 32-step brass melody (0 = rest as -1) with subtle variation in bars 3-4.
    interface MissionTheme {
      root: number;
      chords: [number[], number[], number[], number[]];
      melody: number[]; // length 32, played over bars 0-1 and restated/lifted in bars 2-3
      bright: number;
    }

    const minor = (o: number) => [o, o + 3, o + 7];
    const major = (o: number) => [o, o + 4, o + 7];

    const themes: Record<BiomeId, MissionTheme> = {
      jungle: {
        // D minor heroic adventure (Indiana Jones / Contra jungle vibe)
        root: 50,
        chords: [minor(0), major(-4), major(-2), major(-5)], // Dm - Bb - C - A
        melody: [
          0, -1, 3, -1, 7, -1, -1, 5, 3, -1, 2, -1, 0, -1, -1, -1,
          0, -1, 3, -1, 7, -1, 10, -1, 9, -1, 7, -1, 5, -1, 7, -1,
        ],
        bright: 1.05,
      },
      military: {
        // E minor tactical commando march
        root: 52,
        chords: [minor(0), major(-4), major(-2), minor(0)], // Em - C - D - Em
        melody: [
          0, -1, 0, 7, 7, -1, 5, 3, 2, -1, 3, -1, 5, -1, -1, -1,
          7, -1, 7, 12, 10, -1, 7, 5, 3, -1, 5, 7, 5, -1, 2, -1,
        ],
        bright: 1.12,
      },
      desert: {
        // C minor / Phrygian exotic expedition
        root: 48,
        chords: [minor(0), major(1), major(-2), minor(0)], // Cm - Db - Bb - Cm
        melody: [
          0, -1, 1, 4, 7, -1, 4, 1, 0, -1, 4, 7, 8, -1, 7, -1,
          5, -1, 4, 1, 0, -1, 1, 4, 7, -1, 10, 8, 7, -1, 4, -1,
        ],
        bright: 1.0,
      },
      cave: {
        // D minor stealth suspense & discovery
        root: 50,
        chords: [minor(0), minor(5), major(-4), major(-5)], // Dm - Gm - Bb - A
        melody: [
          0, -1, -1, 3, 7, -1, -1, 5, 8, -1, 7, -1, 3, -1, -1, -1,
          0, -1, 3, 7, 12, -1, 10, -1, 7, -1, 5, -1, 4, -1, -1, -1,
        ],
        bright: 0.85,
      },
      snow: {
        // F# minor / A major sweeping alpine heroism
        root: 54,
        chords: [minor(0), major(3), major(-2), major(5)], // F#m - A - E - B
        melody: [
          0, -1, 7, -1, 12, -1, 10, 7, 5, -1, 7, -1, 10, -1, -1, -1,
          12, -1, 10, 7, 15, -1, 14, 12, 10, -1, 7, -1, 5, -1, 7, -1,
        ],
        bright: 1.08,
      },
      spaceship: {
        // C# minor urgent sci-fi strike mission
        root: 49,
        chords: [minor(0), major(-4), minor(5), major(-2)], // C#m - A - F#m - B
        melody: [
          0, 7, 10, -1, 12, -1, 10, 7, 3, 7, 10, -1, 12, -1, 15, -1,
          14, -1, 12, 10, 7, -1, 10, 12, 15, -1, 12, 10, 7, -1, 3, -1,
        ],
        bright: 1.2,
      },
      fortress: {
        // E minor heavy citadel assault
        root: 52,
        chords: [minor(0), minor(5), major(-4), major(-5)], // Em - Am - C - B
        melody: [
          0, -1, 0, -1, 7, -1, 3, 5, 7, -1, 10, -1, 7, -1, 5, -1,
          0, -1, 3, 5, 7, -1, 12, -1, 10, -1, 7, 5, 3, -1, 2, -1,
        ],
        bright: 1.15,
      },
      lava: {
        // F minor intense volcanic raid
        root: 53,
        chords: [minor(0), major(1), major(-2), major(-5)], // Fm - Gb - Eb - C
        melody: [
          0, -1, 1, 5, 8, -1, 7, -1, 5, -1, 1, 0, -1, 0, 5, 8,
          12, -1, 10, 8, 7, -1, 5, 8, 7, -1, 5, 3, 1, -1, 0, -1,
        ],
        bright: 1.18,
      },
      dark_base: {
        // D minor covert ops infiltration
        root: 50,
        chords: [minor(0), major(-4), minor(0), major(-5)], // Dm - Bb - Dm - A
        melody: [
          0, -1, 3, -1, 6, -1, 7, -1, 3, -1, 0, -1, -1, -1, 0, 2,
          3, -1, 7, -1, 10, -1, 9, -1, 7, -1, 6, -1, 3, -1, 2, -1,
        ],
        bright: 0.92,
      },
      final_world: {
        // G minor epic climax anthem
        root: 55,
        chords: [minor(0), major(-4), major(-2), major(5)], // Gm - Eb - F - C
        melody: [
          0, -1, 7, -1, 12, -1, 10, 7, 15, -1, 14, -1, 12, -1, 10, -1,
          7, -1, 10, -1, 12, -1, 15, -1, 19, -1, 15, 14, 12, -1, 10, -1,
        ],
        bright: 1.25,
      },
    };

    const bossTheme: MissionTheme = {
      root: 52, // E minor urgent boss showdown
      chords: [minor(0), major(1), minor(0), major(-5)], // Em - F - Em - B
      melody: [
        0, 0, 3, 6, 7, -1, 6, 3, 0, 0, 7, 10, 12, -1, 10, 7,
        1, 1, 4, 7, 8, -1, 7, 4, 0, 3, 6, 7, 12, -1, 10, 6,
      ],
      bright: 1.32,
    };

    const theme = this.bossMode ? bossTheme : themes[this.currentBiome];
    const chord = theme.chords[barIndex];
    const chordRoot = theme.root + chord[0];

    // 1. Sustained heroic pad chord at the start of every 16-step bar
    if (barStep === 0) {
      const barSec = (this.bossMode ? 0.112 : 0.128) * 16;
      const padNotes = chord.map((n) => theme.root + n);
      this.playPadChord(padNotes, barSec * 0.96, this.bossMode ? 0.085 : 0.075, now);
      // Deep timpani accent on bars 0 and 2 (or every bar in boss mode)
      if (barIndex % 2 === 0 || this.bossMode) {
        this.playTimpani(chordRoot - 12, this.bossMode ? 0.34 : 0.28, now);
      }
    }

    // 2. Heroic brass melody (plays 2-bar theme; lifted slightly in bars 2-3 for cinematic arc)
    const melIdx = step % 32;
    const melOffset = theme.melody[melIdx];
    if (melOffset !== -1) {
      const lift = barIndex >= 2 && (melIdx === 4 || melIdx === 12 || melIdx === 20 || melIdx === 28) ? 12 : 0;
      const midi = theme.root + 12 + melOffset + (lift && melOffset < 10 ? lift : 0);
      // Measure sustain until next note for smooth heroic phrasing
      let hold = 1;
      while (hold < 4 && theme.melody[(melIdx + hold) % 32] === -1) hold++;
      const stepSec = this.bossMode ? 0.112 : 0.128;
      this.playBrassNote(midi, hold * stepSec * 0.92, this.bossMode ? 0.16 : 0.145, now, theme.bright);
    }

    // 3. Driving tactical bassline (galloping action rhythm matching current chord root)
    const bassHit = this.bossMode
      ? barStep % 2 === 0
      : barStep === 0 || barStep === 3 || barStep === 6 || barStep === 8 || barStep === 11 || barStep === 14;
    if (bassHit) {
      const octaveBoost = barStep === 6 || barStep === 14 ? 12 : 0;
      this.playMissionBass(chordRoot - 12 + octaveBoost, 0.14, this.bossMode ? 0.34 : 0.3, now);
    }

    // 4. Subtle 16th-note pulse arpeggio on off-beats for nonstop mission tension
    if (barStep % 2 === 1) {
      const arpNote = theme.root + chord[barStep % 3] + (barStep > 8 ? 12 : 0);
      this.playPulseArp(arpNote, this.bossMode ? 0.048 : 0.036, now);
    }

    // 5. Full Military / Action Percussion
    // Punchy Kick
    const kickHit = this.bossMode
      ? barStep % 2 === 0 && (barStep === 0 || barStep === 2 || barStep === 4 || barStep === 8 || barStep === 10 || barStep === 12)
      : barStep === 0 || barStep === 6 || barStep === 8 || barStep === 13;
    if (kickHit) {
      this.playKick(this.bossMode ? 0.44 : 0.38, now);
    }

    // Military Marching Snare + tactical phrase-end rolls
    const isSnareMain = barStep === 4 || barStep === 12;
    const isSnareRoll = barIndex % 2 === 1 && (barStep === 14 || barStep === 15);
    if (isSnareMain) {
      this.playSnare(this.bossMode ? 0.28 : 0.22, now, false);
    } else if (isSnareRoll) {
      this.playSnare(0.14 + (barStep === 15 ? 0.06 : 0), now, true);
    } else if (barStep === 7 && this.bossMode) {
      this.playSnare(0.12, now, true);
    }

    // Driving Hi-Hat / Shaker
    if (barStep % 2 === 0) {
      this.playHat(barStep % 4 === 2 ? 0.075 : 0.045, now, barStep === 10);
    } else if (this.bossMode || barIndex >= 2) {
      this.playHat(0.032, now, false);
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + duration);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(volume, t + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + duration + 0.01);
  }

  private playNoise(duration: number, filterFreq: number, volume: number, type: BiquadFilterType = 'lowpass'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, t);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterFreq * 0.18), t + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(t);
    src.stop(t + duration + 0.02);
  }

  playShoot(weapon: WeaponId): void {
    if (!this.ctx || this.muted || this.backgroundSuspended) return;
    // Throttle rapid-fire audio node creation so shooting never stutters on mobile CPUs
    const nowMs = performance.now();
    const minGap = weapon === 'machine_gun' ? 88 : 55;
    if (nowMs - this.lastShootSfxMs < minGap) return;
    this.lastShootSfxMs = nowMs;
    switch (weapon) {
      case 'pistol':
        this.playTone(540, 140, 0.08, 'square', 0.22);
        this.playNoise(0.055, 2200, 0.16);
        break;
      case 'machine_gun':
        this.playTone(410 + Math.random() * 50, 110, 0.06, 'sawtooth', 0.18);
        this.playNoise(0.045, 2600, 0.18);
        break;
      case 'shotgun':
        this.playTone(220, 55, 0.18, 'sawtooth', 0.34);
        this.playNoise(0.22, 1600, 0.42);
        break;
      case 'laser':
        this.playTone(1350, 260, 0.13, 'sawtooth', 0.22);
        this.playTone(900, 420, 0.09, 'sine', 0.14);
        break;
      case 'rocket':
        this.playTone(180, 620, 0.16, 'triangle', 0.26);
        this.playNoise(0.24, 1400, 0.32, 'bandpass');
        break;
      case 'plasma_blast':
        this.playTone(720, 160, 0.24, 'sawtooth', 0.28);
        this.playTone(1440, 480, 0.18, 'sine', 0.22);
        this.playNoise(0.12, 3200, 0.14, 'highpass');
        break;
      case 'fireball':
        this.playTone(300, 95, 0.22, 'sawtooth', 0.26);
        this.playNoise(0.26, 980, 0.36, 'bandpass');
        break;
      case 'missile':
        [0, 0.055, 0.11].forEach((delay) => {
          this.playTone(260, 920, 0.14, 'triangle', 0.2, delay);
        });
        this.playNoise(0.22, 1800, 0.26, 'bandpass');
        break;
      case 'ultimate':
        this.playTone(120, 960, 0.35, 'sawtooth', 0.38);
        this.playTone(240, 1420, 0.35, 'square', 0.24, 0.06);
        this.playTone(960, 80, 0.55, 'sawtooth', 0.34, 0.24);
        this.playNoise(0.55, 1600, 0.45, 'lowpass');
        break;
    }
  }

  playEnemyShoot(): void {
    this.playTone(320, 120, 0.075, 'square', 0.11);
  }

  playJump(): void {
    this.playTone(210, 520, 0.14, 'square', 0.18);
  }

  playSpring(): void {
    this.playTone(220, 880, 0.24, 'triangle', 0.26);
  }

  playLand(): void {
    this.playNoise(0.05, 500, 0.12);
  }

  setJetpackActive(active: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    if (active && !this.muted) {
      if (!this.jetpackOsc) {
        this.jetpackOsc = this.ctx.createOscillator();
        this.jetpackGain = this.ctx.createGain();
        this.jetpackOsc.type = 'sawtooth';
        this.jetpackOsc.frequency.value = 88;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 420;
        this.jetpackGain.gain.value = 0.001;
        this.jetpackOsc.connect(filter);
        filter.connect(this.jetpackGain);
        this.jetpackGain.connect(this.sfxGain);
        this.jetpackOsc.start();
      }
      this.jetpackGain?.gain.setTargetAtTime(0.16, this.ctx.currentTime, 0.03);
      this.jetpackOsc.frequency.setTargetAtTime(92 + Math.random() * 18, this.ctx.currentTime, 0.03);
    } else if (this.jetpackGain) {
      this.jetpackGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
    }
  }

  playCoin(): void {
    this.playTone(988, 988, 0.06, 'square', 0.15);
    this.playTone(1319, 1319, 0.12, 'square', 0.16, 0.055);
  }

  playBlockBump(): void {
    this.playTone(160, 320, 0.08, 'triangle', 0.24);
  }

  playPowerup(): void {
    [523, 659, 784, 1047].forEach((f, i) => {
      this.playTone(f, f * 1.02, 0.12, 'square', 0.16, i * 0.06);
    });
  }

  playExtraLife(): void {
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => {
      this.playTone(f, f, 0.11, 'square', 0.18, i * 0.065);
    });
  }

  playRescue(): void {
    [659, 784, 988, 1319].forEach((f, i) => {
      this.playTone(f, f, 0.13, 'triangle', 0.24, i * 0.07);
    });
  }

  playPipe(): void {
    this.playTone(340, 120, 0.18, 'square', 0.2);
    this.playTone(260, 90, 0.2, 'square', 0.18, 0.12);
  }

  playGrenadeThrow(): void {
    this.playTone(280, 560, 0.1, 'triangle', 0.2);
  }

  playBounce(): void {
    this.playTone(200, 120, 0.05, 'triangle', 0.16);
  }

  playExplosion(big = false): void {
    this.playNoise(big ? 0.55 : 0.32, big ? 950 : 1200, big ? 0.58 : 0.42);
    this.playTone(big ? 140 : 180, 32, big ? 0.48 : 0.28, 'sawtooth', big ? 0.36 : 0.24);
  }

  playHit(): void {
    this.playTone(260, 95, 0.055, 'square', 0.14);
  }

  playPlayerHurt(): void {
    this.playTone(300, 75, 0.22, 'sawtooth', 0.28);
    this.playNoise(0.14, 1100, 0.2);
  }

  playCheckpoint(): void {
    [440, 554, 659, 880].forEach((f, i) => {
      this.playTone(f, f, 0.14, 'square', 0.16, i * 0.07);
    });
  }

  playBossWarning(): void {
    this.playTone(150, 90, 0.28, 'sawtooth', 0.3);
    this.playTone(150, 90, 0.28, 'sawtooth', 0.3, 0.32);
  }

  playVictory(): void {
    [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => {
      this.playTone(f, f, i === 6 ? 0.38 : 0.12, 'square', 0.2, i * 0.09);
    });
  }

  playGameOver(): void {
    [392, 349, 330, 262].forEach((f, i) => {
      this.playTone(f, f * 0.94, 0.24, 'sawtooth', 0.2, i * 0.18);
    });
  }

  playWeaponSwitch(): void {
    this.playTone(480, 760, 0.06, 'square', 0.12);
  }
}

export const gameAudio = new GameAudio();
