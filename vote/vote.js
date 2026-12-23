import { encodeChoices } from "./ballot.js?v=festival1";
import { awardIcon } from "./icons.js?v=opal1";
import { work } from "./works.js?v=works15";
import { submit } from "./cloud.js?v=invite1";
import { displayNames as names } from "./data.js?v=festival1";
import { orderedAwards } from "./order.js?v=twist3";
import {
  current,
  catalogFor,
  $,
  view,
  on,
  say,
  copy,
  scanner,
  inputs,
  warning,
  base,
  dec,
  enc,
  sub,
  rsa,
  aes,
  header,
  gcm,
  random,
  qr,
} from "./common.js?v=invite1";
let ticket, choices, reviewing, awards;
function home() {
  ticket = null;
  choices = [];
  view(`<section class="gold"><small>15명 · 15부문</small><h1>내가 뽑는 최고의 작품</h1><b>복수 투표 · 부문마다 서로 다른 2명에게 1표씩</b> 주세요.<p>개인 투표권 QR을 읽거나 받은 링크를 붙여넣으세요. 로그인과 본인 이름 입력은 없어요. 기존 투표권은 발급 당시 부문과 선택 방식으로 열려요.</p></section>
 <section>${inputs}<textarea id="link" aria-label="개인 투표권 링크" placeholder="개인 투표권 링크" autocomplete="off" spellcheck="false"></textarea>
 <button id="open" class="primary">투표권 열기</button></section>
 <section><h2>먼저 해 볼까요?</h2><p>체험은 집계되지 않아요. 기존 ChatGPT 행사와 자동 연동되지 않아요.</p><button id="demo">예시 체험</button></section><p>${warning}</p>`);
  scanner(openTicket);
  on("open", () => openTicket($("#link").value.trim()));
  on("demo", () => start(null));
}
async function openTicket(s) {
  try {
    if (!s.startsWith(base) || s.length > 600) throw Error();
    const [v, id, secret, n, mode, ...rest] = s.slice(base.length).split(".");
    if (rest.length) throw Error();
    const catalog = await catalogFor(v);
    if (!/^(local|[0-9]|1[0-4])$/.test(mode)) throw Error();
    dec(n, 256);
    dec(id, 16);
    dec(secret, 16);
    const key = await sub.importKey(
      "jwk",
      { kty: "RSA", n, e: "AQAB" },
      rsa,
      false,
      ["encrypt"],
    );
    start({ catalog, id, secret, key, slot: mode, online: mode !== "local" });
  } catch {
    say("유효한 투표권 형식이 아니에요. 진행자가 배부한 링크를 확인하세요.");
  }
}
const rules = () => ticket?.catalog ?? current;
function start(t) {
  ticket = t;
  awards = orderedAwards(rules().awards);
  choices = rules().awards.map(() => []);
  guide();
}
function guide() {
  reviewing = false;
  const pair = rules().perAward === 2;
  view(`<section class="gold"><small>${label()}</small>
 <h1>${pair ? "복수 투표 · 부문마다 2명" : "기존 투표권 · 부문마다 1명"}</h1>
 ${pair ? "<b>서로 다른 2명에게 1표씩</b> 주세요. 고른 순서와 관계없이 두 표의 가치는 같아요. 15개 부문에서 총 30표를 행사합니다." : "이 행사는 15개 부문에서 1명씩 선택해요."}
 <p>다른 부문에서 같은 후보를 다시 골라도 돼요. 마지막에 선택을 검토하고 한 번만 제출하세요.</p></section>
 <section><h2>${!ticket ? "예시 체험 · 실제 집계 제외" : ticket.online ? "자동 접수 · 마지막에 최종 제출하기" : "QR 전용 · 진행자에게 직접 제출"}</h2><p>${!ticket ? "체험은 실제로 제출되지 않아요." : ticket.online ? "마지막 검토에서 ‘최종 제출하기’를 누른 뒤 ‘서버 접수 완료’를 확인하세요." : "선택을 마치고 제출 QR을 만들어 진행자에게 보여 주세요. 서버로 자동 전송되지 않아요."} 제출 전 새로고침하면 선택이 사라져요.</p><p>${warning}</p><button id="begin" class="primary">선택 시작</button></section>`);
  on("begin", () => pick(0));
}
function label() {
  return ticket
    ? "행사 " + ticket.id.slice(0, 6) + (ticket.online ? " · 자동 접수" : " · QR 전용") + " · 제출 전"
    : "예시 체험 · 집계 제외";
}
function pick(i) {
  const { perAward } = rules();
  const a = awards[i];
  const pair = perAward === 2;
  // Keep edits local until the voter confirms them. Back cancels an unfinished edit.
  let selected = [...choices[a.sourceIndex]];
  view(`<section class="ballot"><small>${label()}　 ${i + 1} / ${awards.length}</small><progress max="${awards.length}" value="${i + 1}"></progress>
 <h1 data-award="${a.id}">${awardIcon(a)}${a.name}</h1><p>${a.desc}</p>
 <div class="pick-rule" id="rule"><strong>${pair ? "복수 투표 · 서로 다른 2명" : "단일 투표 · 1명 선택"}</strong>
 <span id="picked" aria-live="polite" aria-atomic="true"></span></div>
 <div class="grid" role="group" aria-labelledby="rule" aria-describedby="hint">${names.map((n, j) => `<button id="n${j}">${n}${work(n, { compact: true })}</button>`).join("")}</div>
 <div id="hint" aria-live="polite"></div>
 <div class="row nav"><button id="prev">${reviewing ? "수정 취소" : i ? "이전" : "안내"}</button><button id="next" class="primary">${reviewing ? "수정 완료" : i === awards.length - 1 ? "검토하기" : "다음 부문"} →</button></div></section>`);
  const buttons = document.querySelectorAll(".ballot .grid button");
  function update() {
    buttons.forEach((b, j) => b.setAttribute("aria-pressed", selected.includes(j)));
    const ready = selected.length === perAward;
    $("#next").disabled = !ready;
    $("#picked").textContent = `${selected.length} / ${perAward}명`;
    $("#hint").textContent = pair
      ? ready ? "선택 완료! 바꾸려면 선택한 이름을 다시 누르세요."
        : selected.length ? "다른 후보를 한 명 더 선택하세요." : "각 1표씩, 선택 순서는 상관없어요."
      : "다른 이름을 누르면 선택이 바뀌어요.";
    if (!reviewing) choices[a.sourceIndex] = [...selected];
  }
  buttons.forEach((button, j) => {
    button.onclick = () => {
      if (!pair) selected = [j];
      else if (selected.includes(j)) selected = selected.filter(n => n !== j);
      else if (selected.length < perAward) selected.push(j);
      else {
        $("#hint").textContent = "이미 2명을 골랐어요. 먼저 한 명을 해제하세요.";
        return;
      }
      update();
    };
  });
  update();
  on("prev", () => reviewing ? review() : i ? pick(i - 1) : guide());
  on("next", () => {
    if (selected.length !== perAward) return;
    choices[a.sourceIndex] = selected;
    if (reviewing || i === awards.length - 1) review();
    else pick(i + 1);
  });
}
function review() {
  const { perAward } = rules();
  const incomplete = awards.findIndex(a => choices[a.sourceIndex].length !== perAward);
  if (incomplete !== -1) return pick(incomplete);
  reviewing = true;
  view(`<section class="review"><small>${label()}</small><h1>마지막 검토</h1>
 <b>${perAward === 2 ? "복수 투표 · 부문별 2명씩 총 30표" : "단일 투표 · 부문별 1명씩 총 15표"}</b>
 <p>수정하려면 해당 부문을 누르세요. 투표권 한 장으로 한 번만 제출할 수 있어요.</p>
 ${awards.map((a, i) => {
    const recipients = [...choices[a.sourceIndex]].sort((a, b) => a - b)
      .map(j => `<b>${names[j]}${work(names[j])}</b>`).join("");
    return `<button class="line" id="a${i}"><span class="review-heading" data-award="${a.id}">${awardIcon(a)}${a.name}<span>수정 ›</span></span><span class="nominees">${recipients}</span></button>`;
  }).join("")}
 <div class="submit-bar">
 <div id="submit-hint">${!ticket ? "예시 체험은 실제 집계에 포함되지 않아요." : ticket.online ? "아직 제출 전이에요. 제출 후에는 수정할 수 없어요." : "QR을 만든 뒤 진행자에게 보여주셔야 접수돼요."}</div>
 <button class="primary" id="seal" aria-describedby="submit-hint">${!ticket ? "최종 제출하기 (체험)" : ticket.online ? "최종 제출하기" : "확정하고 제출 QR 만들기"}</button>
 </div></section>`);
  awards.forEach((_, i) => on("a" + i, () => pick(i)));
  on("seal", async () => {
    const panel = $(".review");
    const button = $("#seal"), caption = button.textContent;
    panel.inert = true;
    button.textContent = "제출 준비 중…";
    try {
      await seal(panel);
    } catch {
      if (panel.isConnected) say("제출하지 못했어요. 선택은 그대로예요. 다시 시도해 주세요.");
    } finally {
      button.textContent = caption;
      panel.inert = false;
    }
  });
}
async function encryptedCode(current) {
  const votes = encodeChoices(choices, current.catalog);
  const key = await sub.generateKey(aes, true, ["encrypt"]),
    iv = random(12);
  const wrapped = await sub.encrypt(
    rsa,
    current.key,
    await sub.exportKey("raw", key),
  );
  const payload = new Uint8Array([
    ...dec(current.id),
    ...dec(current.secret),
    ...votes,
  ]);
  const cipher = new Uint8Array(await sub.encrypt(gcm(iv), key, payload));
  return [
    header,
    enc(wrapped),
    enc(iv),
    enc(cipher.slice(0, -16)),
    enc(cipher.slice(-16)),
  ].join(".");
}

function complete(receipt) {
  const demo = !receipt;
  const mark = '<svg class="receipt-mark" viewBox="0 0 88 88" aria-hidden="true"><circle cx="44" cy="44" r="39"/><path d="M25 44l13 13 26-28"/></svg>';
  view(`<section class="receipt ${demo ? "demo" : "success"}" aria-labelledby="result">
    <small>${demo ? "예시 체험 · 집계 제외" : "행사 " + receipt.event + " · 자동 접수"}</small>
    ${mark}
    <h1 id="result">${demo ? "투표 체험 완료" : "서버 접수 완료"}</h1>
    <p id="notice">${demo ? "체험용 투표는 서버에 제출되지 않았어요." : "투표가 정상적으로 제출됐어요."}</p>
    <div class="receipt-summary">15개 부문 <span>·</span> 총 ${demo ? 30 : receipt.total}표</div>
    ${demo ? '<button id="exit">투표소로 돌아가기</button>' :
      '<p class="receipt-end">다시 제출할 필요가 없어요.<br>이제 이 창을 닫으셔도 됩니다.</p>'}
  </section>`);
  focusResult();
  if (demo) on("exit", home);
}

function focusResult() {
  const heading = $("#result");
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

async function showFallback(current, code, error, previous) {
  let src;
  try { src = await qr(code); } catch { /* The encrypted code is still usable. */ }
  if (!previous.isConnected) return;
  const local = !current.online;
  const reason = local ? "자동 전송되지 않았어요." :
    error?.message === "denied" ? "이미 사용한 투표권이거나 접수가 마감됐을 수 있어요." :
    "서버 응답을 확인하지 못했어요. 이미 접수됐을 수도 있어요.";
  view(`<section class="center fallback">
    <small>행사 ${current.id.slice(0, 6)} · ${local ? "QR 전용" : "자동 접수"}</small>
    <h1 id="result">${local ? "진행자 접수 대기" : "서버 접수 미확인"}</h1>
    <p id="notice">${reason}<br><b>진행자에게 아래 ${src ? "QR을" : "제출 코드를"} 보여주고 접수 여부를 확인하세요.</b></p>
    ${src ? `<img class="qr" src="${src}" alt="진행자 접수용 QR">` : ""}
    <p>이 화면을 단체방에 공유하지 마세요.</p>
    <details ${src ? "" : "open"}><summary>제출 코드 보기 · 저장</summary>
      <textarea id="code" readonly aria-label="제출 코드">${code}</textarea>
      <div class="row"><button id="copy">제출 코드 복사</button><a download="response.txt" href="data:text/plain,${code}">코드 저장</a>
      ${src ? `<a download="response.png" href="${src}">QR 저장</a>` : ""}</div>
    </details>
    <button id="exit">접수 확인 후 화면 지우기</button>
  </section>`);
  focusResult();
  copy();
  on("exit", home);
}

async function seal(panel) {
  const current = ticket;
  if (!current) {
    choices = [];
    return complete(null);
  }
  const code = await encryptedCode(current);
  if (!panel.isConnected || current !== ticket) return;
  ticket = null;
  choices = [];
  if (!current.online) return showFallback(current, code, null, panel);

  view(`<section class="receipt pending" aria-busy="true">
    <small>행사 ${current.id.slice(0, 6)} · 자동 접수</small>
    <div class="receipt-spinner" aria-hidden="true"></div>
    <h1 id="result">서버에 제출 중…</h1>
    <p>접수가 확인될 때까지 이 창을 닫지 마세요.</p>
  </section>`);
  const pending = $(".pending");
  try {
    // A ballot commit must acknowledge both the one-use lock and the ballot.
    const ack = await submit(current, code);
    if (!ack?.commitTime || !Array.isArray(ack.writeResults) || ack.writeResults.length !== 2)
      throw Error("Unconfirmed commit");
  } catch (error) {
    return showFallback(current, code, error, pending);
  }
  if (!pending.isConnected) return;
  // Keep only the non-identifying confirmation on reload of this history entry.
  const receipt = { event: current.id.slice(0, 6), total: current.catalog.perAward * 15 };
  try { history.replaceState({ festivalReceipt: receipt }, "", location.pathname); } catch {}
  complete(receipt);
}

function route() {
  const hash = location.hash;
  const receipt = history.state?.festivalReceipt;
  if (!hash && typeof receipt?.event === "string" && /^[\w-]{6}$/.test(receipt.event) &&
      [15, 30].includes(receipt.total)) return complete(receipt);
  history.replaceState(null, "", location.pathname);
  home();
  if (hash) openTicket(base.split("#")[0] + hash);
}
window.onhashchange = route;
route();
