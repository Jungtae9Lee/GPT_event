import { utf, enc, sub } from "./common.js?v=festival1";
const db = "projects/gpt-festival-5eb592/databases/(default)/documents";
const path = (id) => db + "/festivals/" + id;
async function post(endpoint, data) {
  const controller = new AbortController(),
    timer = setTimeout(() => controller.abort(), 10000);
  try {
    const r = await fetch("https://firestore.googleapis.com/v1/" + endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
      signal: controller.signal,
      body: JSON.stringify(data),
    });
    if (!r.ok) throw Error(r.status === 403 ? "denied" : "network");
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}
function write(name, values, patch = false) {
  const fields = {};
  for (const [k, v] of Object.entries(values))
    fields[k] =
      typeof v === "boolean" ? { booleanValue: v } : { stringValue: v };
  return {
    update: { name, fields },
    ...(patch ? { updateMask: { fieldPaths: Object.keys(fields) } } : {}),
  };
}
const commit = (...writes) => post(db + ":commit", { writes });
const hash = (s) => sub.digest("SHA-256", utf(s));
const proofFor = async (s) => enc(await hash(s));
export async function register({ id, reader, closer, tickets }) {
  const root = path(id);
  const slots = await Promise.all(
    tickets.map(async (s, i) => {
      const digest = Array.from(
        new Uint8Array(await hash(await proofFor(s))),
        (x) => x.toString(16).padStart(2, "0"),
      ).join("");
      return write(root + "/slots/" + i, { digest, code: "", reader });
    }),
  );
  return commit(write(root, { reader, closer, closed: false }), ...slots);
}
export async function submit({ id, slot, secret }, code) {
  const root = path(id);
  return commit(
    write(root + "/locks/" + slot, { locked: true }),
    write(
      root + "/slots/" + slot,
      { code, proof: await proofFor(secret) },
      true,
    ),
  );
}
export function closeCloud({ id, reader, closer }) {
  const root = path(id);
  return commit(
    write(root + "/slots/end", { reader }),
    write(root, { closed: true, proof: closer }, true),
  );
}
export async function receive({ id, reader }) {
  const rows = await post(path(id) + ":runQuery", {
    structuredQuery: {
      from: [{ collectionId: "slots" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "reader" },
          op: "EQUAL",
          value: { stringValue: reader },
        },
      },
    },
  });
  const entries = new Map(
    rows.map(({ document: d }) => [
      d.name.split("/").pop(),
      d.fields.code?.stringValue,
    ]),
  );
  if (entries.size !== 15 + Number(entries.has("end"))) throw Error();
  const codes = Array.from({ length: 15 }, (_, i) => entries.get(String(i)));
  if (codes.some((c) => typeof c !== "string")) throw Error();
  return { codes, closed: entries.has("end") };
}
