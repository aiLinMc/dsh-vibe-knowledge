// 第 01 期 · 地铁图为什么不按真实距离画（母版 A · 地铁线路图）
// 演示片：纸底、0/45/90 度线路、站点按旁白依次亮起，列车沿线行驶。
import { el, css, clamp } from "../../cine/engine/util.js";
import { TH, bg, keyword, chapter, foot, foots } from "../../cine/engine/know.js";

export const COLD = 0;
export const TAIL = 2.2;
export const meta = { title: "地铁图为什么不按真实距离画", n: "01" };
export let hits = [], blur = [], clips = [], music = [];
export const sfx = [], sections = [];

const TM = TH.paper;
const INK = "#1A1A1A";
const RED = "#E4002B";
const BLUE = "#0072CE";
const YELLOW = "#F2A900";
const GREY = "#A7A39A";

function svgLayer(parent, markup) {
  const d = el(parent, "abs", "inset:0;z-index:0;");
  d.innerHTML = `<svg viewBox="0 0 1920 1080" width="1920" height="1080" xmlns="http://www.w3.org/2000/svg" fill="none">${markup}</svg>`;
  return d.querySelector("svg");
}

function dotsMarkup(points, cls = "st") {
  return points
    .map(([x, y, r]) => `<circle class="${cls}" cx="${x}" cy="${y}" r="${r || 10}" fill="#FAFAF7" stroke="${INK}" stroke-width="${r ? 6 : 4}"/>`)
    .join("");
}

function labelsMarkup(list) {
  return list
    .map(
      ([x, y, cn, en, dx, dy]) =>
        `<g class="lb"><text x="${x + dx}" y="${y + dy}" font-family="Microsoft YaHei" font-size="30" font-weight="700" fill="${INK}">${cn}</text>` +
        `<text x="${x + dx}" y="${y + dy + 24}" font-family="Consolas" font-size="14" letter-spacing="2" fill="#8A857B">${en}</text></g>`,
    )
    .join("");
}

const RED_POINTS = [[220, 820], [520, 820], [760, 580], [1260, 580], [1500, 340], [1700, 340]];
const CLEAN_LABELS = [
  [220, 820, "西站", "WEST", -16, 46],
  [520, 820, "河岸", "RIVERSIDE", -28, 50],
  [760, 580, "中心", "CENTRAL", -34, -34],
  [1260, 580, "北门", "NORTH", -22, -38],
  [1500, 340, "公园", "PARK", -12, -34],
  [1700, 340, "终点", "END", -24, 54],
  [760, 300, "博物馆", "MUSEUM", 20, -16],
  [1100, 300, "大学", "UNIVERSITY", 18, 34],
  [1260, 250, "市场", "MARKET", 20, 30],
];

function cleanMap(parent, { labels = true, rings = false, dy = 0 } = {}) {
  const markup = `
    <rect width="1920" height="1080" fill="#FAFAF7"/>
    <g id="pan">
      <path id="red" d="M220 820 L520 820 L760 580 L1260 580 L1500 340 L1700 340" stroke="${RED}" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>
      <path id="blue" d="M760 580 L760 300 L1100 300" stroke="${BLUE}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <path id="yellow" d="M1260 580 L1260 250" stroke="${YELLOW}" stroke-width="12" stroke-linecap="round"/>
      <g id="dots">${dotsMarkup([...RED_POINTS, [760, 300], [1100, 300], [1260, 250]])}</g>
      ${rings ? `<circle class="ring" cx="760" cy="580" r="20" stroke="${INK}" stroke-width="4"/><circle class="ring" cx="1260" cy="580" r="20" stroke="${INK}" stroke-width="4"/>` : ""}
      ${labels ? labelsMarkup(CLEAN_LABELS) : ""}
      <circle id="train" cx="220" cy="820" r="9" fill="#FAFAF7" stroke="${INK}" stroke-width="4"/>
    </g>`;
  const svg = svgLayer(parent, markup);
  const pan = svg.querySelector("#pan");
  const paths = ["red", "blue", "yellow"].map((id) => svg.querySelector(`#${id}`));
  const lengths = paths.map((p) => p.getTotalLength());
  paths.forEach((p, i) => {
    p.style.strokeDasharray = `${lengths[i]}`;
    p.style.strokeDashoffset = `${lengths[i]}`;
  });
  const dots = [...svg.querySelectorAll(".st")];
  const labelsEls = [...svg.querySelectorAll(".lb")];
  const ringEls = [...svg.querySelectorAll(".ring")];
  const train = svg.querySelector("#train");
  return {
    update(t, at, out = null) {
      const k = clamp((t - at) / 1.2);
      const fade = out == null ? 1 : 1 - clamp((t - out) / 0.35);
      paths.forEach((p, i) => {
        p.style.strokeDashoffset = `${lengths[i] * (1 - k)}`;
      });
      dots.forEach((d, i) => {
        d.style.opacity = String(clamp((t - at - 0.1 - i * 0.04) / 0.3) * fade);
      });
      labelsEls.forEach((l, i) => {
        l.style.opacity = String(clamp((t - at - 0.35 - i * 0.025) / 0.3) * fade * 0.95);
      });
      const p = (((t - at) * 0.05) % 1 + 1) % 1;
      const pt = paths[0].getPointAtLength(p * lengths[0]);
      train.setAttribute("cx", pt.x.toFixed(1));
      train.setAttribute("cy", pt.y.toFixed(1));
      train.style.opacity = String((k > 0.35 ? 1 : 0) * fade);
      pan.setAttribute("transform", `translate(${(Math.sin(t * 0.55) * 5).toFixed(1)} ${(dy + Math.cos(t * 0.42) * 4).toFixed(1)})`);
      ringEls.forEach((r, i) => r.setAttribute("r", String(17 + 5 * Math.sin((t - at) * 3 + i * 1.4))));
    },
  };
}

function paperPanel(parent, { x, y, w, h }) {
  return el(
    parent,
    "abs",
    `left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:#F4EDE0;border:1px solid #E2D8C6;box-shadow:0 18px 50px rgba(90,70,40,0.10);border-radius:22px;z-index:2;`,
  );
}

function raise(k) {
  css(k.k, { zIndex: "5" });
  if (k.s) css(k.s, { zIndex: "5" });
}

const MESSY_DOTS = [[140, 840], [300, 650], [480, 470], [640, 360], [860, 560], [1040, 700], [1260, 520], [1500, 430], [1780, 700]];

function messyMap(parent) {
  const markup = `
    <rect width="1920" height="1080" fill="#FAFAF7"/>
    <g id="pan">
      <path d="M120 760 C 380 420, 620 900, 900 540 S 1400 260, 1750 620" stroke="${GREY}" stroke-width="9" opacity="0.75"/>
      <path d="M100 400 C 420 620, 700 200, 980 460 S 1500 820, 1820 420" stroke="${GREY}" stroke-width="8" opacity="0.55"/>
      <path d="M180 980 C 520 740, 760 980, 1120 760 S 1620 520, 1840 760" stroke="${GREY}" stroke-width="8" opacity="0.45"/>
      <path id="red" d="M140 840 C 380 700, 320 420, 620 380 S 980 780, 1260 540 S 1600 320, 1780 700" stroke="${RED}" stroke-width="13" stroke-linecap="round"/>
      <g id="dots">${dotsMarkup(MESSY_DOTS)}</g>
      <circle id="train" cx="140" cy="840" r="9" fill="#FAFAF7" stroke="${INK}" stroke-width="4"/>
    </g>`;
  const svg = svgLayer(parent, markup);
  const pan = svg.querySelector("#pan");
  const red = svg.querySelector("#red");
  const len = red.getTotalLength();
  red.style.strokeDasharray = `${len}`;
  red.style.strokeDashoffset = `${len}`;
  const dots = [...svg.querySelectorAll(".st")];
  const train = svg.querySelector("#train");
  return {
    update(t, at, out = null) {
      const k = clamp((t - at) / 1.4);
      const fade = out == null ? 1 : 1 - clamp((t - out) / 0.35);
      red.style.strokeDashoffset = `${len * (1 - k)}`;
      dots.forEach((d, i) => {
        d.style.opacity = String(clamp((t - at - 0.15 - i * 0.05) / 0.3) * fade);
      });
      const p = (((t - at) * 0.045) % 1 + 1) % 1;
      const pt = red.getPointAtLength(p * len);
      train.setAttribute("cx", pt.x.toFixed(1));
      train.setAttribute("cy", pt.y.toFixed(1));
      train.style.opacity = String((k > 0.4 ? 1 : 0) * fade);
      pan.setAttribute("transform", `translate(${(Math.sin(t * 0.5) * 6).toFixed(1)} ${(Math.cos(t * 0.38) * 5).toFixed(1)})`);
    },
  };
}

function zoomMap(parent) {
  const grid = [];
  for (let x = 120; x <= 1800; x += 120) grid.push(`<line x1="${x}" y1="80" x2="${x}" y2="1000" stroke="#DCD5C6" stroke-width="1" stroke-dasharray="4 8"/>`);
  for (let y = 80; y <= 1000; y += 120) grid.push(`<line x1="120" y1="${y}" x2="1800" y2="${y}" stroke="#DCD5C6" stroke-width="1" stroke-dasharray="4 8"/>`);
  const a = { x1: 280, y1: 880, x2: 1040, y2: 120 };
  const dotList = [0.1, 0.3, 0.5, 0.7, 0.9].map((p) => {
    const x = a.x1 + (a.x2 - a.x1) * p;
    const y = a.y1 + (a.y2 - a.y1) * p;
    return `<circle class="st" cx="${x}" cy="${y}" r="10" fill="#FAFAF7" stroke="${INK}" stroke-width="4"/>`;
  });
  const markup = `
    <rect width="1920" height="1080" fill="#FAFAF7"/>
    <g opacity="0.55">${grid.join("")}</g>
    <g id="pan">
      <path id="a" d="M${a.x1} ${a.y1} L${a.x2} ${a.y2}" stroke="${RED}" stroke-width="14" stroke-linecap="round"/>
      <path id="b" d="M${a.x1} ${a.y1 - 760} L${a.x2} ${a.y2 + 760}" stroke="${BLUE}" stroke-width="12" stroke-linecap="round"/>
      <g>${dotList.join("")}</g>
      <circle id="train" cx="${a.x1}" cy="${a.y1}" r="9" fill="#FAFAF7" stroke="${INK}" stroke-width="4"/>
    </g>`;
  const svg = svgLayer(parent, markup);
  const pan = svg.querySelector("#pan");
  const paths = [svg.querySelector("#a"), svg.querySelector("#b")];
  const lengths = paths.map((p) => p.getTotalLength());
  paths.forEach((p, i) => {
    p.style.strokeDasharray = `${lengths[i]}`;
    p.style.strokeDashoffset = `${lengths[i]}`;
  });
  const dots = [...svg.querySelectorAll(".st")];
  const train = svg.querySelector("#train");
  return {
    update(t, at, out = null) {
      const k = clamp((t - at) / 1.1);
      const fade = out == null ? 1 : 1 - clamp((t - out) / 0.35);
      paths.forEach((p, i) => {
        p.style.strokeDashoffset = `${lengths[i] * (1 - k)}`;
      });
      dots.forEach((d, i) => {
        d.style.opacity = String(clamp((t - at - 0.2 - i * 0.09) / 0.3) * fade);
      });
      const p = (((t - at) * 0.07) % 1 + 1) % 1;
      const pt = paths[0].getPointAtLength(p * lengths[0]);
      train.setAttribute("cx", pt.x.toFixed(1));
      train.setAttribute("cy", pt.y.toFixed(1));
      train.style.opacity = String((k > 0.4 ? 1 : 0) * fade);
      pan.setAttribute("transform", `translate(${(Math.sin(t * 0.6) * 3).toFixed(1)} ${(Math.cos(t * 0.45) * 3).toFixed(1)})`);
    },
  };
}

export async function build(ctx) {
  const N = ctx.narr, T = (s) => N.t(s), END = N.total;
  const S = (id) => N.beats[id].start;
  const shots = [];
  const add = (from, to, build, render) => shots.push({ from, to, build, render });

  // B01 真实距离的地图：一团乱线
  add(0, S("B02") - 0.2, (root) => {
    const s = el(root, "shot");
    const map = messyMap(s);
    paperPanel(s, { x: 400, y: 220, w: 1120, h: 286 });
    const k = keyword(s, "按真实距离画？", { y: 306, size: 104, color: INK, sub: "从西站到北门，横穿整张纸", subColor: TM.dim });
    raise(k);
    return { s, map, k };
  }, (t, u) => {
    bg(ctx, TM, { bloom: 0.12, grain: 0.02, vig: 0.22 });
    u.map.update(t, S("B01"));
    u.k.update(t, S("B01") + 0.3, S("B02") - 0.2);
  });

  // B02 拉直：1933
  add(S("B02") - 0.2, S("B03") - 0.2, (root) => {
    const s = el(root, "shot");
    const map = cleanMap(s, { dy: 56 });
    const c = chapter(s, { n: 1, cn: "重画", en: "THE REDRAW", theme: TM });
    const k = keyword(s, "把地图拉直", { y: 160, size: 92, color: INK, sub: "1933 · 伦敦地铁 · 哈里·贝克" });
    css(c.c, { zIndex: "5" });
    raise(k);
    return { s, map, c, k };
  }, (t, u) => {
    bg(ctx, TM, { bloom: 0.12, grain: 0.02, vig: 0.22 });
    u.map.update(t, S("B02"));
    u.c.update(t, S("B02") + 0.1, S("B03") - 0.2);
    u.k.update(t, S("B02") + 0.25, S("B03") - 0.3);
  });

  // B03 只留三样东西：换乘站脉冲
  add(S("B03") - 0.2, S("B04") - 0.2, (root) => {
    const s = el(root, "shot");
    const map = cleanMap(s, { rings: true, dy: 56 });
    const c = chapter(s, { n: 2, cn: "抽象", en: "THE ABSTRACTION", theme: TM });
    const k = keyword(s, "他删掉了距离", { y: 150, size: 92, color: INK, sub: "线路 · 站点 · 换乘" });
    css(c.c, { zIndex: "5" });
    raise(k);
    return { s, map, c, k };
  }, (t, u) => {
    bg(ctx, TM, { bloom: 0.12, grain: 0.02, vig: 0.22 });
    u.map.update(t, S("B03"));
    u.c.update(t, S("B03") + 0.1, S("B04") - 0.2);
    u.k.update(t, S("B03") + 0.25, S("B04") - 0.3);
  });

  // B04 45 度与等距
  add(S("B04") - 0.2, S("B05") - 0.2, (root) => {
    const s = el(root, "shot");
    const map = zoomMap(s);
    paperPanel(s, { x: 380, y: 40, w: 1160, h: 260 });
    const c = chapter(s, { n: 3, cn: "规则", en: "THE GRID", theme: TM });
    const k = keyword(s, "只走 45 度", { y: 100, size: 92, color: INK, sub: "站点等距，河只剩一个弯" });
    css(c.c, { zIndex: "5" });
    raise(k);
    return { s, map, c, k };
  }, (t, u) => {
    bg(ctx, TM, { bloom: 0.12, grain: 0.02, vig: 0.22 });
    u.map.update(t, S("B04"));
    u.c.update(t, S("B04") + 0.1, S("B05") - 0.2);
    u.k.update(t, S("B04") + 0.25, S("B05") - 0.3);
  });

  // B05 全世界都在用
  add(S("B05") - 0.2, END, (root) => {
    const s = el(root, "shot");
    const map = cleanMap(s, { labels: false, dy: 56 });
    const c = chapter(s, { n: 4, cn: "扩散", en: "THE SPREAD", theme: TM });
    const k = keyword(s, "全世界都在抄", { y: 140, size: 92, color: INK, sub: "你每天看的是一张电路图" });
    css(c.c, { zIndex: "5" });
    raise(k);
    const f = foot(s, { color: "rgba(26,26,26,0.6)" });
    return { s, map, c, k, f };
  }, (t, u) => {
    bg(ctx, TM, { bloom: 0.12, grain: 0.02, vig: 0.22 });
    u.map.update(t, S("B05"), END);
    u.c.update(t, S("B05") + 0.1, END);
    u.k.update(t, S("B05") + 0.2, END);
    foots(u.f, t, [[S("B05") + 0.4, END, "出处：London Transport Museum《Harry Beck's map》；Ken Garland《Mr Beck's Underground Map》1994"]]);
  });

  // 尾卡
  add(END, END + TAIL, (root) => {
    const s = el(root, "shot");
    const map = cleanMap(s, { labels: false });
    paperPanel(s, { x: 450, y: 326, w: 1020, h: 268 });
    const k = keyword(s, "地铁图革命", { y: 378, size: 108, color: INK, sub: "Vibe知识大赏 · 代码成片" });
    raise(k);
    return { s, map, k };
  }, (t, u) => {
    bg(ctx, TM, { bloom: 0.12, grain: 0.02, vig: 0.22 });
    u.map.update(t, END);
    u.k.update(t, END + 0.2);
  });

  return shots;
}
