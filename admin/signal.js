// Decode during preparation. The stage never queues a late start.
export function signal() {
  let context,
    current,
    generation = 0;
  const buffers = new Map(),
    pending = new Map();
  const controller = new AbortController();
  function prepare() {
    try {
      context ??= new AudioContext();
      if (context.state !== "running") context.resume().catch(() => {});
      return true;
    } catch {
      return false;
    }
  }
  function load(key) {
    if (!context || buffers.has(key)) return;
    if (!pending.has(key)) {
      const url = new URL("./piano/" + key + ".mp3?v=piano1", import.meta.url);
      const job = fetch(url, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error("Piano unavailable");
          return response.arrayBuffer();
        })
        .then((bytes) => context.decodeAudioData(bytes))
        .then((buffer) => buffers.set(key, buffer))
        .catch(() => {})
        .finally(() => pending.delete(key));
      pending.set(key, job);
    }
    return pending.get(key);
  }
  function stop() {
    generation++;
    if (!current) return;
    const { source, gain } = current;
    current = null;
    const now = context.currentTime;
    gain.gain.setValueAtTime(1, now);
    gain.gain.linearRampToValueAtTime(0, now + 0.1);
    source.stop(now + 0.11);
  }
  function play(key) {
    stop();
    if (document.hidden || context?.state !== "running" || !buffers.has(key))
      return false;
    try {
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = buffers.get(key);
      source.connect(gain).connect(context.destination);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (current?.source === source) current = null;
      };
      source.start();
      current = { source, gain };
      return true;
    } catch {
      return false;
    }
  }
  async function listen(key, blocked) {
    stop();
    const token = generation;
    const start = performance.now();
    if (!prepare()) return blocked();
    await Promise.race([
      Promise.all([load(key), context.resume()]).catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 900)),
    ]);
    if (generation === token && (performance.now() - start > 900 || !play(key)))
      blocked();
  }
  function close() {
    stop();
    controller.abort();
    if (context) setTimeout(() => context.close().catch(() => {}), 130);
  }
  return { prepare, load, play, listen, stop, close };
}
