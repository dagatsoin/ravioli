/**
 * Channels made on a node killed earlier in the commit are released (`Core.kill`, `release`, `letGo`; review of fixC).
 * `getSnapshot` checks only its root and recurses with `track` into children without `$check`, so during the commit a tracked
 * context (here the unsubscribe of a `custom` object, which `kill` calls) can create channels on a child that `kill` already
 * killed. `kill(parent)` returns early on that child, so the channels must be released by the child's own `kill`, even when it
 * had none then. Public API plus `$chans` (the observable fact: a dead node keeps no live channel).
 */
import { createContainer, custom, getSnapshot, list, model, num } from '../../src'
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

  it('the unsubscribe of a custom object of an earlier-killed node reads a snapshot of P (still alive), which reaches the dead kid K: after the commit K has no observer and its channels are dead', () => {
    const c: any = createContainer(Top, {
      input: { qs: [{ p: { $custom: 'Spy', state: { n: 1 } } }], ps: [{ kid: { v: 1 } }] } as any,
    })
    const p = c.root.ps.at(0)
    const q = c.root.qs.at(0)
    let snapshots = 0
    let comp: any
    Spy.onUnsub = () => {
      comp ||= c.computed(() => getSnapshot(p))
      comp.get()
      snapshots++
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
    expect(k.$live).toBe(false)
    const chans: Map<string, any> | null = k.$chans
    expect(chans).not.toBeNull() // the read did create channels on the dead kid
    for (const [name, ch] of chans!) {
      expect([name, ch.dead, ch.observers === null || ch.observers.size === 0]).toEqual([name, true, true])
    }
    expect(q.$live).toBe(false)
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
