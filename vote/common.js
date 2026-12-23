import { names, awards, axAwards, festivalAwards } from "./data.js?v=festival1";
export const $ = (q) => document.querySelector(q),
  main = $("main"),
  sub = crypto.subtle;
export const random = (n) => crypto.getRandomValues(new Uint8Array(n));
export const enc = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
export function dec(s, n) {
  if (!/^[\w-]+$/.test(s)) throw Error();
  const bytes = Uint8Array.from(
    atob(s.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  if (enc(bytes) !== s || (n && bytes.length !== n)) throw Error();
  return bytes;
}
export const utf = (s) => new TextEncoder().encode(s);
export async function version(list = awards) {
  return enc(
    (await sub.digest("SHA-256", utf(JSON.stringify([names, list])))).slice(
      0,
      16,
    ),
  );
}
// Each ticket fixes both the meaning of the 15 rows and the ballot format.
export const current = { awards: festivalAwards, offset: 32, perAward: 2, highFirst: true };
const originalPair = { awards: axAwards, offset: 32, perAward: 2 };
const singleAX = { awards: axAwards, offset: 16, perAward: 1 };
const legacy = { awards, offset: 0, perAward: 1 };
export const currentVersion = version([festivalAwards, "two-distinct-v2"]);
export const originalPairVersion = version([axAwards, "two-distinct-v1"]);
const singleVersion = version(axAwards);
const legacyVersion = version(awards);
export async function catalogFor(id) {
  if (id === (await currentVersion)) return current;
  if (id === (await originalPairVersion)) return originalPair;
  if (id === (await singleVersion)) return singleAX;
  if (id === (await legacyVersion)) return legacy;
  throw Error("Unknown ballot version");
}

export const base = "https://jungtae9lee.github.io/GPT_event/vote/#F2.";
export const rsa = { name: "RSA-OAEP", hash: "SHA-256" };
export const aes = { name: "AES-GCM", length: 256 };
// JWE compact serialization, fixed protected header and algorithm suite.
export const header = enc(utf('{"alg":"RSA-OAEP-256","enc":"A256GCM"}'));
export function gcm(iv) {
  return { name: "AES-GCM", iv, additionalData: utf(header) };
}
export function say(s) {
  $("[role=status]").textContent = s;
}
export function view(html) {
  stop();
  say("");
  main.innerHTML = html;
  main.focus({ preventScroll: true });
  scrollTo(0, 0);
}
export function on(id, fn) {
  const b = $("#" + id);
  b.onclick = async () => {
    if (b.disabled) return;
    b.disabled = true;
    try {
      await fn();
    } catch {
      say("처리하지 못했어요. 브라우저 권한과 저장 공간을 확인하세요.");
    } finally {
      b.disabled = false;
    }
  };
}
export function copy() {
  on("copy", async () => {
    const field = $("#code");
    try {
      await navigator.clipboard.writeText(field.value);
      say("복사했어요. 사용 후 클립보드를 비우세요.");
    } catch {
      field.focus();
      field.select();
      say("선택한 내용을 직접 복사하세요.");
    }
  });
}
export const qr = (s) =>
  window.makeQR(s, { scale: 8, margin: 4, errorCorrectionLevel: "M" });
export const warning =
  "집계는 진행자 한 기기에서만 가능해요. 운영자가 기기와 저장소를 통제하므로 절대 익명은 보장되지 않아요.";
export const inputs = `<div class="row"><button id="camera">카메라로 QR 읽기</button><label class="button">QR 이미지 열기<input id="file" type="file" accept="image/png,image/jpeg,image/webp"></label></div>`;
const dialog = $("dialog"),
  video = $("video");
let epoch = 0;
function stop() {
  epoch++;
  video.srcObject?.getTracks().forEach((t) => t.stop());
  video.srcObject = null;
  if (dialog.open) dialog.close();
}
// The operator's invitation panel shares the catalog but has no QR scanner.
if ($("#stop") && dialog && video) {
  $("#stop").onclick = stop;
  dialog.oncancel = stop;
  window.addEventListener("pagehide", stop);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
}
function read(source, w, h) {
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 1500 / Math.max(w, h));
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return window.jsQR(
    ctx.getImageData(0, 0, canvas.width, canvas.height).data,
    canvas.width,
    canvas.height,
  )?.data;
}
export function scanner(accept) {
  $("#file").onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      try {
        await img.decode();
      } finally {
        URL.revokeObjectURL(img.src);
      }
      const value = read(img, img.naturalWidth, img.naturalHeight);
      if (!value) throw Error();
      await accept(value);
    } catch {
      say("QR을 읽지 못했어요. 선명한 이미지나 직접 입력을 사용하세요.");
    }
  };
  on("camera", async () => {
    say("");
    dialog.showModal();
    const current = ++epoch;
    const fail = () => {
      if (epoch === current) {
        stop();
        say("카메라를 사용할 수 없어요. QR 이미지나 직접 입력을 사용하세요.");
      }
    };
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 } },
        audio: false,
      });
      if (epoch !== current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = stream;
      await video.play();
      async function frame() {
        if (epoch !== current) return;
        let value;
        try {
          if (video.readyState >= 2)
            value = read(video, video.videoWidth, video.videoHeight);
        } catch {
          return fail();
        }
        if (!value) return setTimeout(frame, 220);
        stop();
        try {
          await accept(value);
        } catch {
          say("처리하지 못했어요. 다시 시도하세요.");
        }
      }
      frame();
    } catch {
      fail();
    }
  });
}
