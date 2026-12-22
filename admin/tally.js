export function add(e, { slot, choices }) {
  if (e.used.includes(slot)) return;
  e.used.push(slot);
  choices.forEach((row, i) => {
    for (const candidate of row) e.counts[i * 15 + candidate]++;
  });
  delete e.pending[slot];
}

function legacy(e) {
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

// For each candidate subset, keep the best assignment to the first |mask|
// awards. Future options depend only on mask. Earlier draw positions occupy
// higher bits, so the earliest differing pair decides an exact double tie.
export function optimize(counts, order) {
  const n = Math.sqrt(counts.length);
  const size = 1 << n;
  const coverage = new Uint8Array(size);
  const sum = new Uint16Array(size);
  const last = new Uint8Array(size);
  const draw = [0n], bits = [];
  order.forEach((k, i) => bits[k] = 1n << BigInt(order.length - i - 1));
  const depth = new Uint8Array(size);
  for (let mask = 1; mask < size; mask++) {
    const i = depth[mask & (mask - 1)];
    depth[mask] = i + 1;
    for (let left = mask; left; left &= left - 1) {
      const bit = left & -left;
      const j = 31 - Math.clz32(bit);
      const prev = mask ^ bit;
      const k = i * n + j;
      const people = coverage[prev] + (counts[k] > 0);
      const votes = sum[prev] + counts[k];
      if (people < coverage[mask] ||
          (people === coverage[mask] && votes < sum[mask])) continue;
      const tie = draw[prev] | bits[k];
      if (people === coverage[mask] && votes === sum[mask] &&
          tie <= (draw[mask] ?? 0n)) continue;
      coverage[mask] = people;
      sum[mask] = votes;
      draw[mask] = tie;
      last[mask] = j;
    }
  }
  const picks = [];
  for (let mask = size - 1; mask; mask ^= 1 << last[mask])
    picks[depth[mask] - 1] = last[mask];
  return picks;
}

export function seal(e) {
  if (e.closed) return e;
  const picks = e.used.length ? optimize(e.counts, e.order) : [];
  const open = picks.flatMap((j, i) => e.counts[i * 15 + j] ? [] : [i]);
  e.assignment = { version: 2, picks, open, final: !open.length, revision: 0 };
  e.closed = true;
  return e;
}

export function winners(e) {
  if (!e.closed || !e.used.length) return [];
  if (!e.assignment) return legacy(e).map(({ j }) => ({ j }));
  const a = e.assignment;
  if (a.version !== 2 || !a.final) return [];
  return a.picks.map(j => ({ j }));
}
