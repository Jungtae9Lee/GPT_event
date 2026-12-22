import { add, seal } from "../tally.js?v=pair1";

// Fixed mock submissions and tie order, independent of browser or event state.
export function sample() {
  let seed = 20261220;
  function draw(n) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return Math.floor((seed / 2 ** 32) * n);
  }
  const order = Array.from({ length: 225 }, (_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const state = {
    order,
    counts: Array(225).fill(0),
    used: [],
    pending: {},
    closed: false,
  };
  for (let slot = 0; slot < 15; slot++) {
    const choices = Array.from({ length: 15 }, (_, i) => {
      const favorite = (i * 7 + 3) % 15;
      // The first two categories share a contender.
      const first = i === 1 && slot < 6 ? 3 : draw(3) === 0 ? favorite : draw(15);
      const other = draw(14);
      return [first, other >= first ? other + 1 : other];
    });
    add(state, { slot, choices });
  }
  return seal(state);
}
