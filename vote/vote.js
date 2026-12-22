import { awardIcon } from "./icons.js?v=opal1";
import { work } from "./works.js?v=grid1";
import { submit } from "./cloud.js?v=ax1";
import { displayNames as names, displayAward } from "./data.js?v=ax3";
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
} from "./common.js?v=ax1";
let ticket, choices, reviewing;
function home() {
  ticket = null;
  choices = [];
  view(`<section class="gold"><small>15명 · 15부문</small><h1>내가 뽑는 최고의 작품</h1>개인 투표권 QR을 읽거나 받은 링크를 붙여넣으세요. 로그인과 본인 이름 입력은 없어요.</section>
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
function start(t) {
  ticket = t;
  choices = [];
  reviewing = false;
  view(`<section class="gold"><small>${label()}</small><h1>15개 부문, 한 명씩</h1>같은 후보를 여러 번 골라도 돼요. 마지막에 모두 검토하고 수정할 수 있어요.</section>
 <section><h2>${t?.online ? "확정하면 암호화해 자동 제출해요" : "확정 후에는 제출 QR을 보여주세요"}</h2><p>${t?.online ? "Firebase 수신 후 진행자가 검증해요. 실패하면 QR을 보여주세요." : "자동 전송되지 않아요."} 투표권마다 첫 유효표만 반영돼요. 새로고침하면 입력 내용이 사라져요.</p><p>${warning}</p><button id="begin" class="primary">선택 시작</button></section>`);
  on("begin", () => pick(0));
}
function label() {
  return ticket
    ? "행사 " + ticket.id.slice(0, 6) + " · 접수 전"
    : "예시 체험 · 집계 제외";
}
function pick(i) {
  const a = displayAward((ticket?.catalog ?? current).awards[i]);
  view(`<section class="ballot"><small>${label()}　 ${i + 1} / 15</small><progress max="15" value="${i + 1}"></progress>
 <h1>${awardIcon(a)}${a.name}</h1><p>${a.desc}</p>
 <div class="grid">${names.map((n, j) => `<button id="n${j}" aria-pressed="${choices[i] === j}">${n}${work(n, { compact: true })}</button>`).join("")}</div>
 <div class="row nav"><button id="prev">${reviewing ? "검토로" : i ? "이전" : "안내"}</button><button id="next" class="primary">${reviewing ? "수정 완료" : i === 14 ? "검토하기" : "다음 부문"} →</button></div></section>`);
  $("#next").disabled = choices[i] === undefined;
  names.forEach((_, j) => {
    $("#n" + j).onclick = () => {
      choices[i] = j;
      document
        .querySelectorAll(".grid button")
        .forEach((b, k) => b.setAttribute("aria-pressed", k === j));
      $("#next").disabled = false;
    };
  });
  on("prev", () => (reviewing ? review() : i ? pick(i - 1) : start(ticket)));
  on("next", () => (reviewing || i === 14 ? review() : pick(i + 1)));
}
function review() {
  const awards = (ticket?.catalog ?? current).awards.map(displayAward);
  reviewing = true;
  view(`<section><small>${label()}</small><h1>마지막 검토</h1><p>수정하려면 해당 줄을 누르세요.</p>
 ${awards.map((a, i) => `<button class="line" id="a${i}"><span>${awardIcon(a)}${a.name}</span><b>${names[choices[i]]} ›${work(names[choices[i]])}</b></button>`).join("")}
 <p>확정 후 진행자에게 화면을 보여주세요.</p><button class="primary" id="seal">${ticket?.online ? "확정하고 자동 제출" : "확정하고 제출 QR 만들기"}</button></section>`);
  awards.forEach((_, i) => on("a" + i, () => pick(i)));
  on("seal", seal);
}
async function seal() {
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
      ...choices.map((choice) => choice + ticket.catalog.offset),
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
