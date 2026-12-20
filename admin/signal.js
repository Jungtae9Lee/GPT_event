// A single G4. Slightly stretched partials, a second string and early
// reflections keep the attack soft without needing an audio file or network.
function felt(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(2, Math.ceil(rate * 1.05), rate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  const dry = new Float32Array(left.length);
  for (let i = 0; i < dry.length; i++) {
    const t = i / rate;
    const x = 2 * Math.PI * 392 * t;
    const envelope = (1 - Math.exp(-t * 95)) * Math.exp(-t * 5.6);
    dry[i] = 0.26 * envelope * (
      0.72 * Math.sin(x) + 0.28 * Math.sin(x * 1.0016) +
      0.43 * Math.sin(x * 2.001) * Math.exp(-t * 5) +
      0.15 * Math.sin(x * 3.005) * Math.exp(-t * 12) +
      0.06 * Math.sin(x * 4.012) * Math.exp(-t * 25)
    );
  }
  for (const [channel, delay] of [[left, 0.039], [right, 0.047]]) {
    const lag = Math.round(rate * delay);
    for (let i = 0; i < dry.length; i++) {
      const echo = i >= lag ? channel[i - lag] * 0.24 : 0;
      channel[i] = (dry[i] + echo) * Math.min(1, (dry.length - i) / (rate * 0.12));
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
      buffer ??= felt(context);
      return true;
    } catch {
      return false;
    }
  }
  function play(delay, blocked) {
    stop();
    const deadline = performance.now() + delay + 90;
    pending = setTimeout(() => {
      if (document.hidden || performance.now() > deadline) return;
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
    }, delay);
  }
  function close() {
    stop();
    context?.close().catch(() => {});
  }
  return { prepare, play, stop, close };
}
