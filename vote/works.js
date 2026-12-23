// Display only. Ticket catalogs and choice indexes stay unchanged.
const titles = new Map([
  ["강한솔", "하루의 취향(팀빌딩 게임)"],
  ["구민기", "메모리매니저"],
  ["김지환", "Rank the World (취향 분석 랭킹 앱)"],
  ["박하영", "집핏(JIPFIT)"],
  ["유은", "내 투자 포트폴리오 점검"],
  ["이다영", "CA-Agent (CA 업무 효율화)"],
  ["이동성", "리트리버(리딩방)"],
  ["이정태", "냠냠꿀꺽 (우리가족 복약기록)"],
  ["이준희", "한세트 (운동 기록 앱)"],
  ["정병옥", "Lucas Hockey"],
  ["정재훈", ["밥고리즘", "MY TOUR", "AIAX"]],
  ["조상균", "블로그 작성 도우미"],
  ["조유영", "설로(눈 위의 모든 여정, 설로)"],
  ["조재훈", "캠핑카 map(유튜버 지도기반)"],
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
  // The subtitle repeats the title. Keep it in full whenever the card fits it.
  const content = compact && name === "조유영"
    ? label.replace(", 설로", '<span class="work-repeat">, 설로</span>')
    : label;
  return `<span class="work">${content}</span>`;
}
