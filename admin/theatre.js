const clamp = (n) => Math.max(0, Math.min(1, n));
const ease = (n) => 1 - (1 - clamp(n)) ** 3;
// Waiting and reveal share one background. F2 uses the same score keys.
const palettes = {
  useful: ["#ebe5ff", "#ad99ee"],
  addict: ["#dceeff", "#88b4ff"],
  launch: ["#ffebd9", "#ffb276"],
  design: ["#ffe4ef", "#ef9ac5"],
  detail: ["#dbf5ee", "#77d5bf"],
  novel: ["#fff1ca", "#f5c15f"],
  empathy: ["#ffe6e1", "#fc97a3"],
  story: ["#f5e4ff", "#cd98ec"],
  talk: ["#dff6ff", "#7fcde6"],
  twist: ["#e5eaff", "#a19af4"],
  ax: ["#dcf7f7", "#65ccce"],
  time: ["#ffe6d1", "#ffa183"],
  cache: ["#eaf6d9", "#9fd77f"],
  hbm: ["#e2edff", "#8ea7ee"],
  memory: ["#f6e2f2", "#df97cd"],
};

export function lightStage(card, key) {
  const [paper, light] = palettes[key];
  card.style.background = `radial-gradient(ellipse at center, #fffdf9 25%, ${paper} 82%, ${light})`;
}

export function reveal(card, score, epoch) {
  const winner = card.querySelector(".recipient");
  const work = card.querySelector(".work");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame,
    done = reduced.matches;
  function draw() {
    const t = done || reduced.matches ? score.duration : Math.max(0, performance.now() - epoch);
    done = t >= (work ? score.chime + 500 : score.strike + 320);
    if (t >= score.strike) {
      if (winner.classList.contains("waiting")) {
        card.querySelector(".announce").textContent = winner.querySelector("strong").textContent;
        winner.classList.remove("waiting");
      }
      winner.style.clipPath = reduced.matches
        ? "none"
        : "inset(0 " + 50 * (1 - ease((t - score.strike + 12) / 320)) + "%)";
    }
    if (work && t >= score.chime) {
      if (work.classList.contains("waiting")) {
        card.querySelector(".announce").textContent = work.textContent;
        work.classList.remove("waiting");
      }
      work.style.opacity = reduced.matches ? 1 : ease((t - score.chime) / 500);
    }
    if (!done) frame = requestAnimationFrame(draw);
  }

  draw();
  return (finish) => {
    cancelAnimationFrame(frame);
    if (finish) {
      done = true;
      draw();
    }
  };
}
