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
  function render(i, expanded = false) {
    const overview = `<section class="gold row"><h1>수상자를 발표합니다</h1>
      <button class="primary" id="show">한 상씩 발표</button></section>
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
            : `<section class="gold stage"><small>${i + 1} / ${rows.length}</small>
        ${row(rows[i], i)}</section><div class="row">
        <button id="prev">이전</button><button id="all">전체 결과</button>
        <button id="next" class="primary">${i === rows.length - 1 ? "발표 마치기" : "다음 상 →"}</button></div>`),
    );
    const bind = (id, action) => {
      const button = document.getElementById(id);
      if (button) button.onclick = action;
    };
    bind("show", () => render(0));
    bind("prev", () => render(i - 1));
    bind("next", () => render(i === rows.length - 1 ? -1 : i + 1));
    bind("all", () => render(-1, true));
  }
  render(-1);
}
