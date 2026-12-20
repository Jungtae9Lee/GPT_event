import { displayNames, displayAward } from "../vote/data.js?v=ax3";
import { work } from "../vote/works.js?v=ax4";
import { winners } from "./tally.js?v=ax4";

export function present(
  state,
  catalog,
  { view, back, label, preview = false },
) {
  const rows = winners(state);
  const awards = catalog.map(displayAward);
  function row({ j, count }, i) {
    const name = displayNames[j];
    return `<div class="winner">
      <h2>${awards[i].emoji} ${awards[i].name}</h2>
      <div><strong>${name}</strong>${work(name)}</div>
      <b>${count}표</b></div>`;
  }
  const bar = `<div class="row">${back}<b>${label}</b></div>`;
  const list = `<p>득표가 많은 조합부터 한 명에 한 상씩 배정해요. 동률은 ${preview ? "고정된 예시 순서" : "개설 때 추첨한 순서"}로 정해요. 이미 수상한 후보는 건너뛰므로 0표도 수상할 수 있어요.</p>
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
        (!rows.length
          ? "<section><h1>접수 0건 · 수상 결과 없음</h1></section>"
          : !stage
            ? overview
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
