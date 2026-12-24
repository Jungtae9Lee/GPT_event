import { awardIcon } from "../../vote/icons.js?v=opal1";
import { openEventManager } from "../event-manager.js?v=history1";
import { openInvitations, ticketLink as link } from "../invitations.js?v=submit1";
import { present } from "../results.js?v=final2026";
import { displayNames as names } from "../../vote/data.js?v=festival1";
import { festivalOrder, orderedAwards } from "../../vote/order.js?v=twist3";
import {
  catalogFor,
  currentVersion,
  originalPairVersion,
  $,
  on,
  view,
  say,
  qr,
  copy,
  scanner,
  inputs,
  warning,
} from "../../vote/common.js?v=invite1";
import {
  create,
  transact,
  accept,
  sync,
  finish,
  eventChanges,
  decide,
} from "./engine.js?v=history1";
let active,
  displayedId,
  timer,
  busy = false;
const paper = $("#paper");
function reset(id) {
  displayedId = id;
  clearTimeout(timer);
  active = null;
  paper.replaceChildren();
  $("#invitations")?.close();
}
async function home() {
  reset();
  const preview = `<div class="preview"><a href="../preview/#host">15명 복수 투표 결과 미리보기</a></div>`;
  let all;
  try {
    all = await transact();
  } catch {
    view(`<section><h1>페스티벌 진행실</h1>브라우저 저장소를 열지 못했어요. 저장 권한을 확인하세요.${preview}</section>`);
    return;
  }
  const latest = await currentVersion;
  const previous = await originalPairVersion;
  const format = (e) => e.version === latest ? "복수 2명" :
    e.version === previous ? "이전 부문 · 복수 2명" : "기존 1명";
  view(`<section class="gold"><small>진행자 · 이 브라우저 전용</small><h1>페스티벌 진행실</h1>새 행사 · 부문별 2명 복수 투표<div class="preview"><button id="invite">투표 링크 · 5명씩 복사</button></div>${preview}</section>
 ${all.length ? `<section><h2>내 행사 이어가기</h2>${all.map((e, i) => `<button class="line" id="e${i}">${title(e)} · ${format(e)} <b>${e.closed ? "마감" : "접수 중"} · ${e.used.length}건 ›</b></button>`).join("")}<div class="preview"><button id="manage-events">이전 행사 삭제</button></div></section>` : ""}
 <section><h2>후보 15명 · 가나다순</h2><div class="grid">${names.map((n) => "<b>" + n + "</b>").join("")}</div>
 <details><summary>새 행사 · 15개 부문 확인</summary>${festivalOrder.map((a) => `<p>${awardIcon(a)}<b data-award="${a.id}">${a.name}</b> · ${a.desc}</p>`).join("")}</details></section>
 <section id="setup"><h2>새 행사 만들기</h2>
 <p><b>각 부문에서 서로 다른 2명에게 1표씩</b> 주세요. 1인당 총 30표, 15명이 모두 참여하면 부문당 30표, 전체 450표입니다. 수상은 1인 1상입니다.</p>
 <p>공유 PC나 시크릿 창은 피하세요. 이 브라우저 데이터를 지우면 운영 권한과 복호화 키를 복구할 수 없어요.</p>
 <p>${warning}</p>
 <b>자동 접수</b><p>참가자는 ‘최종 제출하기’를 누르고 ‘서버 접수 완료’를 확인하면 끝입니다. Firebase에 암호문을 저장해요. 무료 한도가 있으니 진행 화면은 집계 PC 한 탭에서만 열어 두세요. 진행 PC에서 서버 확인이 돼야 마감할 수 있어요. 회사망이 차단되면 처음부터 QR 전용을 선택하세요.</p>
 <button class="primary" id="online">자동 접수 행사 만들기</button>
 <p>QR 전용은 Firebase 연결 없이 이 기기에서만 회수하고 집계해요. 페이지는 먼저 열어 두세요.</p>
 <button id="local">QR 전용 행사 만들기</button></section><a href="../">운영실로</a>`);
  on("invite", () => openInvitations());
  if (all.length) on("manage-events", () => openEventManager(home));
  if (location.hash === "#setup") $("#setup").scrollIntoView();
  all.forEach((e, i) => on("e" + i, () => dashboard(e.id)));
  for (const kind of ["online", "local"])
    on(kind, async () => {
      if (!confirm("부문별 2명 복수 투표 행사로 무기명 투표권 15장을 발급할까요?"))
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
  reset(id);
  const e = await transact(id);
  if (!e) return home();
  let catalog;
  try {
    catalog = await catalogFor(e.version);
  } catch {
    return say("다른 버전의 행사예요. 기존 버전에서 진행하세요.");
  }
  if (e.closed) return results(e, catalog);
  const previous = e.version !== (await currentVersion);
  active = id;
  view(`<div class="row">${back}<b>${title(e)}</b></div>
 <section class="gold"><small>검증된 접수 · 마감 전</small><h1 id="count"></h1><b id="connection" aria-live="polite"></b><p id="pending"></p></section>
 <section><b>${catalog.perAward === 2 ? "복수 투표 · 부문별 2명에게 1표씩" : "기존 행사 · 부문별 1명 선택"}</b>
 ${previous ? "<p>이 행사는 이전 부문을 사용합니다. 새 부문으로 투표하려면 새 행사를 만들고 새 QR을 나눠 주세요. 이전 표는 합산되지 않습니다.</p>" : ""}
 <details><summary>이 행사 · 15개 부문 확인</summary>${orderedAwards(catalog.awards).map((a) => `<p>${awardIcon(a)}<b data-award="${a.id}">${a.name}</b> · ${a.desc}</p>`).join("")}</details></section>
 <section><h2>1　투표권 배부</h2>
 <p>링크와 인쇄용 QR은 같은 투표권입니다. 한 가지 방식으로만 나눠 주세요.</p>
 <div class="row"><button class="primary" id="invite">투표 링크 · 5명씩 복사</button><button id="tickets">투표권 15장 보기 · 인쇄</button></div>
 <p>받는 사람을 남기지 않으려면 인쇄한 QR을 섞어 한 장씩 뽑게 하세요.</p></section>
 <section><h2>2　${e.online ? "자동 접수 · QR 대안" : "제출 QR 접수"}</h2>
 <p>${e.online ? "약 4초마다 수신해요. 자동 제출 실패 시 " : "자동 전송되지 않아요. "}개인 메시지를 요구하지 말고 현장에서 QR을 읽으세요. 한 권당 첫 유효표만 인정해요.</p>
 ${inputs}<textarea id="codes" autocomplete="off" spellcheck="false" aria-label="제출 코드" placeholder="제출 코드 붙여넣기 · 여러 건은 줄바꿈"></textarea>
 <div class="row"><button id="accept" class="primary">코드 접수</button><label class="button">코드 파일 열기<input id="text" type="file" accept=".txt" multiple></label></div>
 <p id="receipt" role="alert"></p></section>
 <section><h2>3　마감과 발표</h2><p>화면 공유를 끄고 모든 접수를 확인한 뒤 마감하세요. 재개할 수 없어요. 마감 후 진행자 메뉴에서 필요한 확인을 마치고 시상식 화면만 공유하세요.</p><button id="close">접수 마감</button></section>`);
  on("back", home);
  on("invite", () => openInvitations(e.id));
  on("tickets", () => tickets(e, 0));
  function display(state, ok) {
    if (active !== id) return;
    if (!state) return home();
    if (state.closed) return results(state, catalog);
    $("#count").textContent = state.used.length + " / 15명 제출";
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
      if (!current) return display(null, false);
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
async function tickets(e, i) {
  reset(e.id);
  const rule = (await catalogFor(e.version)).perAward === 2 ? "복수 투표 · 부문별 2명" : "부문별 1명 선택";
  const url = link(e, i),
    src = await qr(url);
  if (displayedId !== e.id) return;
  view(`<div class="row"><button id="return">‹ 접수 화면</button><button id="print">전체 A4 인쇄</button></div>
 <section class="center"><small>${title(e)} · 개인 투표권</small><p>${rule}</p><h1>${i + 1} / 15</h1>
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
            `<div>✦ GPT 페스티벌 · ${e.id.slice(0, 6)}<img src="${await qr(link(e, k))}" alt="투표권">${rule}</div>`,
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
function results(e, catalog) {
  reset(e.id);
  const label = title(e) + " · 접수 " + e.used.length + "건";
  const bar = `<div class="row">${back}<b>${label}</b></div>`;
  const a = e.assignment;
  const ready = e.used.length && (!a || (a.version === 2 && a.final));
  view(bar + `<section class="gold"><h1>접수 마감</h1>
    ${!e.used.length ? "유효한 제출이 없어 시상하지 않아요." :
      ready ? '<button class="primary" id="public">시상식 화면 열기</button>' :
      "발표 준비 중 · 화면 공유를 끄고 진행자 메뉴를 확인하세요."}</section>
    <section class="private"><h2>진행자 전용</h2>
    <p>화면 공유와 프로젝터를 끈 뒤 열어 주세요. 시상식 화면만 공유하세요.</p>
    ${e.key && a?.version === 2 && !a.final ? '<button id="edit" class="primary">남은 부문 확인·확정</button>' : ""}
    ${e.key ? '<button id="stats">부문별 득표수 보기</button>' : ""}</section>`);
  on("back", home);
  if (ready) on("public", () => present(e, catalog.awards, {
    label,
    back: '<button id="exit">‹ 발표 종료</button>',
    view(html) {
      view(html);
      on("exit", () => dashboard(e.id));
    },
  }));
  if (!e.key) return;
  const awards = orderedAwards(catalog.awards);
  const heading = award => `${awardIcon(award)}<span data-award="${award.id}">${award.name}</span>`;
  function privateView(html) {
    view(`<div class="private" id="restricted"><div class="row">
      <button id="dismiss">‹ 닫기</button><b>${label}</b></div>
      <p>진행자 전용 · 화면 공유 금지</p>${html}</div>`);
    on("dismiss", () => results(e, catalog));
  }
  on("stats", () => {
    privateView(`<section><h1>부문별 득표수</h1>
      <p>${e.used.length}명 제출 · 부문당 ${e.used.length * catalog.perAward}표 · 총 ${e.counts.reduce((a, b) => a + b, 0)}표</p>
      <label><span id="category-icon"></span>부문 선택 <select id="category">${awards.map((_, i) =>
        `<option value="${i}" data-award="${awards[i].id}">${awards[i].name}</option>`).join("")}</select></label>
      <table><thead><tr><th>후보 · 가나다순</th><th>득표수</th></tr></thead>
      <tbody></tbody></table></section>`);
    const show = () => {
      const award = awards[Number($("#category").value)];
      $("#category").dataset.award = award.id;
      $("#category-icon").innerHTML = awardIcon(award);
      $("tbody").innerHTML = names.map((name, j) =>
        `<tr><th scope="row">${name}</th><td>${e.counts[award.sourceIndex * 15 + j]}표</td></tr>`).join("");
    };
    $("#category").onchange = show;
    show();
  });
  if (!$("#edit")) return;
  on("edit", () => {
    const picks = [...a.picks];
    const open = awards.filter(award => a.open.includes(award.sourceIndex));
    const remaining = a.open.map(i => picks[i]).sort((x, y) => x - y);
    privateView(`<section><h1>남은 ${a.open.length}개 부문 확인</h1>
      <p>해당 부문에서 표를 받은 조합은 고정했어요. 남은 후보는 다른 부문에서 표를 받았을 수 있어요. ${a.open.length > 1 ? "이름을 바꾸면 두 부문의 후보가 맞바뀝니다." : "한 쌍만 남아도 최종 확정이 필요해요."}</p>
      ${open.map(award => `<label>${heading(award)}
        <select id="pick${award.sourceIndex}">${remaining.map(j =>
          `<option value="${j}"${picks[award.sourceIndex] === j ? " selected" : ""}>${names[j]}</option>`).join("")}</select>
      </label>`).join("")}
      <p>${a.open.length > 1 ? "변경은 자동 저장돼요." : ""} 모든 짝을 확인하세요. 최종 확정 후에는 변경할 수 없어요.</p>
      <button id="finalize" class="primary">최종 확정</button></section>`);
    const panel = $("#restricted");
    let revision = a.revision;
    async function save(final) {
      panel.inert = true;
      try {
        const result = await decide(e.id, revision, picks, final);
        if (!panel.isConnected) return;
        if (!result.saved || final) {
          results(result.state, catalog);
          if (!result.saved) say("다른 탭에서 변경되어 최신 상태로 열었어요.");
          return;
        }
        revision++;
        e = result.state;
        say("저장됨 · 두 부문의 후보를 맞바꿨어요.");
        panel.inert = false;
      } catch {
        if (panel.isConnected) {
          results(e, catalog);
          say("저장 실패 · 다시 열어 확인하세요.");
        }
      }
    }
    for (const i of a.open) $("#pick" + i).onchange = async ev => {
      const other = picks.indexOf(Number(ev.target.value));
      [picks[i], picks[other]] = [picks[other], picks[i]];
      $("#pick" + other).value = picks[other];
      await save(false);
    };
    on("finalize", () => {
      if (confirm("남은 부문과 후보를 모두 확인했나요? 확정 후에는 변경할 수 없어요."))
        return save(true);
    });
  });
}
function conceal() {
  if ($("#restricted")) $("#dismiss").click();
}
eventChanges?.addEventListener("message", async () => {
  if ($("#setup")?.inert) return;
  const id = displayedId;
  if (!id) return home();
  const state = await transact(id);
  if (id !== displayedId) return;
  if (!state || (state.closed && (active === id || $("#return")))) {
    await home();
    say("다른 탭에서 행사가 마감되거나 삭제되어 목록을 갱신했어요.");
  }
});
window.addEventListener("pagehide", conceal);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) conceal();
});
home().catch(() =>
  say("브라우저 저장소를 열지 못했어요. 저장 권한을 확인하세요."),
);
