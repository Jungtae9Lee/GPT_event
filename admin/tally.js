export function add(e, { slot, choices }) {
  if (e.used.includes(slot)) return;
  e.used.push(slot);
  choices.forEach((candidate, i) => e.counts[i * 15 + candidate]++);
  delete e.pending[slot];
}

export function winners(e) {
  if (!e.closed || !e.used.length) return [];
  const taken = new Set(),
    result = [];
  for (const k of [...e.order].sort((a, b) => e.counts[b] - e.counts[a])) {
    const i = Math.floor(k / 15),
      j = k % 15;
    if (result[i] || taken.has(j)) continue;
    result[i] = { j, count: e.counts[k] };
    taken.add(j);
  }
  return result;
}
