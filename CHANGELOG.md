# Changelog

## 0.4.1 — 2026-12-17

兼容 DSH 0.3：

- **DSH 版本要求**：`engines.dsh` 改为 `^0.3.0-rc.4`，`@deepseek-ai/dsh-skill`、`@deepseek-ai/dsh-tools` 的 peer 与开发依赖升级到 `0.3.0-rc.4`；`@deepseek-ai/cordis` / `@deepseek-ai/schemastery` 同步到 DSH 0.3.0-rc.4 使用的版本线。
- **Node 要求**：与 DSH 0.3.0-rc.4 对齐为 `^24.22.3 || >=26.13.1`；CI 改用 Node 24。
- 技能注册、`vibe_film` 工具定义与执行路径已在 DSH 0.3.0-rc.4 下验证。

## 0.4.0 — 2026-12-13

目录结构升级：项目文件与交付物分开，避免做视频时到处建文件夹。

- **项目文件固定**到 `<当前工作区>/vibe-knowledge/project/<项目名>/`；不再使用 `~/vibe-knowledge/examples/vk/lessons/<期号>/`。
- **成片与发布信息固定**到 `<当前工作区>/vibe-knowledge/output/<项目名>/`：`<项目名>.mp4` 和 `publish/`（双封面 + `post.txt`）。
- **项目名支持中文/空格**（字母、数字、空格、`_`、`-`、`.`），`workdir` 改为项目父目录；未传时从 `exec.agent.session.header.cwd` 读取当前工作区。
- **`film.js` 导入改为 `./cine/engine/...`**；引擎 `VERSION` 3 → 4，旧项目下次运行会自动刷新 `cine/`。
- `scaffold` 不再在项目里建 `publish/`；`status` 新增 `outputDir`、`final`、`publish` 状态。
- 文档同步：`SKILL.md`、`references/cine.md`、`references/07-kit.md`、`references/10-earshot.md`。

**迁移**：旧 `examples/vk/lessons/<期号>/` 项目不会自动搬迁；把 `film.js` / `narration.json` / `facts.md` 复制到新 `project/<项目名>/`，导入路径从 `../../cine/engine/` 改为 `./cine/engine/` 即可。

## 0.3.0 — 2026-12-12

配音收敛为用户指定的四种 Edge 音色，并按视频内容自动选择。

- **只允许四种音色**：`xiaoxiao`（晓晓·温暖女声）、`yunjian`（云健·浑厚男声）、`yunxi`（云希·年轻男声）、`yunyang`（云扬·新闻男声）；指定其它音色直接报错并列出四种。
- **自动选音**：不填 `voice` 时按「风格 key（44 套映射）+ 母版 A–F + 题材关键词」打分选择；结果与理由写入 `lesson.json.voice`，并在 `voice` 返回 `voice_label` / `voice_reason` / `voice_scores`。
- **`style` 参数**：`scaffold` 和 `voice` 新增 `style`（如 `gufeng`、`starfield`），让自动选择更准；`status` 回报 `style` / `template` / `voice_choice`。
- **`styles` 返回四种音色清单**，确认 1 可以直接让用户四选一。
- **auto 不再静默退 SAPI**：Edge 不可用时明确报错；离线需显式 `engine:"sapi"`（结果注明 SAPI 兜底、不受四种限制）。
- Config `edgeVoice` 默认改为 `auto`；旧值（四种之一）仍兼容。

## 0.2.0 — 2026-12-12

修复首版问题报告中的 4 个 P0、5 个 P1，并处理主要 P2。

### P0

- **render 不再静默产出坏片**：`film.js` 加载报错或任一帧页面报错时，删除输出并抛错；页面 error 也会在 `openFilmPage` 阶段直接失败。
- **气口不再黑场 / 片头不再闪尾卡**：`engine/core.js` 找不到镜头时沿用上一个（首帧之前用第一个），`scaffold` 生成的占位片也改成首尾相接。
- **`[[end]]` 保留字冲突**：`voice` 阶段直接报错并提示改名；`lint` 同样拦截。
- **`qa` 支持相对路径**：`video` 先按期号目录解析，再按 `build/`、工作区、cwd 查找，找不到会列出试过的路径。

### P1

- **`stills` 时间点**：schema 改为 `number | string`，支持数字、`"12.5"`、`"1:23"`、`"END-1"`、旁白名。
- **配音引擎**：读取 `narration.voice`（engine / voice / rate / target_seconds）；新增 `engine:"edge"`（`@andresaya/edge-tts`，免 key，逐词时间，429 自动退避重试），`auto` 先 Edge 后 SAPI；支持 `target_seconds` 迭代语速并回报实际时长与偏差；SAPI 保留离线兜底。
- **`lexicon` 真正生效**：按最长词替换读音，字幕与 cue 仍用原文。
- **分段渲染**：`from` / `to` 输出 `picture_seg_<from>-<to>.mp4`，不覆盖整片。
- **新增 `lint`**：静态检查 `T("…")`、cue 与 timings 一致性、hits 越界、keyword 超 8 字、bg 调用。

### P2

- **冻结帧**：阈值改为 `n=0.002:d=3`，2.5–3 秒标「临界」。
- **接触表**：stills 单格默认 960px、`cols` 可调；`qa` 抽 12 帧（4×3）。
- **mix 校验**：人声比画面长直接报错；`timings` 比 `voice.wav` 新会 warning；新增 BGM 相关性检查（<0.12 报警）。
- **新增 `publish`**：干净帧（隐藏字幕/脚注/`.vk-chrome` 角标）→ 16:9 + 3:4 封面 + `post.txt`。
- **`layers()` overscan** 默认 1.1 → 1.2，运镜空间更大。
- **`stills` 支持 `no_sub`**：隐藏字幕、脚注与 `.vk-chrome` 角标。
- `scaffold` 生成 `facts.md` / `storyboard.md`；`status` 报告「改稿后没重配/重渲」。
- 引擎加 `VERSION`，工作区引擎可随插件升级自动刷新。

## 0.1.0

首个版本：44 套风格、6 种母版、14 份规范、cine 引擎、`vibe_film` 的 styles / scaffold / voice / render / stills / mix / qa / status。
