/**
 * Boundary of the package (IVM-2.0-PLAN P0, SPLIT-LOTS B2): Ravioli 2.0 imports Crafter by its public entry
 * '@warfog/crafter' only, never by a relative path into packages/crafter nor by a deep path.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'fs'
import { dirname, join } from 'path'
import { RAVIOLI_NEXT } from '../src'
import { code, counts, open } from './history-rig'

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

/** The specifiers of the `import` and `export … from` lines that stay at run time: not `import type`, not `export type`. */
const valueSpecifiers = (file: string): string[] => {
  const out: string[] = []
  const re = /^(?:import|export)\s+(?!type\b)(?:(?:\*(?:\s+as\s+[\w$]+)?|\{[^}]*\}|[\w$]+(?:\s*,\s*\{[^}]*\})?)\s*from\s*)?['"]([^'"]+)['"]/gm
  const text = readFileSync(file, 'utf8')
  let m: RegExpExecArray | null
  while ((m = re.exec(text))) out.push(m[1])
  return out
}

/** Every file reached from `entry` by the relative specifiers of the value lines. */
const reachedFrom = (entry: string): string[] => {
  const seen = [entry]
  for (let i = 0; i < seen.length; i++) {
    for (const s of valueSpecifiers(seen[i])) {
      if (!s.startsWith('.')) continue
      const target = join(dirname(seen[i]), s)
      const file = existsSync(`${target}.ts`) ? `${target}.ts` : join(target, 'index.ts')
      if (!seen.includes(file)) seen.push(file)
    }
  }
  return seen
}

describe('boundary: the main entry loads nothing of the projections (VIEWS-ENTRY.md, VE3)', () => {
  const src = join(__dirname, '..', 'src')

  it('VE-T10 VE3 no file reached from src/index.ts by a value import names the projections', () => {
    const reached = reachedFrom(join(src, 'index.ts'))
    const names = reached.map(file => file.slice(src.length + 1))
    expect(names).toEqual(expect.arrayContaining(['factory.ts', 'view-slot.ts']))
    expect(names.filter(name => name === 'views.ts' || name === 'view-engine.ts')).toEqual([])
    const naming = reached.flatMap(file => valueSpecifiers(file)
      .filter(s => s.startsWith('@warfog/projections'))
      .map(s => [file.slice(src.length + 1), s]))
    expect(naming).toEqual([])
  })
})

describe('boundary: Crafter is imported by its public entry only', () => {
  const roots = [join(__dirname, '..', 'src'), __dirname]
  const files = roots.flatMap(walk)

  it('the skeleton exports its placeholder', () => {
    expect(RAVIOLI_NEXT).toBe('skeleton')
  })

  it('sees the sources of the package and of its tests', () => {
    expect(files.length).toBeGreaterThan(2)
  })

  it.each(files.map(f => [f.slice(join(__dirname, '..').length + 1), f]))('%s: no path into packages/crafter', (_n, file) => {
    for (const s of specifiers(file)) {
      expect(s).not.toMatch(/crafter\/(src|dist|test|bench)/)
      expect(s).not.toMatch(/^(\.\.\/)+crafter/)
      if (s.startsWith('@warfog/crafter')) expect(s).toBe('@warfog/crafter')
    }
  })

  it.each(files.map(f => [f.slice(join(__dirname, '..').length + 1), f]))('%s: the projections by their two entries only (VIEWS.md, choice 104)', (_n, file) => {
    for (const s of specifiers(file)) {
      expect(s).not.toMatch(/projections\/(src|dist|test|bench)/)
      expect(s).not.toMatch(/^(\.\.\/)+projections/)
      if (s.startsWith('@warfog/projections')) expect(['@warfog/projections', '@warfog/projections/owner']).toContain(s)
    }
  })

  it('choice 104 no file of src spells a code of the projections', () => {
    // read without their comments, as the case of NM1 of the projections reads them
    const code = (file: string): string => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1')
    expect(walk(join(__dirname, '..', 'src')).filter(f => /PROJECTION_[A-Z]/.test(code(f)))).toEqual([])
  })

  it('choice 104 each @warfog package named in dependencies has the version of its package in this repository', () => {
    const manifest = (dir: string): any => JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'))
    const packages = join(__dirname, '..', '..')
    const named: Array<[string, string]> = Object.entries<string>(manifest(join(__dirname, '..')).dependencies ?? {})
      .filter(([name]) => name.startsWith('@warfog/'))
    expect(named.length).toBeGreaterThan(0)
    for (const [name, version] of named) {
      expect([name, version]).toEqual([name, manifest(join(packages, name.slice('@warfog/'.length))).version])
    }
  })

  it('does not import Ravioli 1.9 (@warfog/ravioli) nor mobx', () => {
    for (const f of files) for (const s of specifiers(f)) {
      expect(s).not.toBe('@warfog/ravioli')
      expect(s).not.toMatch(/^mobx/)
    }
  })
})

describe('boundary: what the core does not know (K1-OPEN-HISTORY.md, i), G-core-1)', () => {
  const forbidden = [
    'predicts', 'confirm', 'confirmed', 'provisional', 'pending', 'PendingProposal', 'compareTo', 'DUPLICATE_ACTION',
    'snapshot', 'correct', 'trajectory',
  ]

  // the members of the instance, of `history` and the keys of `CreateOptions` are read by the types: test/types/history-predict.ts
  it('G-core-1 no exported name and no error code is one of the words of a layer (a pin, green)', () => {
    const exported = require('../src')
    const names = [
      ...Object.keys(exported),
      ...Object.values<string>(exported.RavioliCode), ...Object.keys(exported.RavioliCode),
      ...Object.values<string>(exported.ReasonCode), ...Object.keys(exported.ReasonCode),
    ]
    expect(names.filter(name => forbidden.includes(name))).toEqual([])
    // the types exported by name: the words of index.ts, read without its comments
    const text = readFileSync(join(__dirname, '..', 'src', 'index.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1')
    expect(forbidden.filter(word => new RegExp(`\\b${word}\\b`).test(text))).toEqual([])
  })
})

describe('boundary: every act K1 adds is refused while the instance is detached (K1-OPEN-HISTORY.md, i), G-K1-read-only)', () => {
  /** The members of `history`: `at` is the one K1 adds that is a plain read; `trim` and `localFork` are acts (KT32, KT33). */
  const members = ['at', 'lastStepBatch', 'length', 'oldest', 'size', 'tip', 'trim']

  it('G-K1-read-only history has no member that no test names; its acts and localFork are DETACHED_READONLY', async () => {
    const f: any = open().f
    await counts(f, 3)
    f.rewindTo(1)
    const found = new Set<string>(Object.keys(f.history))
    for (const name of members) if (name in f.history) found.add(name)
    expect([...found].sort()).toEqual(members)
    // CONTRACT-QUESTION: the members of the instance can not be listed at run time without its private fields, and no document
    // gives their list; only the one member K1 adds, `localFork`, is named here
    expect(code(() => f.history.trim(1))).toBe('DETACHED_READONLY')
    expect(code(() => f.localFork(1))).toBe('DETACHED_READONLY')
    expect(code(() => f.history.at(2))).toBeUndefined()
  })
})
