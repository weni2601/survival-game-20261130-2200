// Original sounds, synthesised live with WebAudio — no audio files, no network. Every sound
// is a few oscillators or a burst of filtered noise. Audio starts only after the player's
// first gesture (browsers forbid it before), and every call is guarded: silence is always
// better than a crash.

export function createAudio() {
  let context = null;
  let master = null;
  let fireGain = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      if (!AC) return false;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.25;
      master.connect(context.destination);
      // The campfire's crackle: looped noise, quiet, gated by distance in play().
      const len = context.sampleRate * 2;
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = context.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      fireGain = context.createGain();
      fireGain.gain.value = 0;
      noise.connect(filter);
      filter.connect(fireGain);
      fireGain.connect(master);
      noise.start();
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || context.state === 'suspended') return;
    try {
      const t = context.currentTime;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Silence on failure.
    }
  }

  function thud(vol) {
    if (!ensure() || context.state === 'suspended') return;
    try {
      const t = context.currentTime;
      const len = context.sampleRate * 0.12;
      const buffer = context.createBuffer(1, len, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = context.createBufferSource();
      src.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 300;
      const gain = context.createGain();
      gain.gain.value = vol;
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t);
    } catch {
      // Silence on failure.
    }
  }

  return {
    /** Call on the first user gesture so the context is allowed to start. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    chop() { thud(0.7); tone(140, 0.08, 'triangle', 0.25, 70); },
    pickup() { tone(660, 0.09, 'sine', 0.3, 990); },
    craft() { tone(523, 0.1, 'sine', 0.25); setTimeout(() => tone(659, 0.1, 'sine', 0.25), 90); setTimeout(() => tone(784, 0.16, 'sine', 0.25), 180); },
    eat() { tone(440, 0.08, 'sine', 0.25, 330); setTimeout(() => tone(554, 0.1, 'sine', 0.22), 90); },
    hurt() { tone(220, 0.25, 'sawtooth', 0.3, 90); },
    wolfDown() { tone(300, 0.3, 'square', 0.2, 120); },
    swing() { tone(900, 0.07, 'sine', 0.12, 300); },
    night() { tone(196, 0.5, 'sine', 0.2, 147); setTimeout(() => tone(147, 0.6, 'sine', 0.18), 250); },
    dawn() { tone(392, 0.3, 'sine', 0.2); setTimeout(() => tone(523, 0.4, 'sine', 0.2), 200); },
    fail() { tone(160, 0.15, 'square', 0.15, 110); },
    /** The fire's crackle follows how close the player stands to a campfire (0..1). */
    setFireLevel(level) {
      if (fireGain === null || context === null) return;
      try {
        fireGain.gain.setTargetAtTime(level * 0.12, context.currentTime, 0.2);
      } catch {
        // Silence on failure.
      }
    },
  };
}
