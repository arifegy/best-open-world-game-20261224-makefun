// Solmere Vale - procedural WebAudio: wind, waves, footsteps, chimes,
// and a gentle pentatonic ambient pluck melody. No audio files needed.

let ctx = null;
let master = null;
let muted = false;
let melodyTimer = null;
let stepSide = 1;

const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25];

export function startAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(ctx.destination);
  startWindAndWaves();
  scheduleMelody();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.linearRampToValueAtTime(muted ? 0 : 0.55, ctx.currentTime + 0.25);
  return muted;
}
export function isMuted() { return muted; }

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1;
    last = last * 0.72 + white * 0.28; // soften into a whoosh
    data[i] = last * 1.6;
  }
  return buffer;
}

function startWindAndWaves() {
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(4);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 480;
  filter.Q.value = 0.55;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  // Slow LFO so the wind breathes like waves on the shore.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  const lfoFilter = ctx.createOscillator();
  lfoFilter.frequency.value = 0.05;
  const lfoFilterGain = ctx.createGain();
  lfoFilterGain.gain.value = 190;
  lfoFilter.connect(lfoFilterGain);
  lfoFilterGain.connect(filter.frequency);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start();
  lfo.start();
  lfoFilter.start();
}

function pluck(freq, when, volume, decay = 2.6) {
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.value = freq;
  const harmonic = ctx.createOscillator();
  harmonic.type = "sine";
  harmonic.frequency.value = freq * 2;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, when);
  gain.gain.linearRampToValueAtTime(volume, when + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + decay);
  const harmonicGain = ctx.createGain();
  harmonicGain.gain.value = 0.32;
  osc.connect(gain);
  harmonic.connect(harmonicGain);
  harmonicGain.connect(gain);
  gain.connect(master);
  osc.start(when);
  harmonic.start(when);
  osc.stop(when + decay + 0.1);
  harmonic.stop(when + decay + 0.1);
}

function scheduleMelody() {
  let noteIndex = 3;
  const playNext = () => {
    if (!ctx) return;
    if (!muted && Math.random() > 0.22) {
      noteIndex = Math.max(0, Math.min(PENTATONIC.length - 1,
        noteIndex + Math.floor(Math.random() * 5) - 2));
      pluck(PENTATONIC[noteIndex], ctx.currentTime + 0.05, 0.055);
      if (Math.random() < 0.3) {
        pluck(PENTATONIC[Math.max(0, noteIndex - 2)], ctx.currentTime + 0.42, 0.035);
      }
    }
    melodyTimer = setTimeout(playNext, 2100 + Math.random() * 2600);
  };
  melodyTimer = setTimeout(playNext, 1200);
}

export function playChime() {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    pluck(freq, now + i * 0.13, 0.11, 3.2);
  });
}

export function playDiscover() {
  if (!ctx || muted) return;
  const now = ctx.currentTime;
  pluck(659.25, now, 0.09, 2.2);
  pluck(987.77, now + 0.16, 0.08, 2.6);
}

export function playClick() {
  if (!ctx || muted) return;
  pluck(880, ctx.currentTime, 0.05, 0.35);
}

export function playStep(running) {
  if (!ctx || muted) return;
  stepSide *= -1;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(0.14);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = running ? 620 : 460;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(running ? 0.11 : 0.07, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
  const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  source.connect(filter);
  filter.connect(gain);
  if (pan) {
    pan.pan.value = stepSide * 0.18;
    gain.connect(pan);
    pan.connect(master);
  } else {
    gain.connect(master);
  }
  source.start(now);
  source.stop(now + 0.16);
}

export function playSplash() {
  if (!ctx || muted) return;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(0.5);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 900;
  const gain = ctx.createGain();
  const now = ctx.currentTime;
  gain.gain.setValueAtTime(0.12, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(now);
  source.stop(now + 0.5);
}
