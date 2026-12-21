/**
 * Choice 69 (API.md section 5, "User snapshot"): `getSnapshot(node)` throws `DEAD_INSTANCE` when its walk meets a dead
 * instance under a live one (model, list, map or set, at any depth): nothing is returned, whole or in part. It is seen
 * only during a commit, in the code the commit runs: the commit kills what left the tree one after the other, so a
 * parent that is not killed yet can hold a child put under it in the step that already is. `container.getSnapshot()`
 * meets none of them. Public API only (`getSnapshot`, `isAlive`, the container, a `custom` object whose unsubscribe is
 * the release, an `onError`).
 */
import { createContainer, custom, getSnapshot, isAlive, list, map, model, num } from '../../src'

class Spy {
  static onUnsub: (() => void) | null = null
  n = 0
  hydrate(s: { n: number }): void { this.n = s.n }
  subscribe(_l: (s: { n: number }) => void): () => void {
    return () => { Spy.onUnsub?.() }
  }
}

const Kid = model('SdKid', { v: num })
const Holder = model('SdHolder', { kid: Kid, items: list(Kid), m: map(Kid) })
const Wrap = model('SdWrap', { holder: Holder })
const Q = model('SdQ', { p: custom('Spy', Spy) })
const Top = model('SdTop', { qs: list(Q), ps: list(Holder), ws: list(Wrap) })

const SPY = { $custom: 'Spy', state: { n: 1 } }
const holderInput = () => ({ kid: { v: 1 }, items: [], m: {} })

function build(extra: Record<string, unknown> = {}): any {
  return createContainer(Top, {
    input: { qs: [{ p: SPY }], ps: [holderInput()], ws: [{ holder: holderInput() }] } as any,
    ...extra,
  })
}

type Outcome = { ran: number; value?: unknown; error?: any; aliveParent?: boolean; aliveChild?: boolean }

/** Installs the release: it calls `read` once, keeps what it returned or threw, and the liveness of parent and child at that moment. */
function installRelease(read: () => unknown, parent: () => any, child: () => any): Outcome {
  const out: Outcome = { ran: 0 }
  Spy.onUnsub = () => {
    out.ran++
    out.aliveParent = isAlive(parent())
    out.aliveChild = isAlive(child())
    try { out.value = read() } catch (e) { out.error = e }
  }
  return out
}

function expectDeadInstance(out: Outcome): void {
  expect(out.ran).toBe(1)
  expect(out.aliveParent).toBe(true) // the setup is the one of the rule: a live parent over a child already killed
  expect(out.aliveChild).toBe(false)
  expect(out.error?.code).toBe('DEAD_INSTANCE')
  expect(out.value).toBeUndefined() // nothing returned, whole or in part
}

describe('choice 69: a snapshot never holds a dead instance', () => {
  afterEach(() => { Spy.onUnsub = null })

  it('[69.1] getSnapshot(parent) called outside any observer from the release of a custom object, the parent alive and its child just killed: DEAD_INSTANCE, nothing returned', () => {
    const c = build()
    const p = c.root.ps.at(0)
    let k: any
    const out = installRelease(() => getSnapshot(p), () => p, () => k)
    c.transaction(() => {
      k = c.create(Kid, { v: 2 })
      p.kid = k
      c.root.qs.splice(0, 1)
      c.root.ps.splice(0, 1)
    })
    expectDeadInstance(out)
    expect(isAlive(p)).toBe(false) // the parent dies after the release: it was alive during it
  })

  describe('[69.2] the dead child is met at any place under the live parent: DEAD_INSTANCE each time', () => {
    it('an item of a list of the parent', () => {
      const c = build()
      const p = c.root.ps.at(0)
      let k: any
      const out = installRelease(() => getSnapshot(p), () => p, () => k)
      c.transaction(() => {
        k = c.create(Kid, { v: 2 })
        p.items.push(k)
        c.root.qs.splice(0, 1)
        c.root.ps.splice(0, 1)
      })
      expectDeadInstance(out)
    })

    it('a value of a map of the parent', () => {
      const c = build()
      const p = c.root.ps.at(0)
      let k: any
      const out = installRelease(() => getSnapshot(p), () => p, () => k)
      c.transaction(() => {
        k = c.create(Kid, { v: 2 })
        p.m.set('a', k)
        c.root.qs.splice(0, 1)
        c.root.ps.splice(0, 1)
      })
      expectDeadInstance(out)
    })

    it('a model two levels down (parent, live holder, dead kid)', () => {
      const c = build()
      const w = c.root.ws.at(0)
      const h = w.holder
      let k: any
      const out = installRelease(() => getSnapshot(w), () => w, () => k)
      c.transaction(() => {
        k = c.create(Kid, { v: 2 })
        h.kid = k
        c.root.qs.splice(0, 1)
        c.root.ws.splice(0, 1)
      })
      expectDeadInstance(out)
    })
  })

  it('[69.3] the same read made from onError, when the container calls it during the commit (the unsubscribe of the custom object throws): DEAD_INSTANCE', () => {
    // Path found at the tip: `unsubscribeRec` (slots.ts) sends what the unsubscribe throws to `onError`, called inside `kill`, the
    // parent not killed yet; every test above catches inside the release, here it is `onError` that catches.
    const out: Outcome = { ran: 0 }
    let p: any
    let k: any
    const c = build({
      onError: (e: any) => {
        if (e?.message !== 'boom') return
        out.ran++
        out.aliveParent = isAlive(p)
        out.aliveChild = isAlive(k)
        try { out.value = getSnapshot(p) } catch (x) { out.error = x }
      },
    })
    p = c.root.ps.at(0)
    Spy.onUnsub = () => { throw new Error('boom') }
    c.transaction(() => {
      k = c.create(Kid, { v: 2 })
      p.kid = k
      c.root.qs.splice(0, 1)
      c.root.ps.splice(0, 1)
    })
    expectDeadInstance(out)
  })

  it('[69.4] container.getSnapshot() from the same release does not throw: it is the state after the step, without what left', () => {
    const c = build()
    const p = c.root.ps.at(0)
    let k: any
    const out = installRelease(() => c.getSnapshot(), () => p, () => k)
    c.transaction(() => {
      k = c.create(Kid, { v: 2 })
      p.kid = k
      c.root.qs.splice(0, 1)
      c.root.ps.splice(0, 1)
    })
    expect(out.ran).toBe(1)
    expect(out.aliveParent).toBe(true)
    expect(out.aliveChild).toBe(false)
    expect(out.error).toBeUndefined()
    const after = c.getSnapshot()
    expect(out.value).toEqual(after)
    expect((after as any).qs).toEqual([])
    expect((after as any).ps).toEqual([])
    expect((after as any).ws).toHaveLength(1)
  })

  it('[69.5] after the commit: getSnapshot(parent) is DEAD_INSTANCE, the computed of the release throws DEAD_INSTANCE at its next get(), and a later step wakes its readers as if the release had read nothing', () => {
    const runScenario = (withRead: boolean) => {
      const c = build()
      const p = c.root.ps.at(0)
      let comp: any
      let k: any
      let first: any
      if (withRead) {
        Spy.onUnsub = () => {
          comp = c.computed(() => getSnapshot(p))
          try { comp.get() } catch (e) { first = e }
        }
      } else Spy.onUnsub = null
      let wakes = 0
      c.autorun(() => { c.root.ps.length; c.root.ws.length; wakes++ })
      c.transaction(() => {
        k = c.create(Kid, { v: 2 })
        p.kid = k
        c.root.qs.splice(0, 1)
        c.root.ps.splice(0, 1)
      })
      const wakesAfterCommit = wakes
      Spy.onUnsub = null
      c.transaction(() => { c.root.ps.push(c.create(Holder, holderInput())) })
      return { c, p, comp, first, wakesAfterCommit, wakesAfterLater: wakes }
    }

    const a = runScenario(true)
    expect(a.first?.code).toBe('DEAD_INSTANCE')
    let thrown: any
    try { getSnapshot(a.p) } catch (e) { thrown = e }
    expect(thrown?.code).toBe('DEAD_INSTANCE')
    let again: any
    try { a.comp.get() } catch (e) { again = e }
    expect(again?.code).toBe('DEAD_INSTANCE')

    const b = runScenario(false)
    expect(a.wakesAfterCommit).toBe(b.wakesAfterCommit)
    expect(a.wakesAfterLater).toBe(b.wakesAfterLater)
    expect(a.c.getSnapshot()).toEqual(b.c.getSnapshot())
    expect(a.c.batchId).toBe(b.c.batchId)
  })
})
