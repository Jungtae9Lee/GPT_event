// Display only. Ticket catalogs and choice indexes stay unchanged.
const titles = new Map([
  ["강한솔", "팀 빌딩을 위한 게임"],
  ["구민기", "메모리매니저"],
  ["박하영", "집핏(JIPFIT)"],
  ["유은", "내 투자 포트폴리오 점검"],
  ["이정태", "냠냠꿀꺽 (우리가족 복약기록)"],
  ["이준희", "한세트 (운동 기록 앱)"],
  ["정재훈", ["밥고리즘", "MY TOUR", "AIAX"]],
  ["조상균", "블로그 작성 도우미"],
  ["한대룡", "나란히(일상 공유 앱)"],
]);

export function work(name, { compact = false } = {}) {
  const title = compact && name === "이정태"
    ? "냠냠꿀꺽 (약 음료 일기)"
    : titles.get(name);
  if (!title) return "";
  const label = Array.isArray(title)
    ? title
        .map((part, i) => `<span>${part}${i < title.length - 1 ? "," : ""}</span>`)
        .join(" ")
    : title.replace(/\(.*\)$/, "<span>$&</span>");
  return `<span class="work">${label}</span>`;
}
