import { awardIcon } from "../vote/icons.js?v=opal1";
import { signal } from "./signal.js?v=piano1";
import { music } from "./scores.js?v=piano1";
import { lightStage, reveal } from "./theatre.js?v=plain1";
import { displayNames, axAwards } from "../vote/data.js?v=festival1";
import { orderedAwards } from "../vote/order.js?v=twist3";
import { work } from "../vote/works.js?v=works15";
import { winners } from "./tally.js?v=pair1";

const ceremonyDescriptions = {
  hbm: "여러 기능을 자연스럽게 이은 작품",
  memory: "발표 후에도 가장 선명히 남는 작품",
};

// Preserve the short captions of previously issued AX ceremonies.
const originalCaptions = {
  ...ceremonyDescriptions,
  ax: "AI의 필요성을 가장 잘 보여 준 작품",
  time: "반복 작업을 가장 많이 줄인 작품",
  cache: "원하는 정보를 한 번에 찾아 준 작품",
};

export function present(
  state,
  catalog,
  { view, back, label, preview = false },
) {
  const assigned = winners(state);
  if (!assigned.length) return;
  const captions = catalog === axAwards ? originalCaptions : ceremonyDescriptions;
  const awards = orderedAwards(catalog);
  const rows = awards.map(a => assigned[a.sourceIndex]);
  function recipient(j) {
    const name = displayNames[j];
    return `<strong>${name}</strong>${work(name)}`;
  }
  function row({ j }, i, stage = false) {
    const award = awards[i];
    return `<div class="winner">
      <div>
        <h2 data-award="${award.id}">${awardIcon(award)}${award.name}</h2>
        <p class="criterion">${captions[award.id] ?? award.desc}</p>
      </div>
      ${stage ? "" : `<div>${recipient(j)}</div>`}
      </div>`;
  }
  const bar = `<div class="row">${back}<b>${label}</b></div>`;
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
  const soundLabel = () => (enabled ? "피아노 켜짐" : "피아노 꺼짐");
  let lastStep = -Infinity;
  function step(event, action) {
    const now = performance.now();
    if (event.detail > 1 || now - lastStep < 450) return;
    lastStep = now;
    action();
  }
  function render(i, expanded = false) {
    cancel();
    const toggle = `<button id="sound" aria-pressed="${enabled}">${soundLabel()}</button>`;
    const overview = `<section class="gold row"><h1>수상자를 발표합니다</h1>
      <button class="primary" id="show">한 상씩 발표</button>
      <div class="audio">${toggle}
      <select id="track" aria-label="미리 들을 부문">${awards.map((a) => `<option value="${a.id}" data-award="${a.id}">${a.name}</option>`).join("")}</select>
      <button id="listen">소리 미리 듣기</button></div></section>
      <section><details id="results"${expanded ? " open" : ""}>
        <summary>${preview ? "예시 전체 결과" : "전체 결과"} · 15부문</summary>
        <p class="preview"><a href="../../results/" target="_blank" rel="noopener noreferrer">2026 최종 수상자 공지 열기 ↗</a></p>
      </details></section>
      <p class="credits">피아노 녹음 · Alexander Holm,
      <a href="https://archive.org/details/SalamanderGrandPianoV3">Salamander Grand Piano V3</a>
      (<a href="https://creativecommons.org/licenses/by/3.0/">CC BY 3.0</a>)<br>
      <a href="../piano/CREDITS.txt">축제용 15곡 창작 · 음정 조정, 페달과 잔향 가공 및 출처</a></p>`;
    const stage = i >= 0;
    view(
      bar +
        (!stage
          ? overview
          : `<section class="gold stage" tabindex="-1" aria-labelledby="award-title"><small>${i + 1} / ${rows.length}</small>
        <div id="award-line">${row(rows[i], i, true)}</div><span class="announce" aria-live="polite"></span></section><div class="row">
        <button id="prev">이전</button><button id="all">전체 결과</button>
        <div class="audio">${toggle}</div>
        <button id="next" class="primary">수상자 공개</button></div>`),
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
      message.textContent =
        "소리를 재생하지 못했습니다. 브라우저 소리 권한을 확인하세요.";
    }
    bind("sound", () => {
      sound.stop();
      message.textContent = "";
      if (enabled) update(false);
      else if (sound.prepare()) {
        update(true);
        awards.forEach((a) => sound.load(music(a.id).key));
      } else blocked();
    });
    bind("listen", () => {
      message.textContent = "";
      sound.listen(music(document.getElementById("track").value).key, blocked);
    });
    const track = document.getElementById("track");
    if (track) {
      track.dataset.award = track.value;
      track.onchange = () => {
        sound.stop();
        track.dataset.award = track.value;
      };
    }
    bind("show", (e) => step(e, () => render(0)));
    bind("prev", (e) => step(e, () => render(i - 1)));
    bind("all", (e) => step(e, () => render(-1, true)));
    if (preview)
      document.querySelector("main a")?.addEventListener("click", cancel);
    else
      document
        .getElementById("exit")
        ?.addEventListener("click", exit, { once: true });

    if (!stage) {
      const details = document.getElementById("results");
      function populate() {
        details.querySelector(".awards")?.remove();
        if (details.open)
          details.insertAdjacentHTML(
            "beforeend",
            `<div class="awards">${rows.map((entry, i) => row(entry, i)).join("")}</div>`,
          );
      }
      details.ontoggle = populate;
      details.onclick = (event) => {
        if (performance.now() - lastStep < 450) event.preventDefault();
      };
      populate();
      return;
    }
    const card = document.querySelector(".stage");
    const score = music(awards[i].id);
    lightStage(card, score.key);
    if (enabled) sound.load(score.key);
    card.querySelector("h2").id = "award-title";
    card.focus({ preventScroll: true });
    const next = document.getElementById("next");
    const last = i === rows.length - 1;
    let revealed = false;
    function advance() {
      if (revealed) return render(last ? -1 : i + 1);
      revealed = true;
      next.textContent = last ? "발표 마치기" : "다음 상 →";
      const j = rows[i].j;
      card.classList.toggle("long-name", displayNames[j].length > 5);
      card
        .querySelector(".winner")
        .insertAdjacentHTML(
          "beforeend",
          `<div class="recipient waiting">${recipient(j)}</div>`,
        );
      card.querySelector(".work")?.classList.add("waiting");
      const epoch = performance.now();
      try {
        stopScene = reveal(card, score, epoch);
      } catch {
        card
          .querySelectorAll(".waiting")
          .forEach((el) => el.classList.remove("waiting"));
      }
      if (enabled && !sound.play(score.key)) {
        message.textContent =
          "피아노가 준비되지 않아 이번 상은 무음으로 진행합니다.";
      }
    }
    card.onclick = next.onclick = (event) => step(event, advance);
  }
  document.addEventListener(
    "keydown",
    (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing)
        return;
      const activate = event.key === " " || event.key === "Enter";
      if (activate && event.repeat) return event.preventDefault();
      if (!document.querySelector(".stage")) return;
      if (activate && event.target.closest("button, a, select")) return;
      const id = activate
        ? "next"
        : { ArrowLeft: "prev", ArrowRight: "next" }[event.key];
      if (!id) return;
      event.preventDefault();
      if (!event.repeat) document.getElementById(id).click();
    },
    options,
  );
  render(-1);
}
