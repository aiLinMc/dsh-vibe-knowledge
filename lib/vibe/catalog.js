// Style catalog: load the 44 verified styles and port the upstream
// recommendation scoring (keyword hits weigh more for longer, more specific
// terms, tone words add one, the user's own styles add one).
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expandHome } from './util.js'
import { suggestedVoiceForStyle } from './voices.js'

const FILL = [
  'starfield', 'variety', 'caption-news', 'chalk', 'darkgold', 'swiss', 'titles', 'investigation',
  'journal', 'collage', 'paper', 'isometric', 'neon', 'minimal', 'metro', 'darkmath', 'memphis',
  'blueprint', 'riso', 'ransom', 'desktop', 'isotype', 'keynote', 'editorial', 'rpg', 'silent',
  'aurora', 'vapor', 'constructivist', 'cards', 'gufeng', 'pixel', 'woodcut', 'qinghua', 'dunhuang',
  'scroll', 'copper', 'farm', 'tvnews', 'clay', 'poster', 'deco', 'lighttable', 'sketch',
]

export function loadCatalog(skillDir) {
  const path = join(skillDir, 'styles', 'catalog.json')
  if (!existsSync(path)) throw new Error(`缺少风格目录：${path}`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function ownStyles(mineDir) {
  const out = []
  if (!mineDir || !existsSync(mineDir)) return out
  for (const name of readdirSync(mineDir)) {
    const f = join(mineDir, name, 'style.json')
    if (!existsSync(f)) continue
    try {
      const s = JSON.parse(readFileSync(f, 'utf8'))
      out.push({ ...s, key: name, still: join(mineDir, name, 'still.jpg'), mine: true })
    } catch {
      /* ignore a broken personal style */
    }
  }
  return out
}

/**
 * @param {string} skillDir absolute skill directory (contains styles/catalog.json)
 * @param {string} topic the user's subject
 * @param {number} top how many styles to return
 * @param {string} mineDir optional directory of user-authored styles
 */
export function recommendStyles(skillDir, topic, top = 3, mineDir = expandHome('~/vibe-knowledge-styles')) {
  const cat = loadCatalog(skillDir)
  const styles = cat.styles.map((s) => ({
    ...s,
    still: join(skillDir, 'styles', s.key, 'still.jpg'),
    mine: false,
  }))
  styles.push(...ownStyles(mineDir))
  const topicLc = String(topic || '').toLowerCase()

  const scored = styles.map((s) => {
    const hits = (s.keywords || []).filter((k) => k.length >= 2 && topicLc.includes(String(k).toLowerCase()))
    const tone = (s.tone || []).filter((k) => topic.includes(k))
    const score = hits.reduce((a, k) => a + 2 + k.length, 0) + tone.length + (s.mine ? 1 : 0)
    return { score, s, hits: [...hits, ...tone] }
  })
  scored.sort((a, b) => b.score - a.score || (a.s.no ?? 99) - (b.s.no ?? 99))

  const picks = []
  const perFam = new Map()
  for (const row of scored) {
    if (picks.length >= top) break
    if (row.score <= 0) continue
    const fam = row.s.fam || row.s.cat
    if ((perFam.get(fam) || 0) >= 2) continue
    picks.push(row)
    perFam.set(fam, (perFam.get(fam) || 0) + 1)
  }
  for (const key of FILL) {
    if (picks.length >= top) break
    const s = styles.find((x) => x.key === key)
    if (!s) continue
    const fam = s.fam
    if (picks.some((p) => (p.s.fam || p.s.cat) === fam)) continue
    if (picks.some((p) => p.s.key === key)) continue
    picks.push({ score: 0, s, hits: [] })
  }

  return picks.slice(0, top).map((row, i) => {
    const s = row.s
    const tpl = (s.templates || ['A'])[0]
    const why = row.hits.length
      ? `选题里有「${row.hits.slice(0, 4).join('、')}」，正对「${s.fit}」`
      : `选题没有明显指向，这套适合「${s.fit}」，作为差异化备选`
    return {
      rank: i + 1,
      key: s.key,
      name: s.name,
      en: s.en || '',
      family: s.fam || '',
      tier: s.tier || '基础',
      mine: !!s.mine,
      score: row.score,
      one: s.one,
      fit: s.fit,
      why,
      template: tpl,
      template_name: cat.templates?.[tpl] || '',
      sample: s.sample || '',
      still: s.still,
      style_md: join(skillDir, 'styles', s.key, 'STYLE.md'),
      suggested_voice: suggestedVoiceForStyle(s.key),
    }
  })
}
