// Səs mühərriki — bütün səslər Web Audio ilə real vaxtda sintez olunur (heç bir fayl lazım deyil)

const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
// Pentatonik (major) — hər təmizləmədə ahəngdar səslənir
const PENTA = [0, 2, 4, 7, 9];
function pentaNote(base, step) {
  const oct = Math.floor(step / PENTA.length);
  const idx = ((step % PENTA.length) + PENTA.length) % PENTA.length;
  return base + oct * 12 + PENTA[idx];
}

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.sfxOn = true;
    this.musicOn = true;
    this.musicVolume = 0.5;
    this._music = null;
    this._lastTick = 0;
  }

  // İlk toxunuşda çağırılmalıdır (brauzer siyasəti)
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      this._build();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    if (this.musicOn) this._startMusic();
  }

  _build() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    this.master.connect(comp);
    comp.connect(ctx.destination);

    this.sfx = ctx.createGain();
    this.sfx.gain.value = this.sfxOn ? 0.85 : 0;
    this.sfx.connect(this.master);

    this.musicBus = ctx.createGain();
    this.musicBus.gain.value = 0;
    this.musicBus.connect(this.master);

    // Reverb (yaradılmış impuls)
    this.reverb = ctx.createConvolver();
    this.reverb.buffer = this._impulse(1.8, 2.6);
    this.reverbWet = ctx.createGain();
    this.reverbWet.gain.value = 0.22;
    this.reverb.connect(this.reverbWet);
    this.reverbWet.connect(this.master);

    this.sfxVerb = ctx.createGain();
    this.sfxVerb.gain.value = this.sfxOn ? 1 : 0;
    this.sfxVerb.connect(this.reverb);

    // Musiqi üçün gecikmə (echo)
    this.delay = ctx.createDelay(1.5);
    this.delay.delayTime.value = 0.42;
    this.delayFb = ctx.createGain();
    this.delayFb.gain.value = 0.32;
    const delayLp = ctx.createBiquadFilter();
    delayLp.type = 'lowpass';
    delayLp.frequency.value = 2400;
    this.delay.connect(delayLp);
    delayLp.connect(this.delayFb);
    this.delayFb.connect(this.delay);
    delayLp.connect(this.musicBus);

    // Küy buferi (bir dəfə yaradılır, təkrar istifadə olunur)
    const len = ctx.sampleRate * 1;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }

  _impulse(seconds, decay) {
    const ctx = this.ctx;
    const rate = ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  setSfx(on) {
    this.sfxOn = on;
    if (this.ctx) {
      this.sfx.gain.setTargetAtTime(on ? 0.85 : 0, this.ctx.currentTime, 0.02);
      this.sfxVerb.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.02);
    }
  }

  setMusic(on) {
    this.musicOn = on;
    if (!this.ctx) return;
    if (on) this._startMusic();
    else this._stopMusic();
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  // ─── Əsas qurucular ───
  _tone({ type = 'sine', freq = 440, freqEnd = 0, t = 0, dur = 0.2, attack = 0.005, gain = 0.2, verb = 0, detune = 0, dest = null }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + dur);
    if (detune) osc.detune.value = detune;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest || this.sfx);
    if (verb > 0) {
      const v = ctx.createGain();
      v.gain.value = verb;
      g.connect(v);
      v.connect(this.sfxVerb);
    }
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _noise({ t = 0, dur = 0.2, type = 'bandpass', freq = 1000, freqEnd = 0, q = 1, gain = 0.2, attack = 0.005, verb = 0 }) {
    const ctx = this.ctx;
    const t0 = ctx.currentTime + t;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(freq, t0);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfx);
    if (verb > 0) {
      const v = ctx.createGain();
      v.gain.value = verb;
      g.connect(v);
      v.connect(this.sfxVerb);
    }
    src.start(t0, Math.random() * 0.5);
    src.stop(t0 + dur + 0.02);
  }

  _bell(midi, t, gain = 0.16, dur = 0.7, verb = 0.5) {
    const f = mtof(midi);
    this._tone({ type: 'sine', freq: f, t, dur, attack: 0.004, gain, verb });
    this._tone({ type: 'sine', freq: f * 2.0, t, dur: dur * 0.55, attack: 0.003, gain: gain * 0.35, verb });
    this._tone({ type: 'triangle', freq: f * 3.01, t, dur: dur * 0.25, attack: 0.002, gain: gain * 0.12, verb });
  }

  _can() {
    return this.ctx && this.sfxOn && this.ctx.state === 'running';
  }

  // ─── Oyun səsləri ───
  click() {
    if (!this._can()) return;
    this._tone({ type: 'sine', freq: 880, freqEnd: 1320, dur: 0.05, gain: 0.08 });
  }

  pick() {
    if (!this._can()) return;
    this._tone({ type: 'sine', freq: 480, freqEnd: 820, dur: 0.09, gain: 0.16 });
    this._tone({ type: 'triangle', freq: 1640, dur: 0.05, gain: 0.025, t: 0.01 });
  }

  tick() {
    if (!this._can()) return;
    const now = this.ctx.currentTime;
    if (now - this._lastTick < 0.045) return;
    this._lastTick = now;
    this._tone({ type: 'sine', freq: 1500 + Math.random() * 120, dur: 0.025, gain: 0.025 });
  }

  place(size = 4) {
    if (!this._can()) return;
    const v = 1 + (Math.random() - 0.5) * 0.08;
    const low = 200 - Math.min(size, 9) * 8;
    this._tone({ type: 'triangle', freq: low * v, freqEnd: low * 0.5 * v, dur: 0.13, gain: 0.42 });
    this._tone({ type: 'sine', freq: 340 * v, freqEnd: 260 * v, dur: 0.07, gain: 0.12 });
    this._noise({ type: 'bandpass', freq: 2600, q: 1.2, dur: 0.035, gain: 0.12 });
  }

  invalid() {
    if (!this._can()) return;
    this._tone({ type: 'sine', freq: 320, freqEnd: 170, dur: 0.16, gain: 0.12 });
  }

  clear(lines, combo) {
    if (!this._can()) return;
    const base = 72 + Math.min(combo, 10) * 2; // seriyaya görə tonu qaldır
    const notes = 2 + Math.min(lines, 5);
    for (let i = 0; i < notes; i++) {
      this._bell(pentaNote(base, i * 2 - 2), i * 0.055, 0.13 + lines * 0.012, 0.8, 0.6);
    }
    // parıltı "şşş"
    this._noise({ type: 'highpass', freq: 3500, freqEnd: 9000, q: 0.7, dur: 0.45, attack: 0.05, gain: 0.06 + lines * 0.012, verb: 0.4 });
    if (lines >= 2) {
      this._tone({ type: 'sine', freq: 120, freqEnd: 48, dur: 0.35, gain: 0.32 + Math.min(lines, 4) * 0.05 });
    }
  }

  combo(n) {
    if (!this._can()) return;
    const base = 76 + Math.min(n, 12);
    for (let i = 0; i < 3; i++) this._bell(base + i * 4, 0.12 + i * 0.06, 0.09, 0.5, 0.6);
  }

  perfect() {
    if (!this._can()) return;
    const seq = [60, 64, 67, 72, 76, 79, 84, 88];
    seq.forEach((m, i) => this._bell(m, i * 0.07, 0.14, 1.2, 0.8));
    this._noise({ type: 'highpass', freq: 4000, freqEnd: 11000, dur: 1.2, attack: 0.2, gain: 0.08, verb: 0.6 });
    this._tone({ type: 'sine', freq: 90, freqEnd: 40, dur: 0.6, gain: 0.4 });
  }

  record() {
    if (!this._can()) return;
    const seq = [67, 72, 76, 79, 84];
    seq.forEach((m, i) => this._bell(m, i * 0.09, 0.15, 1.0, 0.7));
    this._bell(88, 0.5, 0.12, 1.4, 0.9);
  }

  coin() {
    if (!this._can()) return;
    this._bell(95, 0, 0.08, 0.25, 0.3);
    this._bell(100, 0.07, 0.08, 0.4, 0.3);
  }

  reward() {
    if (!this._can()) return;
    [72, 76, 79, 84, 88].forEach((m, i) => this._bell(m, i * 0.06, 0.12, 0.9, 0.7));
  }

  bomb() {
    if (!this._can()) return;
    this._noise({ type: 'lowpass', freq: 1800, freqEnd: 90, q: 0.8, dur: 0.75, attack: 0.004, gain: 0.55 });
    this._tone({ type: 'sine', freq: 95, freqEnd: 28, dur: 0.6, gain: 0.6 });
    this._tone({ type: 'triangle', freq: 220, freqEnd: 60, dur: 0.25, gain: 0.2 });
  }

  whoosh() {
    if (!this._can()) return;
    this._noise({ type: 'bandpass', freq: 400, freqEnd: 2600, q: 1.5, dur: 0.35, attack: 0.08, gain: 0.18 });
    this._bell(84, 0.18, 0.06, 0.4, 0.5);
  }

  undo() {
    if (!this._can()) return;
    this._noise({ type: 'bandpass', freq: 2400, freqEnd: 500, q: 1.5, dur: 0.3, attack: 0.05, gain: 0.15 });
    this._tone({ type: 'sine', freq: 700, freqEnd: 420, dur: 0.2, gain: 0.1 });
  }

  gameOver() {
    if (!this._can()) return;
    const seq = [76, 72, 69, 64, 60];
    seq.forEach((m, i) => {
      this._tone({ type: 'triangle', freq: mtof(m), t: i * 0.16, dur: 0.6, gain: 0.12, verb: 0.6 });
      this._tone({ type: 'sine', freq: mtof(m - 12), t: i * 0.16, dur: 0.6, gain: 0.08, verb: 0.4 });
    });
  }

  levelUp() {
    if (!this._can()) return;
    [60, 67, 72, 76, 79, 84].forEach((m, i) => this._bell(m, i * 0.07, 0.13, 1.1, 0.8));
  }

  // ─── Fon musiqisi (generativ, sakit ambient) ───
  _startMusic() {
    if (!this.ctx || this._music) {
      if (this._music && this.ctx) this.musicBus.gain.setTargetAtTime(0.16 * this.musicVolume * 2, this.ctx.currentTime, 0.8);
      return;
    }
    const ctx = this.ctx;
    this.musicBus.gain.cancelScheduledValues(ctx.currentTime);
    this.musicBus.gain.setTargetAtTime(0.16 * this.musicVolume * 2, ctx.currentTime, 1.2);
    const bpm = 72;
    const eighth = 60 / bpm / 2;
    const chords = [
      { root: 45, pad: [57, 60, 64, 71] }, // Am9
      { root: 41, pad: [53, 57, 60, 64] }, // Fmaj7
      { root: 48, pad: [55, 60, 62, 64] }, // Cadd9
      { root: 43, pad: [55, 59, 62, 66] }, // G6/#
    ];
    const melody = [69, 72, 74, 76, 79, 81, 84, 86];
    const state = { next: ctx.currentTime + 0.1, step: 0, mel: 3, rest: 0 };
    const schedule = () => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      // arxa planda gecikmə olarsa, buraxılmış notları çalma (səs partlayışı olmasın)
      if (state.next < ctx.currentTime - 0.05) state.next = ctx.currentTime + 0.05;
      while (state.next < ctx.currentTime + 0.5) {
        const t = state.next;
        const bar = Math.floor(state.step / 16) % chords.length;
        const inBar = state.step % 16;
        const ch = chords[bar];
        if (inBar === 0) {
          ch.pad.forEach((m, i) => this._pad(mtof(m), t + i * 0.04, eighth * 16));
          this._pad(mtof(ch.root), t, eighth * 16, 0.09, 'sine');
        }
        if (inBar === 8) this._pad(mtof(ch.root + 12), t, eighth * 8, 0.04, 'sine');
        // pluck melodiyası
        if (state.rest > 0) state.rest--;
        else if (Math.random() < (inBar % 4 === 0 ? 0.55 : 0.28)) {
          state.mel = Math.max(0, Math.min(melody.length - 1, state.mel + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
          this._pluck(mtof(melody[state.mel]), t);
          if (Math.random() < 0.3) state.rest = 2;
        }
        state.next += eighth;
        state.step++;
      }
    };
    schedule();
    this._music = setInterval(schedule, 150);
  }

  _stopMusic() {
    if (this._music) {
      clearInterval(this._music);
      this._music = null;
    }
    if (this.ctx) {
      this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicBus.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3);
    }
  }

  _pad(freq, t0, dur, gain = 0.05, type = 'triangle') {
    const ctx = this.ctx;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 1100;
    f.Q.value = 0.4;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + Math.min(1.6, dur * 0.3));
    g.gain.setValueAtTime(gain, t0 + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 1.2);
    f.connect(g);
    g.connect(this.musicBus);
    const send = ctx.createGain();
    send.gain.value = 0.5;
    g.connect(send);
    send.connect(this.reverb);
    for (const det of [-7, 7]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = det;
      o.connect(f);
      o.start(t0);
      o.stop(t0 + dur + 1.3);
    }
  }

  _pluck(freq, t0) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = freq;
    const o2 = ctx.createOscillator();
    o2.type = 'triangle';
    o2.frequency.value = freq * 2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.07, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.9);
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;
    o.connect(g);
    o2.connect(g2);
    g2.connect(g);
    g.connect(this.musicBus);
    g.connect(this.delay);
    const send = ctx.createGain();
    send.gain.value = 0.6;
    g.connect(send);
    send.connect(this.reverb);
    o.start(t0);
    o2.start(t0);
    o.stop(t0 + 1);
    o2.stop(t0 + 1);
  }
}

export const audio = new AudioEngine();
