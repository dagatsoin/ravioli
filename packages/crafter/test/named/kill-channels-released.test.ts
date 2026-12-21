/**
 * Channels made on a node killed earlier in the commit are released (`Core.kill`, `release`, `letGo`; review of fixC).
 * `getSnapshot` checks only its root and recurses with `track` into children without `$check`, so during the commit a tracked
 * context (here the unsubscribe of a `custom` object, which `kill` calls) can create channels on a child that `kill` already
 * killed. `kill(parent)` returns early on that child, so the channels must be released by the child's own `kill`, even when it
 * had none then. Public API plus `$chans` (the observable fact: a dead node keeps no live channel).
 */
import { createContainer, custom, getSnapshot, list, map, model, num } from '../../src'
import { Todo, todo } from './fixtures'

class Spy {
  static onUnsub: (() => void) | null = null
  n = 0
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(_l: (s: { n: number }) => void): () => void {
    return () => { Spy.onUnsub?.() }
  }
}

const Kid = model('KidR', { v: num })
const Holder = model('HolderR', { kid: Kid })
const Q = model('QR', { p: custom('Spy', Spy) })
const Top = model('TopR', { qs: list(Q), ps: list(Holder) })
describe('a child killed before its parent: channels made on it during the commit are released', () => {
  afterEach(() => { Spy.onUnsub = null })

  it('[69] the unsubscribe of a custom object of an earlier-killed node reads a snapshot of P (still alive), which reaches the dead kid K: after the commit K has no observer and its channels are dead', () => {
    const c: any = createContainer(Top, {
      input: { qs: [{ p: { $custom: 'Spy', state: { n: 1 } } }], ps: [{ kid: { v: 1 } }] } as any,
    })
    const p = c.root.ps.at(0)
    const q = c.root.qs.at(0)
    let snapshots = 0
    let comp: any
    const thrown: any[] = []
    Spy.onUnsub = () => {
      comp ||= c.computed(() => getSnapshot(p))
      snapshots++
      try { comp.get() } catch (e) { thrown.push(e) }
    }
    let k: any
    // K enters `linkTouched` first (created and put under P), then Q, then P leave the tree: K dies before Q and P are killed
    c.transaction(() => {
      k = c.create(Kid, { v: 2 })
      p.kid = k
      c.root.qs.splice(0, 1)
      c.root.ps.splice(0, 1)
    })
    expect(snapshots).toBe(1) // the setup ran: the tracked read happened during the commit
    // choice 69: the walk meets the dead kid under the live P and throws, in the release, the code DEAD_INSTANCE
    expect(thrown).toHaveLength(1)
    expect(thrown[0].code).toBe('DEAD_INSTANCE')
    expect(k.$live).toBe(false)
    // the dead kid has no channel, or none that is alive or observed
    const chans: Map<string, any> | null = k.$chans
    for (const [name, ch] of chans ?? []) {
      expect([name, ch.dead, ch.observers === null || ch.observers.size === 0]).toEqual([name, true, true])
    }
    expect(q.$live).toBe(false)
  })
})

const KidC = model('KidC', { v: num, tags: list(num), m: map(Kid) })
const HolderC = model('HolderC', { kid: KidC })
const Top2 = model('Top2R', { qs: list(Q), ps: list(HolderC) })
const G = model('GR', { holder: HolderC })
const TopG = model('TopGR', { qs: list(Q), gs: list(G) })

const TABLES = ['$chans', '$kch', '$hch', '$pch'] as const

/** Every channel of the dead node or collection `o` (and of what it holds) is dead and has no observer. */
function expectReleased(o: any, path: string, seen = new Set<any>()): void {
  if (o === null || typeof o !== 'object' || seen.has(o)) return
  seen.add(o)
  for (const t of TABLES) {
    const tab: Map<any, any> | null | undefined = o[t]
    if (!tab) continue
    for (const [name, ch] of tab) {
      expect([`${path}.${t}.${String(name)}`, ch.dead, ch.observers === null || ch.observers.size === 0]).toEqual([`${path}.${t}.${String(name)}`, true, true])
    }
  }
  const v = o.$v
  if (v) for (const k of Object.keys(v)) expectReleased(v[k], `${path}.${k}`, seen)
  if (o.$head !== undefined) for (let t = o.$head; t; t = t.next) expectReleased(t.v, `${path}[]`, seen)
}

/** The unsubscribe of Q's custom object reads a snapshot of `of()` in a computed; what it throws is kept (choice 69: DEAD_INSTANCE). */
function readSnapshotOnUnsub(c: any, of: () => any): { runs: number; errors: any[] } {
  const r = { runs: 0, errors: [] as any[] }
  let comp: any
  Spy.onUnsub = () => {
    r.runs++
    try { (comp ||= c.computed(() => getSnapshot(of()))).get() } catch (e) { r.errors.push(e) }
  }
  return r
}

describe('channels on the collections of a dead child, and on a dead grandchild, are released', () => {
  afterEach(() => { Spy.onUnsub = null })

  it('[69] the read throws DEAD_INSTANCE; a kid with a list and a map, killed before its parent: after the commit no live channel and no observer is left on it, its list, its map or the map values', () => {
    const c: any = createContainer(Top2, {
      input: { qs: [{ p: { $custom: 'Spy', state: { n: 1 } } }], ps: [{ kid: { v: 1, tags: [1], m: { a: { v: 1 } } } }] } as any,
    })
    const p = c.root.ps.at(0)
    const r = readSnapshotOnUnsub(c, () => p)
    let k: any
    c.transaction(() => {
      k = c.create(KidC, { v: 2, tags: [5, 6], m: { b: { v: 3 } } })
      p.kid = k
      c.root.qs.splice(0, 1)
      c.root.ps.splice(0, 1)
    })
    expect(r.runs).toBe(1)
    expect(r.errors.map((e) => e.code)).toEqual(['DEAD_INSTANCE'])
    expect(k.$live).toBe(false)
    expectReleased(k, 'k')
    expectReleased(p, 'p')
  })

  it('[69] the read throws DEAD_INSTANCE; a grandchild: P (with K) attached under an existing G, Q then G removed: after the commit the channels of K, P and G are dead', () => {
    const c: any = createContainer(TopG, {
      input: { qs: [{ p: { $custom: 'Spy', state: { n: 1 } } }], gs: [{ holder: { kid: { v: 1, tags: [], m: {} } } }] } as any,
    })
    const g = c.root.gs.at(0)
    const r = readSnapshotOnUnsub(c, () => g)
    let p: any
    c.transaction(() => {
      p = c.create(HolderC, { kid: { v: 2, tags: [1], m: {} } })
      g.holder = p
      c.root.qs.splice(0, 1)
      c.root.gs.splice(0, 1)
    })
    expect(r.runs).toBe(1)
    expect(r.errors.map((e) => e.code)).toEqual(['DEAD_INSTANCE'])
    expect(p.$live).toBe(false)
    expectReleased(p, 'p')
    expectReleased(g, 'g')
  })
})

describe('a user onError that reads a dead node inside a computed', () => {
  it('DEAD_INSTANCE is thrown to the computed and the dead node gets no channel', () => {
    const errors: any[] = []
    const seen: any[] = []
    let dead: any
    let comp: any
    const c: any = createContainer(Top, {
      input: { qs: [], ps: [{ kid: { v: 1 } }, { kid: { v: 2 } }] } as any,
      onError: (e: any) => {
        errors.push(e)
        comp ||= c.computed(() => dead.kid.v)
        try { comp.get() } catch (x) { seen.push(x) }
      },
    })
    dead = c.root.ps.at(0)
    const deadKid = dead.kid
    c.autorun(() => {
      const n = c.root.ps.length
      if (n === 1) throw new Error('boom')
    })
    c.transaction(() => { c.root.ps.splice(0, 1) })
    expect(errors).toHaveLength(1)
    expect(seen).toHaveLength(1)
    expect(seen[0].code).toBe('DEAD_INSTANCE')
    expect(dead.$chans).toBeNull()
    expect(deadKid.$chans).toBeNull()
    expect(todo).toBeDefined()
    expect(Todo).toBeDefined()
  })
})
