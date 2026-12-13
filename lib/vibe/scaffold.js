// Workspace scaffolding. Every project lives in its own folder:
//   <workspace>/vibe-knowledge/project/<project>/   working files
//   <workspace>/vibe-knowledge/output/<project>/    final video + publish pack
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { ensureDir, readJson, writeJson } from './util.js'

const ID_RE = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,63}$/u
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i

export function safeId(id) {
  const s = String(id ?? '').trim()
  if (
    !ID_RE.test(s) ||
    s === '.' ||
    s === '..' ||
    s.endsWith('.') ||
    RESERVED.test(s)
  ) {
    throw new Error(
      `项目名只能用中英文、数字、空格、下划线、连字符、点（1–64 位，不能以点结尾），收到「${s}」`,
    )
  }
  return s
}

/** The parent folder that holds every project. */
export function projectBaseOf(workdir) {
  return join(workdir)
}

export function projectDirOf(workdir, id) {
  return join(projectBaseOf(workdir), safeId(id))
}

/** Sibling folder for deliverables: <...>/vibe-knowledge/output/<project>. */
export function outputBaseOf(workdir) {
  return join(dirname(projectBaseOf(workdir)), 'output')
}

/** Copy/refresh the bundled cine engine into one project. */
export function ensureEngine(projectDir, skillDir) {
  const src = join(skillDir, 'engine', 'cine')
  if (!existsSync(join(src, 'index.html'))) throw new Error(`引擎资源缺失：${src}`)
  const dst = join(projectDir, 'cine')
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
    ensureDir(projectDir)
    cpSync(src, dst, { recursive: true })
  }
  return { engineVersion: want, refreshed: have !== want }
}

function starterFilm({ id, title, template }) {
  return `// ${title}（项目 ${id}，母版 ${template}）
// 这是脚手架生成的占位片：每一拍只显示章节签和拍号，先保证流水线能跑通。
// 下一步按 references/01-templates.md 把镜头换成真正的分镜（配图、计数器、柱状对比、两难按钮……）。
// 引擎契约见 references/cine.md；组件 API 见 references/07-kit.md。
import { el } from "./cine/engine/util.js";
import { TH, bg, chapter, keyword } from "./cine/engine/know.js";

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
 * Create (or extend) one project folder.
 * @returns absolute paths and the steps still to do
 */
export function scaffold({ skillDir, workdir, id, title, template = 'A', style = '', force = false }) {
  const name = safeId(id)
  const baseDir = projectBaseOf(workdir)
  const projectDir = projectDirOf(baseDir, name)
  const outputDir = join(outputBaseOf(baseDir), name)
  const cineSrc = join(skillDir, 'engine', 'cine')
  if (!existsSync(join(cineSrc, 'index.html'))) throw new Error(`引擎资源缺失：${cineSrc}`)
  ensureEngine(projectDir, skillDir)

  for (const sub of ['', 'assets/img', 'assets/audio', 'assets/clips', 'build', 'build/audio', 'stills', 'qa']) {
    ensureDir(join(projectDir, sub))
  }

  const narrationPath = join(projectDir, 'narration.json')
  if (!existsSync(narrationPath) || force) {
    const tplPath = join(skillDir, 'templates', 'narration', `${template}.json`)
    if (!existsSync(tplPath)) throw new Error(`没有母版 ${template} 的旁白骨架（可选 A–F）`)
    writeFileSync(narrationPath, readFileSync(tplPath, 'utf8'), 'utf8')
  }

  const filmPath = join(projectDir, 'film.js')
  if (!existsSync(filmPath) || force) {
    writeFileSync(filmPath, starterFilm({ id: name, title, template }), 'utf8')
  }

  const factsPath = join(projectDir, 'facts.md')
  if (!existsSync(factsPath) || force) {
    const tpl = join(skillDir, 'templates', 'facts.md')
    writeFileSync(factsPath, existsSync(tpl) ? readFileSync(tpl, 'utf8') : `# 事实清单 · ${title}\n`, 'utf8')
  }
  const boardPath = join(projectDir, 'storyboard.md')
  if (!existsSync(boardPath) || force) {
    const tpl = join(skillDir, 'templates', 'storyboard.md')
    writeFileSync(boardPath, existsSync(tpl) ? readFileSync(tpl, 'utf8') : `# 分镜 · ${title}\n`, 'utf8')
  }

  writeJson(join(projectDir, 'lesson.json'), {
    id: name,
    title,
    template,
    style: style || '',
    series: 'vk',
    created_at: new Date().toISOString(),
    baseDir,
    projectDir,
    outputDir,
  })

  return {
    workdir: baseDir,
    baseDir,
    projectDir,
    outputDir,
    lessonDir: projectDir,
    cineDir: join(projectDir, 'cine'),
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

export function readNarration(projectDir) {
  const p = join(projectDir, 'narration.json')
  if (!existsSync(p)) throw new Error(`缺少 narration.json：${p}`)
  return readJson(p)
}

export function lessonPaths(workdir, name) {
  const baseDir = projectBaseOf(workdir)
  const id = safeId(name)
  const projectDir = projectDirOf(baseDir, id)
  const outputBase = outputBaseOf(baseDir)
  const outputDir = join(outputBase, id)
  return {
    workdir: baseDir,
    baseDir,
    projectDir,
    outputBase,
    outputDir,
    lessonDir: projectDir,
    id,
    narration: join(projectDir, 'narration.json'),
    film: join(projectDir, 'film.js'),
    timings: join(projectDir, 'build', 'timings.json'),
    voice: join(projectDir, 'build', 'voice.wav'),
    picture: join(projectDir, 'build', 'picture.mp4'),
    final: join(outputDir, `${id}.mp4`),
    stills: join(projectDir, 'stills'),
    build: join(projectDir, 'build'),
    publish: join(outputDir, 'publish'),
  }
}
