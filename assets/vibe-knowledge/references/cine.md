# cine 引擎契约（本插件版）

一期 = 一个 `film.js`，导出 `build(ctx)`，返回镜头数组；引擎按绝对时间 `t` 逐帧 `seek(t)`，同一时刻渲两次结果一致。渲染由 `vibe_film action=render` 驱动（Playwright + 系统 Edge/Chrome + ffmpeg），不需要 Python。

## 目录

```
<当前工作区>/vibe-knowledge/project/<项目名>/
  cine/
    index.html          ?lesson=<项目名> 打开；&capture 是录制模式
    engine/             core.js narr.js util.js ui.js post.js glsl.js know.js
    engine/scenes/      particles clock bars showroom liquid tunnel
    vendor/             three.module.min.js
  narration.json      旁白稿（母版骨架复制来的）
  film.js             本期分镜
  facts.md            事实清单
  storyboard.md       分镜
  lesson.json         项目元数据
  assets/img|audio    配图、配音、BGM
  build/              timings.json、audio/*.wav、voice.wav、picture.mp4、premix.wav
  stills/             接触表
  qa/                 响度与冻结帧报告
```

交付物单独放同级目录，不混进项目：

```
<当前工作区>/vibe-knowledge/output/<项目名>/
  <项目名>.mp4        成片
  publish/            16:9 / 3:4 封面 + post.txt
```

`scaffold` 会把 `cine/` 整包拷到项目目录，所以 `film.js` 里的相对路径固定为 `./cine/engine/...`。

## film.js 骨架

```js
import { clamp, lerp, eOutCubic, el, css } from "./cine/engine/util.js";
import { TH, bg, plate, keyword, counter, foot, foots, chapter } from "./cine/engine/know.js";

const A = (f) => new URL(`./assets/${f}`, import.meta.url).href;

export const COLD = 0;                  // 冷开场秒数（没有外部片段就 0）
export const TAIL = 2.0;                // 旁白结束后再停几秒（尾卡）
export const meta = { title: "片名", n: "01" };
export let hits = [];                   // 冲击时刻，全片 ≤3 个
export let blur = [];                   // [起, 止] 秒，做运动模糊的子帧区间
export let clips = [];                  // 真片段（本插件不做 clips 叠层）
export let music = [];                  // 只做记录；混音固定用默认 BGM
export const sfx = [];                  // 音效时间点（本插件不合成音效）
export const sections = [];

export async function build(ctx) {
  const N = ctx.narr, T = (s) => N.t(s), END = N.total;
  return [
    { from: 0, to: T("B03"), build(root) { ... return { s, ...组件 }; }, render(t, u) { ... } },
    { from: END, to: END + TAIL, build(root) { ... }, render(t, u) { ... } },
  ];
}
```

- `build(root)` 只跑一次，建 DOM / WebGL 场景；返回的对象挂到 `u`，`render(t, u)` 每帧调用。
- `render` **只能依赖绝对时间 `t`**，不能依赖上一帧、不能有自增状态（录制会跳着 seek）。
- 每个镜头 `render` 第一行调 `bg(ctx, TH.xxx)` 清 WebGL 层；用粒子场景时不要再调 `bg`。
- 镜头区间用旁白时间写：`T("B05")`、`T("B05.count")`、`T("B05@三千")`、`T("B05.end")`，可加 `+0.4` / `-0.2`。
- 图片要登记解码：`plate()` / `vclip()` 已自动登记到 `window.__vk`，渲染器每次 seek 后会等它完成，不会截到空白帧。
- 字体：引擎里的 `NotoSC` / `Geist` / `GeistMono` 已映射到 Windows 系统字体（雅黑 / Segoe UI / Consolas），不依赖字体文件。

## 组件

主力：`plate`（配图推拉）、`layers`（手写 SVG 分层视差）、`keyword`（≤8 字）、`counter`（数字滚动）、`bars`（柱状对比）、`chapter`（左上章节签）、`ask`（大问题卡）、`seriesCard`（系列片头）、`vquote`（竖排古文）、`trail`（光轨）、`spread`（扩散）、`choice`（两难按钮）、`foot`/`foots`（出处脚注）、`stamp`、`cutaway`、`tokens`、`marker`/`ring`/`focus`、`capNews`/`srcChip`/`lowerThird`。

每个组件的参数和 `update()` 写法见 `references/07-kit.md`；`ui.js` 自带的 `appear / slam / typeText / codeCard / quoteCard / sourceTag / recapMap / clipBox` 也能直接用。

## 时间轴数据（build/timings.json）

由 `vibe_film action=voice` 生成，引擎只认这一份：

```json
{
  "voice": { "engine": "edge", "voice": "zh-CN-YunxiNeural", "rate": "+8%" },
  "beats": {
    "B01": { "file": "audio/B01.wav", "text": "去掉 cue 的旁白", "start": 0.4, "end": 5.2,
             "duration": 4.8, "chars": [0.4, 0.52, 0.61], "cues": { "guess": 3.1 } }
  },
  "total": 32.1
}
```

- `text` 是去掉 `[[cue]]` 的旁白（lexicon 只改读音，不改这里）；`chars[i]` 是第 i 个字被念到的绝对秒数，`T("B05@三千")` 就靠它。
- 字幕由引擎从 `text` 和 `chars` 自动生成，不用手写。
- 改了旁白必须重跑 `voice`；`lint` 会提醒 `narration.json` / `timings.json` 不同步。

## 渲染与质检

```text
vibe_film { action: "lint", lesson: "01" }
vibe_film { action: "stills", lesson: "01", times: ["B01", "B05.count", "12.5", "END-1"] }
vibe_film { action: "render", lesson: "01", fps: 30 }
vibe_film { action: "mix", lesson: "01" }
vibe_film { action: "qa", lesson: "01" }
vibe_film { action: "publish", lesson: "01", at: "B02" }
```

- `lint` 在渲染前检查 `T("…")` 是否都存在于 `timings.json`、cue 是否重配、hits 是否越界、`keyword()` 是否超 8 字。有 error 不要硬渲。
- `render` 默认 30fps、x264 CRF 21；一次最多 9000 帧。页面报错（例如 cue 拼错）会**直接失败并删除输出**，不会留下坏片。
- 分段渲染（给了 `from` / `to`）写到 `picture_seg_<from>-<to>.mp4`，**不会覆盖**整片 `picture.mp4`。
- `stills` 的 `times` 支持数字、秒数字符串、`1:23`、`END-1`、旁白名；`no_sub: true` 隐藏字幕/脚注/`.vk-chrome` 角标，用来出封面。
- 接触表单格默认 960px；`qa` 抽 12 帧（4×3）并做响度、真峰值、冻结帧检测。
- `qa` 的冻结阈值是 `n=0.002:d=3`；2.5–3 秒的区间会标「临界」，>3 秒才报错。
- 引擎带 `VERSION`；`scaffold` / `render` / `stills` / `publish` 发现版本变化会自动刷新项目里的 `cine/`。

## 坑

- `end` 是 `T("Bxx.end")` 的保留字，不能当 cue 名；`[[end]]` 会在 `voice` 阶段报错。
- 镜头之间允许有气口：`seek` 找不到镜头时沿用上一个（首帧之前用第一个），不会闪尾卡。
- 页面用 ES module，必须通过 HTTP 打开；`vibe_film` 已自动起本地静态服务。
- 无头浏览器要开 GPU（D3D11/ANGLE）；如果 WebGL 初始化失败，换成 `--use-angle=swiftshader` 会慢 20–30 倍，只用于排错。
- 图片路径用 `new URL(..., import.meta.url).href`；不要写 `file://` 绝对路径。
- 背景色不要用 CSS 盖住 canvas；调 `bg()` 清 WebGL 层。
- CSS `display:none` 会让 flex 居中失效：做淡入淡出用 `visibility` + `opacity`。
- 字幕在 y≈940–1040；任何字、箭头不要压在字幕区。
- 60fps 不是必须；知识片 30fps 足够，渲染还快一倍。
