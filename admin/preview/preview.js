import { axAwards } from "../../vote/data.js?v=ax3";
import { present } from "../results.js?v=stage15";
import { sample } from "./sample.js?v=ax5";

const state = sample();
const host = location.hash === "#host";
present(state, axAwards, {
  preview: true,
  label: `${state.used.length}표 · 총 ${state.counts.reduce((a, b) => a + b)}개 선택`,
  back: `<a href="${host ? "../host/" : "../"}">‹ ${host ? "진행실" : "운영실"}로</a>`,
  view(html) {
    const main = document.querySelector("main");
    main.innerHTML = html;
    main.focus({ preventScroll: true });
    scrollTo(0, 0);
  },
});
