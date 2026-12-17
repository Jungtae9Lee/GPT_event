const printButton = document.querySelector("#print-guide");
printButton.hidden = false;
printButton.addEventListener("click", () => window.print());

for (const prompt of document.querySelectorAll(".prompt")) {
  const button = prompt.querySelector(".copy");
  const text = prompt.querySelector("pre");
  const status = prompt.querySelector("[role=status]");
  let resetFeedback;

  button.hidden = false;
  button.addEventListener("click", async () => {
    clearTimeout(resetFeedback);
    try {
      await navigator.clipboard.writeText(text.textContent);
      status.textContent = "프롬프트를 복사했습니다.";
      button.textContent = "복사 완료";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(text);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "선택한 문장을 직접 복사할 수 있습니다.";
      button.textContent = "선택 영역 복사";
    }
    resetFeedback = setTimeout(() => {
      button.textContent = "복사";
      status.textContent = "";
    }, 3000);
  });
}

const storageKey = "short-film-guide:screening:v1";
const checks = [...document.querySelectorAll(".checklist input")];
const count = document.querySelector("#check-count");
const reset = document.querySelector("#reset-checks");

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (Array.isArray(saved)) {
    for (const check of checks) check.checked = saved.includes(check.value);
  }
} catch {
  // The checklist still works when browser storage is unavailable.
}

function renderChecklist() {
  const checked = checks.filter(check => check.checked);
  count.textContent = `${checks.length}개 중 ${checked.length}개 완료`;
  reset.disabled = checked.length === 0;
  try {
    localStorage.setItem(storageKey, JSON.stringify(checked.map(check => check.value)));
  } catch {
    // The current page still keeps the checkbox state.
  }
}

for (const check of checks) check.addEventListener("change", renderChecklist);
reset.hidden = false;
reset.addEventListener("click", () => {
  for (const check of checks) check.checked = false;
  checks[0].focus();
  renderChecklist();
});
renderChecklist();
