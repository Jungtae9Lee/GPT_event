// Melody onsets in the local piano recordings, in milliseconds.
const accents = {
  useful: [62, 467, 919, 1322, 2021, 2678, 3356],
  addict: [69, 332, 545, 836, 1191, 1534, 1946, 2332, 2691, 3081],
  launch: [97, 435, 836, 1276, 1865, 2431, 2774, 3154],
  design: [95, 498, 930, 1431, 1819, 2262, 2683, 3119, 3536],
  detail: [101, 679, 1322, 1592, 1818, 2177, 2492, 3111],
  novel: [71, 432, 826, 1277, 1660, 2045, 2435, 3072],
  empathy: [110, 790, 1476, 1867, 2350, 2803, 3490],
  story: [97, 757, 1354, 1793, 2209, 2639, 3054, 3491],
  talk: [53, 458, 822, 1220, 1564, 1925, 2353, 2693, 3112],
  twist: [85, 458, 821, 1231, 1854, 2452, 2791, 3216],
  ax: [82, 506, 908, 1341, 1711, 2152, 2590, 3233],
  time: [61, 769, 1423, 1857, 2259, 2768, 3149, 3598],
  cache: [54, 306, 590, 874, 1225, 1845, 2413, 2971],
  hbm: [88, 492, 880, 1324, 1685, 2142, 2550, 2941, 3358],
  memory: [87, 539, 1014, 1479, 2229, 2883, 3325, 3747],
};

// Previously issued F2 ballots have five different stable identifiers.
const legacy = {
  prompt: "ax",
  fullai: "time",
  struggle: "cache",
  growth: "hbm",
  helper: "memory",
};
export function music(id) {
  const mapped = legacy[id] ?? id;
  const key = Object.hasOwn(accents, mapped) ? mapped : "useful";
  const beats = accents[key];
  return {
    key,
    beats,
    strike: beats[1],
    chime: beats[2],
    duration: beats.at(-1) + 1420,
  };
}
