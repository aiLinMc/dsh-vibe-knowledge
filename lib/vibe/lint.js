// Static checks that catch the failures otherwise only visible after a full
// render: T("…") specs that do not exist in timings, reserved cue names,
// narration/timings drift, keyword over 8 characters, out-of-range hits.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'

const SPEC = /^(B\d+)(?:\.([a-z0-9_]+)|@([^+\-]+))?([+-]\d+(?:\.\d+)?)?$/

export function lintLesson({ lessonDir, paths }) {
  const errors = []
  const warnings = []
  const notes = []

  if (!existsSync(paths.narration)) throw new Error(`没有 narration.json：${paths.narration}`)
  if (!existsSync(paths.film)) throw new Error(`没有 film.js：${paths.film}`)
  const narration = JSON.parse(readFileSync(paths.narration, 'utf8'))
  let timings = null
  if (!existsSync(paths.timings)) {
    errors.push('缺少 build/timings.json：先跑 action="voice"')
  } else {
    timings = JSON.parse(readFileSync(paths.timings, 'utf8'))
  }

  // narration cues must match timings (catches "改了稿没重配")
  if (timings) {
    for (const b of narration.beats || []) {
      const raw = String(b.narration ?? b.text ?? '')
      for (const m of raw.matchAll(/\[\[([a-z0-9_]+)\]\]/g)) {
        const name = m[1]
        if (name === 'end') errors.push(`${b.id} 用了 [[end]]：end 是 T("${b.id}.end") 的保留字，请改名`)
        const beat = timings.beats?.[b.id]
        if (!beat) {
          errors.push(`narration 里有 ${b.id}，timings.json 里没有（重跑 voice）`)
          continue
        }
        if (beat.cues?.[name] === undefined) {
          errors.push(`narration 里 ${b.id} 的 [[${name}]] 不在 timings.json 的 cues 里（重跑 voice）`)
        }
      }
    }
    if (existsSync(paths.voice) && statSync(paths.timings).mtimeMs > statSync(paths.voice).mtimeMs + 1000) {
      warnings.push('timings.json 比 voice.wav 新，可能只改了时间轴没重配')
    }
    if (statSync(paths.narration).mtimeMs > statSync(paths.timings).mtimeMs + 1000) {
      warnings.push('narration.json 比 timings.json 新：改稿后需要重跑 voice')
    }
  }

  const film = readFileSync(paths.film, 'utf8')
  let specs = 0
  for (const m of film.matchAll(/T\(\s*(["'`])([^"'`]+)\1\s*\)/g)) {
    specs++
    const spec = m[2]
    const hit = SPEC.exec(spec)
    if (!hit) {
      errors.push(`T("${spec}") 写法不对（应为 B01 / B01.end / B01@三千 / B01.cue+0.4）`)
      continue
    }
    if (!timings) continue
    const beat = timings.beats?.[hit[1]]
    if (!beat) {
      errors.push(`T("${spec}")：timings 里没有 ${hit[1]}`)
      continue
    }
    if (hit[2] === 'end') continue
    if (hit[2]) {
      if (beat.cues?.[hit[2]] === undefined) errors.push(`T("${spec}")：${hit[1]} 里没有 [[${hit[2]}]]`)
      continue
    }
    if (hit[3] && !String(beat.text || '').includes(hit[3])) {
      errors.push(`T("${spec}")：${hit[1]} 的旁白里没有「${hit[3]}」`)
    }
  }
  if (!specs) notes.push('film.js 里没有 T("…") 时间引用（占位片？换成真正分镜后再跑一次）')

  for (const m of film.matchAll(/keyword\(\s*[^,]+,\s*(["'`])([^"'`]+)\1/g)) {
    const plain = m[2].replace(/<[^>]+>/g, '').trim()
    if (plain.length > 8) warnings.push(`keyword("${plain}") 有 ${plain.length} 个字，超过 8 字上限`)
  }

  if (timings) {
    const total = Number(timings.total || 0)
    const hitsBlock = /export\s+let\s+hits\s*=\s*\[([^\]]*)\]/.exec(film) || /hits\s*=\s*\[([^\]]*)\]/.exec(film)
    if (hitsBlock) {
      const nums = [...hitsBlock[1].matchAll(/-?\d+(?:\.\d+)?/g)].map((x) => Number(x[0]))
      for (const n of nums) if (n < 0 || n > total + 0.01) warnings.push(`hits 里的 ${n}s 超出片长 ${total.toFixed(2)}s`)
    }
    const secBlock = /sections\.push\(\s*\{([^}]*)\}/.exec(film)
    if (secBlock) {
      for (const m of secBlock[1].matchAll(/(?:^|[,{])\s*t\s*:\s*(-?\d+(?:\.\d+)?)/g)) {
        const n = Number(m[1])
        if (n < 0 || n > total + 0.01) warnings.push(`sections 里的 ${n}s 超出片长`)
      }
    }
  }
  if (/TH\./.test(film) && !/bg\(\s*ctx/.test(film)) warnings.push('film.js 用了 TH 主题但没有在每个镜头调 bg(ctx, TM)')
  notes.push(`检查了 ${specs} 个 T(…) 时间引用`)

  return { ok: errors.length === 0, errors, warnings, notes }
}
