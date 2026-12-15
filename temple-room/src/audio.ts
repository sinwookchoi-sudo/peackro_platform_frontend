// 모든 소리는 Web Audio 로 합성한다 (음원 파일 없음).
class TempleAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = false;

  private init() {
    if (this.ctx) return;
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    this.startWind();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (on) this.init();
    if (!this.ctx || !this.master) return;
    void this.ctx.resume();
    this.master.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.15);
  }

  private ready() {
    return this.enabled && this.ctx && this.master ? { ctx: this.ctx, out: this.master } : null;
  }

  private startWind() {
    const ctx = this.ctx!;
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
      d[i] = last * 3.5;
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(lp).connect(g).connect(this.master!);
    src.start();
    lfo.start();
  }

  /** 범종: 비조화 배음 + 맥놀이(두 개의 아주 가까운 기음) */
  bell(vol = 1) {
    const a = this.ready();
    if (!a || vol <= 0.01) return;
    const { ctx, out } = a;
    const t = ctx.currentTime;
    const base = 82;
    const partials: [number, number, number][] = [
      [1, 0.5, 11], [1.006, 0.45, 11], [2.0, 0.3, 7], [2.76, 0.22, 6], [3.9, 0.12, 4], [5.4, 0.08, 3], [8.9, 0.04, 1.6],
    ];
    for (const [ratio, amp, decay] of partials) {
      const o = ctx.createOscillator();
      o.frequency.value = base * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp * vol * 0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + decay + 0.1);
    }
    this.noise(t, 0.08, 400, 0.3 * vol);
  }

  /** 목탁: 짧고 둥근 나무 소리 */
  moktak(vol = 1) {
    const a = this.ready();
    if (!a || vol <= 0.01) return;
    const { ctx, out } = a;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(720, t);
    o.frequency.exponentialRampToValueAtTime(380, t + 0.08);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.45 * vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.2);
    this.noise(t, 0.03, 1800, 0.15 * vol);
  }

  /** 맑은 풍경 소리 */
  chime(vol = 1) {
    const a = this.ready();
    if (!a || vol <= 0.01) return;
    const { ctx, out } = a;
    const t = ctx.currentTime;
    for (const [f, amp] of [[1318, 0.12], [1975, 0.07], [3150, 0.03]] as const) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f * (0.98 + Math.random() * 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(amp * vol, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 2.3);
    }
  }

  private noise(t: number, dur: number, freq: number, amp: number) {
    const ctx = this.ctx!;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = ctx.createBufferSource();
    s.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = amp;
    s.connect(bp).connect(g).connect(this.master!);
    s.start(t);
  }
}

export const audio = new TempleAudio();
