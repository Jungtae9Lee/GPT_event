import { decodeChoices } from "../../vote/ballot.js?v=festival1";
import { add, seal } from "../tally.js?v=pair1";
import {
  currentVersion,
  catalogFor,
  sub,
  rsa,
  aes,
  random,
  enc,
  dec,
  gcm,
  header,
} from "../../vote/common.js?v=invite1";
import {
  register,
  receive,
  submit,
  closeCloud,
} from "../../vote/cloud.js?v=invite1";
// Only invalidate other organizer views. No ballot or ticket data leaves this tab.
export const eventChanges = typeof BroadcastChannel === "function"
  ? new BroadcastChannel("gpt-festival-events") : null;
const database = new Promise((resolve, reject) => {
  const req = indexedDB.open("festival-v2", 1);
  req.onupgradeneeded = () =>
    req.result.createObjectStore("events", { keyPath: "id" });
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(Error());
});
export async function transact(id, change) {
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("events", change ? "readwrite" : "readonly");
    const store = tx.objectStore("events"),
      req = id ? store.get(id) : store.getAll();
    let result;
    req.onsuccess = () => {
      result = req.result;
      if (change) {
        try {
          result = change(result);
          store.put(result);
        } catch {
          tx.abort();
        }
      }
    };
    tx.oncomplete = () => resolve(result);
    tx.onabort = () => reject(Error());
  });
}
// Validate all the reviewed records in the same transaction as the removals.
// An outdated tab, a new assignment or a missing row cancels the entire batch.
export async function deleteClosedEvents(selection) {
  if (!selection.length || new Set(selection.map(e => e.id)).size !== selection.length)
    throw Error("Invalid event selection");
  const db = await database;
  return new Promise((resolve, reject) => {
    const tx = db.transaction("events", "readwrite");
    const store = tx.objectStore("events");
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(Error("Event selection changed"));
    for (const item of selection) {
      const req = store.get(item.id);
      req.onsuccess = () => {
        const e = req.result;
        if (!item.closed || !e?.closed || Object.keys(e.pending ?? {}).length ||
            e.used.length !== item.count || e.assignment?.revision !== item.revision) {
          tx.abort();
          return;
        }
        store.delete(item.id);
      };
    }
  });
}
export async function create(online) {
  const pair = await sub.generateKey(
    { ...rsa, modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) },
    false,
    ["encrypt", "decrypt"],
  );
  const order = Array.from({ length: 225 }, (_, i) => i);
  for (let i = 224; i > 0; i--) {
    let x;
    do {
      x = random(1)[0];
    } while (x >= 256 - (256 % (i + 1)));
    const j = x % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  const tickets = new Set();
  while (tickets.size < 15) tickets.add(enc(random(16)));
  const e = {
    id: enc(random(16)),
    createdAt: Date.now(),
    n: (await sub.exportKey("jwk", pair.publicKey)).n,
    key: pair.privateKey,
    version: await currentVersion,
    order,
    tickets: [...tickets],
    counts: Array(225).fill(0),
    used: [],
    pending: {},
    invalid: [],
    closed: false,
    online,
  };
  if (online) {
    e.reader = enc(random(32));
    e.closer = enc(random(32));
    await register(e);
  }
  return transact(e.id, () => e);
}
async function decrypt(e, code) {
  try {
    const [h, k, iv, c, t, ...more] = code.split(".");
    if (h !== header || more.length) return;
    const key = await sub.importKey(
      "raw",
      await sub.decrypt(rsa, e.key, dec(k, 256)),
      aes,
      false,
      ["decrypt"],
    );
    const data = new Uint8Array(
      await sub.decrypt(
        gcm(dec(iv, 12)),
        key,
        new Uint8Array([...dec(c, 47), ...dec(t, 16)]),
      ),
    );
    const slot = e.tickets.indexOf(enc(data.slice(16, 32)));
    if (enc(data.slice(0, 16)) !== e.id || slot < 0) return;
    const choices = decodeChoices(data.slice(32), await catalogFor(e.version));
    return { slot, choices };
  } catch {
    return;
  }
}
export async function accept(e, code) {
  const ballot = await decrypt(e, code);
  if (!ballot) return "거부 · 잘못된 코드 또는 다른 행사";
  let result;
  await transact(e.id, (state) => {
    const slot = ballot.slot;
    if (state.closed || state.closing) result = "거부 · 마감";
    else if (state.used.includes(slot) || state.pending[slot])
      result = "거부 · 중복";
    else if (!state.online || state.invalid.includes(slot)) {
      add(state, ballot);
      result = "접수 완료";
    } else {
      state.pending[slot] = code;
      result = "접수 요청";
    }
    return state;
  });
  return result;
}
// The server slot wins a race between automatic and QR delivery.
// Keep only encrypted unsent fallback data until a server snapshot settles it.
async function reconcile(e) {
  const { codes, closed } = await receive(e);
  const ballots = await Promise.all(
    codes.map((c) => (c ? decrypt(e, c) : null)),
  );
  return transact(e.id, (state) => {
    if (state.closed) return state;
    codes.forEach((c, i) => {
      if (!c) return;
      if (ballots[i]?.slot === i) add(state, ballots[i]);
      else if (!state.invalid.includes(i)) state.invalid.push(i);
    });
    if (closed) {
      seal(state);
      state.pending = {};
    }
    return state;
  });
}
export async function sync(e) {
  if (!e.online || e.closed) return e;
  const entries = Object.entries(e.pending);
  for (const [slot, code] of entries) {
    if (e.invalid.includes(+slot)) {
      const ballot = await decrypt(e, code);
      if (ballot)
        await transact(e.id, (state) => {
          if (!state.closed) add(state, ballot);
          return state;
        });
      continue;
    }
    try {
      await submit({ id: e.id, slot, secret: e.tickets[slot] }, code);
    } catch (err) {
      if (err.message !== "denied") throw err;
    }
  }
  return reconcile(e);
}
export async function finish(e, expectedCount) {
  // A new submission during the deletion review needs a fresh confirmation.
  function checkCount(state) {
    if (expectedCount !== undefined && state.used.length !== expectedCount)
      throw Error("Submission count changed");
  }
  if (!e.online) return transact(e.id, state => {
    checkCount(state);
    return seal(state);
  });
  e = await sync(e);
  if (e.closed) return e;
  const locked = await transact(e.id, (state) => {
    checkCount(state);
    if (!Object.keys(state.pending).length) state.closing = true;
    return state;
  });
  if (!locked.closing) throw Error();
  try {
    await closeCloud(e);
  } catch {
    // A lost acknowledgement must never imply a successful close.
    const current = await reconcile(e);
    if (current.closed) return current;
    await transact(e.id, (state) => ({ ...state, closing: false }));
    throw Error();
  }
  return reconcile(e);
}

// Read and write inside the same serialized IndexedDB transaction. A stale
// editor must reload, even when the other tab only changed the draft.
export async function decide(id, revision, picks, final) {
  let saved = false;
  const state = await transact(id, e => {
    const a = e.assignment;
    if (!e.closed || !e.key || a?.version !== 2 || a.final ||
        a.revision !== revision || typeof final !== "boolean" ||
        picks.length !== 15 || new Set(picks).size !== 15 ||
        !a.picks.every((j, i) => Number.isInteger(picks[i]) &&
          picks[i] >= 0 && picks[i] < 15 &&
          (a.open.includes(i) || picks[i] === j))) return e;
    a.picks = picks;
    a.final = final;
    a.revision++;
    saved = true;
    return e;
  });
  return { state, saved };
}
