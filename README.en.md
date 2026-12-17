<div align="center">

# dsh-vibe-knowledge

[中文](README.md) | English

**Vibe Knowledge Awards · One fact in, one polished knowledge short with narration and a source for every claim**

A DeepSeek Harness plugin: it registers the `vibe-knowledge` skill and turns style picking, research, scripting, narration, code-rendered frames, QC and publishing into a single `vibe_film` pipeline

[![MIT](https://img.shields.io/badge/license-MIT-2f7d4f)](LICENSE)
[![Node](https://img.shields.io/badge/node-%5E24.22.3-339933)](package.json)
[![DSH](https://img.shields.io/badge/DSH-0.3.0--rc.4-4b6bfb)](package.json)
[![CI](https://github.com/aiLinMc/dsh-vibe-knowledge/actions/workflows/ci.yml/badge.svg)](https://github.com/aiLinMc/dsh-vibe-knowledge/actions/workflows/ci.yml)

<img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/cover.jpg" width="760" alt="Demo cover: metro map">

<a href="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/preview.mp4">▶ Watch a 12-second clip</a> ·
<a href="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/preview.gif">GIF</a> ·
<a href="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/contact-sheet.jpg">QC contact sheet</a>

</div>

---

## What it is

A port of [andyhuo520/vibe-knowledge](https://github.com/andyhuo520/vibe-knowledge) into a **DSH plugin**:

- **Skill** `vibe-knowledge`: 6 story templates, 44 verified visual styles, 14 production guides and the `film.js` engine contract. The model loads it and follows the workflow.
- **Tool** `vibe_film`: `styles / scaffold / voice / lint / render / stills / mix / qa / publish / status` — one action at a time, structured JSON back.

The output is a 16:9 1080p knowledge short with narration, subtitles, a source for every claim and a mandatory default BGM. Every frame is drawn by code, so the **base tier costs nothing**.

## Features

- **44 styles · 8 families**: gufeng, ink-on-paper, Dunhuang murals, starfield, dark gold line art, dark math, pixel, caption news, visual investigation, blueprint patent, halftone collage… each with `STYLE.md` and a preview still.
- **6 story templates**: guess-the-concept, dilemma, pain-point principle, single throughline, level-up, six-sided rotation.
- **Four voices, auto-picked by content**: Xiaoxiao / Yunjian / Yunxi / Yunyang. Leave `voice` empty and the plugin scores style + template + subject keywords; the reason is stored in `lesson.json`.
- **Native Windows toolchain**: headless Edge/Chrome rendering + ffmpeg mixing. No Python, no cloud GPU, no API key.
- **Pre-render lint**: `T("…")` specs, cues, hits and keyword length are checked first; if the page throws during render, the job fails and deletes the output instead of shipping a broken film.
- **Mandatory BGM + two-pass loudness**: music sits ~10 dB under the voice, the master lands at −16 LUFS, and a BGM correlation check catches a missing track.
- **Publish pack**: `publish` produces 16:9 and 3:4 covers (subtitles, footnotes and chrome hidden automatically) plus a `post.txt` copy skeleton.

## Demo

<div align="center">
<img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/preview.gif" width="640" alt="Demo GIF">
</div>

Episode 01, *Why Metro Maps Ignore Real Distance* (template A · metro map · 38.3 s):

| Item | Measured |
|---|---|
| Resolution / frame rate | 1920×1080 / 30fps |
| Duration / size | 38.3 s / 3.0 MB |
| Loudness / true peak | −16.2 LUFS / −1.4 dBFS |
| Frozen frames | none |
| Production time | ~4 minutes (1 narration + 1.5 render + 1 mix/QC) |

The full film is 38.3 s and 3.0 MB. This repository ships a 12-second clip (`docs/preview.mp4`) and the reproducible sources (`examples/01-metro/`); the full cut can be attached to a GitHub Release later.

### Frames from the film

<table>
  <tr>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-question.jpg" width="420" alt="Cold open: what if the map used real distances?"><br><sub>Cold open: what if the map used real distances?</sub></td>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-map.jpg" width="420" alt="1933: straightening the map"><br><sub>1933: straightening the map</sub></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-grid.jpg" width="420" alt="The rule: only 45-degree angles"><br><sub>The rule: only 45° angles, equal spacing</sub></td>
    <td><img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/stills/frame-world.jpg" width="420" alt="Landing: the whole world copied it"><br><sub>Landing: the whole world copied it</sub></td>
  </tr>
</table>

### Style samples

<img src="https://raw.githubusercontent.com/aiLinMc/dsh-vibe-knowledge/main/docs/style-wall.jpg" width="900" alt="Style samples: gufeng, starfield, metro map, caption news, pixel, blueprint, chalkboard, journal">

<sub>One style per family, all real rendered frames: Gufeng · Starfield · Metro Map · Caption News · Pixel · Blueprint · Chalkboard · Journal (full catalogue in [styles/INDEX.md](https://github.com/aiLinMc/dsh-vibe-knowledge/blob/main/assets/vibe-knowledge/styles/INDEX.md))</sub>

### Choosing a family

| Family | Representative styles | Use cases | Less suitable |
|---|---|---|---|
| Oriental | Gufeng / ink-on-paper / long scroll | Historical events and institutions, biographies, classical allusions, cultural research, dynasty timelines | Modern tech products, fast data news |
| Dark concept | Starfield / dark math / neon cyber | Abstract ideas (probability, information, entropy), math and physics, cosmic scale, algorithms, future tech | Daily emotion, children's content, paper-archive feel |
| Game | Pixel / RPG dialogue / card battle | Game history and mechanics, growth and level paths, branching choices, childhood nostalgia, light science | Serious finance, historical drama, formal news |
| Edit & doc | Caption news / visual investigation / light table | News events, cases and audits, fact-checking, companies and finance, social issues, old archives | Healing lifestyle, fairy tales, pure abstraction |
| Bright pop | Variety captions / journal / Memphis | Everyday facts, health and emotion, food and travel, youth topics, vlog-style storytelling | Heavy history, serious investigations, epic narratives |
| Diagram | Metro map / chalkboard / blueprint / isometric | Timelines, life trajectories, processes and systems, transfers and relationships, engineering, product teardown, formulas, data comparison | Emotional stories, character portraits, mood pieces |
| Print & paper | Halftone collage / ransom / editorial / riso | Cultural commentary, historical collage, character stories, art and design, retro archives, opinion pieces | High-tech products, clean minimalist math |
| Cinematic | Title sequence / silent cards / constructivist | Trailers and brand films, epic narratives, war and revolution, biographies, chapter transitions, mood building | Tutorial steps, data charts, light daily topics |

## Requirements

| Dependency | Notes |
|---|---|
| **DSH** | 0.3.x (tested with `dsh` 0.3.0-rc.4; `engines.dsh: ^0.3.0-rc.4`) |
| **Node.js** | `^24.22.3 || >=26.13.1` (matches DSH 0.3.0-rc.4) |
| **ffmpeg** | Required. On PATH, via `FFMPEG`, or an absolute path in the plugin config; common install locations are auto-detected |
| **Edge / Chrome** | Required. Headless browser with D3D11 WebGL; system Edge/Chrome is auto-detected |
| **Network (optional)** | Edge neural narration calls Microsoft's Read Aloud service; offline, use `engine:"sapi"` explicitly |
| **Windows Chinese voice (optional)** | SAPI fallback uses `Microsoft Huihui Desktop` |

> Fully validated on Windows 10/11. macOS / Linux are untested; rendering and path handling are Windows-first.

## Installation

### Option 1: DSH plugin page (recommended)

1. Open DSH Desktop → **Plugins** in the sidebar → **Install**.
2. Enter the GitHub URL:

   ```text
   https://github.com/aiLinMc/dsh-vibe-knowledge
   ```

3. Select the `dsh-vibe-knowledge` bundle after installation and **restart DSH**.
4. The session then exposes the `vibe-knowledge` skill (`/vibe-knowledge` works directly) and the `vibe_film` tool.

### Option 2: local directory (development)

```bash
git clone https://github.com/aiLinMc/dsh-vibe-knowledge.git
cd dsh-vibe-knowledge
pnpm install
```

Then use **Install local package** on the **Plugins** page and point it at this directory. A local install is a link — **do not move the folder** afterwards.

## Quick start

```text
You: 做一期知识大赏：为什么地铁图不按真实距离画？
     (Make an episode about why metro maps ignore real distance.)

Model: vibe_film { action:"styles", query:"地铁图为什么不按真实距离画" }  → recommends metro map + 2 more
       (confirm 1: template / duration / style / tier)
       vibe_film { action:"scaffold", lesson:"01", title:"地铁图为什么不按真实距离画", template:"A", style:"metro" }
       vibe_film { action:"voice", lesson:"01", target_seconds:36 }   → auto-picks Yunyang
       vibe_film { action:"lint", lesson:"01" }
       (edit film.js)
       vibe_film { action:"stills", lesson:"01", times:["B01+1.2","B04+4"] }
       vibe_film { action:"render", lesson:"01" }
       vibe_film { action:"mix", lesson:"01" }
       vibe_film { action:"qa", lesson:"01" }
       vibe_film { action:"publish", lesson:"01", at:"B02" }
```

Project files default to `<workspace>/vibe-knowledge/project/<project>/`; the final film and publish pack go to `<workspace>/vibe-knowledge/output/<project>/`. Override the parent with `workdir`.

### Actions

| action | What it does | Key arguments |
|---|---|---|
| `styles` | Recommends 3 visually distinct styles for a subject (with `suggested_voice`) | `query`, `top` |
| `scaffold` | Creates an episode: engine, `narration.json`, runnable `film.js`, `facts.md`, `storyboard.md` | `lesson`, `title`, `template`, `style`, `force` |
| `voice` | Narration + per-character timeline → `build/timings.json`, `build/voice.wav` | `lesson`, `engine`, `voice`, `style`, `rate`, `target_seconds` |
| `lint` | Static check of `T("…")` / cues / hits / keyword length before rendering | `lesson` |
| `render` | Frame-by-frame render → `build/picture.mp4`; fails and deletes the file on page errors | `lesson`, `fps`, `from`, `to`, `crf` |
| `stills` | Contact sheet; accepts numbers / `1:23` / `END-1` / narration beats | `lesson`, `times`, `no_sub`, `cols`, `scale` |
| `mix` | Forces the default BGM under the voice → `output/<project>/<project>.mp4` | `lesson` |
| `qa` | Loudness / true peak / frozen frames / 12-frame contact sheet | `lesson`, `video` |
| `publish` | 16:9 + 3:4 covers + `post.txt` → `output/<project>/publish/` | `lesson`, `at`, `title`, `series`, `topics` |
| `status` | Progress, artifacts, `stale` warnings (script not re-voiced / film not re-rendered) | `lesson` |

## The four voices

| short | Voice | Best for | Typical styles |
|---|---|---|---|
| `xiaoxiao` | Xiaoxiao · warm female | daily life, emotion, stories, healing | journal, clay, farm, aurora |
| `yunjian` | Yunjian · deep male | history, documentary, epic narration, dilemmas | gufeng, paper, dunhuang, darkgold, titles |
| `yunxi` | Yunxi · young male | tech, math, science, games, curiosity (default) | starfield, darkmath, pixel, chalk, riso |
| `yunyang` | Yunyang · news male | news, finance, investigations, institutions, authority | caption-news, tvnews, investigation, blueprint |

- Leave `voice` empty: the plugin scores **style key + template A–F + subject keywords**, stores the choice and reason in `lesson.json.voice`, and returns `voice_label / voice_reason / voice_scores`.
- Manual selection is limited to these four (accepts `yunxi` / `云希` / `zh-CN-YunxiNeural`); any other voice fails with an explicit error.
- The `style` argument on `scaffold` / `voice` feeds the scorer; `status` reports the current `style / template / voice_choice`.
- Offline `engine:"sapi"` is an explicit fallback and is not limited to the four Edge voices; the result says so.

## Workspace and outputs

```text
<workspace>/vibe-knowledge/
├─ project/<project>/         working files
│  ├─ cine/                    engine copy (versioned; refreshed on upgrade)
│  ├─ narration.json           script ([[cue]] marks picture cues)
│  ├─ film.js                  storyboard: shot array, render(t) is pure
│  ├─ facts.md                 fact ledger (every number/quote has a source)
│  ├─ storyboard.md            shot table
│  ├─ assets/img|audio         images / narration / BGM
│  ├─ build/
│  │  ├─ timings.json          per-character timeline (engine's only time source)
│  │  ├─ voice.wav             full narration track
│  │  └─ picture.mp4           picture without audio
│  ├─ stills/                  contact sheets
│  └─ qa/                      loudness / frozen frames / 12-frame sheet
└─ output/<project>/           deliverables
   ├─ <project>.mp4            final film
   └─ publish/                 16:9 / 3:4 covers + post.txt
```

## Configuration

Override in the profile's `cordis.patch.yml` or on the plugin page:

| Field | Default | Notes |
|---|---|---|
| `workdir` | `<workspace>/vibe-knowledge/project` | Project parent; `output` is its sibling |
| `ffmpeg` | auto-detect | Absolute ffmpeg path |
| `browser` | auto-detect | Absolute Edge/Chrome path |
| `edgeVoice` | `auto` | `auto` or one of the four voices |
| `edgeRate` | `8` | Edge speaking rate (percent) |
| `voice` | `Microsoft Huihui Desktop` | SAPI voice |
| `sapiRate` | `4` | SAPI rate (−10–10) |
| `cps` | `5.6` | Characters/second estimate for `engine:"none"` |
| `fps` | `30` | Default render frame rate |

```yaml
- id: vibe-knowledge
  name: dsh-vibe-knowledge
  config:
    workdir: 'D:\videos'
    ffmpeg: 'D:\ffmpeg\bin\ffmpeg.exe'
```

## Differences from upstream

| Upstream | This plugin |
|---|---|
| `ai-teardown` + Python venv + Playwright for Python | Engine inlined; `playwright-core` + system Edge/Chrome |
| Online MiMo narration + whisper alignment | Four Edge voices with word timings + SAPI fallback; `target_seconds` iterates the rate |
| `record.py` / `finish.py` / `qa.py` | `vibe_film` render / mix / qa; page errors delete the output, segment renders never overwrite the full cut |
| No lint, no publish | New `lint` (T/cue consistency) and `publish` (two covers + copy) |
| macOS Vision OCR QC | Loudness / true peak / frozen frames / contact sheets (no OCR) |
| Renoise MCP enhanced tier | Not bundled; follow `references/04-renoise.md` and bring your own image generation |
| 60fps default | 30fps default (enough for knowledge shorts, twice as fast to render) |

## Development

```bash
pnpm install
pnpm check        # imports the plugin; checks tool schema / four voices / 44 styles / engine assets
```

CI runs the same check on Ubuntu + Node 24 (`.github/workflows/ci.yml`).

Layout:

```text
lib/index.js         plugin entry: skill registration + vibe_film tool
lib/vibe/            pipeline (catalog / voices / scaffold / voice / render / post / lint / publish)
assets/vibe-knowledge/
  SKILL.md           skill body
  references/        14 production guides + cine.md engine contract
  styles/            44 styles (STYLE.md + still.jpg + catalog.json)
  templates/         6 narration skeletons + facts / storyboard / assets templates
  engine/cine/       three.js engine (core/ui/narr/know + vendor + VERSION)
  assets/music/      default BGM (mandatory)
examples/01-metro/ demo fact ledger, script and film.js
scripts/check.mjs    repository self-check
```

## Known limitations

- Windows-first and tested there; macOS / Linux are unverified.
- No OCR read-back and no Renoise enhanced tier built in; follow `references/04-renoise.md` when you have an external image generator.
- Frozen-frame detection is heuristic: 2.5–3 s is flagged as "borderline", only >3 s is an error.
- Style preview stills come from upstream and are not uniformly sized.

## License & credits

Plugin code is MIT. The skill text, 44 styles, templates and default BGM come from [andyhuo520/vibe-knowledge](https://github.com/andyhuo520/vibe-knowledge) (MIT), under the asset terms in its [NOTICE](https://github.com/andyhuo520/vibe-knowledge/blob/main/NOTICE.md); `styles/*/still.jpg` are the original author's demo work — do not re-upload them as your own. See [NOTICE.md](NOTICE.md).

Edge narration uses [`@andresaya/edge-tts`](https://github.com/andresayac/edge-tts); rendering uses [Playwright](https://playwright.dev/) with system Edge/Chrome; encoding uses [ffmpeg](https://ffmpeg.org/).

