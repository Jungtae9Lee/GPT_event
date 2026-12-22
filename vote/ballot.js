// One byte per award keeps the existing QR and Firestore message size.
// Codes 0–14 and 16–30 are reserved for the two single-choice catalogs.
// Pairs use opposite triangles of the 15x15 grid for the two award orders.
// This prevents a ballot from being counted against the wrong categories.
// The order on the wire never represents a voter preference.
export function encodeChoices(choices, catalog) {
  if (choices.length !== catalog.awards.length) throw Error("Incomplete ballot");
  return Uint8Array.from(choices, (row) => {
    if (!Array.isArray(row) || row.length !== catalog.perAward ||
        !row.every(n => Number.isInteger(n) && n >= 0 && n < 15))
      throw Error("Invalid selection");
    if (catalog.perAward === 1) return catalog.offset + row[0];
    const [a, b] = row;
    if (a === b) throw Error("Duplicate selection");
    const low = Math.min(a, b), high = Math.max(a, b);
    return catalog.offset + (catalog.highFirst ? high * 15 + low : low * 15 + high);
  });
}

export function decodeChoices(bytes, catalog) {
  if (bytes.length !== catalog.awards.length) throw Error("Incomplete ballot");
  return Array.from(bytes, (byte) => {
    const n = byte - catalog.offset;
    if (catalog.perAward === 1 && n >= 0 && n < 15) return [n];
    const a = Math.floor(n / 15), b = n % 15;
    if (catalog.perAward === 2 && a >= 0 && a < 15) {
      if (catalog.highFirst ? a > b : a < b) return [Math.min(a, b), Math.max(a, b)];
    }
    throw Error("Invalid selection");
  });
}
