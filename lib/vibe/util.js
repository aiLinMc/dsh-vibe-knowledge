// Shared helpers for the vibe-knowledge plugin: platform paths, process
// execution, ffmpeg/ffprobe and browser discovery, JSON and WAV helpers.
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'

export const isWin = process.platform === 'win32'

export function homeDir() {
  return process.env.USERPROFILE || process.env.HOME || homedir()
}

export function expandHome(p) {
  if (!p) return p
  if (p === '~') return homeDir()
  if (p.startsWith('~/') || p.startsWith('~\\')) return join(homeDir(), p.slice(2))
  return p
}

export function ensureDir(p) {
  mkdirSync(p, { recursive: true })
  return p
}

export function exists(p) {
  try {
    return existsSync(p) && statSync(p).isFile()
  } catch {
    return false
  }
}

export function readJson(p) {
  return JSON.parse(readFileSync(p, 'utf8'))
}

export function writeJson(p, value) {
  ensureDir(dirname(p))
  writeFileSync(p, JSON.stringify(value, null, 2) + '\n', 'utf8')
  return p
}

export function tail(text, n = 2000) {
  if (!text) return ''
  const s = String(text)
  return s.length > n ? '…' + s.slice(-n) : s
}

/** Run a command synchronously, returning captured output; throws on failure unless allowFail. */
export function run(cmd, args, { cwd, timeout = 180000, env, allowFail = false, input } = {}) {
  const r = spawnSync(cmd, args, {
    cwd,
    timeout,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    input,
    windowsHide: true,
    maxBuffer: 64 * 1024 * 1024,
  })
  if (r.error) throw new Error(`${cmd} 启动失败：${r.error.message}`)
  if (r.status !== 0 && !allowFail) {
    throw new Error(`${cmd} 退出码 ${r.status}\n${tail(r.stderr || r.stdout)}`)
  }
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '' }
}

/** Run a command asynchronously; returns { child, done } where done resolves on exit. */
export function spawnAsync(cmd, args, { cwd, env } = {}) {
  const child = spawn(cmd, args, {
    cwd,
    env: { ...process.env, ...env },
    windowsHide: true,
    stdio: ['pipe', 'ignore', 'pipe'],
  })
  let stderr = ''
  child.stderr.on('data', (d) => {
    stderr = tail(stderr + d.toString(), 8000)
  })
  const done = new Promise((res, rej) => {
    child.on('error', rej)
    child.on('close', (code) => (code === 0 ? res({ code, stderr }) : rej(new Error(`${cmd} 退出码 ${code}\n${stderr}`))))
  })
  return { child, done, stderr: () => stderr }
}

export function which(cmd) {
  const r = spawnSync(isWin ? 'where.exe' : 'which', [cmd], { encoding: 'utf8', windowsHide: true })
  if (r.status !== 0) return null
  return (
    r.stdout
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)[0] || null
  )
}

function scanForExe(root, depth = 3) {
  const found = []
  const walk = (dir, level) => {
    let entries
    try {
      entries = readdirSync(dir, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const p = join(dir, e.name)
      if (e.isFile() && /^ffmpeg(\.exe)?$/i.test(e.name)) found.push(p)
      else if (e.isDirectory() && level > 0) walk(p, level - 1)
    }
  }
  walk(root, depth)
  return found
}

let ffmpegCache = null
let ffprobeCache = null

/** Locate a working ffmpeg: config → FFMPEG env → PATH → common Windows installs. */
export function locateFfmpeg(configured) {
  if (configured && exists(configured)) return configured
  if (ffmpegCache) return ffmpegCache
  const candidates = []
  for (const e of ['FFMPEG', 'FFMPEG_PATH', 'FFMPEG_BIN']) if (process.env[e]) candidates.push(expandHome(process.env[e]))
  const fromPath = which('ffmpeg')
  if (fromPath) candidates.push(fromPath)
  for (const p of [
    'C:/ffmpeg/bin/ffmpeg.exe',
    'C:/Program Files/ffmpeg/bin/ffmpeg.exe',
    'C:/Program Files (x86)/ffmpeg/bin/ffmpeg.exe',
    join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Links/ffmpeg.exe'),
    'D:/ffmpeg/bin/ffmpeg.exe',
  ]) {
    candidates.push(p)
  }
  for (const root of ['D:/ffmpeg', 'C:/ffmpeg', join(homeDir(), 'ffmpeg'), join(homeDir(), 'scoop/shims')]) {
    if (existsSync(root)) candidates.push(...scanForExe(root, 3))
  }
  for (const c of candidates) {
    if (!c || !exists(c)) continue
    const t = spawnSync(c, ['-version'], { encoding: 'utf8', windowsHide: true })
    if (t.status === 0) {
      ffmpegCache = c
      return c
    }
  }
  throw new Error(
    '找不到可用的 ffmpeg。请安装 ffmpeg 并加入 PATH，或在插件配置里填 ffmpeg 的绝对路径（例如 D:/ffmpeg/bin/ffmpeg.exe），或设置 FFMPEG 环境变量。',
  )
}

export function locateFfprobe(ffmpeg) {
  if (ffprobeCache) return ffprobeCache
  const near = join(dirname(ffmpeg), isWin ? 'ffprobe.exe' : 'ffprobe')
  if (exists(near)) return (ffprobeCache = near)
  const p = which('ffprobe')
  if (p) return (ffprobeCache = p)
  throw new Error('找不到 ffprobe（通常和 ffmpeg 同目录）。')
}

export function probeDuration(ffmpeg, file) {
  const ffprobe = locateFfprobe(ffmpeg)
  const r = run(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file])
  const d = Number.parseFloat(r.stdout.trim())
  return Number.isFinite(d) ? d : 0
}

/** Read a RIFF/WAVE duration without ffprobe. */
export function wavDuration(file) {
  const buf = readFileSync(file)
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') return 0
  let off = 12
  let byteRate = 0
  let dataSize = 0
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4)
    const size = buf.readUInt32LE(off + 4)
    if (id === 'fmt ') byteRate = buf.readUInt32LE(off + 16)
    else if (id === 'data') {
      dataSize = size
      break
    }
    off += 8 + size + (size % 2)
  }
  return byteRate > 0 ? dataSize / byteRate : 0
}

export function fmtMB(n) {
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

/** Candidate browser executables on Windows, most preferred first. */
export function locateBrowser(configured) {
  const out = []
  if (configured) out.push(configured)
  for (const e of ['CINE_CHROME', 'PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH']) if (process.env[e]) out.push(process.env[e])
  out.push(
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  )
  const pw = join(process.env.LOCALAPPDATA || '', 'ms-playwright')
  if (existsSync(pw)) {
    for (const e of readdirSync(pw)) {
      for (const rel of ['chrome-win/chrome.exe', 'chrome-headless-shell-win64/chrome-headless-shell.exe']) {
        const p = join(pw, e, rel)
        if (exists(p)) out.push(p)
      }
    }
  }
  const found = out.find((p) => p && exists(p))
  return found ? { executablePath: found } : { channel: 'msedge' }
}

/** Resolve the plugin's own asset directory when no explicit assetRoot is configured. */
export function defaultAssetRoot(moduleUrl) {
  return resolve(dirname(new URL(moduleUrl).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..')
}

export function asAbsolute(p, base) {
  if (!p) return p
  const e = expandHome(p)
  return isAbsolute(e) ? resolve(e) : resolve(base || process.cwd(), e)
}

export function nowStamp() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}
