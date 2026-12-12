// Repository self-check, run by CI and `pnpm check`.
// Validates the plugin can be imported and that its packaged assets are present.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const fail = (message) => {
  console.error(`✗ ${message}`)
  process.exitCode = 1
}
const ok = (message) => console.log(`✓ ${message}`)
const must = (condition, message) => (condition ? ok(message) : fail(message))

const mod = await import(new URL('../lib/index.js', import.meta.url).href)

must(mod.name === 'vibe-knowledge', 'plugin name is vibe-knowledge')
must(Array.isArray(mod.inject) && mod.inject.includes('skills'), 'plugin injects skills')
must(typeof mod.Config === 'function', 'Config schema exists')

const providers = []
const tools = []
mod.apply(
  {
    skills: { registerProvider: (factory) => providers.push(factory()) },
    tools: { register: (tool) => tools.push(tool) },
  },
  {},
)

must(providers.length === 1, 'registers one skill provider')
const candidate = (await providers[0].list())[0]
must(candidate?.name === 'vibe-knowledge', 'skill name is vibe-knowledge')
const definition = await providers[0].get(candidate)
must(definition.content.length > 1000, 'skill body loads')
must(definition.description.length > 20, 'skill description is present')

const skillFile = join(root, 'assets', 'vibe-knowledge', 'SKILL.md')
const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---/u.exec(readFileSync(skillFile, 'utf8'))
must(!!frontmatter, 'SKILL.md has YAML frontmatter')

const tool = tools[0]
must(tool?.name === 'vibe_film', 'registers the vibe_film tool')
const actions = tool?.parameters?.properties?.action?.enum || []
for (const action of ['styles', 'scaffold', 'voice', 'lint', 'render', 'stills', 'mix', 'qa', 'publish', 'status']) {
  must(actions.includes(action), `action ${action} exists`)
}
must(tool.parameters.properties.times.items.oneOf, 'stills times accept number|string')

const { VOICES } = await import(new URL('../lib/vibe/voices.js', import.meta.url).href)
must(VOICES.length === 4, 'exactly four narration voices')
must(
  VOICES.every((v) => /^zh-CN-(Xiaoxiao|Yunjian|Yunxi|Yunyang)Neural$/.test(v.id)),
  'voices are the four Edge voices',
)

const catalog = JSON.parse(readFileSync(join(root, 'assets', 'vibe-knowledge', 'styles', 'catalog.json'), 'utf8'))
must(catalog.styles.length === 44, '44 styles in catalog')

for (const rel of [
  'assets/vibe-knowledge/engine/cine/index.html',
  'assets/vibe-knowledge/engine/cine/engine/core.js',
  'assets/vibe-knowledge/engine/cine/engine/know.js',
  'assets/vibe-knowledge/engine/cine/vendor/three.module.min.js',
  'assets/vibe-knowledge/engine/cine/vendor/three.core.min.js',
  'assets/vibe-knowledge/engine/cine/VERSION',
  'assets/vibe-knowledge/assets/music/vibe-bgm.m4a',
  'assets/vibe-knowledge/templates/storyboard.md',
  'examples/01-metro/film.js',
  'cordis.patch.yml',
]) {
  must(existsSync(join(root, rel)), `asset exists: ${rel}`)
}

if (process.exitCode) {
  console.error('\ncheck failed')
} else {
  console.log('\nall checks passed')
}
