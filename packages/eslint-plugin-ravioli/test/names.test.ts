// `LN1`: the plugin holds its own table of the public names (`src/names.ts`), compared here with `names.ts`
// of the projections (`NM1`). No contract fixes the shape of either module: every text exported is read.
import { readFileSync, readdirSync } from 'fs'
import { join } from 'path'

const WORDS = ['view', 'with', 'where', 'map', 'orderBy', 'count', 'join']

function texts(value: unknown, found: Set<string> = new Set()): Set<string> {
  if (typeof value === 'string') found.add(value)
  else if (value instanceof Set || Array.isArray(value)) value.forEach((v: unknown) => texts(v, found))
  else if (value && typeof value === 'object') Object.values(value as object).forEach(v => texts(v, found))
  return found
}

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? sources(join(dir, entry.name)) : [join(dir, entry.name)],
  )
}

describe('names', () => {
  it('VE-T16 LN1 the table of the plugin holds the words of the chain and the two entry modules', () => {
    const own = texts({ ...require('../src/names') })
    for (const word of [...WORDS, '@warfog/ravioli-next/views', '@warfog/projections']) expect(own).toContain(word)
  })

  it('VE-T16 VE12 MODULES is the views entry and the projections, not the main entry', () => {
    const { MODULES } = require('../src/names')
    expect(MODULES).toEqual(['@warfog/ravioli-next/views', '@warfog/projections'])
    expect(MODULES).not.toContain('@warfog/ravioli-next')
  })

  // `names.ts` of the projections exports the entry itself; the words of a chain are the methods it answers.
  it('LN1 each word of the table of the plugin is the entry of names.ts or a method of its chain', () => {
    const own = texts({ ...require('../src/names') })
    const theirs: any = require('../../projections/src/names')
    expect(typeof theirs.view).toBe('function')
    const chain = theirs.view([])
    for (const text of own) {
      // a module is not a word; `join` comes with the lot V2
      if (text.startsWith('@') || text === 'view' || (text === 'join' && chain.join === undefined)) continue
      expect([text, typeof chain[text]]).toEqual([text, 'function'])
    }
  })

  it('LN1 each method of a chain of names.ts is in the table of the plugin', () => {
    const own = texts({ ...require('../src/names') })
    const chain = require('../../projections/src/names').view([])
    // members of a chain that are functions and not words of the API: none today
    const NOT_WORDS: string[] = []
    const methods = new Set<string>()
    for (let o: any = chain; o && o !== Object.prototype; o = Object.getPrototypeOf(o))
      for (const name of Object.getOwnPropertyNames(o))
        if (name !== 'constructor' && typeof chain[name] === 'function' && !NOT_WORDS.includes(name)) methods.add(name)
    expect(methods.size).toBeGreaterThan(0)
    for (const name of methods) expect(own).toContain(name)
  })

  it('LN1 the plugin imports neither Ravioli nor the projections', () => {
    const forbidden = /(?:\bfrom\s+|\brequire\(\s*|\bimport\(\s*)['"](?:@warfog\/(?:projections|ravioli)|(?:\.\.\/)+(?:projections|ravioli))/
    for (const file of sources(join(__dirname, '../src'))) expect(readFileSync(file, 'utf8')).not.toMatch(forbidden)
  })
})
