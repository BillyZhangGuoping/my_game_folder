/* ============ 枪 VS 鸟 - 音效引擎（Web Audio） ============ */
const AudioSys = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch (e) { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  // 基础音效：tone(freqStart, freqEnd, duration, type, volume)
  function tone(f0, f1, dur, type, vol) {
    if (muted || !ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(Math.max(30, f0), t);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // 白噪声短促爆破（用于击中/爆炸）
  function noise(dur, vol, filterFreq) {
    if (muted || !ctx) return;
    const t = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(t);
  }

  return {
    init() { ensure(); },
    unlock() { ensure(); },

    shoot() { tone(760, 300, 0.12, 'square', 0.055); noise(0.04, 0.03, 2400); },
    hit() { noise(0.22, 0.22, 900); tone(320, 90, 0.3, 'sawtooth', 0.12); },
    star() { tone(660, 660, 0.09, 'sine', 0.14); setTimeout(() => tone(990, 990, 0.12, 'sine', 0.14), 80); },
    combo(level) { tone(420 + Math.min(level, 12) * 40, 620, 0.08, 'triangle', 0.07); },
    levelup() { tone(440, 880, 0.25, 'triangle', 0.12); setTimeout(() => tone(660, 1320, 0.2, 'triangle', 0.09), 90); },
    buy() { tone(523, 523, 0.08, 'sine', 0.13); setTimeout(() => tone(659, 659, 0.08, 'sine', 0.13), 80); setTimeout(() => tone(784, 784, 0.14, 'sine', 0.13), 160); },
    equip() { tone(520, 760, 0.1, 'triangle', 0.1); },
    over() { tone(520, 140, 0.6, 'sawtooth', 0.1); noise(0.4, 0.12, 600); },
    ui() { tone(500, 700, 0.06, 'sine', 0.07); },
    deny() { tone(220, 160, 0.16, 'square', 0.08); },

    setMuted(m) { muted = !!m; },
    isMuted() { return muted; }
  };
})();