import { displayNames as names, axAwards, displayAward } from "../../vote/data.js?v=ax3";
import {
  catalogFor,
  $,
  on,
  view,
  say,
  qr,
  base,
  copy,
  scanner,
  inputs,
  warning,
} from "../../vote/common.js?v=ax1";
import {
  create,
  transact,
  accept,
  sync,
  finish,
  winners,
} from "./engine.js?v=ax1";
let active,
  timer,
  busy = false;
const paper = $("#paper");
function reset() {
  clearTimeout(timer);
  active = null;
  paper.replaceChildren();
}
async function home() {
  reset();
  const all = await transact();
  view(`<section class="gold"><small>진행자 · 이 브라우저 전용</small><h1>페스티벌 진행실</h1>무기명 배부 → 접수 확인 → 마감과 시상</section>
 ${all.length ? `<section><h2>내 행사 이어가기</h2>${all.map((e, i) => `<button class="line" id="e${i}">${title(e)} <b>${e.closed ? "마감" : "접수 중"} · ${e.used.length}표 ›</b></button>`).join("")}</section>` : ""}
 <section><h2>후보 15명 · 가나다순</h2><div class="grid">${names.map((n) => "<b>" + n + "</b>").join("")}</div>
 <details><summary>새 행사 · 15개 부문 확인</summary>${axAwards.map(displayAward).map((a) => `<p>${a.emoji} <b>${a.name}</b> · ${a.desc}</p>`).join("")}</details></section>
 <section id="setup"><h2>새 행사 만들기</h2>
 <p>기존 ChatGPT 행사와 자동 연동되지 않아요. 공유 PC나 시크릿 창은 피하세요. 이 브라우저 데이터를 지우면 운영 권한과 복호화 키를 복구할 수 없어요.</p>
 <p>${warning}</p>
 <b>자동 접수</b><p>Firebase에 암호문을 저장해요. 무료 한도가 있으니 진행 화면은 집계 PC 한 탭에서만 열어 두세요. 진행 PC에서 서버 확인이 돼야 마감할 수 있어요. 회사망이 차단되면 처음부터 QR 전용을 선택하세요.</p>
 <button class="primary" id="online">자동 접수 행사 만들기</button>
 <p>QR 전용은 Firebase 연결 없이 이 기기에서만 회수하고 집계해요. 페이지는 먼저 열어 두세요.</p>
 <button id="local">QR 전용 행사 만들기</button></section><a href="../">운영실로</a>`);
  all.forEach((e, i) => on("e" + i, () => dashboard(e.id)));
  for (const kind of ["online", "local"])
    on(kind, async () => {
      if (!confirm("명단과 부문을 고정하고 무기명 투표권 15장을 발급할까요?"))
        return;
      $("#setup").inert = true;
      say("개설 중…");
      try {
        const e = await create(kind === "online");
        await dashboard(e.id);
      } catch {
        $("#setup").inert = false;
        say(
          "개설 실패 · 연결과 브라우저 저장 권한을 확인하세요. 차단된 환경에서는 QR 전용을 선택하세요.",
        );
      }
    });
}
const title = (e) => (e.online ? "자동" : "QR") + " · " + e.id.slice(0, 6);
const back = '<button id="back">‹ 내 행사</button>';
async function dashboard(id) {
  reset();
  const e = await transact(id);
  let catalog;
  try {
    catalog = await catalogFor(e.version);
  } catch {
    return say("다른 버전의 행사예요. 기존 버전에서 진행하세요.");
  }
  if (e.closed) return results(e, catalog);
  active = id;
  view(`<div class="row">${back}<b>${title(e)}</b></div>
 <section class="gold"><small>검증된 접수 · 마감 전</small><h1 id="count"></h1><b id="connection" aria-live="polite"></b><p id="pending"></p></section>
 <section><details><summary>이 행사 · 15개 부문 확인</summary>${catalog.awards.map(displayAward).map((a) => `<p>${a.emoji} <b>${a.name}</b> · ${a.desc}</p>`).join("")}</details></section>
 <section><h2>1　무기명 배부</h2>잘라 섞은 뒤 1인 1장씩 뽑게 하세요. 이름을 기록하거나 개인 링크를 단체에 공개하지 마세요.<p><button id="tickets">투표권 15장 보기 · 인쇄</button></p></section>
 <section><h2>2　${e.online ? "자동 접수 · QR 대안" : "제출 QR 접수"}</h2>
 <p>${e.online ? "약 4초마다 수신해요. 자동 제출 실패 시 " : "자동 전송되지 않아요. "}개인 메시지를 요구하지 말고 현장에서 QR을 읽으세요. 한 권당 첫 유효표만 인정해요.</p>
 ${inputs}<textarea id="codes" autocomplete="off" spellcheck="false" aria-label="제출 코드" placeholder="제출 코드 붙여넣기 · 여러 건은 줄바꿈"></textarea>
 <div class="row"><button id="accept" class="primary">코드 접수</button><label class="button">코드 파일 열기<input id="text" type="file" accept=".txt" multiple></label></div>
 <p id="receipt" role="alert"></p></section>
 <section><h2>3　마감과 발표</h2><p>모든 접수를 확인한 뒤 마감하세요. 재개할 수 없어요.</p><button id="close">접수 마감</button></section>`);
  on("back", home);
  on("tickets", () => tickets(e, 0));
  function display(state, ok) {
    if (active !== id) return;
    if (state.closed) return results(state, catalog);
    $("#count").textContent = state.used.length + " / 15표";
    $("#connection").textContent = !e.online
      ? "QR 전용 · 이 기기에 저장됨"
      : ok
        ? "● 서버 확인됨 · 집계 중"
        : "서버 미확인 · QR 대기 저장 가능, 마감 불가";
    const pending = Object.keys(state.pending).length;
    $("#pending").textContent =
      (pending ? "암호화 대기 " + pending + "건 · 연결 후 자동 재시도. " : "") +
      (state.invalid.length
        ? "검증 실패 표 있음 · 원래 투표권으로 QR 재접수 가능. "
        : "") +
      (state.closing ? "마감 확인 중 · 필요하면 다시 마감하세요." : "");
    $("#close").disabled = !!pending || (state.online && !ok);
  }
  async function refresh() {
    if (active !== id) return;
    clearTimeout(timer);
    if (busy) {
      timer = setTimeout(refresh, 500);
      return;
    }
    busy = true;
    if (document.hidden && e.online) {
      busy = false;
      timer = setTimeout(refresh, 4000);
      return;
    }
    try {
      const current = await transact(id);
      try {
        display(await sync(current), true);
      } catch {
        display(await transact(id), false);
      }
    } finally {
      busy = false;
      if (active === id) {
        clearTimeout(timer);
        timer = setTimeout(refresh, 4000);
      }
    }
  }
  display(e, false);
  refresh();
  async function collect(value) {
    const codes = value.trim().split(/\s+/);
    if (codes.length > 50) return say("한 번에 50건 이하로 입력하세요.");
    const messages = {};
    for (const code of codes) {
      const result = await accept(e, code);
      messages[result] = (messages[result] || 0) + 1;
    }
    if (active !== id) return;
    $("#receipt").textContent =
      Object.entries(messages)
        .map(([k, v]) => k + " " + v + "건")
        .join(" / ") + (e.online ? " · 위 접수 수로 확인하세요." : "");
    display(await transact(id), false);
    await refresh();
  }
  scanner(collect);
  on("accept", () => {
    const s = $("#codes").value;
    $("#codes").value = "";
    return collect(s);
  });
  $("#text").onchange = async (ev) => {
    const files = [...ev.target.files];
    ev.target.value = "";
    if (files.length)
      await collect((await Promise.all(files.map((f) => f.text()))).join("\n"));
  };
  on("close", async () => {
    if (!confirm("접수를 영구 마감할까요? 미접수 표는 더 받을 수 없어요."))
      return;
    clearTimeout(timer);
    try {
      const state = await finish(await transact(id));
      if (active === id) display(state, true);
    } catch {
      say("마감 미확인 · 연결 후 다시 확인하세요.");
      await refresh();
    }
  });
}
const link = (e, i) =>
  base + [e.version, e.id, e.tickets[i], e.n, e.online ? i : "local"].join(".");
async function tickets(e, i) {
  reset();
  const url = link(e, i),
    src = await qr(url);
  view(`<div class="row"><button id="return">‹ 접수 화면</button><button id="print">전체 A4 인쇄</button></div>
 <section class="center"><small>${title(e)} · 개인 투표권</small><h1>${i + 1} / 15</h1>
 <div class="row"><button id="prev">‹ 이전</button><button id="next">다음 ›</button></div>
 <img class="qr" src="${src}" alt="개인 투표권 QR">
 <p>한 사람에게만 전달하세요. 단체방·공유 화면에 올리지 마세요.</p>
 <div class="row"><button id="copy">링크 복사</button><a href="${src}" download="ticket-${i + 1}.png">QR 이미지 저장</a>${navigator.share ? '<button id="share">개인 공유</button>' : ""}</div>
 <textarea readonly id="code" aria-label="개인 투표권 링크">${url}</textarea></section>
 <p>A4 세로, 기본 배율로 한 번만 인쇄하세요. 잘라 섞은 뒤 무기명으로 배부하고 파일과 인쇄물을 보호하세요.</p>`);
  copy();
  on("return", () => dashboard(e.id));
  on("prev", () => tickets(e, (i + 14) % 15));
  on("next", () => tickets(e, (i + 1) % 15));
  if (navigator.share)
    on("share", () =>
      navigator.share({ title: "개인 투표권", url }).catch(() => {}),
    );
  on("print", async () => {
    paper.innerHTML = (
      await Promise.all(
        e.tickets.map(
          async (_, k) =>
            `<div>✦ GPT 페스티벌 · ${e.id.slice(0, 6)}<img src="${await qr(link(e, k))}" alt="투표권">1인 1장 · QR을 열어 투표</div>`,
        ),
      )
    ).join("");
    await Promise.all(
      [...paper.querySelectorAll("img")].map((img) => img.decode()),
    );
    window.print();
    paper.replaceChildren();
  });
}
function results(e, catalog, i = -1) {
  const awards = catalog.awards.map(displayAward);
  reset();
  const rows = winners(e);
  const row = (k) =>
    `<div class="winner"><h2>${awards[k].emoji} ${awards[k].name}</h2><strong>${names[rows[k].j]}</strong>　${rows[k].count}표</div>`;
  view(`<div class="row">${back}<b>${title(e)} · 마감 확정 · ${e.used.length}표</b></div>
 ${
   !rows.length
     ? "<section><h1>접수 0건 · 수상 결과 없음</h1></section>"
     : i < 0
       ? `<section class="gold"><h1>수상자를 발표합니다</h1><button class="primary" id="show">한 상씩 발표</button></section>
 <section><details><summary>전체 결과 · 15명</summary><p>225개 조합의 득표순, 동률은 개설 때 추첨한 순서로 배정해요. 확정된 상과 수상자를 건너뛰어 0표도 수상할 수 있어요.</p>${rows.map((_, k) => row(k)).join("")}</details></section>`
       : `<section class="gold stage"><small>${i + 1} / 15</small>${row(i)}</section><div class="row"><button id="prev">이전</button><button id="next" class="primary">${i === 14 ? "발표 마치기" : "다음 상 →"}</button></div>`
 }`);
  on("back", home);
  if ($("#show")) on("show", () => results(e, catalog, 0));
  if (i >= 0) {
    on("prev", () => results(e, catalog, i - 1));
    on("next", () => results(e, catalog, i === 14 ? -1 : i + 1));
  }
}
home().catch(() =>
  say("브라우저 저장소를 열지 못했어요. 저장 권한을 확인하세요."),
);
