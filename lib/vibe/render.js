// Frame-accurate capture: serve the series over HTTP (ES modules need it),
// drive the cine page with headless Chromium/Edge, screenshot each frame into
// ffmpeg. Also captures contact-sheet stills at named narration moments.
import { createReadStream, existsSync, statSync, unlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { ensureDir, locateBrowser, run, spawnAsync } from './util.js'

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
}

export function startStaticServer(rootDir) {
  const root = normalize(rootDir)
  const server = createServer((req, res) => {
    try {
      const url = new URL(req.url, 'http://127.0.0.1')
      if (url.pathname === '/favicon.ico') {
        res.writeHead(204).end()
        return
      }
      let rel = decodeURIComponent(url.pathname.replace(/^\/+/, ''))
      if (rel === '') rel = 'cine/index.html'
      const file = normalize(join(root, rel))
      if (!file.startsWith(root.endsWith(sep) ? root : root + sep)) {
        res.writeHead(403).end('forbidden')
        return
      }
      if (!existsSync(file) || !statSync(file).isFile()) {
        res.writeHead(404).end('not found')
        return
      }
      res.writeHead(200, {
        'content-type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
        'cache-control': 'no-store',
      })
      createReadStream(file).pipe(res)
    } catch (err) {
      res.writeHead(500).end(String(err))
    }
  })
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      resolve({
        origin: `http://127.0.0.1:${port}`,
        close: () => new Promise((r) => server.close(() => r())),
      })
    })
  })
}

async function loadPlaywright() {
  try {
    return await import('playwright-core')
  } catch (err) {
    throw new Error(`缺少 playwright-core 依赖（插件安装不完整）：${err.message}`)
  }
}

const GPU_ARGS = ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=d3d11', '--disable-dev-shm-usage', '--hide-scrollbars', '--mute-audio']

/** Launch a headless browser with WebGL enabled; prefer a system Edge/Chrome. */
export async function launchBrowser(browserConfig) {
  const { chromium } = await loadPlaywright()
  const target = locateBrowser(browserConfig)
  const errors = []
  try {
    return await chromium.launch({ ...target, headless: true, args: GPU_ARGS })
  } catch (err) {
    errors.push(String(err && err.message))
  }
  for (const channel of ['msedge', 'chrome']) {
    try {
      return await chromium.launch({ channel, headless: true, args: GPU_ARGS })
    } catch (err) {
      errors.push(String(err && err.message))
    }
  }
  throw new Error(`启动无头浏览器失败（需要 Edge 或 Chrome）：\n${errors.join('\n')}`)
}

async function openFilmPage(browser, origin, lessonId) {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 })
  const pageErrors = []
  page.on('pageerror', (e) => pageErrors.push(String(e)))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !/Failed to load resource/.test(msg.text())) pageErrors.push(msg.text())
  })
  await page.goto(`${origin}/cine/index.html?lesson=${encodeURIComponent(lessonId)}&capture`, { waitUntil: 'load', timeout: 120000 })
  await page.waitForFunction('window.__film && window.__film.ready', null, { timeout: 180000 })
  if (pageErrors.length) {
    throw new Error(`film.js 加载失败：${pageErrors[0]}${pageErrors.length > 1 ? `（共 ${pageErrors.length} 条）` : ''}`)
  }
  return { page, pageErrors }
}

/** Resolve "12.5" / "1:23" / "END-1" / "B05.count" / 12.5 into absolute seconds. */
export function parseTimeSpec(spec, total) {
  if (typeof spec === 'number') return spec
  const str = String(spec ?? '').trim()
  if (!str) throw new Error('时间点为空')
  const end = /^END([+-]\d+(?:\.\d+)?)?$/i.exec(str)
  if (end) return Number(total || 0) + (end[1] ? Number.parseFloat(end[1]) : 0)
  const mmss = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(str)
  if (mmss) return Number(mmss[1]) * 60 + Number(mmss[2])
  if (/^-?\d+(\.\d+)?$/.test(str)) return Number(str)
  return null // narration spec: resolved in the page by film.at()
}

async function seekAndSettle(page, spec) {
  await page.evaluate(async (s) => {
    const film = window.__film
    const t = typeof s === 'number' ? s : film.at(s)
    film.seek(t)
    if (window.__vk && window.__vk.wait) await window.__vk.wait()
    return t
  }, spec)
}

async function seekAny(page, spec, total) {
  const numeric = parseTimeSpec(spec, total)
  await seekAndSettle(page, numeric === null ? String(spec) : numeric)
}

/**
 * Render a lesson's film.js to build/picture.mp4.
 * A page error means the picture is wrong: the output is removed and the call
 * throws instead of returning a "successful" broken film.
 * @param {{seriesDir:string,lesson:string,fps?:number,from?:number,to?:number,crf?:number,ffmpeg:string,browser?:string,out?:string,signal?:AbortSignal,onProgress?:(p:object)=>void}} o
 */
export async function renderLesson(o) {
  const fps = o.fps || 30
  const crf = o.crf ?? 21
  const server = await startStaticServer(o.seriesDir)
  let browser
  try {
    browser = await launchBrowser(o.browser)
    const { page, pageErrors } = await openFilmPage(browser, server.origin, o.lesson)
    const info = await page.evaluate(() => ({ from: window.__film.from, duration: window.__film.duration, fps: window.__film.fps }))
    const from = Number(o.from ?? info.from ?? 0)
    const to = Number(o.to ?? info.duration)
    if (!(to > from)) throw new Error(`渲染区间无效：${from} → ${to}`)
    const maxFrames = 9000
    const n0 = Math.round(from * fps)
    const n1 = Math.round(to * fps)
    if (n1 - n0 > maxFrames) throw new Error(`一次最多渲染 ${maxFrames} 帧（当前 ${n1 - n0}）；请分段渲染，或把 fps 调低。`)
    const out = o.out || join(o.seriesDir, 'lessons', o.lesson, 'build', 'picture.mp4')
    ensureDir(join(out, '..'))

    const enc = spawn(
      o.ffmpeg,
      ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(fps), '-i', '-',
        '-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
      { windowsHide: true, stdio: ['pipe', 'ignore', 'pipe'] },
    )
    let encErr = ''
    enc.stderr.on('data', (d) => {
      encErr = (encErr + d.toString()).slice(-4000)
    })
    const encDone = new Promise((res, rej) => enc.on('close', (code) => (code === 0 ? res() : rej(new Error(`ffmpeg 编码失败：\n${encErr}`)))))

    const started = Date.now()
    let frames = 0
    const cdp = await page.context().newCDPSession(page).catch(() => null)
    try {
      for (let i = n0; i < n1; i++) {
        if (o.signal?.aborted) throw new Error('渲染被取消')
        const t = i / fps
        await seekAndSettle(page, t)
        if (pageErrors.length) throw new Error(`第 ${frames} 帧页面报错：${pageErrors[0]}`)
        let jpeg
        if (cdp) {
          const { data } = await cdp.send('Page.captureScreenshot', {
            format: 'jpeg',
            quality: 92,
            optimizeForSpeed: true,
            fromSurface: true,
            captureBeyondViewport: false,
          })
          jpeg = Buffer.from(data, 'base64')
        } else {
          jpeg = await page.screenshot({ type: 'jpeg', quality: 92 })
        }
        if (!enc.stdin.write(jpeg)) await once(enc.stdin, 'drain')
        frames++
        if (o.onProgress && (frames % 60 === 0 || frames === n1 - n0)) {
          o.onProgress({ frames, total: n1 - n0, t, elapsed_s: Math.round((Date.now() - started) / 1000) })
        }
      }
      enc.stdin.end()
      await encDone
    } catch (err) {
      enc.stdin.destroy()
      await encDone.catch(() => {})
      try {
        unlinkSync(out)
      } catch {
        /* the file may not exist yet */
      }
      throw err
    }
    if (pageErrors.length) {
      try {
        unlinkSync(out)
      } catch {
        /* ignore */
      }
      throw new Error(`渲染期间页面报错，已删除 ${out}：${pageErrors[0]}`)
    }
    return { out, frames, fps, from, to, seconds: Math.round((Date.now() - started) / 1000), pageErrors: [] }
  } finally {
    if (browser) await browser.close().catch(() => {})
    await server.close()
  }
}

/**
 * Capture stills at named narration moments (e.g. "B03", "B05.count", "12.5",
 * "1:23", "END-1"). `noSub` hides subtitles and footnote overlays.
 */
export async function captureStills(o) {
  const server = await startStaticServer(o.seriesDir)
  let browser
  try {
    browser = await launchBrowser(o.browser)
    const { page, pageErrors } = await openFilmPage(browser, server.origin, o.lesson)
    if (o.noSub) {
      await page.evaluate(() => window.__film.overlays?.({ subs: false, foots: false, chrome: false }))
    }
    const dir = ensureDir(o.outDir)
    const files = []
    const total = await page.evaluate(() => window.__film.duration)
    for (let i = 0; i < o.times.length; i++) {
      const spec = o.times[i]
      await seekAny(page, spec, total)
      const file = join(dir, `still-${String(i + 1).padStart(2, '0')}.png`)
      writeFileSync(file, await page.screenshot({ type: 'png' }))
      files.push({ spec, file })
    }
    let sheet = null
    if (files.length > 0 && o.ffmpeg) {
      sheet = join(dir, 'sheet.jpg')
      tileImages(o.ffmpeg, files.map((f) => f.file), sheet, o.cols || 3, o.scale || 960)
    }
    return { files, sheet, pageErrors: pageErrors.slice(0, 5) }
  } finally {
    if (browser) await browser.close().catch(() => {})
    await server.close()
  }
}

/** Tile images into a grid contact sheet (up to `cols` per row) with ffmpeg. */
export function tileImages(ffmpeg, files, out, cols = 3, scale = 640) {
  const cellW = scale
  const cellH = Math.round((scale * 9) / 16 / 2) * 2
  const args = ['-y', '-loglevel', 'error']
  for (const f of files) args.push('-i', f)
  const filters = files.map((_, i) => `[${i}:v]scale=${cellW}:${cellH},setsar=1[s${i}]`)
  const layout = files
    .map((_, i) => `${(i % cols) * cellW}_${Math.floor(i / cols) * cellH}`)
    .join('|')
  if (files.length === 1) {
    filters.push(`[s0]copy[out]`)
  } else {
    filters.push(`[${files.map((_, i) => `s${i}`).join('][')}]xstack=inputs=${files.length}:layout=${layout}:fill=black[out]`)
  }
  args.push('-filter_complex', filters.join(';'), '-map', '[out]', '-q:v', '3', out)
  run(ffmpeg, args, { timeout: 120000 })
  return out
}
