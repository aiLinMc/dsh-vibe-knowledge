// Delivery pack: pull one clean frame from the film (overlays off), compose
// 16:9 and 3:4 covers with the title over a dark gradient, and write a
// post.txt skeleton.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { run } from './util.js'
import { captureStills, launchBrowser, parseTimeSpec } from './render.js'
import { probeDuration, ensureDir } from './util.js'

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
}

/** Resolve a narration spec (B02 / B02.cue / B02@三千 / B02.end±x) with timings. */
function resolveAt(spec, total, timings) {
  if (spec === undefined || spec === null || spec === '') return Number((total * 0.35).toFixed(2))
  if (typeof spec === 'number') return spec
  const numeric = parseTimeSpec(spec, total)
  if (numeric !== null) return numeric
  if (!timings) throw new Error(`at="${spec}" 是旁白时间写法，但缺少 build/timings.json`)
  const m = /^(B\d+)(?:\.([a-z0-9_]+)|@([^+\-]+))?([+-]\d+(?:\.\d+)?)?$/.exec(String(spec).trim())
  if (!m) throw new Error(`at="${spec}" 不是合法时间点`)
  const b = timings.beats?.[m[1]]
  if (!b) throw new Error(`at="${spec}"：timings 里没有 ${m[1]}`)
  let v = b.start
  if (m[2] === 'end') v = b.end
  else if (m[2]) {
    if (b.cues?.[m[2]] === undefined) throw new Error(`at="${spec}"：${m[1]} 里没有 [[${m[2]}]]`)
    v = b.cues[m[2]]
  } else if (m[3]) {
    const i = String(b.text || '').indexOf(m[3])
    if (i < 0) throw new Error(`at="${spec}"：${m[1]} 的旁白里没有「${m[3]}」`)
    v = b.chars?.[i] ?? b.start
  }
  return v + (m[4] ? Number.parseFloat(m[4]) : 0)
}

function coverHtml({ image, title, episode, series, topics, kicker }) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    *{box-sizing:border-box;margin:0;padding:0}
    html,body{width:100%;height:100%;overflow:hidden;background:#05070d}
    .wrap{position:relative;width:100%;height:100%;overflow:hidden;font-family:"Microsoft YaHei","Noto Sans SC",sans-serif}
    .bg{position:absolute;inset:0;background:url("data:image/png;base64,${image}") center/cover no-repeat;transform:scale(1.04)}
    .shade{position:absolute;inset:0;background:
      linear-gradient(180deg,rgba(5,7,13,0.05) 0%,rgba(5,7,13,0.25) 45%,rgba(5,7,13,0.88) 100%),
      radial-gradient(ellipse at 50% 45%,rgba(0,0,0,0) 45%,rgba(0,0,0,0.45) 100%)}
    .text{position:absolute;left:6vmin;right:6vmin;bottom:6vmin;color:#f6f2ea}
    .kicker{font-size:2.2vmin;letter-spacing:0.6vmin;color:#f2c46d;margin-bottom:2vmin;font-weight:700}
    h1{font-size:8.2vmin;line-height:1.12;font-weight:900;letter-spacing:0.35vmin;text-shadow:0 1vmin 3vmin rgba(0,0,0,0.6)}
    .rule{width:16vmin;height:0.5vmin;background:#f2c46d;margin:3vmin 0 2.4vmin}
    .meta{font-size:2.5vmin;color:#cfc7b8;letter-spacing:0.2vmin}
    .topics{position:absolute;top:5vmin;right:6vmin;font-size:2.1vmin;color:rgba(246,242,234,0.72);text-align:right;line-height:1.5}
  </style></head><body><div class="wrap">
    <div class="bg"></div><div class="shade"></div>
    <div class="topics">${esc(topics || '')}</div>
    <div class="text">
      <div class="kicker">${esc(kicker || 'VIBE 知识大赏')}</div>
      <h1>${esc(title)}</h1>
      <div class="rule"></div>
      <div class="meta">${esc([series, episode ? `第 ${episode} 期` : ''].filter(Boolean).join(' · '))}</div>
    </div>
  </div></body></html>`
}

/**
 * Build the delivery pack for one project.
 * @param {{lessonDir:string, projectDir?:string, outputDir:string, video:string, lesson:string, title?:string, series?:string, topics?:string, at?:string|number, kicker?:string, ffmpeg:string, browser?:string, workdir:string}} o
 */
export async function publishLesson(o) {
  const { video, lessonDir, projectDir, outputDir, lesson, ffmpeg } = o
  if (!existsSync(video)) throw new Error(`找不到成片：${video}`)
  const timingsPath = join(lessonDir, 'build', 'timings.json')
  const timings = existsSync(timingsPath) ? JSON.parse(readFileSync(timingsPath, 'utf8')) : null
  const total = probeDuration(ffmpeg, video)
  const at = Number(Math.max(0, Math.min(total - 0.1, resolveAt(o.at, total, timings))).toFixed(2))
  const dir = ensureDir(join(outputDir, 'publish'))
  let frame = join(dir, 'cover-frame.png')

  // Prefer a clean engine frame (no subtitles/counters); fall back to the video.
  let frameSource = 'video'
  if (projectDir) {
    try {
      const still = await captureStills({ projectDir, lesson, times: [at], outDir: dir, noSub: true, browser: o.browser })
      if (still.files[0]?.file) {
        frame = still.files[0].file
        frameSource = 'engine'
      }
    } catch {
      /* fall back below */
    }
  }
  if (frameSource === 'video') {
    run(ffmpeg, ['-y', '-loglevel', 'error', '-ss', String(at), '-i', video, '-frames:v', '1', frame], { timeout: 120000 })
  }

  const image = readFileSync(frame).toString('base64')
  const title = String(o.title || '未命名').trim()
  const series = o.series || 'Vibe知识大赏'
  const topics = o.topics || '#Vibe知识大赏 #知识科普'
  const kicker = o.kicker || 'VIBE 知识大赏'
  const html = coverHtml({ image, title, episode: lesson, series, topics, kicker })

  const browser = await launchBrowser(o.browser)
  const cover16 = join(dir, 'cover-16x9.jpg')
  const cover34 = join(dir, 'cover-3x4.jpg')
  try {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
    await page.setContent(html, { waitUntil: 'load' })
    await page.evaluate(() => document.fonts.ready)
    writeFileSync(cover16, await page.screenshot({ type: 'jpeg', quality: 92 }))
    await page.setViewportSize({ width: 1080, height: 1440 })
    await page.setContent(html, { waitUntil: 'load' })
    writeFileSync(cover34, await page.screenshot({ type: 'jpeg', quality: 92 }))
    await page.close()
  } finally {
    await browser.close().catch(() => {})
  }

  const post = join(dir, 'post.txt')
  writeFileSync(
    post,
    [
      `标题：${title}｜Vibe知识大赏`,
      '',
      `话题：${topics}`,
      '',
      '简介：',
      `  ${title}。${series}，第 ${lesson} 期。`,
      '  （一句话钩子 + 三个信息点 + 一个回问，100 字以内）',
      '',
      '置顶评论：',
      '  片中的数字和引文都能在 facts.md 里追到出处；有不同说法欢迎指正。',
      '',
      `封面：${cover16}`,
      `竖版封面：${cover34}`,
      `封面对应成片时间：${at}s（${o.at ?? '默认'}，画面来源：${frameSource}）`,
      '',
    ].join('\n'),
    'utf8',
  )
  return { cover_16x9: cover16, cover_3x4: cover34, post, frame, frame_source: frameSource, at, duration: total }
}
