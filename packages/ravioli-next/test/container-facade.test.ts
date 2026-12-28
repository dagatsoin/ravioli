/**
 * 2.0.0-alpha.2, A2-F: `instance.container` is a read facade (spec/RAVIOLI-NEXT.md, "2.0.0-alpha.2", rules A2-F1 to A2-F7 and the
 * epoch A2-B12; tests 1 to 12 of its list, in its order; the type test is test/types/container-facade.ts). Written before the code:
 * red until the facade exists (today `instance.container` is the Crafter container itself).
 *
 * R7 (docs/design/R7-STEP-CHANGES.md, section 3, test 17): `stepChanges` joins the member list (test 2), and test 13 reads it
 * from mutators. Written before the code: red until the facade passes `stepChanges` through.
 *
 * Time travel lot 2 (spec/TIME-TRAVEL.md, TL10b, TL20; "the tests of the parent read again"): `forkFrom` joins the reads, `fork`
 * and `applyPatches` are among the writers (seven), and test 12 reads the epoch of the container after a jump.
 *
 * Reading of the contract where it is silent (reported with the tests):
 *  - "the message names the member and its replacement": the message must contain the name of the member, and one word of the
 *    replacement of the migration table (transaction: action/acceptor; hold: awaited; applyBatch: mirror/restore; reconcile:
 *    restore/reset; held: awaited/getHydration; applyPatches: action/acceptor/rewindTo; fork: restore). The exact wording is the
 *    code's.
 *  - "its members are exactly the list of A2-F2 to A2-F4": the enumerable members (a `for in`, own or inherited) are the seventeen
 *    names of the interface `ReadContainer`; the seven writers exist (`in`) as own, NON enumerable properties.
 */
import { inspect } from 'util'
import { CrafterError, custom } from '@warfog/crafter'
import { build, createContainer, Fraktar, fraktarBase, fraktarInput, model, num, refuse, settle, str } from './queue-rig'
import type { Run } from './queue-rig'
import { crafterContainer, start } from './awaited-rig'
import { boardBase, boardInput, getSnapshot, is, nowOf, quiet } from './r5-rig'
import { bag, Item } from './rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const WRITERS = ['transaction', 'hold', 'applyBatch', 'reconcile', 'held', 'applyPatches', 'fork'] as const
const READS = [
  'activity', 'autorun', 'batchId', 'computed', 'create', 'createAtom', 'epoch', 'forkFrom', 'getHydration', 'getSnapshot', 'hasNetChange',
  'lastBatch', 'root', 'stepChanges', 'subscribe', 'tracker', 'untracked',
]
/** One word of the replacement the message must give (migration table of the contract). */
const REPLACEMENT: Record<string, RegExp> = {
  transaction: /action|acceptor/i,
  hold: /awaited/i,
  applyBatch: /mirror|restore/i,
  reconcile: /restore|reset/i,
  held: /awaited|getHydration/i,
  applyPatches: /action|acceptor|rewindTo/i,
  fork: /restore/i,
}

/** Calls (or reads) one of the seven writers on `container`. */
function touch(container: any, name: string): unknown {
  switch (name) {
    case 'transaction': return container.transaction(() => undefined)
    case 'hold': return container.hold(() => undefined)
    case 'applyBatch': return container.applyBatch({ id: 99, origin: 'x', patches: [] })
    case 'reconcile': return container.reconcile({})
    case 'applyPatches': return container.applyPatches([])
    case 'fork': return container.fork(() => undefined, { step: 0 })
    default: return container.held
  }
}

const caught = (fn: () => unknown): any => {
  try { fn() } catch (e) { return e }
  return undefined
}

/** What a refused write must not change. */
function shown(run: Run, batches: any[]): any {
  const { f } = run
  return {
    snapshot: JSON.stringify(getSnapshot(f.model)),
    step: f.stepId,
    batchId: f.container.batchId,
    last: f.lastProposal,
    journal: run.journal.length,
    batches: batches.length,
  }
}

const hero = (): Run => build(fraktarBase(), fraktarInput)

describe('the read facade (A2-F)', () => {
  // 1
  it('1. instance.container is the same frozen object at every read; without a transformation representationContainer is that object', () => {
    const { f } = hero()
    const c = f.container
    is(f.container, c)
    is(f.container, c)
    expect(Object.isFrozen(c)).toBe(true)
    is(f.representationContainer, c)
    // it is not the Crafter container the engine keeps (the field of rawContainer, test/rig.ts), nor a Crafter container's twin
    expect(typeof c.transaction).toBe('function')
    // a transformation: the representation container is the free container of V5, not the facade
    const shownRun = build(fraktarBase().setRepresentation(({ data }: any) => ({ hp: data.hp })), fraktarInput).f
    expect(Object.isFrozen(shownRun.container)).toBe(true)
    expect(shownRun.representationContainer === shownRun.container).toBe(false)
  })

  // 2
  it('2. its members are exactly the list of A2-F2 to A2-F4 (forkFrom among the reads), and the seven that write are not enumerable', () => {
    const { f } = hero()
    const c = f.container
    const enumerable: string[] = []
    for (const key in c) enumerable.push(key)
    expect(enumerable.sort()).toEqual([...READS].sort())
    for (const name of WRITERS) {
      expect(name in c).toBe(true)
      const own = Object.getOwnPropertyDescriptor(c, name)
      expect([name, own !== undefined]).toEqual([name, true])
      expect([name, own!.enumerable]).toEqual([name, false])
      expect(Object.keys(c)).not.toContain(name)
    }
    expect(typeof Object.getOwnPropertyDescriptor(c, 'held')!.get).toBe('function')
    // printing or comparing the facade calls none of them
    expect(() => inspect(c, { depth: 0 })).not.toThrow()
    expect(() => Object.entries(c)).not.toThrow()
    expect(() => ({ ...c })).not.toThrow()
    expect(() => Object.assign({}, c)).not.toThrow()
  })

  // 3
  it('3. transaction, hold, applyBatch, reconcile, applyPatches and fork throw CONTAINER_READ_ONLY at rest: the model, stepId, batchId, lastProposal and the journal are as before, no batch leaves; the message names the member and its replacement', async () => {
    const run = hero()
    const { f } = run
    await f.actions.hit(1)
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    const before = shown(run, batches)
    for (const name of ['transaction', 'hold', 'applyBatch', 'reconcile', 'applyPatches', 'fork']) {
      const error = caught(() => touch(f.container, name))
      expect([name, error instanceof CrafterError]).toEqual([name, true])
      expect([name, error.code]).toEqual([name, 'CONTAINER_READ_ONLY'])
      expect([name, error.message.includes(name)]).toEqual([name, true])
      expect([name, REPLACEMENT[name].test(error.message)]).toEqual([name, true])
      expect(shown(run, batches)).toEqual(before)
      is(f.lastProposal, before.last)
    }
    // the instance is not left in a state: the next action is presented as usual
    await f.actions.hit(1)
    expect(f.stepId).toBe(before.step + 1)
  })

  // 4
  it('4. held throws CONTAINER_READ_ONLY, at rest and while a step is held', async () => {
    const run = hero()
    const error = caught(() => touch(run.f.container, 'held'))
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe('CONTAINER_READ_ONLY')
    expect(error.message).toContain('held')
    expect(REPLACEMENT.held.test(error.message)).toBe(true)

    const writes: any[] = []
    const { f } = start(writes)
    void f.actions.setHP(5)
    await settle()
    expect(writes).toHaveLength(1) // the step is held: its awaited reaction has not ended
    expect(caught(() => f.container.getHydration())?.code).toBe('STEP_HELD')
    expect(caught(() => touch(f.container, 'held'))?.code).toBe('CONTAINER_READ_ONLY')
    for (const name of ['transaction', 'hold', 'applyBatch', 'reconcile', 'applyPatches', 'fork']) {
      expect([name, caught(() => touch(f.container, name))?.code]).toEqual([name, 'CONTAINER_READ_ONLY'])
    }
    writes[0].done()
    await settle()
    expect(caught(() => f.container.getHydration())).toBeUndefined()
  })

  // 5
  it('5. the same seven throw CONTAINER_READ_ONLY in a mutator (the mutation is in failed, N21; the other items go on), in an observer that wakes, in a computed and in a reaction; nothing is queued', async () => {
    type Where = 'mutator' | 'observer' | 'computed' | 'reaction'
    const wheres: Where[] = ['mutator', 'observer', 'computed', 'reaction']
    for (const where of wheres) {
      for (const name of WRITERS) {
        {
          const box: { f?: any; armed: boolean; seen: any[] } = { armed: false, seen: [] }
          const probe = (): void => {
            if (!box.armed) return
            try { touch(box.f.container, name) } catch (e) { box.seen.push(e) }
          }
          let factory: any = fraktarBase()
            .addAcceptor('probe', { mutator: () => { touch(box.f.container, name) } }) // an error of the acceptor: N21
            .addActions({ probe: () => [{ type: 'probe' }, { type: 'addHP', payload: 1 }] })
          if (where === 'reaction') factory = factory.addStepReaction({ runOnInit: false, do: probe })
          const run = build(factory, fraktarInput)
          const f = (box.f = run.f)
          if (where === 'observer') f.container.autorun(() => { void f.model.hp; probe() })
          if (where === 'computed') {
            const c = f.container.computed(() => { const hp = f.model.hp; probe(); return hp })
            f.container.autorun(() => { void c.get() })
          }
          const before = f.stepId
          if (where === 'mutator') {
            await f.actions.probe()
            const o = f.lastProposal
            expect(o.failed.map((x: any) => x.error?.code)).toEqual(['CONTAINER_READ_ONLY'])
            expect(o.accepted.map((x: any) => x.mutation.type)).toEqual(['addHP']) // the other items go on (N21)
            expect(f.model.hp).toBe(11)
            expect(f.stepId).toBe(before + 1)
          } else {
            box.armed = true
            await f.actions.hit(1)
            box.armed = false
            expect(box.seen.length).toBeGreaterThan(0)
            expect(box.seen.map(e => e?.code)).toEqual(box.seen.map(() => 'CONTAINER_READ_ONLY'))
            expect(f.stepId).toBe(before + 1) // nothing was opened, queued or doomed
          }
          await f.actions.heal(1)
          expect(f.stepId).toBe(before + 2)
          expect([where, name, run.journal.map((o: any) => o.status)]).toEqual([where, name, Array(run.journal.length).fill('stepped')])
        }
      }
    }
  })

  // 6
  it("6. the reads: root is instance.model; batchId and lastBatch follow the steps; activity is 'rest', then 'transaction' in a mutator and 'waking' in an observer; getSnapshot; getHydration throws STEP_HELD while a step is held", async () => {
    const seen: string[] = []
    const box: { f?: any } = {}
    const factory = fraktarBase()
      .addAcceptor('look', { mutator: () => { seen.push(box.f.container.activity) } })
      .addActions({ look: () => [{ type: 'look' }] })
    const run = build(factory, fraktarInput, { alwaysEmit: true })
    const f = (box.f = run.f)
    const c = f.container
    is(c.root, f.model)
    expect(c.batchId).toBe(0)
    expect(c.lastBatch).toBeUndefined()
    expect(c.activity).toBe('rest')
    expect(c.activity === 'rest').toBe(true) // before the autorun: the observer's first run is not a promise of the facade
    await f.actions.hit(1)
    expect(c.batchId).toBe(1)
    expect(c.lastBatch.id).toBe(1)
    expect(c.getSnapshot()).toEqual({ hp: 9, name: 'Fraktar', potions: 1 })
    expect(c.getHydration().batch).toBe(1)
    expect(c.getHydration().state).toBeDefined()
    c.autorun(() => { void f.model.hp; seen.push(`observer ${c.activity}`) })
    await f.actions.look()
    await f.actions.hit(1)
    expect(seen).toContain('transaction')
    expect(seen).toContain('observer waking')
    expect(c.activity).toBe('rest')
    expect(c.batchId).toBe(2)

    const writes: any[] = []
    const held = start(writes).f
    void held.actions.setHP(5)
    await settle()
    expect(caught(() => held.container.getHydration())?.code).toBe('STEP_HELD')
    writes[0].done()
    await settle()
    expect(held.container.getHydration().batch).toBe(1)
  })

  // 7
  it('7. the observers: subscribe receives one batch per step and none for a refused proposal; autorun, computed, tracker and untracked run as often as on a Crafter container given the same writes', async () => {
    const counters = (host: any, root: () => any): any => {
      const n = { auto: 0, comp: 0, track: 0, untracked: 0 }
      host.autorun(() => { n.auto++; void root().hp })
      const c = host.computed(() => { n.comp++; return root().hp })
      host.autorun(() => { void c.get() })
      const t = host.tracker(() => { n.track++ })
      t.track(() => root().hp)
      host.autorun(() => { n.untracked++; host.untracked(() => root().hp) })
      return n
    }
    const { f } = hero()
    const twin: any = crafterContainer(Fraktar, { input: { ...fraktarInput } })
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    const mine = counters(f.container, () => f.container.root)
    const theirs = counters(twin, () => twin.root)
    for (let i = 0; i < 3; i++) {
      await f.actions.hit(1)
      twin.transaction((m: any) => { m.hp -= 1 })
    }
    expect(batches).toHaveLength(3)
    await f.actions.hit(1000) // refused: DEAD
    expect(f.lastProposal.status).toBe('rejected')
    expect(batches).toHaveLength(3)
    expect(f.model.hp).toBe(7)
    expect(mine).toEqual(theirs)
    expect(mine.untracked).toBe(1)
  })

  // 8
  it('8. create builds a node inside a mutator; outside a step it throws WRITE_OUTSIDE_STEP', () => {
    const b = bag('p')
    expect(Object.isFrozen(b.instance.container)).toBe(true)
    b.instance.actions.raw({ type: 'add', payload: { label: 'x' } })
    expect(b.labels()).toEqual(['x'])
    expect(b.ids()[0]).toMatch(/^p:/)
    const error = caught(() => b.instance.container.create(Item, { label: 'y' }))
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe('WRITE_OUTSIDE_STEP')
    expect(b.labels()).toEqual(['x'])
  })

  // 9
  it('9. hasNetChange is false at rest and true in a mutator after a write; an atom of createAtom, observed by an autorun and reported changed in a mutator, wakes it once at the commit', async () => {
    const box: { f?: any; atom?: any; before?: boolean; after?: boolean } = {}
    const factory = fraktarBase()
      .addAcceptor('peek', { mutator: (m: any) => { box.before = box.f.container.hasNetChange(); m.hp += 1; box.after = box.f.container.hasNetChange() } })
      .addAcceptor('poke', { mutator: () => { box.atom.reportChanged() } })
      .addActions({ peek: () => [{ type: 'peek' }], poke: () => [{ type: 'poke' }] })
    const { f } = build(factory, fraktarInput)
    box.f = f
    expect(f.container.hasNetChange()).toBe(false)
    await f.actions.peek()
    expect(box.before).toBe(false)
    expect(box.after).toBe(true)
    expect(f.container.hasNetChange()).toBe(false)
    const atom = (box.atom = f.container.createAtom('tick'))
    expect(atom.name).toBe('tick')
    let runs = 0
    f.container.autorun(() => { runs++; atom.reportObserved() })
    expect(runs).toBe(1)
    const batchBefore = f.container.batchId
    await f.actions.poke()
    expect(runs).toBe(2) // once, at the commit
    expect(f.container.batchId).toBe(batchBefore) // an atom is outside the tree and the batches (AT1)
    expect(caught(() => atom.reportChanged())?.code).toBe('WRITE_OUTSIDE_STEP') // outside a transaction: a write that is refused
  })

  // 10
  it('10. a mirror made from getHydration() and fed by subscribe follows ten steps, a restore and a reset with no BATCH_GAP: equal snapshots after each (A2-F7)', async () => {
    const { f } = hero()
    const mirror: any = crafterContainer(Fraktar, { hydration: JSON.parse(JSON.stringify(f.container.getHydration())), origin: 'm' })
    const errors: unknown[] = []
    f.container.subscribe((b: any) => {
      try { mirror.applyBatch(JSON.parse(JSON.stringify(b))) } catch (e) { errors.push(e) }
    })
    const same = (): void => {
      expect(errors).toEqual([])
      expect(mirror.getSnapshot()).toEqual(f.container.getSnapshot())
      expect(mirror.batchId).toBe(f.container.batchId)
    }
    await f.actions.hit(1)
    same()
    const early = nowOf(f)
    for (let i = 0; i < 9; i++) {
      await (i % 3 === 0 ? f.actions.heal(1) : i % 3 === 1 ? f.actions.rename(`n${i}`) : f.actions.hit(1))
      same()
    }
    f.restore(early)
    expect(f.model.name).toBe('Fraktar')
    same()
    await f.actions.heal(2)
    f.reset(fraktarInput)
    expect(f.model.hp).toBe(10)
    same()
    await f.actions.hit(2)
    same()
    expect(mirror.getSnapshot()).toEqual({ hp: 8, name: 'Fraktar', potions: 1 })
  })

  // 11
  it('11. what remains: a field assigned outside a step throws WRITE_OUTSIDE_STEP, and so does the signal of a custom object outside an acceptor (A2-F6, CO2)', async () => {
    class Dial {
      n = 0
      listeners = new Set<(s: { n: number }) => void>()
      hydrate(s: { n: number }): void { this.n = s.n }
      subscribe(listener: (s: { n: number }) => void): () => void {
        this.listeners.add(listener)
        return () => { this.listeners.delete(listener) }
      }
      set(n: number): void { this.n = n; for (const l of [...this.listeners]) l({ n }) }
    }
    const Dialed = model('Dialed', { hp: num, label: str, dial: custom('Dial', Dial) })
    const f = createContainer(Dialed)
      .addAcceptor('setLabel', { mutator: (m: any, label: string) => { m.label = label } })
      .addActions({ setLabel: (label: string) => [{ type: 'setLabel', payload: label }] })
      .create({ hp: 1, label: 'a', dial: { $custom: 'Dial', state: { n: 1 } } })
    await f.actions.setLabel('b')
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    const error = caught(() => { f.model.hp = 3 })
    expect(error).toBeInstanceOf(CrafterError)
    expect(error.code).toBe('WRITE_OUTSIDE_STEP')
    expect(f.model.hp).toBe(1)
    expect(batches).toHaveLength(0)
    const step = f.stepId
    const batchId = f.container.batchId
    const signal = caught(() => f.model.dial.set(5))
    expect(signal).toBeInstanceOf(CrafterError)
    expect(signal.code).toBe('WRITE_OUTSIDE_STEP')
    expect(batches).toHaveLength(0)
    expect(f.container.batchId).toBe(batchId)
    expect(f.stepId).toBe(step)
    expect(f.model.dial.n).toBe(1)
  })

  // 12
  it('12. epoch on the facade is 0 until a jump; after a restore container.epoch is 1 and equals instance.epoch, after a reset 2, and the hydration carries it (TL20, TL21)', async () => {
    const { f } = build(boardBase(), boardInput())
    expect(f.container.epoch).toBe(0)
    expect(f.epoch).toBe(0)
    await f.actions.setCount(1)
    const given = nowOf(f)
    await f.actions.setCount(2)
    expect(f.container.epoch).toBe(0)
    f.restore(given)
    expect(f.epoch).toBe(1)
    expect(f.container.epoch).toBe(1)
    await f.actions.setCount(3)
    f.reset(boardInput())
    expect(f.epoch).toBe(2)
    expect(f.container.epoch).toBe(2)
    expect(f.container.getHydration().epoch).toBe(2)
    expect(Object.keys(f.container.getHydration()).sort()).toEqual(['batch', 'epoch', 'forkFrom', 'state'])
  })

  // 13. R7 design §3 test 17 (S4, S5), §7.4
  it('13. stepChanges in a mutator lists the writes of the mutations accepted before it and none of a refused one; the next proposal has another transaction', async () => {
    const box: { f?: any; seen: any[] } = { seen: [] }
    const factory = boardBase()
      .addAcceptor('refusedNote', { mutator: (m: any) => { m.note = 'n'; return refuse('NO') } })
      .addAcceptor('peek', { mutator: () => { box.seen.push(box.f.container.stepChanges()) } })
      .addActions({
        mixed: () => [{ type: 'setTitle', payload: 'T' }, { type: 'refusedNote' }, { type: 'peek' }],
        look: () => [{ type: 'peek' }],
      })
    const { f } = build(factory, boardInput())
    box.f = f
    expect(f.container.stepChanges()).toBeUndefined()

    const stepId: number = f.stepId
    await f.actions.mixed()
    expect(f.stepId).toBe(stepId + 1)
    expect(f.lastProposal.failed.map((x: any) => x.message)).toEqual([])
    expect(f.lastProposal.rejected.map((x: any) => x.mutation.type)).toEqual(['refusedNote'])
    expect(box.seen.length).toBe(1)
    const [first] = box.seen
    expect(first.slots.length).toBe(1)
    is(first.slots[0].node, f.model)
    expect([first.slots[0].key, first.slots[0].before]).toEqual(['title', 'Board'])
    expect(first.lists).toEqual([])
    expect([first.maps, first.sets]).toEqual([[], []])
    expect(first.slots[0].kind).toBe('str')
    expect(f.container.stepChanges()).toBeUndefined()

    await f.actions.look()
    expect(box.seen.length).toBe(2)
    expect(box.seen[1].slots).toEqual([])
    expect(box.seen[1].lists).toEqual([])
    expect([box.seen[1].maps, box.seen[1].sets]).toEqual([[], []])
    expect(typeof first.transaction).toBe('object')
    expect(typeof box.seen[1].transaction).toBe('object')
    expect(box.seen[1].transaction).not.toBe(first.transaction)

    // `look` changes nothing: the step stays, and each of its proposals is another transaction
    expect(f.stepId).toBe(stepId + 1)
    await f.actions.look()
    expect(f.stepId).toBe(stepId + 1)
    expect(box.seen.length).toBe(3)
    expect(typeof box.seen[2].transaction).toBe('object')
    expect(box.seen[2].transaction).not.toBe(box.seen[1].transaction)
    expect(box.seen[2].transaction).not.toBe(first.transaction)
  })
})
