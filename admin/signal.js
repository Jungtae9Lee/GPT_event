// Shared score in milliseconds, measured from the presentation click.
export const lead = 80;
export const bellStep = 150;
export const beat = 220;
export const strike = lead + 2 * beat;
export const chime = strike + 340;

function fanfare(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(rate * 2.8), rate);
  const mix = new Float32Array(buffer.length);
  const { sin, exp, PI } = Math;
  function voice(start, length, render) {
    const first = Math.round((start * rate) / 1000);
    const count = Math.min(mix.length - first, Math.round(length * rate));
    for (let i = 0; i < count; i++) {
      mix[first + i] += render(i / rate) * Math.min(1, (count - i) / (rate * 0.055));
    }
  }
  function chord(start, notes, hold, volume, release = 0.13) {
    notes.forEach((midi, index) => {
      const hz = 440 * 2 ** ((midi - 69) / 12);
      voice(start + index * 2, hold + release, (t) => {
        const x = 2 * PI * hz * (t + 0.00011 * exp(-105 * t));
        const breath = (1 - exp(-105 * t)) * exp((-3 * Math.max(0, t - hold)) / release);
        const bright = 0.32 + 0.68 * exp(-8 * t);
        return (
          volume *
          breath *
          (sin(x) +
            0.28 * sin(x * 1.004) +
            bright * (0.51 * sin(2 * x) + 0.31 * sin(3 * x) + 0.16 * sin(4 * x) + 0.09 * sin(5 * x)))
        );
      });
    });
    voice(start, 0.39, (t) => {
      const x = 2 * PI * (73.4 * t + 1.6 * (1 - exp(-48 * t)));
      return volume * 3 * (1 - exp(-800 * t)) * exp(-14 * t) * (sin(x) + 0.47 * sin(2 * x));
    });
  }
  chord(0, [50, 57, 62, 66], 0.094, 0.052);
  chord(beat, [45, 57, 61, 67, 69], 0.094, 0.055);
  chord(2 * beat, [38, 50, 57, 62, 66, 74], 0.34, 0.073);
  // D major arpeggio with a sixth, answered by a softer tonic chord.
  [74, 78, 81, 83, 86].forEach((midi, i) => {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    voice(chime - lead + i * bellStep, 1.36, (t) => {
      const x = 2 * PI * hz * t;
      return (
        0.14 *
        (1 - exp(-420 * t)) *
        exp(-(i === 4 ? 2.75 : 6) * t) *
        (sin(x) + 0.27 * sin(1.002 * x) + exp(-10 * t) * (0.44 * sin(2.01 * x) + 0.23 * sin(3.96 * x)))
      );
    });
  });
  chord(chime - lead + 4 * bellStep, [50, 57, 66, 69, 74], 0.16, 0.038, 0.76);

  // Diffuse early reflections and bound the mix before the output.
  for (let side = 0; side < 2; side++) {
    const out = buffer.getChannelData(side);
    const a = Math.round(rate * (side ? 0.047 : 0.037));
    const b = Math.round(rate * (side ? 0.109 : 0.127));
    for (let i = 0; i < mix.length; i++) {
      const wet = (i >= a ? out[i - a] * 0.23 : 0) + (i >= b ? out[i - b] * 0.19 : 0);
      out[i] = 0.52 * Math.tanh((mix[i] + wet) * 1.95) * Math.min(1, (mix.length - i) / (rate * 0.14));
    }
  }
  return buffer;
}

export function signal() {
  let context, buffer, source, pending;
  function stop() {
    clearTimeout(pending);
    if (source) {
      source.stop();
      source.disconnect();
      source = null;
    }
  }

  // Resume only in a user gesture. Never queue a missed cue for later.
  function prepare() {
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state !== "running") context.resume().catch(() => {});
      buffer ??= fanfare(context);
      return true;
    } catch {
      return false;
    }
  }
  function play(blocked) {
    stop();
    const deadline = performance.now() + lead + 90;
    pending = setTimeout(() => {
      if (document.hidden) return;
      if (performance.now() > deadline) return blocked();
      try {
        if (context?.state !== "running" || !buffer) return blocked();
        const note = context.createBufferSource();
        note.buffer = buffer;
        note.connect(context.destination);
        note.start();
        source = note;
      } catch {
        blocked();
      }
    }, lead);
  }
  function close() {
    stop();
    context?.close().catch(() => {});
  }
  return { prepare, play, stop, close };
}
