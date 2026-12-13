// dsh-vibe-knowledge — registers the `vibe-knowledge` skill (the ported
// Vibe知识大赏 workflow: 44 styles, 6 narration templates, references) and the
// `vibe_film` tool that runs the pipeline: scaffold → voice/timings → lint →
// render → stills → mix (mandatory BGM) → QA → publish.
import { readFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import z from '@deepseek-ai/schemastery'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { BUNDLED_SKILL_RANK } from '@deepseek-ai/dsh-skill'
import { parse } from 'yaml'
import { runAction } from './vibe/index.js'
import { asAbsolute } from './vibe/util.js'

export const name = 'vibe-knowledge'

export const inject = ['skills', 'tools']

export const Config = z.object({
  assetRoot: z.string().default(''),
  workdir: z.string().default(''),
  ffmpeg: z.string().default(''),
  browser: z.string().default(''),
  voice: z.string().default('Microsoft Huihui Desktop'),
  edgeVoice: z.string().default('auto'),
  edgeRate: z.number().default(8),
  sapiRate: z.number().default(4),
  cps: z.number().default(5.6),
  fps: z.number().default(30),
})

const FRONTMATTER = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u

function parseSkill(raw, path) {
  const m = FRONTMATTER.exec(raw)
  if (!m) throw new Error(`vibe-knowledge: ${path} 缺少 YAML frontmatter`)
  const meta = parse(m[1])
  const description = typeof meta === 'object' && meta !== null ? meta.description : undefined
  if (typeof description !== 'string' || description.length === 0) throw new Error(`vibe-knowledge: ${path} 缺少 description`)
  return { description, content: raw.slice(m[0].length).trim() }
}

function assetRootOf(config) {
  const fallback = fileURLToPath(new URL('../assets/vibe-knowledge/', import.meta.url))
  const root = config.assetRoot ? config.assetRoot : fallback
  if (!isAbsolute(root)) throw new Error('vibe-knowledge: assetRoot 必须是绝对路径')
  return root
}

export function apply(ctx, config = {}) {
  const cfg = {
    assetRoot: config.assetRoot ?? '',
    workdir: config.workdir ?? '',
    ffmpeg: config.ffmpeg ?? '',
    browser: config.browser ?? '',
    voice: config.voice ?? 'Microsoft Huihui Desktop',
    edgeVoice: config.edgeVoice ?? 'auto',
    edgeRate: config.edgeRate ?? 8,
    sapiRate: config.sapiRate ?? 4,
    cps: config.cps ?? 5.6,
    fps: config.fps ?? 30,
  }
  const skillDir = assetRootOf(cfg)
  const skillPath = join(skillDir, 'SKILL.md')
  const { description } = parseSkill(readFileSync(skillPath, 'utf8'), skillPath)
  const baseWorkdir = (workspace) => {
    if (cfg.workdir) return asAbsolute(cfg.workdir)
    if (!workspace) throw new Error('无法确定当前工作区；请显式传 workdir（项目父目录）')
    return join(String(workspace), 'vibe-knowledge', 'project')
  }

  const candidate = {
    name: 'vibe-knowledge',
    description,
    invocation: { modelInvocable: true, userInvocable: true },
    provider: 'vibe-knowledge',
    source: 'bundled',
    rank: BUNDLED_SKILL_RANK,
    resourceBase: { kind: 'directory', path: skillDir },
    locator: skillPath,
  }

  const provider = {
    name: 'vibe-knowledge',
    list: () => Promise.resolve([candidate]),
    async get(sel, options = {}) {
      const { rank: _rank, locator, ...summary } = sel
      const raw = await readFile(locator, { encoding: 'utf8', signal: options.signal })
      return { ...summary, content: parseSkill(raw, locator).content }
    },
  }
  ctx.skills.registerProvider(() => provider)

  const tool = defineTool({
    name: 'vibe_film',
    description:
      'Vibe知识大赏 知识短片流水线。项目文件默认落在「当前工作区/vibe-knowledge/project/<项目名>」，成片与发布信息落在「当前工作区/vibe-knowledge/output/<项目名>」。action=styles 按选题推荐风格（并列出四种可用音色）；scaffold 建一期（可带 style）；voice 配音与 timings（edge 四选一：xiaoxiao/yunjian/yunxi/yunyang，不填按风格自动选；可给 target_seconds 控时长）；lint 静态检查；render 逐帧渲染（页面报错即失败并删片）；stills 接触表；mix 混入强制 BGM；qa 响度/冻结帧；publish 出封面与发布文案；status 看进度。每次只做一个动作，返回 JSON。',
    parameters: {
      action: {
        type: 'string',
        required: true,
        description: '要执行的步骤',
        enum: ['styles', 'scaffold', 'voice', 'render', 'stills', 'mix', 'qa', 'lint', 'publish', 'status'],
      },
      lesson: { type: 'string', description: '项目名（也是期号），例如 "01" 或 "地铁图为什么不按真实距离画"（scaffold/voice/render/stills/mix/qa/lint/publish/status 必填）' },
      title: { type: 'string', description: '片名（scaffold 必填；publish 可覆盖）' },
      template: { type: 'string', description: '脚本母版 A–F，默认 A', enum: ['A', 'B', 'C', 'D', 'E', 'F'] },
      query: { type: 'string', description: '选题（styles 必填），例如 "为什么假账总被数字 1 出卖"' },
      top: { type: 'number', description: 'styles 返回几套，默认 3' },
      times: {
        type: 'array',
        description: 'stills 的时间点：数字、秒数字符串、"1:23"、"END-1"、"B05.count" 都行',
        items: { oneOf: [{ type: 'number' }, { type: 'string' }] },
      },
      from: { type: 'number', description: 'render 起始秒（默认 film.from）' },
      to: { type: 'number', description: 'render 结束秒（默认片长）' },
      fps: { type: 'number', description: 'render 帧率，默认 30' },
      crf: { type: 'number', description: 'render 画质（x264 CRF，越小越清晰、文件越大），默认 21' },
      engine: { type: 'string', description: 'voice 的配音引擎：auto（Edge，四种音色）/ sapi（离线兜底）/ none', enum: ['auto', 'edge', 'sapi', 'none'] },
      voice: { type: 'string', description: '音色，四选一：xiaoxiao（晓晓·温暖女声）/ yunjian（云健·浑厚男声）/ yunxi（云希·年轻男声）/ yunyang（云扬·新闻男声）；不填按风格自动选' },
      style: { type: 'string', description: '风格 key（如 gufeng / starfield / caption-news），用于自动选音色；scaffold 时记进 lesson.json' },
      rate: { type: 'number', description: '语速：edge 是百分比（8 = +8%）；sapi 是 -10..10 整数' },
      target_seconds: { type: 'number', description: '目标总时长（秒）；配音会迭代语速逼近并回报偏差' },
      cps: { type: 'number', description: '无配音估算字/秒，默认 5.6' },
      no_sub: { type: 'boolean', description: 'stills 时隐藏字幕和脚注（做封面用）' },
      cols: { type: 'number', description: 'stills 接触表列数，默认 3' },
      scale: { type: 'number', description: 'stills 单格宽度，默认 960' },
      at: { oneOf: [{ type: 'number' }, { type: 'string' }], description: 'publish 取帧时间点（数字/秒数字符串/1:23/END-6）' },
      series: { type: 'string', description: 'publish 系列名，默认 Vibe知识大赏' },
      topics: { type: 'string', description: 'publish 话题（# 开头，空格分隔）' },
      kicker: { type: 'string', description: 'publish 封面左上角小字，默认 VIBE 知识大赏' },
      workdir: { type: 'string', description: '项目父目录（默认 <当前工作区>/vibe-knowledge/project；一般不用传）' },
      force: { type: 'boolean', description: 'scaffold 时覆盖已有 film.js / narration.json / facts.md' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    timeoutMs: 1800000,
    async execute(args, exec) {
      const logLines = []
      const workspace = exec.agent?.session?.header?.cwd
      const baseDir = args.workdir ? asAbsolute(args.workdir, workspace) : baseWorkdir(workspace)
      const res = await runAction(args.action, { ...args, workdir: baseDir }, {
        skillDir,
        workdir: baseDir,
        workspace,
        config: cfg,
        signal: exec.signal,
        log: (s) => logLines.push(String(s)),
      })
      const payload = { ...res }
      if (logLines.length) payload.log = logLines
      return JSON.stringify(payload, null, 2)
    },
  })
  ctx.tools.register(tool)
}
