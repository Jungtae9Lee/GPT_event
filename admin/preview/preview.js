import { festivalAwards } from "../../vote/data.js?v=festival1";
import { present } from "../results.js?v=final2026";
import { sample } from "./sample.js?v=pair1";

const state = sample();
const host = location.hash === "#host";
present(state, festivalAwards, {
  preview: true,
  label: `${state.used.length}명 제출 · 총 ${state.counts.reduce((a, b) => a + b)}표`,
  back: `<a href="${host ? "../host/" : "../"}">‹ ${host ? "진행실" : "운영실"}로</a>`,
  view(html) {
    const main = document.querySelector("main");
    main.innerHTML = html;
    main.focus({ preventScroll: true });
    scrollTo(0, 0);
  },
});
