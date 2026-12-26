<div align="center">

# dsh-vibe-knowledge

中文 | [English](README.en.md)

**Vibe知识大赏 · 一个知识点 → 一条有旁白、每句有出处的精品知识短片**

DeepSeek Harness 插件：注册 `vibe-knowledge` 技能，把选题、查证、写稿、配音、代码成片、质检、发布做成一条 `vibe_film` 流水线

[![MIT](https://img.shields.io/badge/license-MIT-2f7d4f)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E24.22.3-339933)](package.json)
[![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.4-4b6bfb)](package.json)
[![CI](https://github.com/aiLinMc/dsh-vibe-knowledge/actions/workflows/ci.yml/badge.svg)](https://github.com/aiLinMc/dsh-vibe-knowledge/actions/workflows/ci.yml)

<img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/cover.jpg" width="760" alt="演示片封面：地铁线路图">

<a href="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/preview.mp4">▶ 看 12 秒片段</a> ·
<a href="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/preview.gif">动图</a> ·
<a href="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/contact-sheet.jpg">质检接触表</a>

</div>

---

## 这是什么

把 [andyhuo520/vibe-knowledge](https://github.com/andyhuo520/vibe-knowledge) 的「Vibe知识大赏」工作流移植成 **DSH 插件**：

- **技能** `vibe-knowledge`：6 种脚本母版、44 套已验证风格、14 份制作规范、`film.js` 引擎契约，模型加载后按流程执行。
- **工具** `vibe_film`：`styles / scaffold / voice / lint / render / stills / mix / qa / publish / status`，一步一个动作，返回结构化 JSON。

默认产出 16:9 1080p 知识短片：有旁白、有字幕、每句有出处、强制默认 BGM。画面全部由代码逐帧绘制，**基础档 0 成本**。

## 特性

- **44 套风格 · 8 个家族**：古风、水墨、敦煌、星空光点、暗金线描、深色数学、像素、字幕新闻、视觉调查、蓝图专利图、半调拼贴……每套含 `STYLE.md` + 实拍预览图。
- **6 种母版**：猜谜概念片、两难选择片、痛点原理片、一条主线片、闯关片、六面轮转片。
- **四种音色，按内容自动选**：晓晓 / 云健 / 云希 / 云扬；不填 `voice` 时按「风格 + 母版 + 题材关键词」打分，理由写进 `lesson.json`。
- **Windows 原生工具链**：Edge/Chrome 无头渲染 + ffmpeg 混音；不需要 Python、云 GPU 或 API key。
- **渲染前 lint**：`T("…")`、cue、hits、keyword 字数先查一遍；页面报错时 render 直接失败并删片，不交付坏片。
- **强制 BGM + 两遍响度归一**：人声期间 BGM 压到约 −10 dB，成片落在 −16 LUFS；附带 BGM 相关性检查。
- **发布包**：`publish` 出 16:9 / 3:4 封面（自动隐藏字幕、脚注、角标）和 `post.txt` 文案骨架。

## 演示

<div align="center">
<img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/preview.gif" width="640" alt="演示动图">
</div>

第 01 期《地铁图为什么不按真实距离画》（母版 A · 地铁线路图 · 38.3 秒）：

| 项 | 实测 |
|---|---|
| 分辨率 / 帧率 | 1920×1080 / 30fps |
| 时长 / 体积 | 38.3s / 3.0 MB |
| 响度 / 真峰值 | −16.2 LUFS / −1.4 dBFS |
| 冻结帧 | 无 |
| 制作耗时 | 约 4 分钟（配音 1 + 渲染 1.5 + 混音质检 1） |

完整成片为 38.3 秒、3.0 MB；仓库内提供 12 秒片段（`docs/preview.mp4`）与可复现源文件（`examples/01-metro/`），发布后也可把成片放到 Releases。

### 成片画面

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-question.jpg" width="420" alt="冷开场：如果按真实距离画"><br><sub>冷开场：如果按真实距离画</sub></td>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-map.jpg" width="420" alt="1933：把地图拉直"><br><sub>1933：把地图拉直</sub></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-grid.jpg" width="420" alt="规则：只走 45 度"><br><sub>规则：只走 45 度，站点等距</sub></td>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-world.jpg" width="420" alt="落点：全世界都在抄"><br><sub>落点：全世界都在抄</sub></td>
  </tr>
</table>

### 风格样张

<img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/style-wall.jpg" width="900" alt="风格样张：古风、星空光点、地铁线路图、字幕新闻、像素、蓝图专利图、粉笔黑板、手账涂鸦">

<sub>8 个家族各取一套，全部是真实渲染画面：古风 · 星空光点 · 地铁线路图 · 字幕新闻 · 像素 · 蓝图专利图 · 粉笔黑板 · 手账涂鸦（44 套完整目录见 [styles/INDEX.md](https://github.com/aiLinMc/dsh-vibe-knowledge/blob/main/assets/vibe-knowledge/styles/INDEX.md)）</sub>

### 八个家族怎么选

| 家族 | 代表风格 | 使用场景 | 不太适合 |
|---|---|---|---|
| 东方 | 古风 / 水墨纸本 / 长卷 | 历史事件与制度、人物传记、古文典故、文化考据、朝代时间线 | 现代科技产品、快节奏数据新闻 |
| 暗场概念 | 星空光点 / 深色数学 / 霓虹赛博 | 抽象概念（概率、信息、熵）、数学物理、宇宙尺度、算法原理、未来科技 | 生活情感、儿童内容、纸质档案感 |
| 游戏 | 像素 / RPG 对话框 / 卡牌对战 | 游戏史与机制、成长与闯关路径、选择分支、童年回忆、轻松科普 | 严肃财经、历史正剧、正式新闻 |
| 剪辑与纪实 | 字幕新闻 / 视觉调查 / 档案灯台 | 新闻事件、案件与审计调查、数据核查、公司财经、社会议题、旧档案 | 治愈生活、童话、纯抽象概念 |
| 明亮流行 | 综艺花字 / 手账涂鸦 / 孟菲斯 | 生活冷知识、健康情感、美食旅行、年轻人话题、Vlog 式叙事 | 沉重历史、严肃调查、宏大叙事 |
| 图解与设计 | 地铁线路图 / 粉笔黑板 / 蓝图专利图 / 等轴测 | 时间线、人生轨迹、流程与系统、换乘与关系网、工程结构、产品拆解、公式推导、数据对比 | 情绪故事、人物特写、氛围片 |
| 印刷与纸 | 半调拼贴 / 剪报拼字 / 杂志编辑 / 孔版印刷 | 文化评论、历史拼贴、人物故事、艺术设计、复古档案、观点表达 | 高科技产品、干净极简的数学推导 |
| 电影感 | 剪影片头 / 默片字卡 / 构成主义 | 预告与品牌片、宏大叙事、战争与革命、传记、章节转场、情绪铺垫 | 教程步骤、数据图表、轻松日常 |

## 环境要求

| 依赖 | 说明 |
|---|---|
| **DSH** | 0.3.x（`dsh` 0.3.0-rc.4 实测；`engines.dsh: ^0.3.0-rc.4`） |
| **Node.js** | `^24.22.3 || >=26.13.1`（与 DSH 0.3.0-rc.4 一致） |
| **ffmpeg** | 必需。PATH、`FFMPEG` 环境变量、或插件配置 `ffmpeg` 绝对路径；会自动探测常见安装位置 |
| **Edge / Chrome** | 必需。渲染用无头浏览器 + D3D11 WebGL；自动探测系统 Edge/Chrome |
| **网络（可选）** | Edge 神经配音需要访问微软朗读服务；离线请显式 `engine:"sapi"` |
| **Windows 中文语音（可选）** | SAPI 兜底用 `Microsoft Huihui Desktop` |

> 在 Windows 10/11 上完整验证；macOS / Linux 未测试（渲染与路径逻辑是 Windows 优先）。

## 安装

### 方式一：DSH 插件页（推荐）

1. 打开 DSH 桌面版 → 侧边栏 **插件** → **安装**。
2. 填 GitHub 地址：

   ```text
   https://github.com/aiLinMc/dsh-vibe-knowledge
   ```

3. 安装完成后选中 `dsh-vibe-knowledge` bundle，**重启 DSH**。
4. 会话里会出现技能 `vibe-knowledge`（可 `/vibe-knowledge` 直接调用）和工具 `vibe_film`。

### 方式二：本地目录（开发）

```bash
git clone https://github.com/aiLinMc/dsh-vibe-knowledge.git
cd dsh-vibe-knowledge
pnpm install
```

然后在 **插件** 页选择 **安装本地包**，指向这个目录；启用后重启 DSH。本地安装是链接方式，**不要移动目录**。

## 快速开始

```text
你：做一期知识大赏：为什么地铁图不按真实距离画？

模型：vibe_film { action:"styles", query:"地铁图为什么不按真实距离画" }  → 推荐地铁线路图等 3 套
      （确认 1：母版 / 时长 / 风格 / 档位）
      vibe_film { action:"scaffold", lesson:"01", title:"地铁图为什么不按真实距离画", template:"A", style:"metro" }
      vibe_film { action:"voice", lesson:"01", target_seconds:36 }   → 自动选云扬
      vibe_film { action:"lint", lesson:"01" }
      （改 film.js）
      vibe_film { action:"stills", lesson:"01", times:["B01+1.2","B04+4"] }
      vibe_film { action:"render", lesson:"01" }
      vibe_film { action:"mix", lesson:"01" }
      vibe_film { action:"qa", lesson:"01" }
      vibe_film { action:"publish", lesson:"01", at:"B02" }
```

项目文件默认在 `<当前工作区>/vibe-knowledge/project/<项目名>/`，成片与发布信息在 `<当前工作区>/vibe-knowledge/output/<项目名>/`；`workdir` 可改项目父目录。

### 动作一览

| action | 作用 | 关键参数 |
|---|---|---|
| `styles` | 按选题推荐 3 套视觉差异明显的风格（附 `suggested_voice`） | `query`、`top` |
| `scaffold` | 建一期：引擎、`narration.json`、可跑的 `film.js`、`facts.md`、`storyboard.md` | `lesson`、`title`、`template`、`style`、`force` |
| `voice` | 配音 + 逐字时间轴 → `build/timings.json`、`build/voice.wav` | `lesson`、`engine`、`voice`、`style`、`rate`、`target_seconds` |
| `lint` | 渲染前静态检查 `T("…")` / cue / hits / keyword 字数 | `lesson` |
| `render` | 逐帧渲染 → `build/picture.mp4`；页面报错即失败并删片 | `lesson`、`fps`、`from`、`to`、`crf` |
| `stills` | 接触表；支持数字 / `1:23` / `END-1` / 旁白名 | `lesson`、`times`、`no_sub`、`cols`、`scale` |
| `mix` | 强制混入默认 BGM、人声压低 → `output/<项目名>/<项目名>.mp4` | `lesson` |
| `qa` | 响度 / 真峰值 / 冻结帧 / 12 帧接触表 | `lesson`、`video` |
| `publish` | 16:9 + 3:4 封面 + `post.txt` → `output/<项目名>/publish/` | `lesson`、`at`、`title`、`series`、`topics` |
| `status` | 进度、产物、`stale` 提醒（改稿未重配 / 改片未重渲） | `lesson` |

## 四种音色

| short | 音色 | 适合 | 典型风格 |
|---|---|---|---|
| `xiaoxiao` | 晓晓 · 温暖女声 | 生活、情感、故事、治愈 | journal、clay、farm、aurora |
| `yunjian` | 云健 · 浑厚男声 | 历史、纪录片、宏大叙事、两难 | gufeng、paper、dunhuang、darkgold、titles |
| `yunxi` | 云希 · 年轻男声 | 科技、数学、科普、游戏、脑洞（默认） | starfield、darkmath、pixel、chalk、riso |
| `yunyang` | 云扬 · 新闻男声 | 新闻、财经、调查、制度、权威 | caption-news、tvnews、investigation、blueprint |

- 不填 `voice`：按「风格 key + 母版 A–F + 题材关键词」自动选，结果与理由写入 `lesson.json.voice`，`voice` 返回 `voice_label / voice_reason / voice_scores`。
- 手动指定只能是这四种（支持 `yunxi` / `云希` / `zh-CN-YunxiNeural`），其它音色直接报错。
- `scaffold` / `voice` 的 `style` 参数会参与打分；`status` 会回报当前 `style / template / voice_choice`。
- 离线 `engine:"sapi"` 属于显式兜底，音色不受四种限制，结果会注明。

## 工作区与产物

```text
<当前工作区>/vibe-knowledge/
├─ project/<项目名>/          工作文件
│  ├─ cine/                   引擎副本（含 VERSION，随插件自动升级）
│  ├─ narration.json          旁白稿（[[cue]] 标画面切换点）
│  ├─ film.js                 分镜：镜头数组，render(t) 是纯函数
│  ├─ facts.md                事实清单（每个数字/引文有出处）
│  ├─ storyboard.md           分镜表
│  ├─ assets/img|audio        配图 / 配音 / BGM
│  ├─ build/
│  │  ├─ timings.json         逐字时间轴（引擎唯一时间源）
│  │  ├─ voice.wav            整条人声
│  │  └─ picture.mp4          无音轨画面
│  ├─ stills/                 接触表
│  └─ qa/                     响度/冻结帧/12 帧接触表
└─ output/<项目名>/           交付物
   ├─ <项目名>.mp4            成片
   └─ publish/                16:9 / 3:4 封面 + post.txt
```

## 配置

在 profile 的 `cordis.patch.yml` 或插件页里覆盖：

| 字段 | 默认 | 说明 |
|---|---|---|
| `workdir` | `<当前工作区>/vibe-knowledge/project` | 项目父目录；output 取同级 `output` |
| `ffmpeg` | 自动探测 | ffmpeg 绝对路径 |
| `browser` | 自动探测 | Edge/Chrome 绝对路径 |
| `edgeVoice` | `auto` | `auto` 或四种之一 |
| `edgeRate` | `8` | Edge 语速（百分比） |
| `voice` | `Microsoft Huihui Desktop` | SAPI 音色 |
| `sapiRate` | `4` | SAPI 语速（−10–10） |
| `cps` | `5.6` | `engine:"none"` 的估算字/秒 |
| `fps` | `30` | 默认渲染帧率 |

```yaml
- id: vibe-knowledge
  name: dsh-vibe-knowledge
  config:
    workdir: 'D:\videos'
    ffmpeg: 'D:\ffmpeg\bin\ffmpeg.exe'
```

## 与上游的差异

| 上游 | 本插件 |
|---|---|
| 依赖 `ai-teardown` + Python venv + Playwright Python | 引擎内联，`playwright-core` + 系统 Edge/Chrome |
| MiMo 在线配音 + whisper 对齐 | 四种 Edge 音色（逐词时间）+ SAPI 兜底；`target_seconds` 迭代语速 |
| `record.py` / `finish.py` / `qa.py` | `vibe_film` 的 render / mix / qa；页面报错删片、分段渲染不覆盖整片 |
| 无 lint、无 publish | 新增 `lint`（T/cue 一致性）与 `publish`（双封面 + 文案） |
| macOS Vision OCR 质检 | 响度 / 真峰值 / 冻结帧 / 接触表（不内置 OCR） |
| Renoise MCP 增强档 | 不内置；保留 `references/04-renoise.md` 的方法，配图由用户自己的生图能力提供 |
| 60fps 默认 | 30fps 默认（知识片足够，渲染快一倍） |

## 开发

```bash
pnpm install
pnpm check        # 导入插件、校验工具 schema / 四种音色 / 44 套风格 / 引擎资源
```

CI 在 Ubuntu + Node 24 上跑同一套检查（`.github/workflows/ci.yml`）。

目录：

```text
lib/index.js         插件入口：技能注册 + vibe_film 工具
lib/vibe/            流水线（catalog / voices / scaffold / voice / render / post / lint / publish）
assets/vibe-knowledge/
  SKILL.md           技能正文
  references/        01–14 制作规范 + cine.md 引擎契约
  styles/            44 套风格（STYLE.md + still.jpg + catalog.json）
  templates/         6 个旁白骨架 + facts / storyboard / assets 模板
  engine/cine/       three.js 引擎（core/ui/narr/know + vendor + VERSION）
  assets/music/      默认 BGM（强制使用）
examples/01-metro/ 演示片的事实清单、旁白稿与 film.js
scripts/check.mjs    仓库自检
```

## 已知限制

- Windows 优先并实测；macOS / Linux 未验证。
- 不内置 OCR 回读与 Renoise 增强档；需要外部生图能力时按 `references/04-renoise.md` 自行接入。
- 冻结帧检测是启发式：2.5–3 秒标「临界」，>3 秒才报错。
- 风格预览图来自上游，尺寸不完全统一。

## 许可与致谢

插件代码 MIT。技能文本、44 套风格、模板、默认 BGM 来自 [andyhuo520/vibe-knowledge](https://github.com/andyhuo520/vibe-knowledge)（MIT），遵循其 [NOTICE](https://github.com/andyhuo520/vibe-knowledge/blob/main/NOTICE.md) 的素材约定；`styles/*/still.jpg` 是原作者演示作品，不要当作自己的作品重新上传。详见 [NOTICE.md](NOTICE.md)。

Edge 朗读通过 [`@andresaya/edge-tts`](https://github.com/andresayac/edge-tts)；渲染使用 [Playwright](https://playwright.dev/) 与系统 Edge/Chrome；编码使用 [ffmpeg](https://ffmpeg.org/)。

