// Voice policy: narration uses exactly four Edge neural voices. When no voice
// is pinned, pick the one that matches the film's style, template and subject.
export const VOICES = [
  {
    id: 'zh-CN-XiaoxiaoNeural',
    short: 'xiaoxiao',
    cn: '晓晓',
    label: '晓晓 · 温暖女声',
    desc: '亲切、生活、故事、治愈',
  },
  {
    id: 'zh-CN-YunjianNeural',
    short: 'yunjian',
    cn: '云健',
    label: '云健 · 浑厚男声',
    desc: '纪录片、历史、强叙事',
  },
  {
    id: 'zh-CN-YunxiNeural',
    short: 'yunxi',
    cn: '云希',
    label: '云希 · 年轻男声',
    desc: '活泼、口语、科技感',
  },
  {
    id: 'zh-CN-YunyangNeural',
    short: 'yunyang',
    cn: '云扬',
    label: '云扬 · 新闻男声',
    desc: '专业、权威、财经/新闻',
  },
]

const BY_SHORT = new Map(VOICES.map((v) => [v.short, v]))
const BY_ID = new Map(VOICES.map((v) => [v.id.toLowerCase(), v]))

/** Accept full id, short name, or Chinese name; everything else is rejected. */
export function resolveVoice(input) {
  const key = String(input || '').trim()
  if (!key) return null
  const lower = key.toLowerCase()
  if (BY_SHORT.has(lower)) return BY_SHORT.get(lower)
  if (BY_ID.has(lower)) return BY_ID.get(lower)
  const cn = VOICES.find((v) => v.cn === key || v.label.startsWith(key))
  return cn || null
}

export class VoiceNotAllowedError extends Error {
  constructor(input) {
    super(
      `配音只能用这四种：${VOICES.map((v) => `${v.short}（${v.label}）`).join('、')}。收到「${input}」。不填 voice 会按风格自动选。`,
    )
  }
}

// 44 个风格 → 音色：历史/宏大叙事给云健，新闻/财经/调查给云扬，
// 生活/治愈/手作给晓晓，科技/脑洞/游戏给云希。
const STYLE_VOICE = {
  gufeng: 'yunjian',
  paper: 'yunjian',
  dunhuang: 'yunjian',
  qinghua: 'yunjian',
  woodcut: 'yunjian',
  scroll: 'yunjian',
  copper: 'yunjian',
  poster: 'yunjian',
  titles: 'yunjian',
  silent: 'yunjian',
  constructivist: 'yunjian',
  darkgold: 'yunjian',
  minimal: 'yunyang',
  keynote: 'yunyang',
  deco: 'yunyang',
  'caption-news': 'yunyang',
  investigation: 'yunyang',
  desktop: 'yunyang',
  lighttable: 'yunyang',
  tvnews: 'yunyang',
  blueprint: 'yunyang',
  isometric: 'yunyang',
  swiss: 'yunyang',
  metro: 'yunyang',
  isotype: 'yunyang',
  collage: 'yunyang',
  editorial: 'yunyang',
  starfield: 'yunxi',
  darkmath: 'yunxi',
  neon: 'yunxi',
  pixel: 'yunxi',
  rpg: 'yunxi',
  cards: 'yunxi',
  variety: 'yunxi',
  memphis: 'yunxi',
  vapor: 'yunxi',
  chalk: 'yunxi',
  sketch: 'yunxi',
  riso: 'yunxi',
  ransom: 'yunxi',
  aurora: 'xiaoxiao',
  farm: 'xiaoxiao',
  journal: 'xiaoxiao',
  clay: 'xiaoxiao',
}

const TEMPLATE_VOICE = { A: 'yunxi', B: 'yunjian', C: 'xiaoxiao', D: 'yunyang', E: 'yunxi', F: 'yunxi' }

const KEYWORDS = {
  yunjian: [
    '历史', '古代', '王朝', '皇帝', '商鞅', '变法', '战争', '将军', '帝国', '秦', '汉', '唐', '明', '清',
    '生死', '信任', '权力', '乱世', '刺客', '起义', '诸侯', '君臣', '沙场', '长征',
  ],
  yunyang: [
    '新闻', '调查', '法律', '税', '审计', '财报', '经济', '金融', '公司', '案件', '证据', '政策',
    '监管', '诈骗', '洗钱', '记者', '判例', '合同', '银行', '算法审计', '统计', '数据泄露',
  ],
  xiaoxiao: [
    '生活', '情感', '孩子', '妈妈', '爸爸', '猫', '狗', '食物', '睡眠', '治愈', '孤独', '爱情',
    '家庭', '健康', '减肥', '护肤', '旅行', '宠物', '手作', '厨房', '情绪',
  ],
  yunxi: [
    '科技', 'AI', '算法', '宇宙', '数学', '物理', '互联网', '手机', '电脑', '游戏', '代码', '火箭',
    '量子', '原理', '冷知识', '脑洞', '本福特', '概率', '信息', '芯片', '大模型',
  ],
}

/**
 * Choose one of the four voices from film content.
 * Explicit input wins after allowlist validation; otherwise score style,
 * template and subject keywords.
 * @returns {{voice:object, reason:string, scores:Record<string,number>, explicit:boolean}}
 */
export function selectVoice({ explicit, style, template, text = '', title = '' } = {}) {
  if (explicit) {
    const v = resolveVoice(explicit)
    if (!v) throw new VoiceNotAllowedError(explicit)
    return { voice: v, reason: `手动指定 ${v.label}`, scores: {}, explicit: true }
  }
  const scores = { xiaoxiao: 0, yunjian: 0, yunxi: 0, yunyang: 0 }
  const why = []
  const key = String(style || '').trim().toLowerCase()
  if (key && STYLE_VOICE[key]) {
    scores[STYLE_VOICE[key]] += 4
    why.push(`风格「${key}」→ ${BY_SHORT.get(STYLE_VOICE[key]).label}`)
  }
  const tpl = String(template || '').trim().toUpperCase()
  if (tpl && TEMPLATE_VOICE[tpl]) {
    scores[TEMPLATE_VOICE[tpl]] += 1
    why.push(`母版 ${tpl}`)
  }
  const hay = `${title}\n${text}`
  const hits = []
  for (const [short, words] of Object.entries(KEYWORDS)) {
    for (const w of words) {
      if (w.length >= 2 && hay.includes(w)) {
        scores[short] += 2
        hits.push(`${w}→${BY_SHORT.get(short).cn}`)
      }
    }
  }
  if (hits.length) why.push(`命中：${hits.slice(0, 6).join('、')}`)
  // stable tie-break: 云希 > 云健 > 云扬 > 晓晓
  const order = ['yunxi', 'yunjian', 'yunyang', 'xiaoxiao']
  let best = order[0]
  for (const short of order) if (scores[short] > scores[best]) best = short
  if (!why.length) why.push('没有明显指向，用默认的年轻男声')
  return {
    voice: BY_SHORT.get(best),
    reason: why.join('；'),
    scores,
    explicit: false,
  }
}

/** Model-facing summary for `styles` and docs. */
export function voiceOptions() {
  return VOICES.map((v) => ({ voice: v.id, short: v.short, label: v.label, use: v.desc }))
}

/** The voice a style maps to, for the style picker. */
export function suggestedVoiceForStyle(styleKey) {
  const short = STYLE_VOICE[String(styleKey || '').trim().toLowerCase()]
  if (!short) return null
  const v = BY_SHORT.get(short)
  return { short: v.short, label: v.label }
}
