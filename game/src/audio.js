// audio.js — synth WebAudio, tanpa file suara.
// Semua bunyi dibuat dari osilator + noise buffer saat dibutuhkan; AudioContext
// baru dibuat pada gestur pertama (klik / tombol) supaya tidak diblokir browser.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  // Nada pendek dengan pitch jatuh.
  tone(freq, dur, type, vol, slideTo) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // Desis noise pendek (pukulan / tebasan).
  noise(dur, vol, filterFreq) {
    const ctx = this.ensure();
    if (!ctx || this.muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'hit': // pukulan kena: debuk rendah + desis
        this.tone(160, 0.12, 'sine', 0.5, 60);
        this.noise(0.08, 0.35, 900);
        break;
      case 'swing': // ayunan pedang: desis naik
        this.noise(0.12, 0.2, 2400);
        break;
      case 'block': // denting perisai
        this.tone(720, 0.1, 'square', 0.18, 420);
        this.tone(1080, 0.07, 'triangle', 0.12, 700);
        break;
      case 'fire': // fireball: whoosh api
        this.noise(0.35, 0.3, 500);
        this.tone(220, 0.3, 'sawtooth', 0.12, 90);
        break;
      case 'shield': // frost shield: denting es
        this.tone(1180, 0.18, 'sine', 0.2, 1560);
        this.tone(1560, 0.22, 'sine', 0.12, 1900);
        break;
      case 'ko': // KO: dentuman besar
        this.tone(90, 0.5, 'sine', 0.7, 35);
        this.noise(0.4, 0.5, 300);
        break;
      case 'round': // bel ronde
        this.tone(880, 0.25, 'sine', 0.25);
        setTimeout(() => this.tone(880, 0.25, 'sine', 0.25), 180);
        break;
      case 'select': // pilih menu
        this.tone(660, 0.08, 'triangle', 0.2, 880);
        break;
      default:
        break;
    }
  }
}
