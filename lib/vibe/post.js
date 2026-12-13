// Delivery steps after the picture exists: duck the mandatory default BGM under
// the narration and mux the final MP4; then run the QC checks the skill demands
// (loudness, frozen frames, contact sheet, stream facts).
import { existsSync, statSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { ensureDir, probeDuration, run, tail, wavDuration } from './util.js'

function parseLoudness(stderr) {
  const loud = { integrated: null, truePeak: null, lra: null }
  // ebur128 prints a running frame log and then a Summary block; take the last value.
  const all = (re) => [...stderr.matchAll(re)]
  const i = all(/I:\s*(-?[\d.]+)\s*LUFS/g)
  if (i.length) loud.integrated = Number(i[i.length - 1][1])
  const p = all(/Peak:\s*(-?[\d.]+)\s*dBFS/g)
  if (p.length) loud.truePeak = Number(p[p.length - 1][1])
  const l = all(/LRA:\s*(-?[\d.]+)\s*LU/g)
  if (l.length) loud.lra = Number(l[l.length - 1][1])
  return loud
}

/** Decode a short window to mono s16le PCM at 8 kHz. */
function decodePcm(ffmpeg, file, start, seconds) {
  const r = spawnSync(
    ffmpeg,
    ['-v', 'error', '-ss', String(start), '-t', String(seconds), '-i', file, '-vn', '-ac', '1', '-ar', '8000', '-f', 's16le', '-'],
    { windowsHide: true, maxBuffer: 64 * 1024 * 1024 },
  )
  if (r.status !== 0) return null
  return r.stdout
}

function envelope(buf, block = 80) {
  if (!buf || buf.length < 4) return null
  const n = Math.floor(buf.length / 2)
  const blocks = Math.max(1, Math.floor(n / block))
  const env = new Float64Array(blocks)
  for (let b = 0; b < blocks; b++) {
    let sum = 0
    for (let i = 0; i < block; i++) sum += Math.abs(buf.readInt16LE((b * block + i) * 2))
    env[b] = sum / block
  }
  return env
}

function correlationAt(a, b, lag) {
  let sa = 0
  let sb = 0
  let ab = 0
  const n = Math.min(a.length, b.length - Math.max(0, lag))
  for (let i = 0; i < n; i++) {
    const x = a[i]
    const y = b[i + Math.max(0, lag)]
    sa += x * x
    sb += y * y
    ab += x * y
  }
  if (!sa || !sb) return 0
  return ab / Math.sqrt(sa * sb)
}

/** Max normalized envelope correlation between the final mix and the BGM. */
function bgmCorrelation(ffmpeg, finalVideo, bgmFile, start, seconds) {
  const a = envelope(decodePcm(ffmpeg, finalVideo, start, seconds))
  const b = envelope(decodePcm(ffmpeg, bgmFile, start, seconds))
  if (!a || !b || a.length < 10 || b.length < 10) return null
  let best = 0
  for (let lag = 0; lag <= 60; lag++) best = Math.max(best, correlationAt(a, b, lag))
  return Number(best.toFixed(3))
}

/**
 * Mix picture.mp4 + build/voice.wav + the mandatory vibe-bgm.m4a into the final MP4.
 * BGM is force-included at ~-10 dB under the voice (the skill's hard rule).
 * Loudness is normalized in two passes so the delivered file really lands at
 * -16 LUFS instead of drifting with single-pass loudnorm.
 */
export function mixLesson({ ffmpeg, lessonPaths, skillDir, log = () => {} }) {
  const { picture, voice, final, build, timings } = lessonPaths
  if (!existsSync(picture)) throw new Error(`还没有 picture.mp4，请先 render：${picture}`)
  const bgm = join(skillDir, 'assets', 'music', 'vibe-bgm.m4a')
  if (!existsSync(bgm)) throw new Error(`缺少默认 BGM：${bgm}`)
  const dur = probeDuration(ffmpeg, picture)
  if (!(dur > 0)) throw new Error('读不到画面时长')
  ensureDir(build)
  const hasVoice = existsSync(voice)
  const fadeOut = Math.max(0, dur - 1.8)
  const warnings = []
  if (hasVoice) {
    const voiceDur = wavDuration(voice)
    if (voiceDur > dur + 0.05) {
      throw new Error(`人声有 ${voiceDur.toFixed(1)} 秒，画面只有 ${dur.toFixed(1)} 秒：重配后必须重渲 picture，否则人声会被截断。`)
    }
    if (existsSync(timings) && statSync(timings).mtimeMs > statSync(voice).mtimeMs) {
      warnings.push('timings.json 比 voice.wav 新：可能改了稿却没重配，建议先跑 voice。')
    }
  }

  // Inputs: picture [0], voice [1] (when present), bgm [1 or 2]
  const inputs = ['-i', picture]
  if (hasVoice) inputs.push('-i', voice)
  inputs.push('-stream_loop', '-1', '-i', bgm)
  const bgmIndex = hasVoice ? 2 : 1
  const bgmChain = `[${bgmIndex}:a]atrim=0:${dur.toFixed(3)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.4,afade=t=out:st=${fadeOut.toFixed(3)}:d=1.8,volume=-13dB[bgm]`
  const premix = hasVoice
    ? [
        bgmChain,
        `[bgm][1:a]sidechaincompress=threshold=0.035:ratio=8:attack=20:release=420[duck]`,
        `[1:a][duck]amix=inputs=2:duration=first:normalize=0,apad=whole_dur=${dur.toFixed(3)}[premix]`,
      ].join(';')
    : `${bgmChain};[bgm]apad=whole_dur=${dur.toFixed(3)}[premix]`

  log(`混音 ${hasVoice ? '（人声 + 强制 BGM）' : '（无配音，仅 BGM + 字幕）'}…`)
  const premixPath = join(build, 'premix.wav')
  run(ffmpeg, ['-y', '-loglevel', 'error', ...inputs, '-filter_complex', premix, '-map', '[premix]', '-t', dur.toFixed(3), '-c:a', 'pcm_s16le', premixPath], { timeout: 600000 })

  // Measure the premixed track, then normalize to -16 LUFS / -1.5 dBTP in one linear pass.
  const target = hasVoice ? -16 : -20
  const measure = run(
    ffmpeg,
    ['-hide_banner', '-nostats', '-i', premixPath, '-af', `loudnorm=I=${target}:TP=-1.5:LRA=11:print_format=json`, '-f', 'null', '-'],
    { allowFail: true, timeout: 300000 },
  )
  let norm = `loudnorm=I=${target}:TP=-1.5:LRA=11`
  const jsonText = /\{[\s\S]*"input_i"[\s\S]*?\}/.exec(measure.stderr)?.[0]
  if (jsonText) {
    try {
      const m = JSON.parse(jsonText)
      norm = `loudnorm=I=${target}:TP=-1.5:LRA=11:measured_I=${m.input_i}:measured_TP=${m.input_tp}:measured_LRA=${m.input_lra}:measured_thresh=${m.input_thresh}:offset=${m.target_offset}:linear=true`
    } catch {
      /* keep single-pass */
    }
  }
  ensureDir(dirname(final))
  run(
    ffmpeg,
    ['-y', '-loglevel', 'error', '-i', picture, '-i', premixPath, '-filter_complex', `[1:a]${norm}[a]`, '-map', '0:v', '-map', '[a]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-t', dur.toFixed(3), '-movflags', '+faststart', final],
    { timeout: 600000 },
  )
  log('检查 BGM 是否真的混进去了…')
  const corrStart = Math.max(0, Math.min(dur * 0.35, 30))
  const corrSeconds = Math.min(20, Math.max(5, dur - corrStart))
  const bgmCorr = bgmCorrelation(ffmpeg, final, bgm, corrStart, corrSeconds)
  if (bgmCorr !== null && bgmCorr < 0.12) warnings.push(`BGM 相关性 ${bgmCorr} < 0.12：默认 BGM 可能没混进去`)

  return { out: final, duration: dur, hasVoice, bgm, size: statSync(final).size, bgm_correlation: bgmCorr, warnings }
}

/** QC: stream facts, loudness, frozen-frame detection and a contact sheet. */
export function qaVideo({ ffmpeg, video, outDir, log = () => {} }) {
  if (!existsSync(video)) throw new Error(`找不到成片：${video}`)
  ensureDir(outDir)
  const ffprobe = ffmpeg.replace(/ffmpeg(\.exe)?$/i, (m) => (m.toLowerCase().endsWith('.exe') ? 'ffprobe.exe' : 'ffprobe'))
  const probe = run(ffprobe, ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate,duration:format=duration,size', '-of', 'json', video])
  const meta = JSON.parse(probe.stdout)
  const v = (meta.streams || []).find((s) => s.codec_type === 'video')
  const [num, den] = String(v?.r_frame_rate || '0/1').split('/').map(Number)
  const fps = den ? num / den : 0

  log('响度检测…')
  const loudRun = run(ffmpeg, ['-nostats', '-i', video, '-vn', '-af', 'ebur128=peak=true', '-f', 'null', '-'], { allowFail: true, timeout: 300000 })
  const loudness = parseLoudness(loudRun.stderr)

  log('冻结帧检测…')
  // 纯代码 + 慢推拉的片子像素变化很小，n=0.002 更贴近「真的完全没动」。
  const freezeRun = run(ffmpeg, ['-nostats', '-i', video, '-vf', 'freezedetect=n=0.002:d=3', '-an', '-f', 'null', '-'], { allowFail: true, timeout: 300000 })
  const freezes = [...freezeRun.stderr.matchAll(/freeze_start:\s*([\d.]+)/g)].map((m) => Number(m[1]))
  const frozenSpans = [...freezeRun.stderr.matchAll(/freeze_start:\s*([\d.]+)[\s\S]*?freeze_end:\s*([\d.]+)/g)].map((m) => ({
    start: Number(m[1]),
    end: Number(m[2]),
    seconds: Number((Number(m[2]) - Number(m[1])).toFixed(2)),
  }))

  log('接触表…')
  const sheet = join(outDir, 'sheet.jpg')
  const dur = Number(meta.format?.duration || 0)
  const step = Math.max(1, dur / 12)
  run(ffmpeg, ['-y', '-loglevel', 'error', '-i', video, '-vf', `fps=1/${step.toFixed(3)},scale=640:-2,tile=4x3`, '-frames:v', '1', '-q:v', '3', sheet], { allowFail: true, timeout: 300000 })

  const warnings = []
  if (!(loudness.integrated >= -17 && loudness.integrated <= -15)) warnings.push(`整体响度 ${loudness.integrated} LUFS 不在 −16±1；检查混音`)
  if (loudness.truePeak !== null && loudness.truePeak > -0.5) warnings.push(`真峰值 ${loudness.truePeak} dBFS 偏高，AAC 后可能削波`)
  if (frozenSpans.some((s) => s.seconds > 3)) warnings.push('有画面静止超过 3 秒')
  const borderline = frozenSpans.filter((s) => s.seconds > 2.5 && s.seconds <= 3)
  if (borderline.length) warnings.push(`临界静止：${borderline.map((s) => `${s.start}s/${s.seconds}s`).join('、')}（2.5–3 秒）`)

  return {
    video,
    size_mb: Number(((meta.format?.size || statSync(video).size) / 1024 / 1024).toFixed(1)),
    width: v?.width,
    height: v?.height,
    fps: Number(fps.toFixed(2)),
    duration_s: Number(dur.toFixed(2)),
    loudness,
    frozen_spans: frozenSpans,
    freeze_starts: freezes,
    sheet,
    sheet_frames: 12,
    warnings,
  }
}
