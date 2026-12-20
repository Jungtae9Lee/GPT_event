// Display only. Ticket catalogs and choice indexes stay unchanged.
const titles = new Map([
  ["이정태", "냠냠꿀꺽"],
  ["박하영", "내 집 꾸미기 한강뷰"],
  ["구민기", "반도체 게임"],
]);

export function work(name) {
  const title = titles.get(name);
  return title ? `<span class="work">${title}</span>` : "";
}
