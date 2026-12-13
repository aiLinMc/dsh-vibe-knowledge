---
name: vibe-knowledge
description: 「Vibe知识大赏」精品知识短片工作室：把一个知识点做成 45 秒～5 分钟的 16:9 知识短片，有旁白、每句有出处。流程：选题 → 带出处的事实清单 → 6 种母版旁白稿 + 对抗审查 → 离线配音/字幕时间轴 → film.js 代码逐帧成片（44 套已验证风格）→ 强制默认 BGM 混音 → 接触表 / 响度 / 冻结帧质检 → 发布包。触发：做一期知识大赏 / 知识科普短片 / 把这个概念做成知识视频 / 一口气讲清楚某个原理。不用于：系列课、财经口播、品牌宣传片、真人出镜口播。
---

# Vibe知识大赏 · 精品知识短片工作室（DSH 版）

一个知识点 → 一条有旁白、每句有出处的精品短片，默认 16:9 1080p。**时长由用户定**：先按复杂度给四档建议（速览 / 精讲 / 标准 / 深挖），每档写清能讲多细、要砍什么，见 `references/13-duration.md`。

一期 = **母版 × 风格 × 手法（≤2）× 档位**。风格库 **44 套 · 8 个家族**全部在 `styles/`（每套 `STYLE.md` + `still.jpg`，目录 `styles/INDEX.md`，唯一数据源 `styles/catalog.json`）。基础档 0 成本：画面全部由 `film.js` 代码逐帧画出来。

## 工具：`vibe_film`

所有流水线步骤都通过 **`vibe_film`** 工具完成，不要自己找 python / node / ffmpeg 路径，也不要手写录制脚本。一次只做一个 action，看返回的 JSON 再走下一步。

| action | 用途 | 关键参数 |
|---|---|---|
| `styles` | 按选题推荐 3 套视觉差异明显的风格 | `query`（必填）、`top` |
| `scaffold` | 建一期：拷/升级引擎、建目录、生成 narration.json、可跑的 film.js、facts.md、storyboard.md | `lesson`、`title`、`template`（A–F）、`force` |
| `voice` | 配音 + 逐字时间轴 → `build/timings.json`、`build/voice.wav` | `lesson`、`engine`（auto/edge/sapi/none）、`voice`（四选一，不填自动）、`style`、`rate`、`target_seconds` |
| `lint` | 静态检查 `T("…")`、cue、hits、keyword 字数，渲染前先跑 | `lesson` |
| `render` | 逐帧渲染画面 → `build/picture.mp4`；页面报错会失败并删片 | `lesson`、`fps`（默认 30）、`from`、`to`、`crf` |
| `stills` | 按时间点出接触表（数字 / `1:23` / `END-1` / `B05.count` 都行） | `lesson`、`times`、`no_sub`、`cols`、`scale` |
| `mix` | 强制混入默认 BGM、人声压低 → `output/<项目名>/<项目名>.mp4` | `lesson` |
| `qa` | 响度 / 真峰值 / 冻结帧 / 12 帧接触表 | `lesson`、`video`（可传期号目录内的相对路径） |
| `publish` | 16:9 + 3:4 封面、`post.txt` 发布文案 | `lesson`、`at`、`title`、`series`、`topics` |
| `status` | 看进度、产物和「改稿后没重配/重渲」提醒 | `lesson` |

调用示例：

```text
vibe_film { action: "styles", query: "为什么假账总被数字 1 出卖" }
vibe_film { action: "scaffold", lesson: "01", title: "本福特定律", template: "A", style: "starfield" }
vibe_film { action: "voice", lesson: "01", target_seconds: 160 }
vibe_film { action: "lint", lesson: "01" }
vibe_film { action: "render", lesson: "01", fps: 30 }
vibe_film { action: "mix", lesson: "01" }
vibe_film { action: "qa", lesson: "01" }
vibe_film { action: "publish", lesson: "01", at: "B02" }
```

项目文件默认落在「当前工作区/vibe-knowledge/project/<项目名>/」；成片与发布信息（封面、post.txt）落在「当前工作区/vibe-knowledge/output/<项目名>/」。`workdir` 参数可改项目父目录，output 固定为它的同级目录。

**配音（只用四种音色）**：`xiaoxiao` 晓晓 · 温暖女声（生活、情感、故事、治愈）、`yunjian` 云健 · 浑厚男声（历史、纪录片、宏大叙事、两难）、`yunxi` 云希 · 年轻男声（科技、数学、科普、游戏、脑洞，默认）、`yunyang` 云扬 · 新闻男声（新闻、财经、调查、制度、权威）。`engine:"auto"` 用 Edge（免 key，逐词时间），**不填 `voice` 时按风格 + 母版 + 题材自动选**，并把选择结果和理由写进 `lesson.json` / `voice_reason`；也可以手动指定四种之一（`voice: "yunjian"`），其它音色会直接报错。`scaffold` 时把用户选定的风格 key 传给 `style`（如 `gufeng`），自动选音色会更准；临时换风格可用 `voice` 的 `style` 参数覆盖。`narration.json` 的 `voice` 块同样生效：`{ "engine": "auto", "voice": "yunxi", "rate": "+8%" }`（`voice` 留空即自动）。给 `target_seconds` 时工具会迭代语速逼近目标，并回报 `actual_seconds` 与 `deviation_percent`（默认容差 4%）。`lexicon` 把写法映射成读音（字幕保留原文），例如 `{"栎阳": "月阳"}`。Edge 不可用时不会静默换音色：会报错；离线只能显式 `engine:"sapi"`（SAPI 音色不受四种限制，并在结果里写明）。


## 流水线（三个确认点）

| 段 | 做什么 | 产出 |
|---|---|---|
| ① 选题 | 三问：能不能让人 3 秒内先猜 / 先选？有没有贯穿道具？有没有反转？给 3–5 个候选 + 推荐母版 | 选题 |
| **确认 1** | 用 `ask_user_question` 问：选题、母版、**时长**（按 `references/13-duration.md` 的四档给建议，推荐档排第一）、风格（先跑 `styles`，推荐项排第一并标「（推荐）」，把 3 张 `still` 用 `present` 发给用户对照）、档位（基础 / 增强） | |
| ② 查 | 事实清单：每个数字、人名、年份、引文都有出处，T1/T2/T3 分级；说法有分歧时两说并列 | `facts.md` |
| ③ 写 | 按母版骨架写旁白（`templates/narration/A–F.json`，每拍字数上限）→ 子 agent 对抗审查（钩子、出处、字数）→ 改 | `narration.json` |
| ④ 分镜 | 每拍画面分镜：标出用哪些组件（`plate` / `counter` / `bars` / `trail` / `vquote`…），增强档另写资产单 | 分镜 |
| **确认 2** | 用 `ask_user_question` 给用户看旁白稿 + 分镜，同意后才继续 | |
| ⑤ 配音 | `vibe_film action=voice`（可给 `target_seconds`）；回读检查读音、专名、数字 | `build/timings.json` |
| ⑥ 编 | 改 `<项目名>/film.js`（契约见 `references/cine.md`，组件见 `references/07-kit.md`） | `film.js` |
| ⑦ 查 | `lint`：`T("…")`、cue、hits、keyword 字数；有 error 先改，不要硬渲 | |
| ⑧ 渲 | `render` 出 `picture.mp4`（页面报错会失败并删片）；`stills` 出接触表逐张看（含动画中途帧） | |
| ⑨ 混 | `mix` 混入强制默认 BGM（人声期间比人声低约 10 dB），并校验人声时长与 BGM 相关性 | 成片 |
| ⑩ 质检 | `qa`：响度、真峰值、冻结帧、12 帧接触表；整段画面不变 = 录制出事，重渲 | `qa/` |
| **确认 3** | 用户看成片；通过后 `publish` 出 16:9 / 3:4 封面和 `post.txt`，再补标题、话题、简介 | `output/<项目名>/publish/` |

**确认 1 和确认 2 不能跳**：没经用户点头不写整稿、不长时间渲染。

## 核心主张（不能丢）

1. **精品标准是硬门槛**（`references/02-premium.md`）：三层构图、没有静止超 3 秒的画面、每章一个「王炸」镜头、分层声音、整期一个视觉系统。
2. **没出处不上屏**：数字、人名、年份、引文全部进 `facts.md`；示意画面标明「示意」；分歧两说并列。旁白里的每个数字都要能追到来源。
3. **旁白讲故事，画面给关键词**：画面字 ≤8 字一组、同屏最多两组；整句交给旁白和自动字幕。
4. **先猜后讲、标题延后、一个主道具贯穿、结尾回问**（母版共用规则，`references/01-templates.md`）。
5. **旁白对位硬规则**：没念到不露面、计数在念到时落定、强调有预算、最长静止 ≤3 秒（`references/11-absorbed.md` 第一节）。
6. **能代码就代码**：默认基础档 0 成本。只有代码做不好的 1–3 个镜头才考虑外部生图/生视频，且必须先报价、用户明确同意。本插件不内置生图平台；用户已有生图 MCP 时按 `references/04-renoise.md` 的提示词与流程走，产出的图放 `<项目名>/assets/img/`，在 `film.js` 里用 `plate()` 接。

## BGM（强制）

每条成片都必须有插件自带的默认 BGM `assets/music/vibe-bgm.m4a`（112.9 BPM，160 秒）。`mix` 会自动按片长裁切/循环、淡入淡出，并把 BGM 压到人声之下约 10 dB。**唯一例外**：用户在对话里明确要求换曲——在 `film.js` 的 `music` 里写 `bgm: true, user_request: "用户原话"`，并在交付时说明本插件仍会用默认 BGM；需要换曲时让用户提供音频文件，再手工替换混音输入。

## 风格库（44 套 · 8 个家族）

| 家族 | 数量 | 代表风格 |
|---|---|---|
| 东方 | 7 | 古风、水墨纸本、敦煌壁画、青花、木刻、留白极简、长卷 |
| 暗场概念 | 7 | 星空光点、暗金线描、深色数学、霓虹赛博、发布会极简、极光、装饰艺术金线 |
| 游戏 | 4 | 像素、RPG 对话框、卡牌对战、田园像素 |
| 剪辑与纪实 | 5 | 字幕新闻、视觉调查、复古桌面、档案灯台、电视新闻包装 |
| 明亮流行 | 5 | 综艺花字、孟菲斯波普、手账涂鸦、蒸汽波、黏土卡哇伊 |
| 图解与设计 | 8 | 粉笔黑板、蓝图专利图、等轴测剖面、瑞士网格动态字、地铁线路图、象形统计、铜版博物、手绘过程 |
| 印刷与纸 | 5 | 孔版印刷、半调拼贴、剪报拼字、杂志编辑、国家公园海报 |
| 电影感 | 3 | 剪影片头、默片字卡、构成主义蒙太奇 |

「增强」风格（敦煌、青花、木刻、半调拼贴、长卷、铜版博物）原本依赖生图；没有生图能力时**不要选**，或明确告诉用户只能出代码版效果。用户也可以给一句自己的视觉方向，按 `references/09-style-studio.md` 现场定一套，写进 `film.js` 的 `TH` 主题。

## 写 film.js

- 契约、镜头写法、组件清单、踩坑：先读 `references/cine.md`，再查 `references/07-kit.md`。
- `film.js` 里 `export const COLD`、`TAIL`、`meta`、`hits`、`blur`、`clips`、`music`、`sfx`、`sections`，`build(ctx)` 返回镜头数组；`render(t, u)` 只依赖绝对时间 `t`，不能依赖上一帧。镜头首尾相接，气口由上一个镜头继续承担（引擎也会兜底，不会闪尾卡）。
- 时间一律用旁白位置写：`T("B05")`、`T("B05.count")`、`T("B05@三千")`、`T("B05.end")`，不要写死秒数。**`end` 是保留字**：`[[end]]` 在 `voice` 阶段会直接报错，请改名（如 `[[ending]]`）。
- 图片资源：`const A = (f) => new URL(\`./assets/${f}\`, import.meta.url).href`。
- 改完先 `lint`，再 `stills` 看接触表，最后 `render`。
- 做封面用 `stills` 的 `no_sub: true`：会隐藏字幕、脚注和 `.vk-chrome` 角标；纯装饰的角标记得加 `vk-chrome` class。
- 每期至少 1 个 `foots` 出处脚注镜头；画面上的数字、年份、引文必须与 `facts.md` 一致。

## 交付

成片在 `output/<项目名>/<项目名>.mp4`。交付前逐条过 `references/02-premium.md`，然后跑 `vibe_film action=publish`：它会取一帧干净画面（字幕/脚注/角标自动隐藏），出 16:9 与 3:4 封面，并写 `post.txt` 骨架（标题、话题、简介、置顶评论）。用 `present` 把成片、封面和文案交给用户。

质检不通过（响度超出 −16±1 LUFS、真峰值 > −0.5 dBFS、静止 > 3 秒）先修再交付，不要带着 warning 交片。

## 参考文件

| 文件 | 内容 |
|---|---|
| `references/01-templates.md` | 6 种母版：每拍做什么、画面、对标作品 |
| `references/02-premium.md` | 精品标准：画面、声音、内容、交付规格 |
| `references/03-visual-systems.md` | 5 套视觉系统 + 时代拼贴 |
| `references/04-renoise.md` | 外部生图/生视频增强层的单价、预算、提示词写法（可选） |
| `references/05-publish.md` | 发布包：标题规则、话题、封面、简介 |
| `references/06-benchmarks.md` | 对标作品数据与共性 |
| `references/07-kit.md` | `know.js` 组件 API |
| `references/08-tiers.md` | 两档制作：0 成本怎么做精品 |
| `references/09-style-studio.md` | 风格工作室：现场定一套自己的风格 |
| `references/10-earshot.md` | 代码音效（可选） |
| `references/11-absorbed.md` | 旁白对位规则、9 种解说语法、质检流程 |
| `references/12-style-families.md` | 风格家族与扩充路线 |
| `references/13-duration.md` | 时长与拆解细腻度：四档建议 |
| `references/14-pitfalls.md` | 制作踩坑清单 |
| `references/cine.md` | **本插件引擎契约**：film.js 写法、组件、渲染与质检命令 |
| `styles/INDEX.md` | 44 套风格目录（每套 `STYLE.md` + `still.jpg`） |
| `templates/narration/A–F.json` | 6 个母版的旁白骨架 |
| `templates/facts.md`、`templates/assets.json` | 事实清单、资产单模板 |
| `templates/storyboard.md` | 分镜模板（确认 2 给用户看的那张表） |

`tools/` 里是上游仓库的 Python 脚本，仅供参考实现；**不要直接运行**，本插件已用 `vibe_film` 替代它们（见 `tools/README.md`）。
