import { transact, finish, deleteClosedEvents, eventChanges } from "./host/engine.js?v=history1";

function summary(e) {
  return {
    id: e.id, online: e.online, closed: e.closed, closing: e.closing,
    count: e.used.length, pending: Object.keys(e.pending ?? {}).length,
    revision: e.assignment?.revision, createdAt: e.createdAt,
  };
}

export function openEventManager(onChanged) {
  if (document.getElementById("event-manager")) return;
  const panel = document.createElement("dialog");
  panel.id = "event-manager";
  panel.setAttribute("aria-labelledby", "history-title");
  panel.innerHTML = `
    <div class="invite-head">
      <div><div class="invite-tag">진행자용 · 이 브라우저</div><h2 id="history-title">이전 행사 삭제</h2></div>
      <button id="history-close" autofocus>닫기</button>
    </div>
    <div class="invite-body">
      <p id="history-info" tabindex="-1"></p>
      <div id="history-items"></div>
      <p id="history-note"></p>
    </div>
    <div id="history-message" aria-live="polite"></div>
    <div class="history-actions">
      <button id="history-cancel" hidden>취소</button>
      <button id="history-action" disabled>선택한 행사 삭제</button>
    </div>`;
  document.body.append(panel);
  const get = id => panel.querySelector("#history-" + id);
  const action = get("action"), cancel = get("cancel"), close = get("close");
  const rows = get("items"), info = get("info"), note = get("note"), message = get("message");
  let selected = new Set(), busy = false, changed = false;
  function lock(value) {
    busy = value;
    rows.inert = value;
    close.disabled = cancel.disabled = action.disabled = value;
  }
  function row(item, editable) {
    const el = document.createElement(editable ? "label" : "div");
    el.className = "history-row";
    if (editable) {
      const box = document.createElement("input");
      box.type = "checkbox";
      box.disabled = !!item.pending;
      box.onchange = () => {
        if (box.checked) selected.add(item);
        else selected.delete(item);
        action.disabled = !selected.size;
        action.textContent = selected.size ? "선택한 " + selected.size + "건 삭제" : "선택한 행사 삭제";
      };
      el.append(box);
    }
    const text = document.createElement("span");
    const label = document.createElement("b");
    label.textContent = (item.online ? "자동 접수" : "QR 전용") + " · " + item.id.slice(0, 6);
    const detail = document.createElement("span");
    detail.textContent = "접수 " + item.count + "건" +
      (item.pending ? " · 대기 " + item.pending + "건" : "");
    text.append(label, detail);
    if (item.createdAt) {
      const date = document.createElement("span");
      date.textContent = new Date(item.createdAt).toLocaleString("ko-KR", {
        year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit",
      }) + " 개설";
      text.append(date);
    }
    const badge = document.createElement("b");
    badge.className = "history-state" + (item.closed ? " closed" : "");
    badge.textContent = item.closed ? "마감" : item.closing ? "마감 확인 중" : "접수 중";
    el.append(text, badge);
    return el;
  }
  async function list(feedback = "") {
    lock(true);
    selected.clear();
    cancel.hidden = true;
    action.textContent = "선택한 행사 삭제";
    action.className = "";
    message.textContent = feedback;
    rows.replaceChildren();
    info.textContent = "저장된 행사를 확인하고 있어요.";
    note.textContent = "";
    try {
      const items = (await transact()).map(summary);
      if (!panel.open) return;
      if (items.length) {
        info.textContent = "삭제할 행사를 선택하세요. 여러 건을 함께 선택할 수 있어요.";
        rows.replaceChildren(...items.map(item => row(item, true)));
        note.textContent = items.some(item => item.pending)
          ? "대기 중인 표가 있는 행사는 진행자 화면에서 접수를 마친 뒤 선택하세요."
          : "접수 중인 행사는 마감을 확인한 뒤 삭제할 수 있어요.";
      } else {
        info.textContent = "이 브라우저에 저장된 행사가 없습니다.";
        note.textContent = "다른 기기에서 만든 행사는 개설한 브라우저에서 확인하세요.";
      }
      action.hidden = !items.length;
      action.onclick = () => review([...selected]);
    } catch {
      info.textContent = "행사 목록을 열지 못했어요. 브라우저 저장 권한을 확인하세요.";
      action.hidden = true;
    } finally {
      lock(false);
      action.disabled = true;
    }
  }
  function review(items) {
    if (busy || !items.length) return;
    const open = items.filter(item => !item.closed);
    const online = items.some(item => item.online);
    rows.replaceChildren(...items.map(item => row(item, false)));
    message.textContent = "";
    cancel.hidden = false;
    // Keep a double tap on the review button from confirming a permanent action.
    action.disabled = true;
    const enable = setTimeout(() => {
      if (panel.open && !busy && !cancel.hidden) action.disabled = false;
    }, 500);
    cancel.onclick = () => {
      clearTimeout(enable);
      list();
    };
    if (open.length) {
      info.textContent = "선택한 행사 중 " + open.length + "건이 접수 중입니다. 먼저 마감할까요?";
      note.textContent = "마감하면 새 표를 받을 수 없고 다시 열 수 없어요. 마감 후 최종 접수 건수를 확인하고 삭제 여부를 결정하세요.";
      action.textContent = open.length + "건 마감하고 계속";
      action.className = "primary";
      action.onclick = async () => {
        if (busy) return;
        lock(true);
        message.textContent = "접수를 마감하고 있어요.";
        try {
          for (const item of open) {
            const current = await transact(item.id);
            if (!current || Object.keys(current.pending ?? {}).length ||
                current.used.length !== item.count) throw Error();
            if (!current.closed) {
              changed = true;
              const state = await finish(current, item.count);
              if (!state?.closed) throw Error();
            }
          }
          const latest = await Promise.all(items.map(item => transact(item.id)));
          if (!latest.every(e => e?.closed)) throw Error();
          lock(false);
          review(latest.map(summary));
        } catch {
          await list("삭제하지 않았어요. 이미 마감한 행사는 그대로 마감됩니다. 접수 건수와 연결 상태를 확인하고 다시 선택하세요.");
        } finally {
          if (changed) eventChanges?.postMessage("refresh");
        }
      };
    } else {
      info.textContent = "선택한 " + items.length + "건을 이 브라우저에서 영구 삭제할까요?";
      note.textContent = "운영 권한과 투표권, 집계 결과를 복구할 수 없어요." +
        (online ? " Firebase에 저장된 암호화된 제출 기록은 남습니다." : "");
      action.textContent = items.length + "건 영구 삭제";
      action.className = "history-danger";
      action.onclick = async () => {
        if (busy) return;
        lock(true);
        try {
          await deleteClosedEvents(items);
        } catch {
          return list("삭제하지 않았어요. 최신 목록과 저장 권한을 확인하고 다시 선택하세요.");
        }
        changed = true;
        eventChanges?.postMessage("refresh");
        await list(items.length + "건을 이 브라우저에서 삭제했어요.");
        close.focus();
      };
    }
    info.parentElement.scrollTop = 0;
    info.focus({ preventScroll: true });
  }
  close.onclick = () => panel.close();
  panel.oncancel = event => { if (busy) event.preventDefault(); };
  panel.onclose = () => {
    panel.remove();
    if (changed) onChanged?.();
  };
  panel.showModal();
  list();
}
