import { encodeChoices } from "./ballot.js?v=festival1";
import { awardIcon } from "./icons.js?v=opal1";
import { work } from "./works.js?v=works15";
import { submit } from "./cloud.js?v=festival1";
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
  utf,
  random,
  qr,
} from "./common.js?v=festival1";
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
 <section><h2>${!ticket ? "예시 체험 · 실제 집계 제외" : ticket.online ? "확정하면 암호화해 자동 제출해요" : "확정 후에는 제출 QR을 보여주세요"}</h2><p>${ticket?.online ? "Firebase 수신 후 진행자가 검증해요. 실패하면 QR을 보여주세요." : "자동 전송되지 않아요."} 새로고침하면 선택이 사라져요.</p><p>${warning}</p><button id="begin" class="primary">선택 시작</button></section>`);
  on("begin", () => pick(0));
}
function label() {
  return ticket
    ? "행사 " + ticket.id.slice(0, 6) + " · 접수 전"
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
 <button class="primary" id="seal">${!ticket ? "체험 마치기" : ticket.online ? "확정하고 자동 제출" : "확정하고 제출 QR 만들기"}</button></section>`);
  awards.forEach((_, i) => on("a" + i, () => pick(i)));
  on("seal", async () => {
    const panel = $(".review");
    panel.inert = true;
    try {
      await seal();
    } finally {
      panel.inert = false;
    }
  });
}
async function seal() {
  const votes = encodeChoices(choices, rules());
  let code = "DEMO." + enc(random(32));
  if (ticket) {
    const key = await sub.generateKey(aes, true, ["encrypt"]),
      iv = random(12);
    const wrapped = await sub.encrypt(
      rsa,
      ticket.key,
      await sub.exportKey("raw", key),
    );
    const payload = new Uint8Array([
      ...dec(ticket.id),
      ...dec(ticket.secret),
      ...votes,
    ]);
    const cipher = new Uint8Array(await sub.encrypt(gcm(iv), key, payload));
    code = [
      header,
      enc(wrapped),
      enc(iv),
      enc(cipher.slice(0, -16)),
      enc(cipher.slice(-16)),
    ].join(".");
  }
  const src = await qr(code);
  choices = [];
  const current = ticket;
  view(`<section class="center"><small>${label()}</small><h1 id="result">${current?.online ? "서버 확인 중…" : ticket ? "제출 QR 준비 완료" : "체험용 QR · 접수 불가"}</h1>
 <b id="notice">${current ? "진행 PC의 접수 확인이 필요해요." : "체험은 기록되거나 제출되지 않아요."}</b>
 <img class="qr" src="${src}" alt="제출 QR">
 <p>${current?.online ? "연결 실패 시 " : "자동 전송되지 않아요. "}진행자에게 QR만 보여주세요. 코드를 공개하지 마세요.</p>
 <textarea id="code" readonly aria-label="제출 코드">${code}</textarea><div class="row"><button id="copy">제출 코드 복사</button><a download="response.txt" href="data:text/plain,${code}">코드 파일 저장</a><a download="response.png" href="${src}">QR 저장</a></div>
 <button id="exit">화면 지우기</button></section>`);
  ticket = null;
  copy();
  on("exit", home);
  if (current?.online) {
    const node = $("#result"),
      notice = $("#notice"),
      status = $("small");
    try {
      await submit(current, code);
      status.textContent = "행사 " + current.id.slice(0, 6);
      node.textContent = "서버 접수 완료";
      notice.textContent =
        "진행 PC의 검증 후 집계돼요. 다시 제출할 필요 없어요.";
    } catch (e) {
      node.textContent = "접수 미확인";
      notice.textContent =
        e.message === "denied"
          ? "이미 사용했거나 마감된 투표권일 수 있어요. 진행자와 확인하세요."
          : "연결을 확인하지 못했어요. 이 QR로 접수를 요청하세요.";
    }
  }
}
function route() {
  const hash = location.hash;
  history.replaceState(null, "", location.pathname);
  home();
  if (hash) openTicket(base.split("#")[0] + hash);
}
window.onhashchange = route;
route();
