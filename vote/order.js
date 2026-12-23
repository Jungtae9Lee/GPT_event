import { displayAward, festivalAwards } from "./data.js?v=festival1";

// Tickets, votes and stored winners use the original catalog indices.
// Only the presentation order changes, including when resuming an event.
export function orderedAwards(catalog) {
  const list = catalog.map((award, sourceIndex) => ({
    ...displayAward(award),
    sourceIndex,
  }));
  const launch = list.findIndex(a => a.id === "launch");
  const twist = list.findIndex(a => a.id === "twist");
  if (launch === 2 && twist === 9) {
    [list[launch], list[twist]] = [list[twist], list[launch]];
  }
  return list;
}

export const festivalOrder = orderedAwards(festivalAwards);
