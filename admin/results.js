import { awardIcon } from "../vote/icons.js?v=opal1";
import { signal } from "./signal.js?v=stage15";
import { music } from "./scores.js?v=stage15";
import { reveal } from "./theatre.js?v=opal1";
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
  window.addEventListener(
    "afterprint",
    () => {
      details.open = false;
    },
    { once: true },
  );
});

export function present(state, catalog, { view, back, label, preview = false }) {
  const rows = winners(state);
  if (!rows.length) return;
  const awards = catalog.map(displayAward);
  function row({ j }, i, stage = false) {
    const name = displayNames[j];
    const award = awards[i];
    return `<div class="winner">
      <div>
        <h2>${awardIcon(award)}${award.name}</h2>
        <p class="criterion">${ceremonyDescriptions[award.id] ?? award.desc}</p>
      </div>
      <div class="${stage ? "recipient waiting" : ""}"><strong>${name}</strong>${work(name)}</div>
      </div>`;
  }
  const bar = `<div class="row">${back}<b>${label}</b></div>`;
  const list = `
      <div class="awards">${rows.map((entry, i) => row(entry, i)).join("")}</div>`;
  const sound = signal();
  const session = new AbortController();
  const options = { signal: session.signal };
  let enabled = false;
  let stopScene;
  function cancel(event) {
    sound.stop();
    if (event) return stopScene?.(true);
    stopScene?.(false);
    stopScene = null;
  }
  function exit() {
    cancel();
    session.abort();
    sound.close();
  }
  window.addEventListener("beforeprint", cancel, options);
  window.addEventListener("pagehide", cancel, options);
  document.addEventListener("visibilitychange", cancel, options);
  const soundLabel = () => (enabled ? "효과음 켜짐" : "효과음 꺼짐");
  function render(i, expanded = false, forward = false) {
    cancel();
    const toggle = `<button id="sound" aria-pressed="${enabled}">${soundLabel()}</button>`;
    const overview = `<section class="gold row"><h1>수상자를 발표합니다</h1>
      <button class="primary" id="show">한 상씩 발표</button>
      <div class="audio">${toggle}
      <select id="track" aria-label="미리 들을 부문">${awards.map((a) => `<option value="${a.id}">${a.name}</option>`).join("")}</select>
      <button id="listen">소리 미리 듣기</button></div></section>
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
        (!stage
          ? overview
          : `<section class="gold stage" tabindex="-1" aria-labelledby="award-title"><canvas aria-hidden="true"></canvas><small>${i + 1} / ${rows.length}</small>
        <div id="award-line">${row(rows[i], i, true)}</div><span class="announce" aria-live="polite"></span></section><div class="row">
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
      sound.stop();
      message.textContent = "";
      if (enabled) update(false);
      else if (sound.prepare()) update(true);
      else blocked();
    });
    bind("listen", () => {
      message.textContent = "";
      sound.play(music(document.getElementById("track").value), blocked);
    });
    document.getElementById("track")?.addEventListener("change", sound.stop);
    bind("show", () => render(0, false, true));
    bind("prev", () => render(i - 1));
    bind("next", () => render(i === rows.length - 1 ? -1 : i + 1, false, true));
    bind("all", () => render(-1, true));
    if (preview) document.querySelector("main a")?.addEventListener("click", cancel);
    else document.getElementById("exit")?.addEventListener("click", exit, { once: true });

    if (!stage) return;
    const card = document.querySelector(".stage");
    card.querySelector("h2").id = "award-title";
    if (displayNames[rows[i].j].length > 5) card.classList.add("long-name");
    card.querySelector(".work")?.classList.add("waiting");
    card.focus({ preventScroll: true });
    const score = music(awards[i].id);
    const epoch = forward && enabled ? sound.play(score, blocked) : performance.now() + 80;
    try {
      stopScene = reveal(card, score, epoch, forward);
    } catch {
      card.querySelectorAll(".waiting").forEach((el) => el.classList.remove("waiting"));
    }
  }
  document.addEventListener(
    "keydown",
    (event) => {
      if (!document.querySelector(".stage") || event.altKey || event.ctrlKey || event.metaKey) return;
      const id = { ArrowLeft: "prev", ArrowRight: "next" }[event.key];
      if (!id) return;
      event.preventDefault();
      if (!event.repeat) document.getElementById(id).click();
    },
    options,
  );
  render(-1);
}
