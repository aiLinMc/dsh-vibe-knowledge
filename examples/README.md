# 示例：第 01 期《地铁图为什么不按真实距离画》

这一期是用本插件完整跑出来的演示片。这里保留可复现的源文件：

| 文件 | 说明 |
|---|---|
| `facts.md` | 事实清单：1933 年哈里·贝克、拓扑地图、45 度规则都对应到来源 |
| `narration.json` | 5 拍旁白，带 `[[cue]]` 画面切换点 |
| `film.js` | 地铁线路图风格：纸底、0/45/90 度线路、站点依次亮起、列车沿线行驶 |

## 复现

```text
vibe_film { action: "scaffold", lesson: "01", title: "地铁图为什么不按真实距离画", template: "A", style: "metro" }
# 把本目录的 narration.json / film.js / facts.md 覆盖到 <当前工作区>/vibe-knowledge/project/01/
vibe_film { action: "voice", lesson: "01", target_seconds: 36 }
vibe_film { action: "lint", lesson: "01" }
vibe_film { action: "render", lesson: "01", fps: 30 }
vibe_film { action: "stills", lesson: "01", times: ["B01+1", "B02+2", "B04+2.5", "B05+2"] }
vibe_film { action: "mix", lesson: "01" }
vibe_film { action: "qa", lesson: "01" }
vibe_film { action: "publish", lesson: "01", at: "B02+1" }
```

项目文件默认在 `<当前工作区>/vibe-knowledge/project/01/`，成片与发布信息在 `<当前工作区>/vibe-knowledge/output/01/`。`voice` 不填时按风格自动选：`metro` → `yunyang`（云扬 · 新闻男声）。离线可显式 `engine:"sapi"`（SAPI 兜底，不受四种限制）。多音字写进 `lexicon`。

成片规格（本机实测）：1920×1080 / 30fps / 38.3 秒 / 3.0 MB / −16.2 LUFS / 真峰值 −1.4 dBFS / 无冻结帧。

交付：`vibe_film { action: "publish", lesson: "01", at: "B02+1" }` 出 16:9 / 3:4 封面和 `post.txt`；README 里的封面是另外按同一视觉系统单独排的。
