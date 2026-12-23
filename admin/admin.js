import { awardIcon } from "../vote/icons.js?v=opal1";
const get = (selector) => document.querySelector(selector);
let timer;
function notify(message) {
  const status = get("[role=status]");
  status.textContent = message;
  clearTimeout(timer);
  timer = setTimeout(() => (status.textContent = ""), 3000);
}
async function copy(field, message) {
  try {
    await navigator.clipboard.writeText(field.value);
    notify(message);
  } catch {
    if (field.tagName === "INPUT") get("dialog").showModal();
    else get("details").open = true;
    field.focus();
    field.select();
    field.setSelectionRange(0, field.value.length);
    notify("선택된 내용을 직접 복사하세요.");
  }
}
get("#share").onclick = () => copy(get("input"), "운영실 주소를 복사했어요.");
get("#copy").onclick = () => copy(get("textarea"), "후보 15명을 복사했어요.");
get("#print").onclick = () => window.print();
get("#invite").onclick = async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const { openInvitations } = await import("./invitations.js?v=history1");
    openInvitations();
  } catch {
    notify("링크 모음을 열지 못했어요. 새로고침 후 다시 시도하세요.");
  } finally {
    button.disabled = false;
  }
};
get("#manage-events").onclick = async event => {
  const button = event.currentTarget;
  button.disabled = true;
  try {
    const { openEventManager } = await import("./event-manager.js?v=history1");
    openEventManager();
  } catch {
    notify("이전 행사 목록을 열지 못했어요. 새로고침 후 다시 시도하세요.");
  } finally {
    button.disabled = false;
  }
};
const categories = get("#categories ol");
if (categories)
  import("../vote/order.js?v=twist3").then(({ festivalOrder }) => {
    categories.innerHTML = festivalOrder
      .map((a) => `<li> ${awardIcon(a)}<b data-award="${a.id}">${a.name}</b> · ${a.desc}</li>`)
      .join("");
  });
