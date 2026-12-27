/**
 * Boundary of the package (spec/VIEWS.md, section 19 and section 2: AR1, AR5, AR6):
 * (1) every import specifier of a file under src/core/ is a relative path that stays inside core/;
 * (2) any other file of src and test names Crafter by '@warfog/crafter' only;
 * (3) the one exception: test/replay-tools.ts may re-export Crafter's replay tools by a relative path.
 */
import { readdirSync, readFileSync, statSync } from 'fs'
import { dirname, join, relative, resolve } from 'path'

const PKG = join(__dirname, '..')
const CORE = join(PKG, 'src', 'core')
const REPLAY_TOOLS = join(__dirname, 'replay-tools.ts')
const ALLOWED_REPLAY = ['ops', 'rng', 'exec', 'schema', 'applier'].map(n => resolve(PKG, '..', 'crafter', 'test', 'replay', 'tools', n))

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    if (name === 'node_modules' || name === 'dist') return []
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : []
  })

const specifiers = (file: string): string[] => {
  const out: string[] = []
  const re = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]([^'"]+)['"]/g
  const text = readFileSync(file, 'utf8')
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) out.push(m[1])
  return out
}

const named = (files: string[]): [string, string][] => files.map(f => [relative(PKG, f), f])

const all = [join(PKG, 'src'), __dirname].flatMap(walk)
const core = all.filter(f => f.startsWith(CORE + '/'))
const others = all.filter(f => !f.startsWith(CORE + '/'))
const src = all.filter(f => f.startsWith(join(PKG, 'src') + '/'))
const RECOMPUTE = join(CORE, 'recompute.ts')

describe('boundary of the package (AR1, AR5, AR6)', () => {
  it('AR1 AR6 sees the files of the core, the adapter and the tests', () => {
    expect(core.length).toBeGreaterThan(0)
    expect(others).toContain(join(PKG, 'src', 'adapters', 'container.ts'))
    expect(others).toContain(__filename)
  })

  it.each(named(core))('AR1 %s imports only relative paths that stay inside core/', (_n, file) => {
    for (const s of specifiers(file)) {
      expect(s).toMatch(/^\./)
      const target = resolve(dirname(file), s)
      expect(target === CORE || target.startsWith(CORE + '/')).toBe(true)
    }
  })

  it.each(named(others))('AR5 AR6 %s names Crafter by its public entry only', (_n, file) => {
    for (const s of specifiers(file)) {
      if (file === REPLAY_TOOLS && s.startsWith('.') && ALLOWED_REPLAY.includes(resolve(dirname(file), s))) continue
      if (s.startsWith('@warfog/crafter')) expect(s).toBe('@warfog/crafter')
      if (s.startsWith('.')) {
        const target = resolve(dirname(file), s)
        expect(target.startsWith(PKG + '/')).toBe(true)
      }
      expect(s).not.toMatch(/crafter\/(src|dist|test|bench)/)
    }
  })

  it.each(named(src.filter(f => f !== RECOMPUTE)))('RC3 %s uses no BigInt, which only recompute.ts may', (_n, file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/BigInt|bigint/)
  })

  // a lib reference in one file widens the lib of the whole compile of the package
  it.each(named(src))('AR1 %s has no triple-slash lib reference', (_n, file) => {
    expect(readFileSync(file, 'utf8')).not.toMatch(/^\s*\/\/\/\s*<reference\s+lib\b/m)
  })

  it.each(named(all))('AR6 %s does not import Ravioli nor mobx', (_n, file) => {
    for (const s of specifiers(file)) {
      expect(s).not.toMatch(/^@warfog\/ravioli/)
      expect(s).not.toMatch(/^mobx/)
      if (s.startsWith('.')) expect(resolve(dirname(file), s)).not.toMatch(/packages\/ravioli/)
    }
  })
})
