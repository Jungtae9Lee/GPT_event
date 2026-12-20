import { signal, lead, beat, strike, chime, bellStep } from "./signal.js?v=ax8";
import { displayNames, displayAward } from "../vote/data.js?v=ax3";
import { work } from "../vote/works.js?v=ax4";
import { winners } from "./tally.js?v=ax5";

// Short ceremony copy for the longer AX criteria. Ballots use the full catalog.
const ceremonyDescriptions = {
  ax: "AI의 필요성을 가장 잘 보여 준 작품",
  time: "반복 작업을 가장 많이 줄인 작품",
  cache: "원하는 정보를 한 번에 찾아 준 작품",
  hbm: "여러 기능을 자연스럽게 이은 작품",
  memory: "발표 후에도 가장 선명히 남는 작품",
};

// Browsers can omit closed details from the printed ceremony.
window.addEventListener("beforeprint", () => {
  const list = document.querySelector("details:not([open]) > .awards");
  if (!list) return;
  const details = list.parentElement;
  details.open = true;
  window.addEventListener("afterprint", () => { details.open = false; }, { once: true });
});

// Keep all effects on the same document timeline. Cancelling restores the
// fully visible result without waiting for a timer or a completion callback.
function reveal(card, motion) {
  const lights = document.createElement("div");
  lights.className = "lights";
  lights.setAttribute("aria-hidden", "true");
  card.prepend(lights);
  const width = card.clientWidth;
  const height = card.clientHeight;
  function piece(kind) {
    const element = document.createElement("span");
    element.className = kind;
    lights.append(element);
    return element;
  }
  function animate(element, delay, duration, frames, fill = "none") {
    motion.push(element.animate(frames, { delay, duration, fill }));
  }
  for (const side of [-1, 1]) {
    const approach = side < 0 ? 2 * beat : beat;
    animate(piece("beam"), strike - approach, approach + 800, [
      {
        opacity: 0,
        transform: `translate(-50%, -50%) translateX(${side * 70}%) rotate(${side * 28}deg)`,
      },
      {
        opacity: 0.85,
        offset: side < 0 ? 0.15 : 0.12,
        transform: `translate(-50%, -50%) translateX(${side * 36}%) rotate(${side * 18}deg)`,
      },
      { opacity: 0.95, offset: approach / (approach + 800), transform: "translate(-50%, -50%)" },
      { opacity: 0, transform: "translate(-50%, -50%) scale(1.6)" },
    ]);
    const count = width < 450 ? 12 : 16;
    for (let i = 0; i < count; i++) {
      const star = i % 3 === 0;
      const x = side * width * (0.29 + (((i * 7) % count) * 0.18) / count);
      const y = height * (-0.44 + (((i * 5) % count) * 0.72) / count);
      const delay = i >= count - 5 ? chime + (i - count + 5) * bellStep : strike + (i % 5) * 46;
      // Fast outward travel followed by a gentle drifting fall.
      const frames = Array.from({ length: 17 }, (_, n) => {
        const t = n / 16;
        const travel = 1 - (1 - t) ** 4;
        const dx = x * (0.39 + 0.61 * travel);
        const dy = y * travel + height * (0.25 * t * t - 0.07);
        const turn = side * (i * 29 + t * (star ? 85 : 320));
        const scale = Math.min(1, 5 * t, (1 - t) * 2) * (0.65 + (i % 4) * 0.15);
        return {
          opacity: Math.min(1, 8 * t, (1 - t) * 2),
          transform: `translate(${dx}px, ${dy}px) rotate(${turn}deg) scale(${scale})`,
        };
      });
      animate(piece(star ? "star" : "foil"), delay, i >= count - 5 ? 1250 : 1400 + (i % 4) * 90, frames);
    }
  }
  animate(
    card.querySelector("strong"),
    strike,
    540,
    [
      { opacity: 0, transform: "scale(.46)", easing: "cubic-bezier(.16,.64,.3,1)" },
      { opacity: 1, transform: "scale(1.09)", offset: 0.46, easing: "ease-out" },
      { opacity: 1, transform: "scale(1)" },
    ],
    "backwards",
  );
  const work = card.querySelector(".work");
  if (work)
    animate(
      work,
      chime,
      420,
      [
        { opacity: 0, transform: "translateY(16px)", easing: "ease-out" },
        { opacity: 1, transform: "translateY(0)" },
      ],
      "backwards",
    );
}

export function present(
  state,
  catalog,
  { view, back, label, preview = false },
) {
  const rows = winners(state);
  if (!rows.length) return;
  const awards = catalog.map(displayAward);
  function row({ j }, i) {
    const name = displayNames[j];
    const award = awards[i];
    return `<div class="winner">
      <div>
        <h2>${award.emoji} ${award.name}</h2>
        <p class="criterion">${ceremonyDescriptions[award.id] ?? award.desc}</p>
      </div>
      <div><strong>${name}</strong>${work(name)}</div>
      </div>`;
  }
  const bar = `<div class="row">${back}<b>${label}</b></div>`;
  const list = `
      <div class="awards">${rows.map(row).join("")}</div>`;
  const sound = signal();
  const session = new AbortController();
  const options = { signal: session.signal };
  let enabled = false;
  let motion = [];
  function cancel() {
    sound.stop();
    motion.forEach(animation => animation.cancel());
    motion = [];
  }
  function exit() {
    cancel();
    session.abort();
    sound.close();
  }
  window.addEventListener("beforeprint", cancel, options);
  window.addEventListener("pagehide", cancel, options);
  document.addEventListener("visibilitychange", cancel, options);
  const soundLabel = () => enabled ? "효과음 켜짐" : "효과음 꺼짐";
  function render(i, expanded = false, forward = false) {
    cancel();
    const toggle = `<button id="sound" aria-pressed="${enabled}">${soundLabel()}</button>`;
    const overview = `<section class="gold row"><h1>수상자를 발표합니다</h1>
      <button class="primary" id="show">한 상씩 발표</button>
      <div class="audio">${toggle}<button id="listen">소리 미리 듣기</button></div></section>
      <section>${
        preview
          ? "<h2>전체 결과 · 15부문</h2>" + list
          : `<details${expanded ? " open" : ""}><summary>전체 결과 · 15명</summary>` +
            list +
            "</details>"
      }</section>`;
    const stage = i >= 0;
    view(
      bar +
        (!stage ? overview
            : `<section class="gold stage" tabindex="-1" aria-labelledby="award-line"><small>${i + 1} / ${rows.length}</small>
        <div id="award-line">${row(rows[i], i)}</div></section><div class="row">
        <button id="prev">이전</button><button id="all">전체 결과</button>
        <div class="audio">${toggle}</div>
        <button id="next" class="primary">${i === rows.length - 1 ? "발표 마치기" : "다음 상 →"}</button></div>`),
    );
    const bind = (id, action) => {
      const button = document.getElementById(id);
      if (button) button.onclick = action;
    };
    const button = document.getElementById("sound");
    const message = document.querySelector('[role="status"]');
    message.textContent = "";
    function update(value) {
      enabled = value;
      button.textContent = soundLabel();
      button.setAttribute("aria-pressed", String(enabled));
    }
    function blocked() {
      update(false);
      message.textContent = "소리를 재생하지 못했습니다. 브라우저 소리 권한을 확인하세요.";
    }
    bind("sound", () => {
      if (enabled) cancel();
      else sound.stop();
      message.textContent = "";
      if (enabled) update(false);
      else if (sound.prepare()) update(true);
      else blocked();
    });
    bind("listen", () => {
      message.textContent = "";
      sound.prepare();
      sound.play(blocked);
    });
    bind("show", () => render(0, false, true));
    bind("prev", () => render(i - 1));
    bind("next", () => render(i === rows.length - 1 ? -1 : i + 1, false, true));
    bind("all", () => render(-1, true));
    if (preview) document.querySelector("main a")?.addEventListener("click", cancel);
    else document.getElementById("exit")?.addEventListener("click", exit, { once: true });

    if (!stage) return;
    const card = document.querySelector(".stage");
    card.focus({ preventScroll: true });
    const ornament = document.createElement("span");
    ornament.className = "gleam";
    ornament.setAttribute("aria-hidden", "true");
    card.querySelector(".criterion").after(ornament);
    if (!forward) return;
    if (enabled) sound.prepare();
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && card.animate) {
      try {
        reveal(card, motion);
      } catch {
        cancel();
      }
    }
    if (enabled) sound.play(blocked);
  }
  document.addEventListener("keydown", event => {
    if (!document.querySelector(".stage") || event.altKey || event.ctrlKey || event.metaKey) return;
    const id = { ArrowLeft: "prev", ArrowRight: "next" }[event.key];
    if (!id) return;
    event.preventDefault();
    if (!event.repeat) document.getElementById(id).click();
  }, options);
  render(-1);
}
