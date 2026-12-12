// Narration timing: turn narration.json into build/timings.json (the engine's
// only source of truth for "when is a character spoken") plus build/voice.wav.
//
// Engines:
//   edge  Microsoft Edge neural voices (four-voice policy, see voices.js);
//         word boundaries give exact per-word offsets → per-character times.
//   sapi  Offline Windows SAPI voices. Every clause (split on Chinese
//         punctuation) is synthesized to its own WAV, so clause starts are
//         exact and characters inside a clause are interpolated.
//   none  No audio; timings estimated from character count (subtitle-only film).
//
// `narration.voice` is honored: { engine, voice, rate, target_seconds }. A
// lexicon maps written forms to spoken forms while subtitles keep the script.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ensureDir, run, wavDuration, writeJson } from './util.js'
import { selectVoice, VoiceNotAllowedError, voiceOptions } from './voices.js'

export { VoiceNotAllowedError, voiceOptions }

const PUNCT = '。！？；，、：'
const CLAUSE_GAP = 0.12
const LEAD = 0.35
const GAP = 0.25
const TAIL = 0.4
const ENGINES = new Set(['edge', 'sapi', 'none', 'auto'])

export class ReservedCueError extends Error {}

export function stripCues(raw) {
  let text = ''
  const cues = []
  let last = 0
  for (const m of String(raw).matchAll(/\[\[([a-z0-9_]+)\]\]/g)) {
    text += raw.slice(last, m.index)
    cues.push({ name: m[1], index: text.length })
    last = m.index + m[0].length
  }
  text += raw.slice(last)
  return { text: text.trim(), cues }
}

function cleanBeats(narration) {
  const out = []
  for (const b of narration.beats || []) {
    const id = String(b.id || '').trim()
    const raw = String(b.narration ?? b.text ?? '').trim()
    if (!id || !raw) continue
    const { text, cues } = stripCues(raw)
    if (!text) continue
    out.push({ id, text, cues })
  }
  return out
}

export function splitClauses(text) {
  const out = []
  let start = 0
  for (let i = 0; i < text.length; i++) {
    if (!PUNCT.includes(text[i])) continue
    const piece = text.slice(start, i + 1)
    if (piece.trim()) out.push({ text: piece, offset: start })
    start = i + 1
    while (start < text.length && /\s/.test(text[start])) start++
  }
  if (start < text.length) {
    const piece = text.slice(start)
    if (piece.trim()) out.push({ text: piece, offset: start })
  }
  return out
}

/**
 * Replace written forms with spoken forms, keeping a map from every spoken
 * character back to its original index so subtitles/cues still use the script.
 * @returns {{spoken:string, map:number[]}}
 */
export function applyLexicon(text, lexicon = {}) {
  const keys = Object.keys(lexicon || {})
    .filter((k) => k && typeof lexicon[k] === 'string' && lexicon[k].length > 0)
    .sort((a, b) => b.length - a.length)
  if (!keys.length) return { spoken: text, map: Array.from({ length: text.length }, (_, i) => i) }
  let spoken = ''
  const map = []
  let i = 0
  while (i < text.length) {
    const hit = keys.find((k) => text.startsWith(k, i))
    if (hit) {
      const value = String(lexicon[hit])
      for (let j = 0; j < value.length; j++) {
        map.push(i + Math.min(hit.length - 1, Math.floor((j * hit.length) / value.length)))
        spoken += value[j]
      }
      i += hit.length
      continue
    }
    map.push(i)
    spoken += text[i]
    i++
  }
  return { spoken, map }
}

function fillAndMonotonic(chars, dur) {
  const known = []
  for (let i = 0; i < chars.length; i++) if (chars[i] !== null && Number.isFinite(chars[i])) known.push(i)
  if (!known.length) return chars.map((_, i) => (i / Math.max(1, chars.length)) * dur)
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] !== null) continue
    const before = known.filter((k) => k < i).pop()
    const after = known.find((k) => k > i)
    if (before === undefined) chars[i] = Math.max(0, chars[after] - 0.06 * (after - i))
    else if (after === undefined) chars[i] = Math.min(dur, chars[before] + 0.06 * (i - before))
    else chars[i] = chars[before] + ((chars[after] - chars[before]) * (i - before)) / (after - before)
  }
  for (let i = 1; i < chars.length; i++) if (chars[i] < chars[i - 1]) chars[i] = chars[i - 1]
  return chars
}

/** Map spoken-character times back onto the original script characters. */
function mapCharsToOriginal(spokenChars, map, origLen) {
  const chars = new Array(origLen).fill(null)
  for (let j = 0; j < map.length && j < spokenChars.length; j++) {
    const o = map[j]
    if (o >= 0 && o < origLen && chars[o] === null) chars[o] = spokenChars[j]
  }
  return chars
}

/** Word-boundary metadata → per-character times (relative to the beat audio). */
function charTimesFromWords(text, words, dur) {
  const chars = new Array(text.length).fill(null)
  let pos = 0
  for (const w of words) {
    const wt = String(w.text || '').replace(/\s+/g, ' ').trim()
    if (!wt) continue
    let idx = text.indexOf(wt, pos)
    if (idx < 0) idx = text.indexOf(wt)
    if (idx < 0) idx = Math.min(pos, text.length - 1)
    const n = Math.max(1, wt.length)
    for (let j = 0; j < n && idx + j < text.length; j++) {
      if (chars[idx + j] === null) chars[idx + j] = (w.offset || 0) + (j / n) * (w.duration || 0)
    }
    pos = idx + n
  }
  return fillAndMonotonic(chars, dur).map((t) => Math.max(0, Math.min(dur, t)))
}

/** Build timings for one synthesis attempt. */
function assembleTimings(beats, voiced, voiceLabel) {
  const out = {}
  const order = []
  let cursor = 0
  beats.forEach((b, i) => {
    const v = voiced[b.id]
    if (!v) return
    const start = Number((cursor + (i === 0 ? LEAD : GAP)).toFixed(3))
    const dur = Number(v.dur.toFixed(3))
    const chars = v.origChars.map((t) => Number((start + Math.max(0, Math.min(dur, t))).toFixed(3)))
    const cues = {}
    for (const c of b.cues) cues[c.name] = chars[Math.min(c.index, chars.length - 1)] ?? start
    out[b.id] = { file: v.file, text: b.text, start, end: Number((start + dur).toFixed(3)), duration: dur, chars, cues }
    order.push(b.id)
    cursor = start + dur
  })
  return { timings: { voice: voiceLabel, beats: out, total: Number((cursor + TAIL).toFixed(3)) }, order }
}

function powershellPath() {
  return join(process.env.SystemRoot || 'C:/Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
}

export function estimateTimings(narration, { cps = 5.6, lead = LEAD, gap = GAP } = {}) {
  const beats = {}
  let cursor = 0
  const list = cleanBeats(narration)
  list.forEach((b, i) => {
    const dur = Math.max(1.2, b.text.length / cps)
    const start = Number((cursor + (i === 0 ? lead : gap)).toFixed(3))
    const end = Number((start + dur).toFixed(3))
    const chars = Array.from({ length: b.text.length }, (_, j) => Number((start + (j / Math.max(1, b.text.length)) * dur).toFixed(3)))
    const cues = {}
    for (const c of b.cues) cues[c.name] = chars[Math.min(c.index, chars.length - 1)] ?? start
    beats[b.id] = { file: null, text: b.text, start, end, duration: Number(dur.toFixed(3)), chars, cues }
    cursor = end
  })
  const ids = Object.keys(beats)
  return { voice: { engine: 'none', cps }, beats, total: ids.length ? beats[ids[ids.length - 1]].end + TAIL : 0 }
}

// ── SAPI ────────────────────────────────────────────────────────────────────

function sapiAttempt({ beats, lessonDir, voiceName, rate, ffmpeg, lexicon }) {
  const build = ensureDir(join(lessonDir, 'build'))
  const audioDir = ensureDir(join(build, 'audio'))
  const clauseDir = ensureDir(join(build, 'audio', 'clauses'))
  const manifest = join(build, 'tts-manifest.tsv')
  const lines = []
  const plan = []
  for (const b of beats) {
    const { spoken, map } = applyLexicon(b.text, lexicon)
    const clauses = splitClauses(spoken)
    if (!clauses.length) continue
    const items = clauses.map((c, i) => {
      const key = `${b.id}__${i}`
      const wav = join(clauseDir, `${key}.wav`)
      lines.push(`${key}\t${wav}\t${c.text.replace(/[\t\r\n]+/g, ' ')}`)
      return { ...c, key, wav, dur: 0 }
    })
    plan.push({ beat: b, spoken, map, items })
  }
  writeFileSync(manifest, lines.join('\n') + '\n', 'utf8')
  run(
    powershellPath(),
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(import.meta.dirname, 'sapi.ps1'), '-Manifest', manifest, '-Voice', voiceName, '-Rate', String(rate)],
    { timeout: 600000 },
  )

  const voiced = {}
  for (const { beat, spoken, map, items } of plan) {
    const starts = []
    let offset = 0
    for (const it of items) {
      it.dur = wavDuration(it.wav)
      if (!(it.dur > 0)) throw new Error(`配音文件无效：${it.wav}`)
      starts.push(offset)
      offset += it.dur + CLAUSE_GAP
    }
    const beatDur = offset - CLAUSE_GAP
    const spokenChars = new Array(spoken.length).fill(null)
    items.forEach((it, ci) => {
      const n = Math.max(1, it.text.length)
      for (let j = 0; j < it.text.length; j++) {
        if (it.offset + j < spokenChars.length) spokenChars[it.offset + j] = starts[ci] + (j / n) * it.dur
      }
    })
    const filled = fillAndMonotonic(spokenChars, beatDur)
    const origChars = fillAndMonotonic(mapCharsToOriginal(filled, map, beat.text.length), beatDur)
    const inputs = []
    const filters = []
    items.forEach((it, i) => {
      inputs.push('-i', it.wav)
      const ms = Math.round(starts[i] * 1000)
      filters.push(`[${i}:a]adelay=${ms}|${ms}[c${i}]`)
    })
    const mix = items.map((_, i) => `[c${i}]`).join('') + `amix=inputs=${items.length}:duration=longest:normalize=0[out]`
    run(ffmpeg, ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', [...filters, mix].join(';'), '-map', '[out]', '-c:a', 'pcm_s16le', join(audioDir, `${beat.id}.wav`)], {
      timeout: 300000,
    })
    voiced[beat.id] = { file: `audio/${beat.id}.wav`, dur: beatDur, origChars }
  }
  return voiced
}

// ── Edge (@andresaya/edge-tts) ─────────────────────────────────────────────

async function loadEdge() {
  try {
    return await import('@andresaya/edge-tts')
  } catch (err) {
    throw new Error(`edge 引擎需要 @andresaya/edge-tts 依赖（插件安装不完整？）：${err.message}`)
  }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function edgeGenerate(tts, text, voiceName, rateStr, log) {
  let last
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      return await tts.generate(text, voiceName, { rate: rateStr })
    } catch (err) {
      last = err
      const msg = String(err && err.message)
      if (!/429|timeout|timed out|Stream closed|ECONN|socket/i.test(msg)) throw err
      const wait = 2000 + attempt * 2000
      log(`edge 返回 ${msg.slice(0, 60)}，${(wait / 1000).toFixed(0)}s 后重试（${attempt}/3）…`)
      await sleep(wait)
    }
  }
  throw last
}

async function edgeAttempt({ beats, lessonDir, voiceName, rate, ffmpeg, lexicon, log }) {
  const { EdgeTTS } = await loadEdge()
  const tts = new EdgeTTS()
  const build = ensureDir(join(lessonDir, 'build'))
  const audioDir = ensureDir(join(build, 'audio'))
  const mp3Dir = ensureDir(join(build, 'audio', 'edge'))
  const rateStr = `${rate >= 0 ? '+' : ''}${rate}%`
  const voiced = {}
  for (const b of beats) {
    const { spoken, map } = applyLexicon(b.text, lexicon)
    log(`edge 合成 ${b.id}（${voiceName}，${rateStr}）…`)
    const res = await edgeGenerate(tts, spoken, voiceName, rateStr, log)
    if (!res?.audio || !res.audio.length) throw new Error(`edge 合成 ${b.id} 没有音频`)
    const words = (res.wordBoundaries || []).map((w) => ({
      text: w.text || '',
      offset: (w.offset || 0) / 1e7,
      duration: (w.duration || 0) / 1e7,
    }))
    const mp3 = join(mp3Dir, `${b.id}.mp3`)
    writeFileSync(mp3, res.audio)
    const wav = join(audioDir, `${b.id}.wav`)
    run(ffmpeg, ['-y', '-loglevel', 'error', '-i', mp3, '-ar', '44100', '-ac', '1', '-c:a', 'pcm_s16le', wav], { timeout: 120000 })
    const dur = wavDuration(wav)
    if (!(dur > 0)) throw new Error(`edge 音频无效：${wav}`)
    const spokenChars = charTimesFromWords(spoken, words, dur)
    const origChars = fillAndMonotonic(mapCharsToOriginal(spokenChars, map, b.text.length), dur)
    voiced[b.id] = { file: `audio/${b.id}.wav`, dur, origChars }
    await sleep(250)
  }
  return voiced
}

// ── public API ──────────────────────────────────────────────────────────────

function parseRate(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value === 'number') return value
  const n = Number.parseFloat(String(value).replace(/%/g, '').replace('+', '').replace('＋', ''))
  return Number.isFinite(n) ? n : fallback
}

export function resolveVoiceConfig(narration, args, config) {
  const v = (narration && narration.voice) || {}
  const vEngine = String(v.engine || '').toLowerCase().trim()
  let engine = args.engine ?? v.engine ?? config.engine ?? 'auto'
  engine = String(engine).toLowerCase().trim()
  if (engine === 'mimo') {
    throw new Error('narration.voice.engine 是 mimo：MiMo 配音不在本插件里，请改成 "edge"（神经音色、免 key）或 "sapi"（离线）。')
  }
  if (!ENGINES.has(engine)) throw new Error(`未知配音引擎「${engine}」，可用：auto / edge / sapi / none`)
  // narration.voice.voice/rate only describe the engine they were written for;
  // forcing a different engine with args must not reuse them.
  const voiceFor = (target) => (vEngine === target && v.voice ? v.voice : undefined)
  const rateFor = (target) => (vEngine === target && v.rate !== undefined ? parseRate(v.rate, undefined) : undefined)
  const explicitEdgeRate = args.rate ?? rateFor('edge')
  const explicitSapiRate = args.rate ?? rateFor('sapi')
  return {
    engine,
    // null means "auto-pick one of the four voices from the film content"
    edgeVoice: args.voice ?? voiceFor('edge') ?? voiceFor('auto') ?? (config.edgeVoice && config.edgeVoice !== 'auto' ? config.edgeVoice : null),
    sapiVoice: args.voice ?? voiceFor('sapi') ?? config.voice ?? 'Microsoft Huihui Desktop',
    edgeRate: explicitEdgeRate ?? parseRate(config.edgeRate, 8),
    sapiRate: explicitSapiRate !== undefined ? Math.round(explicitSapiRate) : Math.round(parseRate(config.sapiRate, 4)),
    targetSeconds: args.target_seconds ?? v.target_seconds ?? config.target_seconds ?? null,
    cps: args.cps ?? config.cps ?? 5.6,
  }
}

function speechSeconds(timings, order) {
  return timings.total - TAIL - LEAD - GAP * Math.max(0, order.length - 1)
}

function lessonMeta(lessonDir) {
  try {
    return JSON.parse(readFileSync(join(lessonDir, 'lesson.json'), 'utf8'))
  } catch {
    return {}
  }
}

/** Synthesize narration with the configured engine, honoring target duration. */
export async function synthesizeNarration({ lessonDir, narration, args = {}, config = {}, ffmpeg, log = () => {} }) {
  const beats = cleanBeats(narration)
  if (!beats.length) throw new Error('narration.json 里没有任何有内容的 beats')
  for (const b of beats) {
    if (b.cues.some((c) => c.name === 'end')) {
      throw new ReservedCueError(
        `旁白 ${b.id} 里用了 [[end]]：end 是 T("${b.id}.end") 的保留字，会被当成拍尾而不是 cue。请改一个 cue 名（例如 [[ending]]）。`,
      )
    }
  }
  const lexicon = narration.lexicon || {}
  const cfg = resolveVoiceConfig(narration, args, config)
  const target = cfg.targetSeconds ? Number(cfg.targetSeconds) : null
  if (target !== null && !(target > 2)) throw new Error(`target_seconds 太小：${target}`)
  const overhead = LEAD + TAIL + GAP * Math.max(0, beats.length - 1)
  const speechTarget = target ? Math.max(2, target - overhead) : null
  // auto = Edge only; SAPI is an explicit offline fallback and is not part of
  // the four-voice policy.
  const engineOrder = cfg.engine === 'auto' ? ['edge'] : [cfg.engine]
  const failures = []
  const meta = lessonMeta(lessonDir)
  let picked = null
  if (cfg.engine === 'auto' || cfg.engine === 'edge') {
    picked = selectVoice({
      explicit: cfg.edgeVoice,
      style: args.style || meta.style,
      template: meta.template,
      title: meta.title,
      text: beats.map((b) => b.text).join('\n'),
    })
    cfg.edgeVoice = picked.voice.id
  }
  const remember = (payload) => {
    if (picked) {
      meta.voice = {
        id: picked.voice.id,
        short: picked.voice.short,
        label: picked.voice.label,
        reason: picked.reason,
        scores: picked.scores,
      }
      writeJson(join(lessonDir, 'lesson.json'), meta)
    }
    return payload
  }

  for (const engine of engineOrder) {
    if (engine === 'none') {
      const timings = estimateTimings(narration, { cps: cfg.cps })
      writeJson(join(lessonDir, 'build', 'timings.json'), timings)
      return { ok: true, engine: 'none', timings, voiceWav: null, attempts: 0, warning: '未生成配音：画面将有字幕和 BGM，但没有旁白声音。' }
    }
    if (engine === 'edge') {
      let rate = cfg.edgeRate
      let last = null
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const voiced = await edgeAttempt({ beats, lessonDir, voiceName: cfg.edgeVoice, rate, ffmpeg, lexicon, log })
          const { timings, order } = assembleTimings(beats, voiced, { engine: 'edge', voice: cfg.edgeVoice, rate: `${rate >= 0 ? '+' : ''}${rate}%` })
          last = { timings, order, rate, attempt }
          const deviation = target ? (timings.total - target) / target : 0
          if (!speechTarget || Math.abs(deviation) <= 0.04 || attempt === 3) {
            writeJson(join(lessonDir, 'build', 'timings.json'), timings)
            buildVoiceTrack({ ffmpeg, lessonDir, timings, order })
            return remember({
              ok: true,
              engine: 'edge',
              voice: cfg.edgeVoice,
              voice_label: picked?.voice.label,
              voice_reason: picked?.reason,
              voice_scores: picked?.scores,
              rate: `${rate >= 0 ? '+' : ''}${rate}%`,
              timings,
              attempts: attempt,
              target_seconds: target,
              actual_seconds: timings.total,
              deviation_percent: target ? Number((deviation * 100).toFixed(1)) : null,
            })
          }
          const factor = (1 + rate / 100) * (speechSeconds(timings, order) / speechTarget)
          const next = Math.max(-40, Math.min(80, Math.round((factor - 1) * 100)))
          log(`目标 ${target}s，上次 ${timings.total}s → 语速调整到 ${next >= 0 ? '+' : ''}${next}%，重配…`)
          rate = next
        } catch (err) {
          failures.push(`edge: ${err.message}`)
          break
        }
      }
      if (last) {
        writeJson(join(lessonDir, 'build', 'timings.json'), last.timings)
        buildVoiceTrack({ ffmpeg, lessonDir, timings: last.timings, order: last.order })
        return remember({
          ok: true,
          engine: 'edge',
          voice: cfg.edgeVoice,
          voice_label: picked?.voice.label,
          voice_reason: picked?.reason,
          voice_scores: picked?.scores,
          rate: `${last.rate >= 0 ? '+' : ''}${last.rate}%`,
          timings: last.timings,
          attempts: last.attempt,
          target_seconds: target,
          actual_seconds: last.timings.total,
          deviation_percent: target ? Number((((last.timings.total - target) / target) * 100).toFixed(1)) : null,
          warning: '语速二次调整失败，返回上一次结果',
        })
      }
      continue
    }
    if (engine === 'sapi') {
      let rate = cfg.sapiRate
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          const voiced = sapiAttempt({ beats, lessonDir, voiceName: cfg.sapiVoice, rate, ffmpeg, lexicon })
          const { timings, order } = assembleTimings(beats, voiced, { engine: 'sapi', voice: cfg.sapiVoice, rate })
          const deviation = target ? (timings.total - target) / target : 0
          if (!speechTarget || Math.abs(deviation) <= 0.04 || attempt === 3) {
            writeJson(join(lessonDir, 'build', 'timings.json'), timings)
            buildVoiceTrack({ ffmpeg, lessonDir, timings, order })
            return remember({
              ok: true,
              engine: 'sapi',
              voice: cfg.sapiVoice,
              voice_label: `SAPI · ${cfg.sapiVoice}`,
              voice_reason: 'SAPI 离线兜底（不受四种 Edge 音色限制）',
              rate,
              timings,
              attempts: attempt,
              target_seconds: target,
              actual_seconds: timings.total,
              deviation_percent: target ? Number((deviation * 100).toFixed(1)) : null,
              ...(failures.length ? { warning: `edge 不可用，已退到 SAPI：${failures[0]}` } : {}),
            })
          }
          const chars = beats.reduce((a, b) => a + b.text.length, 0)
          const measuredCps = chars / Math.max(0.1, speechSeconds(timings, order))
          const targetCps = chars / speechTarget
          let next = Math.round(rate + (targetCps - measuredCps) / 0.45)
          next = Math.max(-10, Math.min(10, next === rate ? rate + (deviation > 0 ? 1 : -1) : next))
          log(`目标 ${target}s，上次 ${timings.total}s → SAPI 语速调整到 ${next}，重配…`)
          rate = next
        } catch (err) {
          failures.push(`sapi: ${err.message}`)
          break
        }
      }
      continue
    }
  }
  throw new Error(
    `配音失败：${failures.join('；') || '没有可用的配音引擎'}${
      cfg.engine === 'auto' ? '。离线时可显式用 engine:"sapi"（SAPI 音色不受四种限制）' : ''
    }`,
  )
}

/** Place every beat WAV at its absolute start and mix them into build/voice.wav. */
export function buildVoiceTrack({ ffmpeg, lessonDir, timings, order }) {
  const build = join(lessonDir, 'build')
  const beats = timings.beats
  const ids = order || Object.keys(beats)
  const inputs = []
  const filters = []
  ids.forEach((id, i) => {
    inputs.push('-i', join(build, beats[id].file))
    const ms = Math.round(beats[id].start * 1000)
    filters.push(`[${i}:a]adelay=${ms}|${ms}[a${i}]`)
  })
  const mix = ids.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${ids.length}:duration=longest:normalize=0[out]`
  run(ffmpeg, ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', [...filters, mix].join(';'), '-map', '[out]', '-t', String(timings.total), '-c:a', 'pcm_s16le', join(build, 'voice.wav')], {
    timeout: 300000,
  })
  return join(build, 'voice.wav')
}
