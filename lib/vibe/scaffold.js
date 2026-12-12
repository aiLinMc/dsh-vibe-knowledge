// Workspace scaffolding: a series directory with the cine engine copied in,
// plus one lesson with narration.json, a runnable starter film.js and the
// folders the pipeline writes into.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ensureDir, readJson, writeJson } from './util.js'

const ID_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/

export function safeId(id) {
  const s = String(id ?? '').trim()
  if (!ID_RE.test(s)) throw new Error(`期号只能用字母、数字、下划线、连字符（1–32 位），收到「${s}」`)
  return s
}

export function seriesDirOf(workdir) {
  return join(workdir, 'examples', 'vk')
}

/** Copy/refresh the cine engine when the bundled engine VERSION changes. */
export function ensureEngine(seriesDir, skillDir) {
  const src = join(skillDir, 'engine', 'cine')
  if (!existsSync(join(src, 'index.html'))) throw new Error(`引擎资源缺失：${src}`)
  const dst = join(seriesDir, 'cine')
  const versionOf = (root) => {
    try {
      return readFileSync(join(root, 'VERSION'), 'utf8').trim()
    } catch {
      return ''
    }
  }
  const want = versionOf(src)
  const have = versionOf(dst)
  if (!existsSync(join(dst, 'index.html')) || have !== want) {
    ensureDir(seriesDir)
    cpSync(src, dst, { recursive: true })
  }
  return { engineVersion: want, refreshed: have !== want }
}

function starterFilm({ id, title, template }) {
  return `// 第 ${id} 期 · ${title}（母版 ${template}）
// 这是脚手架生成的占位片：每一拍只显示章节签和拍号，先保证流水线能跑通。
// 下一步按 references/01-templates.md 把镜头换成真正的分镜（配图、计数器、柱状对比、两难按钮……）。
// 引擎契约见 references/cine.md；组件 API 见 references/07-kit.md。
import { el } from "../../cine/engine/util.js";
import { TH, bg, chapter, keyword } from "../../cine/engine/know.js";

export const COLD = 0;          // 不拼外部冷开场
export const TAIL = 2.0;        // 旁白结束后再停 2 秒（尾卡）
export const meta = { title: ${JSON.stringify(title)}, n: ${JSON.stringify(id)} };
export let hits = [], blur = [], clips = [], music = [];
export const sfx = [], sections = [];

export async function build(ctx) {
  const N = ctx.narr, END = N.total;
  const ids = Object.keys(N.beats);
  const shots = [];

  // 镜头首尾相接：第 i 拍管到第 i+1 拍开始前，气口不会露出黑场/尾卡。
  ids.forEach((bid, i) => {
    const b = N.beats[bid];
    const from = i === 0 ? 0 : Math.max(0, b.start - 0.001);
    const to = i < ids.length - 1 ? Math.max(from + 0.1, N.beats[ids[i + 1]].start - 0.001) : END;
    shots.push({
      from, to,
      build(root) {
        const s = el(root, "shot");
        const c = chapter(s, { n: i + 1, cn: bid, en: "", theme: TH.starfield });
        const k = el(s, "abs cn vk-chrome", "right:110px;top:64px;font-size:22px;letter-spacing:5px;color:#8a90a3;", \`\${i + 1} / \${ids.length}\`);
        return { s, c, k };
      },
      render(t, u) {
        bg(ctx, TH.starfield);
        u.c.update(t, b.start, to);
      },
    });
  });

  shots.push({
    from: END, to: END + TAIL,
    build(root) {
      const s = el(root, "shot");
      const k = keyword(s, ${JSON.stringify(title)}, { y: 440, size: 90, color: TH.starfield.ink, sub: "Vibe知识大赏 · 代码成片", subColor: TH.starfield.dim });
      return { s, k };
    },
    render(t, u) { bg(ctx, TH.starfield); u.k.update(t, END + 0.1); },
  });

  return shots;
}
`
}

/**
 * Create (or extend) a series and one lesson directory.
 * @returns absolute paths and the steps still to do
 */
export function scaffold({ skillDir, workdir, id, title, template = 'A', style = '', force = false }) {
  const lessonId = safeId(id)
  const seriesDir = seriesDirOf(workdir)
  const cineSrc = join(skillDir, 'engine', 'cine')
  if (!existsSync(join(cineSrc, 'index.html'))) throw new Error(`引擎资源缺失：${cineSrc}`)
  const cineDst = join(seriesDir, 'cine')
  ensureEngine(seriesDir, skillDir)

  const lessonDir = join(seriesDir, 'lessons', lessonId)
  for (const sub of ['', 'assets/img', 'assets/audio', 'assets/clips', 'build', 'build/audio', 'stills']) {
    ensureDir(join(lessonDir, sub))
  }

  const narrationPath = join(lessonDir, 'narration.json')
  if (!existsSync(narrationPath) || force) {
    const tplPath = join(skillDir, 'templates', 'narration', `${template}.json`)
    if (!existsSync(tplPath)) throw new Error(`没有母版 ${template} 的旁白骨架（可选 A–F）`)
    const raw = readFileSync(tplPath, 'utf8')
    writeFileSync(narrationPath, raw, 'utf8')
  }

  const filmPath = join(lessonDir, 'film.js')
  if (!existsSync(filmPath) || force) {
    writeFileSync(filmPath, starterFilm({ id: lessonId, title, template }), 'utf8')
  }

  const factsPath = join(lessonDir, 'facts.md')
  if (!existsSync(factsPath) || force) {
    const tpl = join(skillDir, 'templates', 'facts.md')
    writeFileSync(factsPath, existsSync(tpl) ? readFileSync(tpl, 'utf8') : `# 事实清单 · 第 ${lessonId} 期《${title}》\n`, 'utf8')
  }
  const boardPath = join(lessonDir, 'storyboard.md')
  if (!existsSync(boardPath) || force) {
    const tpl = join(skillDir, 'templates', 'storyboard.md')
    writeFileSync(boardPath, existsSync(tpl) ? readFileSync(tpl, 'utf8') : `# 分镜 · 第 ${lessonId} 期《${title}》\n`, 'utf8')
  }

  writeJson(join(lessonDir, 'lesson.json'), {
    id: lessonId,
    title,
    template,
    style: style || '',
    series: 'vk',
    created_at: new Date().toISOString(),
    workdir,
  })

  return {
    workdir,
    seriesDir,
    lessonDir,
    cineDir: cineDst,
    narration: narrationPath,
    film: filmPath,
    facts: factsPath,
    storyboard: boardPath,
    engineContract: join(skillDir, 'references', 'cine.md'),
    next: [
      `编辑 ${factsPath}：每个数字/人名/年份/引文都写出处（T1/T2/T3）`,
      `编辑 ${narrationPath}：按母版写旁白（[[cue]] 只用小写字母数字下划线；end 是保留字）`,
      '跑 vibe_film action=lint 检查 T(…) 与 timings 是否一致',
      '跑 vibe_film action=voice 生成配音和 build/timings.json（可传 target_seconds 控时长）',
      `按 references/01-templates.md 与 references/07-kit.md 改 ${filmPath}`,
      '跑 vibe_film action=stills / render / mix / qa / publish',
    ],
  }
}

export function readNarration(lessonDir) {
  const p = join(lessonDir, 'narration.json')
  if (!existsSync(p)) throw new Error(`缺少 narration.json：${p}`)
  return readJson(p)
}

export function lessonPaths(workdir, lessonId) {
  const seriesDir = seriesDirOf(workdir)
  const lessonDir = join(seriesDir, 'lessons', safeId(lessonId))
  return {
    workdir,
    seriesDir,
    lessonDir,
    narration: join(lessonDir, 'narration.json'),
    film: join(lessonDir, 'film.js'),
    timings: join(lessonDir, 'build', 'timings.json'),
    voice: join(lessonDir, 'build', 'voice.wav'),
    picture: join(lessonDir, 'build', 'picture.mp4'),
    final: join(lessonDir, 'build', `lesson${safeId(lessonId)}.mp4`),
    stills: join(lessonDir, 'stills'),
    build: join(lessonDir, 'build'),
  }
}
