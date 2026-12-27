/**
 * The public names, the two entries and the row ids, lot V1a (spec/VIEWS.md: NM1, DV16, SK9, choice 104).
 *
 * `rowId` and `rowKey` of the first entry take the declared name of a place (`open`); those of the adapter
 * (`src/adapters/representation.ts`, lot L3a) take its pointer (`/open`) and are not changed.
 */
import { readdirSync, readFileSync, statSync } from 'fs'
import { join, relative } from 'path'
import * as entry from '../src'
import { rowId as pointerRowId } from '../src/adapters/representation'

const PKG = join(__dirname, '..')
const SRC = join(PKG, 'src')
const NAMES = join(SRC, 'names.ts')
const ADAPTER_OUTPUT = join(SRC, 'adapters', 'representation.ts')

const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap(name => {
    const p = join(dir, name)
    return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : []
  })
const code = (file: string): string => readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\/|(^|[^:])\/\/.*$/gm, '$1')
const others = walk(SRC).filter(f => f !== NAMES).map((f): [string, string] => [relative(PKG, f), f])

const rowId = (place: string, id: string): string => (entry as any).rowId(place, id)
const rowKey = (place: string, id: string): string | undefined => (entry as any).rowKey(place, id)

describe('NM1: one table, one module', () => {
  it('NM1 the first entry exports rowId, rowKey and view, the very functions of names.ts, and nothing else', () => {
    expect(Object.keys(entry).sort()).toEqual(['rowId', 'rowKey', 'view'])
    const names = require('../src/names')
    for (const name of ['rowId', 'rowKey', 'view']) expect((entry as any)[name]).toBe(names[name])
  })

  it('NM1 names.ts holds view, rowId and rowKey', () => {
    const names = require('../src/names')
    for (const name of ['view', 'rowId', 'rowKey']) expect(typeof names[name]).toBe('function')
  })

  it('NM1 the first entry exports neither the adapters nor the engine', () => {
    expect(typeof (entry as any).view).toBe('function')
    for (const name of ['attachContainer', 'attachRepresentation', 'createEngine']) expect(Object.keys(entry)).not.toContain(name)
  })

  it.each(others)('NM1 %s spells no public error code', (_n, file) => {
    expect(code(file)).not.toMatch(/PROJECTION_[A-Z]/)
  })

  it.each(others)('NM1 %s exports no public name of its own', (_n, file) => {
    // the adapter keeps its own rowId and rowKey, by the pointer of a place (lot L3a)
    const words = ['view', 'join', 'where', 'map', 'orderBy', 'count', ...(file === ADAPTER_OUTPUT ? [] : ['rowId', 'rowKey'])]
    const exported = new RegExp(`export\\s+(?:declare\\s+)?(?:async\\s+)?(?:function|const|let|class)\\s+(?:${words.join('|')})\\b`)
    expect(code(file)).not.toMatch(exported)
  })

  it('NM1 the sources hold names.ts', () => {
    expect(walk(SRC)).toContain(NAMES)
  })
})

describe('choice 104: the second entry, for an owner', () => {
  it('choice 104 the owner entry exports attachContainer, attachRepresentation and isChain, and no key of the first entry', () => {
    const owner = require('../src/owner')
    expect(Object.keys(owner)).toEqual(expect.arrayContaining(['attachContainer', 'attachRepresentation', 'isChain']))
    expect(typeof owner.isChain).toBe('function')
    expect(owner.attachContainer).toBe(require('../src/adapters/container').attachContainer)
    expect(owner.attachRepresentation).toBe(require('../src/adapters/representation').attachRepresentation)
    const first = Object.keys(entry)
    expect(Object.keys(owner).filter(k => first.includes(k))).toEqual([])
  })

  it('choice 104 package.json gives the owner entry as ./owner', () => {
    const pkg = JSON.parse(readFileSync(join(PKG, 'package.json'), 'utf8'))
    expect(JSON.stringify(pkg.exports?.['./owner'] ?? null)).toContain('dist/owner')
    expect(JSON.stringify(pkg.exports?.['.'] ?? null)).toContain('dist/index')
    // TypeScript 4.7 under moduleResolution node does not read `exports`
    expect(JSON.stringify(pkg.typesVersions?.['*']?.owner ?? null)).toContain('dist/owner')
  })
})

describe('DV16: rowId and rowKey, by the name of the place', () => {
  it('DV16 rowId is the id of the row of an item at a place', () => {
    expect(rowId('open', 't1')).toBe('/open/t1')
    expect(rowId('all', 't1')).toBe('/all/t1')
    expect(rowId('open', 't1')).toBe(pointerRowId('/open', 't1'))
  })

  it('DV16 rowId and rowKey, there and back, for a key that is empty, holds / and ~', () => {
    for (const [key, id] of [['t1', '/open/t1'], ['', '/open/'], ['a/b', '/open/a~1b'], ['a~b', '/open/a~0b'], ['~1/', '/open/~01~1']]) {
      expect([key, rowId('open', key)]).toEqual([key, id])
      expect([key, rowKey('open', id)]).toEqual([key, key])
    }
  })

  it('DV16 a place name that holds / or ~ is one segment', () => {
    expect(rowId('a/b', 't1')).toBe('/a~1b/t1')
    expect(rowKey('a/b', '/a~1b/t1')).toBe('t1')
    expect(rowKey('a~b', rowId('a~b', 'k'))).toBe('k')
  })

  it('SK9 rowKey of an id of another place, of an id below a row, or of no row, is undefined', () => {
    expect(rowKey('open', '/open/t1')).toBe('t1')
    for (const id of ['/all/t1', '/openx/t1', '/open', 't1', '/open/t1/address', '/open/a~2', '/open/a~']) {
      expect([id, rowKey('open', id)]).toEqual([id, undefined])
    }
  })
})
