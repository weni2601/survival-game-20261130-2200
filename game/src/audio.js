// Emberwood — all sound is synthesised with WebAudio. No audio files,
// no network, just short oscillator blips and filtered noise.
export function createAudio() {
  let ctx = null;
  let master = null;
  let crackleTimer = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function blip(freqFrom, freqTo, seconds, type, volume) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noiseBurst(seconds, filterFreq, volume) {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    const t0 = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    chop() {
      noiseBurst(0.09, 900, 0.5);
      blip(190, 90, 0.08, 'triangle', 0.35);
    },
    pickup() {
      blip(660, 990, 0.09, 'sine', 0.4);
    },
    craft() {
      blip(330, 520, 0.12, 'triangle', 0.4);
      setTimeout(() => blip(520, 780, 0.12, 'triangle', 0.35), 110);
    },
    eat() {
      blip(300, 180, 0.1, 'sine', 0.4);
      setTimeout(() => blip(280, 170, 0.1, 'sine', 0.35), 130);
    },
    bite() {
      noiseBurst(0.16, 500, 0.7);
      blip(140, 60, 0.18, 'sawtooth', 0.4);
    },
    growl() {
      blip(90, 55, 0.5, 'sawtooth', 0.22);
    },
    dawn() {
      blip(392, 392, 0.25, 'sine', 0.3);
      setTimeout(() => blip(523, 523, 0.3, 'sine', 0.3), 220);
      setTimeout(() => blip(659, 659, 0.4, 'sine', 0.3), 440);
    },
    startFireCrackle() {
      if (crackleTimer || !ensure()) return;
      crackleTimer = setInterval(() => {
        if (Math.random() < 0.6) noiseBurst(0.05, 1400, 0.12);
      }, 240);
    },
    stopFireCrackle() {
      if (crackleTimer) {
        clearInterval(crackleTimer);
        crackleTimer = null;
      }
    },
  };
}
