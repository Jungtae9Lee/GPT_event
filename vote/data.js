export const awards = [
  {
    id: "useful",
    emoji: "🛠",
    name: "진짜 쓸모상",
    desc: "당장 쓰고 싶은 작품",
  },
  { id: "addict", emoji: "🎮", name: "중독상", desc: "손을 뗄 수 없던 작품" },
  {
    id: "launch",
    emoji: "🚀",
    name: "출시각상",
    desc: "이대로 출시해도 될 완성도",
  },
  {
    id: "design",
    emoji: "🎨",
    name: "디자인상",
    desc: "화면이 가장 예쁜 작품",
  },
  {
    id: "detail",
    emoji: "🔍",
    name: "디테일상",
    desc: "작은 부분까지 챙긴 작품",
  },
  { id: "novel", emoji: "💡", name: "기발상", desc: "가장 신선한 아이디어" },
  {
    id: "empathy",
    emoji: "🙋",
    name: "공감상",
    desc: "「이거 내 얘기다」 싶은 작품",
  },
  {
    id: "story",
    emoji: "📖",
    name: "스토리상",
    desc: "사연·세계관이 와닿은 작품",
  },
  { id: "talk", emoji: "🎤", name: "발표상", desc: "가장 재밌었던 발표" },
  {
    id: "twist",
    emoji: "😲",
    name: "반전상",
    desc: "시연 중 가장 놀라운 순간",
  },
  {
    id: "prompt",
    emoji: "✍️",
    name: "프롬프트 장인상",
    desc: "가장 배울 만한 프롬프트",
  },
  {
    id: "fullai",
    emoji: "🧠",
    name: "AI 풀가동상",
    desc: "Pro 기능을 가장 다양하게 활용",
  },
  {
    id: "struggle",
    emoji: "⛏",
    name: "최다 삽질상",
    desc: "GPT와 가장 오래 씨름",
  },
  {
    id: "growth",
    emoji: "📈",
    name: "성장상",
    desc: "1주차 대비 변화가 가장 큼",
  },
  {
    id: "helper",
    emoji: "🤝",
    name: "꿀팁 나눔상",
    desc: "다른 참가자를 가장 많이 도움",
  },
];

// Original roster is part of issued F2 and AX version hashes. Keep it stable.
export const names = [
  "강한솔",
  "구민기",
  "김지환",
  "박하영",
  "유은",
  "이다영",
  "이동성",
  "이정태",
  "이준희",
  "정병옥",
  "정재훈",
  "조상훈",
  "조유영",
  "조재훈",
  "한대룡",
];

export const displayNames = names.map((name, index) =>
  index === 11 ? "조상균" : name,
);

export const axAwards = [
  ...awards.slice(0, 10),
  {
    id: "ax",
    emoji: "🎯",
    name: "AX 찰떡상",
    desc: "AI가 꼭 필요한 이유를 가장 잘 보여 준 작품",
  },
  {
    id: "time",
    emoji: "⏰",
    name: "칼퇴 요정상",
    desc: "손으로 반복하던 일을 가장 많이 줄여 준 작품",
  },
  {
    id: "cache",
    emoji: "🔍",
    name: "캐시 적중상",
    desc: "사용자가 원하는 정보를 한 번에 가장 잘 찾아 준 작품",
  },
  {
    id: "hbm",
    emoji: "🧱",
    name: "HBM 적층상",
    desc: "따로 쓰던 기능들을 한 흐름으로 가장 자연스럽게 연결한 작품",
  },
  {
    id: "memory",
    emoji: "💾",
    name: "비휘발성 메모리상",
    desc: "발표가 끝나도 머릿속에 가장 선명하게 남는 작품",
  },
];

// Issued QR codes hash the original lists above. Keep the asset IDs with
// their awards so that moving a title also moves its icon, stage and music.
const byId = Object.fromEntries(axAwards.map(a => [a.id, a]));
const piAward = { ...byId.hbm, emoji: "🔗", name: "PI상 (프로세스 혁신)" };
export const festivalAwards = [
  ...axAwards.slice(0, 9),
  { ...byId.twist, desc: "시연에서 예상을 뒤집는 놀라움을 준 작품" },
  { ...byId.time, desc: "반복하던 일을 가장 많이 줄여 준 작품" },
  {
    ...byId.cache,
    name: "한눈에 쏙상",
    desc: "복잡한 정보의 핵심을 한눈에 보여 준 작품",
  },
  { ...byId.ax, desc: "AI 기능이 잘 녹아 있는 작품" },
  piAward,
  { ...byId.memory, name: "메모리상" },
];

// Keep the issued AX catalog and its hbm identifier intact for version checks.
export function displayAward(award) {
  return award.id === "hbm" ? piAward : award;
}
