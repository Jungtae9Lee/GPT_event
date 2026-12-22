// One byte per award keeps the existing QR and Firestore message size.
// Codes 0–14 and 16–30 are reserved for the two single-choice catalogs.
// For pairs, store the smaller index first. There is no first/second rank.
export function encodeChoices(choices, catalog) {
  if (choices.length !== catalog.awards.length) throw Error("Incomplete ballot");
  return Uint8Array.from(choices, (row) => {
    if (!Array.isArray(row) || row.length !== catalog.perAward ||
        !row.every(n => Number.isInteger(n) && n >= 0 && n < 15))
      throw Error("Invalid selection");
    if (catalog.perAward === 1) return catalog.offset + row[0];
    const [a, b] = row;
    if (a === b) throw Error("Duplicate selection");
    return catalog.offset + Math.min(a, b) * 15 + Math.max(a, b);
  });
}

export function decodeChoices(bytes, catalog) {
  if (bytes.length !== catalog.awards.length) throw Error("Incomplete ballot");
  return Array.from(bytes, (byte) => {
    const n = byte - catalog.offset;
    if (catalog.perAward === 1 && n >= 0 && n < 15) return [n];
    const a = Math.floor(n / 15), b = n % 15;
    if (catalog.perAward === 2 && a >= 0 && a < b) return [a, b];
    throw Error("Invalid selection");
  });
}
