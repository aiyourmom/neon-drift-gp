// Procedural sound, no audio files: an engine hum that follows speed, a filtered hiss while
// drifting, a beep for the countdown and a chime when a lap lands. Everything is WebAudio
// oscillators, started on the first key or pointer press so a silent page stays silent.
export function createAudio() {
  const audio = {
    context: null,
    engine: null,
    engineGain: null,
    noise: null,
    noiseGain: null,
    enabled: false,
  };

  function ensure() {
    if (audio.context) {
      if (audio.context.state === 'suspended') audio.context.resume().catch(() => {});
      return audio.context !== null;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      const ctx = new Ctx();
      audio.context = ctx;
      const engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      noise.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const noiseGain = ctx.createGain();
      noiseGain.gain.value = 0;
      noise.connect(filter);
      filter.connect(noiseGain);
      noiseGain.connect(ctx.destination);
      noise.start();
      audio.engine = engine;
      audio.engineGain = engineGain;
      audio.noise = noise;
      audio.noiseGain = noiseGain;
      audio.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  audio.unlock = function unlock() {
    ensure();
  };

  /** Follow the car: engine pitch rises with speed, the hiss opens while drifting. */
  audio.drive = function drive(speed, topSpeed, drifting, racing) {
    if (!audio.context || !audio.enabled) return;
    const t = audio.context.currentTime;
    const ratio = Math.max(0, Math.min(1, speed / topSpeed));
    audio.engine.frequency.setTargetAtTime(55 + ratio * 165, t, 0.06);
    audio.engineGain.gain.setTargetAtTime(racing ? 0.035 + ratio * 0.05 : 0, t, 0.1);
    audio.noiseGain.gain.setTargetAtTime(drifting ? 0.06 : 0, t, 0.08);
  };

  function tone(freq, when, length, gainValue, type) {
    if (!audio.context || !audio.enabled) return;
    const ctx = audio.context;
    const osc = ctx.createOscillator();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(gainValue, when + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, when + length);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(when);
    osc.stop(when + length + 0.05);
  }

  audio.beep = function beep(high) {
    if (!ensure()) return;
    tone(high ? 880 : 440, audio.context.currentTime, 0.18, 0.12);
  };

  audio.lapChime = function lapChime() {
    if (!ensure()) return;
    const now = audio.context.currentTime;
    tone(660, now, 0.16, 0.1);
    tone(990, now + 0.12, 0.24, 0.1);
  };

  audio.stop = function stop() {
    if (!audio.context) return;
    audio.engineGain.gain.setTargetAtTime(0, audio.context.currentTime, 0.05);
    audio.noiseGain.gain.setTargetAtTime(0, audio.context.currentTime, 0.05);
  };

  return audio;
}
