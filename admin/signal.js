const lead = 80;
export function fanfare(context, score) {
  const { intro, strike, bells, cadence, hold, answer, duration } = score;
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil((rate * duration) / 1000), rate);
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
  for (const [time, ...notes] of intro) {
    const hit = time === strike;
    chord(
      time,
      notes,
      hit ? 0.34 : Math.min(0.094, (strike - time) / 1400),
      hit ? 0.073 : time ? 0.055 : 0.052,
    );
  }
  function bell(time, midi, last, level) {
    const hz = 440 * 2 ** ((midi - 69) / 12);
    voice(time, 1.36, (t) => {
      const x = 2 * PI * hz * t;
      return (
        level *
        (1 - exp(-420 * t)) *
        exp(-(last ? 2.75 : 6) * t) *
        (sin(x) + 0.27 * sin(1.002 * x) + exp(-10 * t) * (0.44 * sin(2.01 * x) + 0.23 * sin(3.96 * x)))
      );
    });
  }
  bells.forEach(([time, midi], i) => bell(time, midi, i === bells.length - 1, 0.14));
  // Countermelodies alternate between mallets, mellow horn and high bells.
  for (const [time, midi] of answer) {
    const horn = ["empathy", "story", "talk", "hbm", "memory"].includes(score.key);
    const mallet = ["addict", "detail", "twist", "time", "cache"].includes(score.key);
    if (!horn && !mallet) {
      bell(time, midi, false, 0.087);
      continue;
    }
    const hz = 440 * 2 ** ((midi - 81) / 12);
    voice(time, horn ? 0.49 : 0.28, (t) => {
      const x = 2 * PI * hz * t;
      if (horn)
        return (
          0.097 * (1 - exp(-54 * t)) * exp(-5 * t) * (sin(x) + 0.35 * sin(2 * x) + 0.15 * sin(3 * x))
        );
      return 0.15 * (1 - exp(-730 * t)) * exp(-12 * t) * (sin(x) + 0.35 * sin(4.02 * x) * exp(-18 * t));
    });
  }
  chord(bells.at(-1)[0], cadence, hold / 1000, 0.038, 0.76);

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
  // Integrated loudness trims in dB, referenced to the original at -17.9 LUFS.
  const trim = {
    addict: -1,
    launch: -0.9,
    design: 0.1,
    detail: -0.8,
    novel: 0.4,
    empathy: 0.7,
    story: 0.5,
    talk: 0.2,
    time: -0.6,
    cache: -0.7,
    hbm: -0.4,
    memory: -0.3,
  };
  const gain = 10 ** ((trim[score.key] ?? 0) / 20);
  if (gain !== 1)
    for (let side = 0; side < 2; side++) {
      const data = buffer.getChannelData(side);
      for (let i = 0; i < data.length; i++) data[i] *= gain;
    }
  return buffer;
}

export function signal() {
  let context, source, pending;
  const buffers = new Map();
  function stop() {
    clearTimeout(pending);
    if (source) {
      source.onended = null;
      source.stop();
      source.disconnect();
      source = null;
    }
  }

  function prepare() {
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      if (context.state !== "running") context.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  // Schedule the entire arrangement as one buffer, including the brass hit.
  // Return a matching performance clock even when the browser refuses audio.
  function play(score, blocked) {
    stop();
    try {
      if (!prepare()) throw Error();
      if (!buffers.has(score.key)) buffers.set(score.key, fanfare(context, score));
      const epoch = performance.now() + lead;
      function start() {
        if (document.hidden) return;
        const delay = (epoch - performance.now()) / 1000;
        if (context.state !== "running" || delay < -0.04) return blocked();
        try {
          const note = context.createBufferSource();
          note.buffer = buffers.get(score.key);
          note.connect(context.destination);
          note.onended = () => {
            note.disconnect();
            if (source === note) source = null;
          };
          source = note;
          note.start(context.currentTime + Math.max(0, delay));
        } catch {
          stop();
          blocked();
        }
      }
      if (context.state === "running") start();
      else pending = setTimeout(start, lead - 10);
      return epoch;
    } catch {
      blocked();
      return performance.now() + lead;
    }
  }
  function close() {
    stop();
    buffers.clear();
    context?.close().catch(() => {});
  }
  return { prepare, play, stop, close };
}
