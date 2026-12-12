# tools/ 说明

这里的 Python 脚本来自上游仓库 [andyhuo520/vibe-knowledge](https://github.com/andyhuo520/vibe-knowledge)（MIT），
用于参考其实现思路（风格推荐打分、时长建议、BGM 按小节裁剪、质检项、配音后期等）。

**本插件不直接运行这些脚本**：

- 流水线由插件注册的 `vibe_film` 工具完成（scaffold / voice / render / stills / mix / qa），
  它不依赖 Python，也不依赖 macOS 的 swift / Vision。
- 上游脚本里的路径（`~/.claude/skills/...`）、命令（`python3`、`swiftc`、`pgrep`）都是 macOS 写法，
  在 Windows 上直接跑会失败。

需要看某个算法时再读这里的源码，例如：

- `recommend.py` — 风格关键词打分（已移植到插件 `lib/vibe/catalog.js`）
- `duration.py` — 按复杂度给四档时长
- `fit_bgm.py` / `bgm_force.py` — 默认 BGM 按小节裁剪与强制混音
- `qa.py` — 上游质检项清单（接触表、OCR、响度、冻结帧）
