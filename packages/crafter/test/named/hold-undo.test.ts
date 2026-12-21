/**
 * The undo of a held step: `held.undo()`, `held.undoable` (spec/API.md section 3, "A held step", HS11 to HS17; choice 67,
 * lot C67b; numbers 13 to 22 are those of the list of choice 67; the readers, 23 to 30, are in hold-undo-readers.test.ts).
 * Public API only, through `any`. Written before the code: red today because `undoable` is always `false` and `undo()`
 * answers `false` and changes nothing (C67a). The rig (`Doc`, `rig`, `ROWS`) is in hold-undo-rig.ts.
 *
 * The twin of a container that undoes is a container of the same rig that never ran the held transaction (HS14).
 */
import * as v8 from 'v8'
import * as vm from 'vm'
import { createContainer, CrafterDate, CrafterError, idOf, isAlive, isRefusal, refuse } from '../../src'
import { copyOf, expectCode, replicaOf, Todo, todo, Tree } from './fixtures'
import { boom, Doc, docTable, Gauge, Mode, R, ROWS, rig, show, Socket, thrown } from './hold-undo-rig'

const LATER = (c: any) => (root: any): void => {
  root.name = 'later'
  root.todos.push(c.create(Todo, todo('later')))
  root.tags.push('z')
}

/** After an undo, the container and its twin (which never ran the transaction) give the same batches and ids (HS14). */
function expectTwin(h: R, twin: R): void {
  expect(show(h.c)).toEqual(show(twin.c))
  h.c.transaction(LATER(h.c))
  twin.c.transaction(LATER(twin.c))
  expect(show(h.c)).toEqual(show(twin.c))
  expect(h.got).toEqual(twin.got)
  expect(h.root.todos.toArray().map(idOf)).toEqual(twin.root.todos.toArray().map(idOf))
}

describe('13-0. the rows are valid steps (green today: each runs as a plain transaction and takes a number)', () => {
  it.each(ROWS)('%s', (_name, op) => {
    const r = rig('plain')
    r.c.transaction((root: any) => op(root, r.c))
    expect(r.c.batchId).toBe(2)
  })
})

describe.each(['listener', 'both'] as Mode[])('[%s] 13. one row per kind of write: after undo() the state is that of before (HS13 a, d)', mode => {
  it.each(ROWS)('13. %s', (_name, op) => {
    const h = rig(mode)
    const twin = rig(mode)
    const before = show(h.c)
    const table = docTable(h.root)
    const { cfg, sock, due, g } = { cfg: h.root.cfg, sock: h.root.sock, due: h.root.due, g: h.root.g }
    expect(due).toBeInstanceOf(CrafterDate)
    h.c.hold((root: any) => op(root, h.c))
    const handle = h.c.held
    expect(handle.undoable).toBe(true)
    expect(handle.undo()).toBe(true)

    expect(show(h.c)).toEqual(before)
    expect(h.c.held).toBeUndefined()
    expect(h.root.cfg).toBe(cfg)
    expect(h.root.sock).toBe(sock)
    expect(h.root.due).toBe(due) // the very CrafterDate object
    expect(h.root.g).toBe(g)
    expect(g.n).toBe(1)
    const after = docTable(h.root)
    expect([...after.keys()].sort()).toEqual([...table.keys()].sort())
    for (const [id, inst] of table) {
      expect(after.get(id)).toBe(inst)
      expect(isAlive(inst)).toBe(true)
      expect(idOf(inst)).toBe(id)
    }
    expect(h.root.fav).toBe(h.root.todos.at(1))
    expect(h.root.wref).toBe(h.root.widgets.at(0))
    expect(h.got).toHaveLength(0)
    expectTwin(h, twin)
  })
})

describe('14. an instance removed is alive again (HS13 b)', () => {
  it('14. the same object with its subtree, readable, its custom object subscribed, a reference to it valid, its referrers counted', () => {
    const r = rig('both')
    const w = r.root.widgets.at(0)
    const kid = w.kid
    const wg = w.g
    expect(wg.listeners.size).toBe(1)
    r.c.hold((root: any) => { root.widgets.shift() })
    expect(isAlive(w)).toBe(false)
    expect(isAlive(kid)).toBe(false)
    expect(r.root.wref).toBeNull() // nullified by the commit
    expect(r.c.held.undo()).toBe(true)

    expect(isAlive(w)).toBe(true)
    expect(isAlive(kid)).toBe(true)
    expect(r.root.widgets.at(0)).toBe(w)
    expect(w.kid).toBe(kid)
    expect(w.label).toBe('w0')
    expect(kid.title).toBe('wk')
    expect(w.g).toBe(wg)
    expect(wg.n).toBe(4)
    expect(wg.listeners.size).toBe(1) // subscribed again, once
    expect(r.root.wref).toBe(w) // the reference is valid again

    // a signal of the object is a write again
    r.c.transaction(() => { wg.set(9) })
    expect(r.got).toHaveLength(1)
    expect(r.got[0].patches.some((p: any) => String(p.path).includes(idOf(w)) || String(p.path).includes('widgets'))).toBe(true)
    expect(r.c.getSnapshot().widgets[0].g).toEqual({ $custom: 'Gauge', state: { n: 9 } })

    // its referrers are counted: a later removal nullifies the reference
    r.c.transaction((root: any) => { root.widgets.shift() })
    expect(r.root.wref).toBeNull()
    expect(isAlive(w)).toBe(false)
    expect(wg.listeners.size).toBe(0)
  })

  it('14b. an instance removed together with its referrer comes back with it; a plain removal of what a retargeted reference holds', () => {
    const r = rig('listener')
    const t1 = r.root.todos.at(1)
    r.c.hold((root: any) => { root.todos.splice(1, 1); root.fav = null })
    expect(r.c.held.undo()).toBe(true)
    expect(r.root.todos.at(1)).toBe(t1)
    expect(r.root.fav).toBe(t1)
    r.c.transaction((root: any) => { root.todos.splice(1, 1) })
    expect(r.root.fav).toBeNull()
  })
})

describe('15. an instance created is dead and its id is free (HS13 c)', () => {
  it('15. dead after the undo; the next step takes its id with no DUPLICATE_ID', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.todos.push(r.c.create(Todo, todo('born'))) })
    const born = r.root.todos.at(3)
    const id = idOf(born)
    expect(r.c.held.undo()).toBe(true)
    expect(isAlive(born)).toBe(false)
    expectCode(() => born.title, 'DEAD_INSTANCE')
    expect(r.root.todos.length).toBe(3)
    let again: any
    expect(() => r.c.transaction((root: any) => { again = r.c.create(Todo, todo('again')); root.todos.push(again) })).not.toThrow()
    expect(idOf(again)).toBe(id) // the step has the number of the undone one: the same id is minted
    expect(again).not.toBe(born)
    expect(isAlive(born)).toBe(false)
  })
})

describe('16. the number and the batches (HS13 e, HS14, HS16)', () => {
  it('16. batchId and lastBatch are those of before; no listener received the batch; the next step is the twin\'s; a replica fed by the listener meets no BATCH_GAP', () => {
    const h = rig('both')
    const twin = rig('both')
    const replica = replicaOf(Doc, h.c)
    h.c.subscribe((b: any) => replica.applyBatch(copyOf(b)))
    const lastBefore = h.c.lastBatch
    expect(lastBefore.id).toBe(1)
    h.c.hold((root: any) => { root.name = 'H'; root.todos.shift() })
    const handle = h.c.held
    expect(handle.id).toBe(2)
    expect(h.c.batchId).toBe(2)
    expect(h.c.lastBatch.id).toBe(2)
    expect(handle.undo()).toBe(true)
    expect(h.c.batchId).toBe(1)
    expect(h.c.lastBatch).toBe(lastBefore)
    expect(h.got).toHaveLength(0)
    expect(replica.batchId).toBe(1)
    expect(handle.id).toBe(2) // id keeps its value (HS11)

    h.c.transaction(LATER(h.c))
    twin.c.transaction(LATER(twin.c))
    expect(h.got.map((b: any) => b.id)).toEqual([2])
    expect(h.got).toEqual(twin.got)
    expect(h.c.batchId).toBe(2)
    expect(replica.batchId).toBe(2)
    expect(replica.getSnapshot()).toEqual(h.c.getSnapshot())
    expect(h.c.getHydration()).toEqual(twin.c.getHydration())
  })

  it('16b. a step key given back too: the next step has the default key id, as on the twin', () => {
    const h = rig('listener')
    const twin = rig('listener')
    h.c.hold((root: any) => { root.todos.push(h.c.create(Todo, todo('x'))) }, { key: 'k' })
    h.c.held.undo()
    h.c.transaction(LATER(h.c))
    twin.c.transaction(LATER(twin.c))
    expect(h.got).toEqual(twin.got)
  })

  it('16c. a held step after an undo has the number given back, and its release delivers it', () => {
    const h = rig('both')
    h.c.hold((root: any) => { root.name = 'one' })
    h.c.held.undo()
    h.c.hold((root: any) => { root.name = 'two' })
    expect(h.c.held.id).toBe(2)
    h.c.held.release()
    expect(h.got.map((b: any) => b.id)).toEqual([2])
    expect(h.root.name).toBe('two')
  })
})

describe('17. nested transactions inside the held step (HS1, HS13)', () => {
  it('17. a held transaction with kept and abandoned nested ones is undone whole', () => {
    const h = rig('both')
    const twin = rig('both')
    const before = show(h.c)
    const table = docTable(h.root)
    h.c.hold((root: any) => {
      root.name = 'outer'
      h.c.transaction(() => { root.tags.push('kept'); root.todos.shift() })
      h.c.transaction(() => { root.tags.push('gone'); root.scores.set('z', 1); return refuse('no') })
      try { h.c.transaction(() => { root.labels.add('zz'); throw boom }) } catch { /* caught on purpose */ }
      h.c.transaction(() => { h.c.transaction(() => { root.pinned = h.c.create(Todo, todo('deep')) }) })
    })
    expect(h.c.held.id).toBe(2)
    expect(h.c.held.undo()).toBe(true)
    expect(show(h.c)).toEqual(before)
    for (const [id, inst] of docTable(h.root)) expect(table.get(id)).toBe(inst)
    expect(docTable(h.root).size).toBe(table.size)
    expectTwin(h, twin)
  })

  it('17b. hasNetChange() inside a transaction that follows the undo starts at false, as on the twin', () => {
    const h = rig('listener')
    h.c.hold((root: any) => {
      expect(h.c.hasNetChange()).toBe(false)
      root.name = 'H'
      expect(h.c.hasNetChange()).toBe(true)
    })
    h.c.held.undo()
    h.c.transaction((root: any) => {
      expect(h.c.hasNetChange()).toBe(false) // nothing of the undone step is a net change of this one
      root.name = 'x'
      expect(h.c.hasNetChange()).toBe(true)
      root.name = 'b'
      expect(h.c.hasNetChange()).toBe(false)
    })
    expect(h.c.batchId).toBe(1) // no net change: no number
    expect(h.got).toHaveLength(0)
  })
})

describe('18. all or nothing (HS12)', () => {
  const later: Array<[string, (r: R) => void]> = [
    ['a committed transaction', r => { r.c.transaction((root: any) => { root.tags.push('later') }) }],
    ['a refused transaction', r => { r.c.transaction(() => refuse('no')) }],
    ['an unchanged transaction', r => { r.c.transaction((root: any) => { root.name = root.name }) }],
    ['a failed transaction', r => { try { r.c.transaction(() => { throw boom }) } catch { /* the failing kind throws */ } }],
    ['a custom signal', r => { r.gauge.set(5) }],
    ['an applyBatch', r => {
      const src: any = replicaOf(Doc, rig('plain').c, 'src')
      const out: any[] = []
      src.subscribe((b: any) => out.push(b))
      // src is at batch 1; its batches 2 and 3: the container holds number 2, the next batch it accepts is 3,
      // which is valid on its own (batch 2 writes another field)
      src.transaction((root: any) => { root.tags.push('from-src') })
      src.transaction((root: any) => { root.scores.set('s', 2) })
      r.c.applyBatch(copyOf(out[1]))
      expect(r.c.batchId).toBe(3)
    }],
  ]

  it.each(later)('18. after %s, undo() returns false and nothing moves; the step is still held and is released', (_name, kind) => {
    const r = rig('both')
    r.c.hold((root: any) => { root.name = 'H'; root.todos.shift() })
    const handle = r.c.held
    expect(handle.undoable).toBe(true)
    kind(r)
    expect(handle.undoable).toBe(false)
    const snapshot = JSON.stringify(r.c.getSnapshot())
    const id = r.c.batchId
    const last = r.c.lastBatch
    expect(handle.undo()).toBe(false)
    expect(JSON.stringify(r.c.getSnapshot())).toBe(snapshot)
    expect(r.c.batchId).toBe(id)
    expect(r.c.lastBatch).toBe(last)
    expect(r.c.held).toBe(handle)
    expect(r.got).toHaveLength(0)
    handle.release()
    expect(r.c.held).toBeUndefined()
    expect(r.got.map((b: any) => b.id)[0]).toBe(2)
    expect(r.root.name).not.toBe('b')
  })

  it('18b. a BATCH_GAP refused with the step held leaves undoable true and the undo works', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.name = 'H' })
    const handle = r.c.held
    expectCode(() => r.c.applyBatch({ id: 9, origin: 'x', patches: [{ op: 'replace', path: '/name', value: 'q' }] }), 'BATCH_GAP')
    expect(handle.undoable).toBe(true)
    expect(handle.undo()).toBe(true)
    expect(r.root.name).toBe('b')
  })
})

describe('19. a spent handle, and undo outside rest (HS11, HS15)', () => {
  it('19. after an undo or a release: undo() false, release() nothing, undoable false, id kept', () => {
    for (const how of ['undo', 'release']) {
      const r = rig('both')
      r.c.hold((root: any) => { root.name = 'H' })
      const handle = r.c.held
      if (how === 'undo') expect(handle.undo()).toBe(true)
      else handle.release()
      const snapshot = JSON.stringify(r.c.getSnapshot())
      expect([how, handle.undoable]).toEqual([how, false])
      expect([how, handle.undo()]).toEqual([how, false])
      expect(() => handle.release()).not.toThrow()
      expect(handle.id).toBe(2)
      expect(JSON.stringify(r.c.getSnapshot())).toBe(snapshot)
      // a spent handle does not touch the next step
      r.c.hold((root: any) => { root.name = 'next' })
      const next = r.c.held
      expect(handle.undo()).toBe(false)
      expect(r.c.held).toBe(next)
      expect(r.root.name).toBe('next')
      expect(next.undo()).toBe(true)
      expect(r.root.name).toBe(how === 'undo' ? 'b' : 'H')
    }
  })

  it('19b. inside a transaction: HOLD_NOT_AT_REST, nothing changes, the transaction goes on (and closes the undo as any root transaction)', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.name = 'H' })
    const handle = r.c.held
    r.c.transaction((root: any) => {
      expectCode(() => handle.undo(), 'HOLD_NOT_AT_REST')
      root.tags.push('t')
    })
    expect(r.root.tags.toArray()).toEqual(['x', 'y', 't'])
    expect(handle.undoable).toBe(false)
    expect(handle.undo()).toBe(false)
    expect(r.root.name).toBe('H')
  })

  it('19c. in the wake phase of the commit and from a computed: HOLD_NOT_AT_REST, and the step stays undoable', () => {
    const r = rig('listener')
    let caught: any
    r.c.autorun(() => {
      void r.root.name
      if (r.c.held !== undefined) {
        try { r.c.held.undo() } catch (e) { caught = e }
      }
    })
    r.c.hold((root: any) => { root.name = 'H' })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('HOLD_NOT_AT_REST')
    const handle = r.c.held
    expect(handle.undoable).toBe(true)
    const comp = r.c.computed(() => handle.undo())
    expectCode(() => comp.get(), 'HOLD_NOT_AT_REST')
    expect(handle.undoable).toBe(true)
    expect(r.root.name).toBe('H')
    expect(handle.undo()).toBe(true)
    expect(r.root.name).toBe('b')
  })
})

describe('20. a hydrate that throws at an undo (HS13 d)', () => {
  it('20. it goes to onError, the undo stands, the rest of the tree is exact', () => {
    const r = rig('listener')
    const fault = new Error('hydrate fault')
    r.c.hold((root: any) => { root.name = 'H'; root.todos.shift(); root.g.set(5) })
    const handle = r.c.held
    expect(r.root.g.n).toBe(5)
    Gauge.onHydrate = () => { Gauge.onHydrate = null; throw fault }
    let result: any
    expect(() => { result = handle.undo() }).not.toThrow()
    expect(result).toBe(true)
    expect(r.errors).toEqual([fault])
    expect(r.root.name).toBe('b')
    expect(r.root.todos.length).toBe(3)
    expect(r.c.batchId).toBe(1)
    expect(r.c.held).toBeUndefined()
    expect(handle.undoable).toBe(false)
    expect(r.got).toHaveLength(0)
    // the container is alive and well
    r.c.transaction((root: any) => { root.name = 'after' })
    expect(r.got.map((b: any) => b.id)).toEqual([2])
  })
})

describe('21. memory after an undo (HS17)', () => {
  it('21. what the step created and what it replaced are collectable after the undo; the container goes on', async () => {
    v8.setFlagsFromString('--expose-gc')
    const gc: () => void = vm.runInNewContext('gc')
    expect(typeof gc).toBe('function')
    const WeakRefCtor = (globalThis as any).WeakRef
    expect(typeof WeakRefCtor).toBe('function')
    const r = rig('listener')
    const refs: any[] = []
    const run = (): void => {
      const s = new Socket(9)
      refs.push(new WeakRefCtor(s))
      r.c.hold((root: any) => {
        const born = r.c.create(Todo, todo('born'))
        refs.push(new WeakRefCtor(born))
        root.todos.push(born)
        root.sock = s
        root.cfg = { theme: 'dark', sizes: [7] }
        refs.push(new WeakRefCtor(root.cfg))
      })
      expect(r.c.held.undo()).toBe(true)
    }
    run()
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setImmediate(resolve))
      gc()
    }
    expect(refs.map(x => x.deref())).toEqual([undefined, undefined, undefined])
    r.c.transaction((root: any) => { root.name = 'after' })
    expect(r.root.name).toBe('after')
  })

  it('21b. after an undo and after a release, no handle keeps the container state: a spent handle is not a retained step', async () => {
    v8.setFlagsFromString('--expose-gc')
    const gc: () => void = vm.runInNewContext('gc')
    const WeakRefCtor = (globalThis as any).WeakRef
    const r = rig('listener')
    const gone = new WeakRefCtor(r.root.archive.at(0))
    const handles: any[] = []
    r.c.hold((root: any) => { root.archive.splice(0, 1) })
    handles.push(r.c.held)
    r.c.held.release() // released: the removed instance is dropped
    r.c.hold((root: any) => { root.name = 'x' })
    handles.push(r.c.held)
    expect(r.c.held.undo()).toBe(true)
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setImmediate(resolve))
      gc()
    }
    expect(gone.deref()).toBeUndefined() // the handles are still referenced here, and hold nothing of it
    expect(handles).toHaveLength(2)
    expect(handles.every((h: any) => h.undoable === false)).toBe(true)
  })
})

describe('[C67b] 21b-parent. a parent removed by a held step is collectable after the release (HS17)', () => {
  it('21b-parent. the step moves a child out of its parent and removes the parent: after the release nothing keeps the parent (the moved child does not keep its link before)', async () => {
    v8.setFlagsFromString('--expose-gc')
    const gc: () => void = vm.runInNewContext('gc')
    expect(typeof gc).toBe('function')
    const WeakRefCtor = (globalThis as any).WeakRef
    expect(typeof WeakRefCtor).toBe('function')
    const c: any = createContainer(Tree, {
      input: { name: 'r', kids: [{ name: 'p', kids: [{ name: 'c', kids: [] }] }, { name: 'q', kids: [] }] } as any,
      origin: 'o',
    })
    c.subscribe(() => undefined)
    const root = c.root
    const child = root.kids.at(0).kids.at(0)
    const parentRef = new WeakRefCtor(root.kids.at(0))
    c.hold((r: any) => {
      const q = r.kids.at(1)
      q.kids.push(r.kids.at(0).kids.at(0)) // the child moves out of its parent
      r.kids.splice(0, 1) // the parent goes
    })
    expect(isAlive(child)).toBe(true)
    c.held.release()
    for (let i = 0; i < 5; i++) {
      await new Promise(resolve => setImmediate(resolve))
      gc()
    }
    expect(parentRef.deref()).toBeUndefined()
    expect(child.name).toBe('c') // the child, held here, is alive and in its new place
    expect(root.kids.at(0).kids.at(0)).toBe(child)
  })
})

describe('22. hold again (HS3, HS11)', () => {
  it('22. hold right after an undo and right after a release; an undo then another hold gives the next step the number', () => {
    const r = rig('both')
    r.c.hold((root: any) => { root.name = 'one' })
    expect(r.c.held.undo()).toBe(true)
    expect(r.c.held).toBeUndefined()
    expect(() => r.c.hold((root: any) => { root.name = 'two' })).not.toThrow()
    const second = r.c.held
    expect(second.id).toBe(2)
    expect(second.undoable).toBe(true)
    second.release()
    expect(() => r.c.hold((root: any) => { root.name = 'three' })).not.toThrow()
    const third = r.c.held
    expect(third.id).toBe(3)
    expect(third.undo()).toBe(true)
    expect(r.root.name).toBe('two')
    expect(r.c.batchId).toBe(2)
    expect(r.got.map((b: any) => b.id)).toEqual([2])
  })

  it('22b. a refused, a failed and an unchanged hold after an undo hold nothing and are not undoable', () => {
    const r = rig('listener')
    r.c.hold((root: any) => { root.name = 'one' })
    r.c.held.undo()
    expect(isRefusal(r.c.hold(() => refuse('no')))).toBe(true)
    expect(r.c.held).toBeUndefined()
    expect(thrown(() => r.c.hold(() => { throw boom }))).toBe(boom)
    r.c.hold((root: any) => { root.name = root.name })
    expect(r.c.held).toBeUndefined()
    expect(r.c.batchId).toBe(1)
  })
})
