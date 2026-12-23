import { displayNames as names } from "../vote/data.js?v=festival1";
import { base, catalogFor } from "../vote/common.js?v=invite1";
import { eventChanges, transact } from "./host/engine.js?v=history1";

const groupSize = 5;
const groups = Array.from({ length: Math.ceil(names.length / groupSize) }, (_, i) => {
  const start = i * groupSize, end = Math.min(start + groupSize, names.length);
  return { start, end, range: `${start + 1}~${end}번`, people: `${names[start]} ~ ${names[end - 1]}` };
});

// The original QR and the message must always carry the same ticket.
export const ticketLink = (e, i) =>
  base + [e.version, e.id, e.tickets[i], e.n, e.online ? i : "local"].join(".");

function available(e) {
  return e?.key && !e.closed && !e.closing && e.used.length < names.length &&
    e.tickets?.length === names.length && new Set(e.tickets).size === names.length;
}

function invitations(e, catalog) {
  // Sort the existing random tickets, not the roster. This keeps retries stable
  // without making the public slot number a person's roster number.
  const slots = e.tickets.map((_, i) => i).sort((i, j) => e.tickets[i] < e.tickets[j] ? -1 : 1);
  const entries = names.map((name, i) => ({ name, url: ticketLink(e, slots[i]) }));
  const task = catalog.perAward === 2
    ? "15개 부문마다 서로 다른 두 명에게 한 표씩 주세요. 총 30표입니다."
    : "15개 부문마다 한 명씩 골라 주세요. 총 15표입니다.";
  const how = e.online
    ? "마지막에 ‘최종 제출하기’를 누르고 ‘서버 접수 완료’를 확인하세요."
    : "검토 후 ‘확정하고 제출 QR 만들기’를 누르고 진행자에게 QR을 보여 주세요.";
  const title = "🏆 GPT 페스티벌 투표";
  const guide = [task, "로그인이나 이름 입력 없이 한 번만 제출할 수 있어요.", how].join("\n");
  const block = ({ name, url }) => name + " 님의 개인 투표 링크\n" + url;
  const personal = title + "\n" + guide + "\n개인 링크는 다른 분에게 전달하지 마세요.\n\n";
  return {
    notice(i, includeGuide) {
      const { start, end, range } = groups[i];
      const list = entries.slice(start, end).map(({ name, url }, j) =>
        `${start + j + 1}.${name}\n${url}`).join("\n");
      if (!includeGuide) return list;
      return `${title} · ${range} (${i + 1}/${groups.length})\n본인 이름 아래의 링크로 투표해 주세요.\n${guide}\n\n${list}`;
    },
    one: i => personal + block(entries[i]),
    url: i => entries[i].url,
  };
}

function download(text, id, group) {
  const url = URL.createObjectURL(new Blob(["\uFEFF", text.replaceAll("\n", "\r\n")], {
    type: "text/plain;charset=utf-8",
  }));
  const a = document.createElement("a");
  a.download = `GPT-페스티벌-${id.slice(0, 6)}-${group.start + 1}-${group.end}번.txt`;
  a.href = url;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function openInvitations(eventId) {
  if (document.getElementById("invitations")) return;
  const panel = document.createElement("dialog");
  panel.id = "invitations";
  panel.setAttribute("aria-labelledby", "invite-title");
  panel.innerHTML = `
    <div class="invite-head">
      <div><div class="invite-tag">진행자용 · 투표권 배부</div><h2 id="invite-title">단체 공지 · 5명씩 복사</h2></div>
      <button id="invite-close" autofocus>닫기</button>
    </div>
    <div class="invite-body">
      <div id="invite-empty">이 브라우저의 행사를 확인하고 있어요.</div>
      <label id="invite-picker" hidden>진행 중인 행사 <select id="invite-event"></select></label>
      <div id="invite-tools" hidden>
        <div class="invite-summary">
          <b id="invite-format"></b>
          <p>위에서부터 하나씩 복사해 단체방에 세 번 나눠 붙여넣으세요.</p>
          <label class="invite-guide"><input id="invite-guide" type="checkbox" checked>투표 방법 포함</label>
          <div id="invite-groups">
            ${groups.map(({ range, people }, i) => `
              <button type="button" class="invite-group primary" data-group="${i}" aria-describedby="invite-caution">
                <span>${range}</span><span class="invite-names">${people}</span><span class="invite-mark">복사</span>
              </button>`).join("")}
          </div>
          <details id="invite-more">
            <summary>공지 미리보기 · TXT 저장</summary>
            <div class="invite-actions">
              <select id="invite-part" aria-label="미리보기와 TXT 저장 범위">
                ${groups.map(({ range }, i) => `<option value="${i}">${range}</option>`).join("")}
              </select>
              <button id="invite-preview" aria-expanded="false" aria-controls="invite-text">공지 미리보기</button>
              <button id="invite-file">TXT 저장</button>
            </div>
          </details>
        </div>
        <div class="invite-warning" id="invite-caution">
          <b>링크마다 첫 제출만 인정됩니다.</b>
          단체방에서는 누구나 링크를 열 수 있어요. 인쇄 QR도 같은 투표권입니다.
        </div>
        <div id="invite-text" hidden>
          <textarea id="invite-raw" aria-label="복사용 안내문" rows="7" spellcheck="false" autocomplete="off" readonly></textarea>
          <button id="invite-hide">글 숨기기</button>
        </div>
        <h3>한 명씩 보내기</h3>
        <p>안내문에는 이 사람의 링크 한 개만 들어갑니다.</p>
        <div id="invite-list"></div>
      </div>
    </div>
    <div id="invite-feedback" aria-live="polite"></div>`;
  document.body.append(panel);
  const get = id => panel.querySelector("#invite-" + id);
  const select = get("event");
  const part = get("part"), guide = get("guide");
  const buttons = [...get("groups").querySelectorAll("button")];
  const feedback = text => { get("feedback").textContent = text; };
  let ids = [], revision = 0;
  function hide() {
    get("raw").value = "";
    get("text").hidden = true;
    get("preview").setAttribute("aria-expanded", "false");
    get("preview").textContent = "공지 미리보기";
  }
  function reveal(text, manual = false) {
    get("raw").value = text;
    get("text").hidden = false;
    get("preview").setAttribute("aria-expanded", "true");
    get("preview").textContent = "글 숨기기";
    get("raw").focus();
    if (manual) {
      get("raw").select();
      get("raw").setSelectionRange(0, text.length);
      feedback("선택된 글을 직접 복사하세요.");
    }
  }
  function clearCopies() {
    revision++;
    hide();
    feedback("");
    for (const button of buttons) {
      button.classList.remove("copied");
      button.querySelector(".invite-mark").textContent = "복사";
    }
  }
  function clear() {
    clearCopies();
    part.value = "0";
    guide.checked = true;
    get("more").open = false;
    get("tools").hidden = true;
    get("empty").hidden = false;
    get("empty").textContent = "";
  }
  function empty(message) {
    clear();
    get("empty").textContent = message;
    if (!eventId) {
      const a = document.createElement("a");
      a.className = "btn primary";
      a.textContent = "진행자 화면에서 행사 만들기";
      a.href = new URL("./host/#setup", import.meta.url).href;
      a.onclick = () => panel.close();
      get("empty").append(a);
    }
  }
  async function choose() {
    clear();
    const rev = revision;
    const id = ids[select.value];
    if (!id) return;
    try {
      const e = await transact(id);
      const catalog = available(e) && await catalogFor(e.version);
      if (!panel.open || rev !== revision) return;
      if (!catalog) return empty("마감됐거나 더 배부할 수 없는 행사입니다.");
      get("format").textContent = (catalog.perAward === 2 ? "부문별 2명 · 총 30표" : "부문별 1명 · 총 15표") +
        (e.online ? " · 자동 접수" : " · QR 회수");
      get("empty").hidden = true;
      get("tools").hidden = false;
      if (e.used.length || Object.keys(e.pending).length)
        feedback("이미 접수가 시작됐어요. 배부한 링크는 다시 나눠 주지 마세요.");
    } catch {
      if (rev === revision) empty("행사 정보를 불러오지 못했어요. 진행자 화면에서 확인하세요.");
    }
  }
  async function run(action, i) {
    if (action === "preview" && !get("text").hidden) return hide();
    const rev = ++revision;
    const id = ids[select.value];
    if (!id) return;
    feedback("");
    hide();
    try {
      const e = await transact(id);
      if (!panel.open || rev !== revision) return;
      if (!available(e)) return empty("마감됐거나 더 배부할 수 없는 행사입니다.");
      const messages = invitations(e, await catalogFor(e.version));
      if (!panel.open || rev !== revision) return;
      if (action === "preview") return reveal(messages.notice(i, guide.checked));
      if (action === "file") {
        download(messages.notice(i, guide.checked), id, groups[i]);
        return feedback(`${groups[i].range} 링크 5개를 TXT에 담았어요.`);
      }
      const text = action === "notice" ? messages.notice(i, guide.checked) :
        action === "url" ? messages.url(i) : messages.one(i);
      if (action === "share") {
        try { await navigator.share({ text }); }
        catch (err) {
          if (err.name !== "AbortError" && rev === revision) reveal(text, true);
        }
        return;
      }
      try {
        await navigator.clipboard.writeText(text);
        if (rev !== revision) return;
        if (action === "notice") {
          buttons[i].classList.add("copied");
          buttons[i].querySelector(".invite-mark").textContent = "복사됨";
          const { range, end } = groups[i];
          return feedback(`${range} 복사 완료 · 붙여넣은 뒤 ${end}.${names[end - 1]} 아래 링크까지 확인하세요.`);
        }
        feedback(names[i] + " 님의 " + (action === "url" ? "링크를" : "안내문을") + " 복사했어요.");
      } catch {
        if (rev === revision) reveal(text, true);
      }
    } catch {
      if (rev === revision) feedback("링크를 준비하지 못했습니다. 행사를 다시 확인하세요.");
    }
  }
  get("list").innerHTML = names.map((name, i) => `
    <div class="invite-person">
      <b>${name}</b>
      <div>
        <button data-action="one" data-index="${i}" aria-label="${name} 안내문 복사">안내문 복사</button>
        <button data-action="url" data-index="${i}" aria-label="${name} 링크만 복사">링크만</button>
        ${navigator.share ? `<button data-action="share" data-index="${i}" aria-label="${name} 개인 공유">공유</button>` : ""}
      </div>
    </div>`).join("");
  get("list").onclick = event => {
    const b = event.target.closest("button");
    if (b) run(b.dataset.action, Number(b.dataset.index));
  };
  buttons.forEach((button, i) => {
    button.onclick = () => {
      part.value = String(i);
      run("notice", i);
    };
  });
  guide.onchange = clearCopies;
  part.onchange = () => { revision++; hide(); feedback(""); };
  for (const action of ["file", "preview"])
    get(action).onclick = () => run(action, Number(part.value));
  get("close").onclick = () => panel.close();
  get("hide").onclick = hide;
  select.onchange = choose;
  const lifecycle = new AbortController();
  eventChanges?.addEventListener("message", () => panel.close(), { signal: lifecycle.signal });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) hide();
  }, { signal: lifecycle.signal });
  window.addEventListener("pagehide", () => panel.close(), { signal: lifecycle.signal });
  panel.onclose = () => {
    revision++;
    hide();
    lifecycle.abort();
    panel.remove();
  };
  panel.showModal();
  async function load() {
    const events = (eventId ? [await transact(eventId)] : await transact()).filter(available);
    if (!panel.open) return;
    if (!events.length) {
      empty("이 브라우저에 배부할 투표권이 없습니다. 행사를 만든 브라우저에서 열거나 새 행사를 만들어 주세요.");
      return;
    }
    ids = events.map(e => e.id);
    if (events.length > 1) select.add(new Option("행사를 선택하세요", ""));
    events.forEach((e, i) => select.add(new Option(
      (e.online ? "자동 접수" : "QR 전용") + " · " + e.id.slice(0, 6) + " · " + e.used.length + "명 제출", String(i))));
    get("picker").hidden = false;
    await choose();
  }
  load().catch(() => empty("브라우저의 행사 저장소를 열 수 없어요."));
}
