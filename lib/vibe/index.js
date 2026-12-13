// Action dispatcher shared by the `vibe_film` tool.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { recommendStyles } from './catalog.js'
import { lessonPaths, readNarration, scaffold, ensureEngine } from './scaffold.js'
import { ReservedCueError, synthesizeNarration } from './voice.js'
import { captureStills, parseTimeSpec, renderLesson } from './render.js'
import { mixLesson, qaVideo } from './post.js'
import { lintLesson } from './lint.js'
import { publishLesson } from './publish.js'
import { voiceOptions } from './voices.js'
import { asAbsolute, locateFfmpeg, probeDuration } from './util.js'

function requireLesson(args) {
  if (!args.lesson) throw new Error('这个动作需要 lesson（项目名），例如 lesson="01"')
  return String(args.lesson)
}

function normalizeTimes(times) {
  if (times === undefined || times === null || times === '') return ['0']
  const arr = Array.isArray(times) ? times : String(times).split(/[,，\s]+/).filter(Boolean)
  return arr.length ? arr : ['0']
}

/** Resolve a user-supplied video path: project → output → build → workdir → cwd. */
function resolveVideo(value, paths, workdir) {
  const raw = String(value)
  const candidates = [
    resolve(paths.projectDir, raw),
    resolve(paths.outputDir, raw),
    resolve(paths.build, raw),
    resolve(workdir, raw),
    resolve(raw),
  ]
  const found = candidates.find((p) => existsSync(p))
  if (found) return found
  throw new Error(`找不到成片「${value}」；试过：\n${candidates.join('\n')}`)
}

function freshness(paths, out) {
  const mtime = (p) => (existsSync(p) ? statSync(p).mtimeMs : 0)
  const warnings = []
  if (mtime(paths.narration) > mtime(paths.timings) && mtime(paths.timings) > 0) warnings.push('narration.json 比 timings.json 新：需要重跑 voice')
  if (mtime(paths.film) > mtime(paths.picture) && mtime(paths.picture) > 0) warnings.push('film.js 比 picture.mp4 新：画面需要重渲')
  if (mtime(paths.timings) > mtime(paths.voice) && mtime(paths.voice) > 0) warnings.push('timings.json 比 voice.wav 新：配音可能不是这一版')
  if (mtime(paths.picture) > mtime(paths.final) && mtime(paths.final) > 0) warnings.push('picture.mp4 比成片新：需要重新 mix')
  out.stale = warnings
  return warnings
}

/**
 * @param {string} action styles|scaffold|voice|render|stills|mix|qa|lint|publish|status
 * @param {object} args tool arguments
 * @param {{skillDir:string,workdir:string,config:object,signal?:AbortSignal,log:(s:string)=>void}} ctx
 */
export async function runAction(action, args, ctx) {
  const { skillDir, config, signal, log } = ctx
  const workdir = asAbsolute(args.workdir || ctx.workdir)
  const needsFfmpeg = !['styles', 'scaffold', 'status', 'lint'].includes(action)
  const ffmpeg = needsFfmpeg ? locateFfmpeg(config.ffmpeg) : config.ffmpeg

  switch (action) {
    case 'styles': {
      const topic = String(args.query || '').trim()
      if (!topic) throw new Error('styles 需要 query（你的选题），例如 query="为什么假账总被数字 1 出卖"')
      const picks = recommendStyles(skillDir, topic, Number(args.top || 3))
      return {
        ok: true,
        action,
        topic,
        picks,
        voices: voiceOptions(),
        hint: '用 ask_user_question 让用户选风格，推荐项排第一并标「（推荐）」，附上 still 图片路径、搭配母版和 suggested_voice。配音四选一（xiaoxiao / yunjian / yunxi / yunyang），不指定会按风格自动选。',
      }
    }

    case 'scaffold': {
      const id = String(args.lesson || args.id || '').trim()
      if (!id) throw new Error('scaffold 需要 lesson（项目名），例如 lesson="01"')
      const title = String(args.title || '').trim()
      if (!title) throw new Error('scaffold 需要 title（片名）')
      const template = String(args.template || 'A').toUpperCase()
      if (!/^[A-F]$/.test(template)) throw new Error('template 只能是 A–F 之一')
      const info = scaffold({ skillDir, workdir, id, title, template, style: String(args.style || ''), force: !!args.force })
      return { ok: true, action, ...info }
    }

    case 'voice': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      if (!existsSync(paths.narration)) throw new Error(`没有 narration.json：${paths.narration}`)
      const narration = readNarration(paths.lessonDir)
      try {
        const res = await synthesizeNarration({
          lessonDir: paths.lessonDir,
          narration,
          args: {
            engine: args.engine,
            voice: args.voice,
            rate: args.rate,
            target_seconds: args.target_seconds,
            cps: args.cps,
            style: args.style,
          },
          config,
          ffmpeg,
          log,
        })
        return {
          ok: true,
          action,
          engine: res.engine,
          voice: res.voice,
          voice_label: res.voice_label,
          voice_reason: res.voice_reason,
          voice_scores: res.voice_scores,
          rate: res.rate,
          timings: paths.timings,
          voice_wav: existsSync(paths.voice) ? paths.voice : null,
          total_seconds: res.timings?.total,
          beats: res.timings ? Object.keys(res.timings.beats).length : 0,
          attempts: res.attempts,
          target_seconds: res.target_seconds ?? null,
          actual_seconds: res.actual_seconds ?? null,
          deviation_percent: res.deviation_percent ?? null,
          ...(res.warning ? { warning: res.warning } : {}),
        }
      } catch (err) {
        if (err instanceof ReservedCueError) throw err
        throw err
      }
    }

    case 'render': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      if (!existsSync(paths.timings)) throw new Error('还没有 build/timings.json，请先跑 action=voice')
      ensureEngine(paths.projectDir, skillDir)
      const fps = Number(args.fps || config.fps || 30)
      const partial = args.from !== undefined || args.to !== undefined
      const out = partial
        ? join(paths.build, `picture_seg_${String(args.from ?? 0).replace(/[^\d.]/g, '')}-${String(args.to ?? 'end').replace(/[^\d.]/g, '') || 'end'}.mp4`)
        : paths.picture
      const res = await renderLesson({
        projectDir: paths.projectDir,
        lesson,
        fps,
        from: args.from === undefined ? undefined : Number(args.from),
        to: args.to === undefined ? undefined : Number(args.to),
        crf: Number(args.crf ?? 21),
        ffmpeg,
        browser: config.browser,
        out,
        signal,
        onProgress: (p) => log(p.warning ? p.warning : `帧 ${p.frames}/${p.total} · ${p.t?.toFixed?.(1)}s · ${p.elapsed_s}s`),
      })
      return {
        ok: true,
        action,
        ...res,
        partial,
        ...(partial ? { note: `这是分段渲染，输出 ${out}；整片仍是 build/picture.mp4` } : {}),
        size_mb: Number((statSync(res.out).size / 1024 / 1024).toFixed(1)),
      }
    }

    case 'stills': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      ensureEngine(paths.projectDir, skillDir)
      const res = await captureStills({
        projectDir: paths.projectDir,
        lesson,
        times: normalizeTimes(args.times),
        outDir: paths.stills,
        ffmpeg,
        browser: config.browser,
        cols: Number(args.cols || 3),
        scale: Number(args.scale || 960),
        noSub: !!args.no_sub,
      })
      return { ok: true, action, ...res }
    }

    case 'mix': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      const res = mixLesson({ ffmpeg, lessonPaths: paths, skillDir, log })
      return { ok: true, action, ...res, size_mb: Number((res.size / 1024 / 1024).toFixed(1)) }
    }

    case 'qa': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      const video = args.video ? resolveVideo(args.video, paths, workdir) : paths.final
      const res = qaVideo({ ffmpeg, video, outDir: join(paths.projectDir, 'qa'), log })
      return { ok: true, action, ...res }
    }

    case 'lint': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      const res = lintLesson({ lessonDir: paths.lessonDir, paths })
      return { action, lesson, ...res }
    }

    case 'publish': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      ensureEngine(paths.projectDir, skillDir)
      const video = args.video ? resolveVideo(args.video, paths, workdir) : existsSync(paths.final) ? paths.final : paths.picture
      const meta = existsSync(join(paths.projectDir, 'lesson.json')) ? JSON.parse(readFileSync(join(paths.projectDir, 'lesson.json'), 'utf8')) : {}
      const res = await publishLesson({
        lessonDir: paths.lessonDir,
        projectDir: paths.projectDir,
        outputDir: paths.outputDir,
        video,
        lesson,
        title: args.title || meta.title,
        series: args.series || meta.series,
        topics: args.topics,
        at: args.at,
        kicker: args.kicker,
        ffmpeg,
        browser: config.browser,
        workdir,
      })
      return { ok: true, action, ...res }
    }

    case 'status': {
      const lesson = requireLesson(args)
      const paths = lessonPaths(workdir, lesson)
      const out = { workdir, projectDir: paths.projectDir, outputDir: paths.outputDir, lesson, files: {} }
      for (const [k, p] of Object.entries({ narration: paths.narration, film: paths.film, timings: paths.timings, voice: paths.voice, picture: paths.picture, final: paths.final, publish: paths.publish })) {
        out.files[k] = { path: p, exists: existsSync(p) }
      }
      if (existsSync(paths.picture)) {
        try {
          out.picture_seconds = probeDuration(locateFfmpeg(config.ffmpeg), paths.picture)
        } catch (err) {
          out.ffmpeg_warning = String(err && err.message)
        }
      }
      if (existsSync(paths.final)) {
        try {
          out.final_seconds = probeDuration(locateFfmpeg(config.ffmpeg), paths.final)
        } catch {
          /* ffmpeg missing; the file existence above is enough to report */
        }
      }
      if (existsSync(paths.timings)) {
        try {
          const t = JSON.parse(readFileSync(paths.timings, 'utf8'))
          out.beats = Object.keys(t.beats || {}).length
          out.total_seconds = t.total
          out.voice_engine = t.voice?.engine
          out.voice_name = t.voice?.voice
        } catch {
          out.timings_error = 'timings.json 不是合法 JSON'
        }
      }
      out.stale = freshness(paths, out)
      const metaPath = join(paths.projectDir, 'lesson.json')
      if (existsSync(metaPath)) {
        try {
          const m = JSON.parse(readFileSync(metaPath, 'utf8'))
          out.style = m.style || null
          out.template = m.template || null
          out.voice_choice = m.voice || null
        } catch {
          /* ignore a broken lesson.json */
        }
      }
      return { ok: true, action, ...out }
    }

    default:
      throw new Error(
        `未知动作「${action}」，可用：styles、scaffold、voice、render、stills、mix、qa、lint、publish、status`,
      )
  }
}
