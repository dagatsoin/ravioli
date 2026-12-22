/**
 * R5, the representation (V1 to V13; T1 to T21 of spec/RAVIOLI-NEXT.md, "Tests (lot R5)"). Written before any code: red by
 * construction, T-numbers as the contract gives them.
 *
 * Tags: `[C68]` needs a Crafter request of the contract (K4: `$id` and open keys in the representation container; K5: the root
 * reconciled with an entry); `[Q n]` rests on the provisional answer to question n for Daniel; `[SPEC-SILENT]` the contract does not
 * say, the most natural reading is written.
 */
import {
  accepted, boardBase, boardInput, build, collecting, counting, createFreeContainer, createObservableContainer, getSnapshot, is, isnt, kindOf, onModel,
  onRep, persist, quiet, repOf, settle, show, shown,
} from './r5-rig'
import type { Write } from './r5-rig'
import { rawContainer } from './rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const down = new Error('the database is down')

describe('the representation: declaration, creation, what a step shows', () => {
  it('T1 [V3] with no declaration the representation is the model, and its container is the model\'s', async () => {
    const { f } = build(boardBase(), boardInput())
    is(f.representation, f.model)
    is(f.representationContainer, f.container)
    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after') // a reader sees the step at its commit
  })

  it('T2 [V1][F1][F2] setRepresentation and setStaticRepresentation return a new factory and leave the one they were called on; addTransformation and addStaticTransformation are not members of a factory', () => {
    const base = boardBase()
    const withTr = base.setRepresentation(show)
    const withStatic = base.setStaticRepresentation(() => ({ fixed: true }))
    isnt(withTr, base)
    isnt(withStatic, base)
    expect(Object.isFrozen(withTr)).toBe(true)
    expect(Object.isFrozen(withStatic)).toBe(true)
    // the factory it was called on is unchanged: its instances have no representation of their own
    const plain = base.create(boardInput())
    expect(plain.representation).toBe(plain.model)
    const shownOne = withTr.create(boardInput())
    isnt(shownOne.representation, shownOne.model)
    expect('addTransformation' in base).toBe(false)
    expect('addStaticTransformation' in base).toBe(false)
    expect('addTransformation' in withTr).toBe(false)
    expect('addStaticTransformation' in withStatic).toBe(false)
  })

  it('T3 [V8][V9] at creation the transformation runs once, before the reactions that run at creation, which receive the representation', () => {
    const order: string[] = []
    const seen: any[] = []
    const c = counting(args => { order.push('transformation'); return show(args) })
    const run = build(
      boardBase().setRepresentation(c.fn).addStepReaction({
        do: (args: any) => { order.push('reaction'); seen.push({ rep: args.representation, title: args.representation.title }) },
      }),
      boardInput(),
    )
    expect(c.calls.n).toBe(1)
    expect(order).toEqual(['transformation', 'reaction'])
    expect(seen).toHaveLength(1)
    is(seen[0].rep, run.f.representation) // it exists when they run, and when create returns
    expect(seen[0].title).toBe('Board')
  })

  it('T4 [V2] the transformation receives the model itself and a frozen list of the control states', async () => {
    const { f, calls } = shown()
    await f.actions.setCount(3)
    expect(calls.n).toBe(2)
    for (const args of calls.args) {
      is(args.data, f.model)
      expect(Array.isArray(args.controlStates)).toBe(true)
      expect(Object.isFrozen(args.controlStates)).toBe(true)
    }
    expect([...calls.args[0].controlStates]).toEqual([])
    expect([...calls.args[1].controlStates]).toEqual(['POSITIVE'])
  })

  it('T5 [V6][V11] when the call returns the representation shows the step; a reader of the field that changed ran once, a reader of a field that did not change did not run', async () => {
    const { f } = shown()
    const count = onRep(f, () => f.representation.count)
    const title = onRep(f, () => f.representation.title)
    await f.actions.setCount(4)
    expect(f.representation.count).toBe(4)
    expect(count.runs()).toBe(2) // its first run, and once for the step
    expect(title.runs()).toBe(1)
  })

  it('T6 [V5] the representation is the same object after a step', async () => {
    const { f } = shown()
    const rep = f.representation
    const container = f.representationContainer
    await f.actions.setCount(1)
    await f.actions.addTodo('d')
    is(f.representation, rep)
    is(f.representationContainer, container)
    isnt(f.representationContainer, f.container) // a container of its own
  })

  it('T7 [V7] a proposal rejected, a proposal without net change and a discarded call: the transformation is not called and no reader of the representation runs', async () => {
    const { f, calls } = shown()
    const all = onRep(f, () => { void f.representation.count; void f.representation.title; void f.representation.todos.length })
    expect(calls.n).toBe(1) // the creation
    await f.actions.never() // rejected
    await f.actions.setCount(0) // no net change: the count is 0
    await f.actions.blocked() // discarded: not allowed
    expect(calls.n).toBe(1)
    expect(all.runs()).toBe(1)
  })

  it('T8 [V6] a step whose reaction proposes another step: the transformation runs once, its readers run once and see both steps', async () => {
    const c = counting()
    const run = build(
      boardBase().setRepresentation(c.fn).addStepReaction({
        runOnInit: false,
        when: accepted('setCount'),
        do: ({ actions }: any) => { void actions.setTitle('after') },
      }),
      boardInput(),
    )
    const { f } = run
    const seen: any[] = []
    const reader = onRep(f, () => { seen.push([f.representation.count, f.representation.title]) })
    await f.actions.setCount(1)
    expect(run.steps()).toEqual([['setCount 1'], ['setTitle after']])
    expect(c.calls.n).toBe(2) // the creation, and once for the chain
    expect(reader.runs()).toBe(2)
    expect(seen).toEqual([[0, 'Board'], [1, 'after']])
  })

  it('T9 [V6][V7] while an awaited reaction is waited for, the model and stepId show the step and the representation shows the state before; when it resolves the representation shows the step, after the batch has left', async () => {
    const writes: Write[] = []
    const c = counting()
    const { f } = build(boardBase().setRepresentation(c.fn).addStepReaction(persist(writes)), boardInput())
    const events: string[] = []
    f.container.subscribe(() => { events.push('batch') })
    onRep(f, () => { events.push(`rep:${f.representation.count}`) })
    const call = f.actions.setCount(5)
    await settle()
    expect(f.model.count).toBe(5)
    expect(f.stepId).toBe(1)
    expect(f.representation.count).toBe(0) // the state before the chain
    expect(c.calls.n).toBe(1)
    expect(events).toEqual(['rep:0'])
    writes[0].done()
    await call
    expect(f.representation.count).toBe(5)
    expect(events).toEqual(['rep:0', 'batch', 'rep:5'])
  })

  it('T10 [V7] a step that is undone: the transformation is not called, no reader of the representation ran, the representation is as before', async () => {
    const writes: Write[] = []
    const c = counting()
    const { f } = build(boardBase().setRepresentation(c.fn).addStepReaction(persist(writes)), boardInput(), { onError: () => undefined })
    const reader = onRep(f, () => { void f.representation.count })
    const before = repOf(f)
    const call = f.actions.setCount(5)
    await settle()
    writes[0].fail(down)
    await call
    expect(f.model.count).toBe(0) // undone
    expect(c.calls.n).toBe(1)
    expect(reader.runs()).toBe(1)
    expect(repOf(f)).toEqual(before)
  })

  it('T11 [V7] a step stands and the step its reactions proposed is undone: the transformation runs once and shows the first', async () => {
    const writes: Write[] = []
    const c = counting()
    const { f } = build(
      boardBase().setRepresentation(c.fn)
        .addStepReaction({ runOnInit: false, when: accepted('setCount'), do: ({ actions }: any) => { void actions.setTitle('later') } })
        .addStepReaction(persist(writes, { when: accepted('setTitle') })),
      boardInput(),
      { onError: () => undefined },
    )
    const call = f.actions.setCount(1)
    await settle()
    expect(f.representation.count).toBe(0) // the chain is not over: the second step waits for its save
    writes[0].fail(down)
    await call
    expect(f.model.title).toBe('Board') // the second step is undone
    expect(f.model.count).toBe(1)
    expect(c.calls.n).toBe(2) // the creation, and once for the chain
    expect(f.representation.count).toBe(1)
    expect(f.representation.title).toBe('Board')
  })

  it('T12 [V7][U12] a step that stands by STEP_NOT_UNDONE is shown', async () => {
    const writes: Write[] = []
    const { errors, options } = collecting()
    const c = counting()
    const { f } = build(boardBase().setRepresentation(c.fn).addStepReaction(persist(writes)), boardInput(), options)
    const call = f.actions.setCount(1)
    await settle()
    rawContainer(f).transaction((m: any) => { m.note = 'sneak' }) // a write outside the step: it can not be undone whole
    writes[0].fail(down)
    await call
    expect(errors.some(e => e?.code === 'STEP_NOT_UNDONE')).toBe(true)
    expect(f.model.count).toBe(1)
    expect(f.representation.count).toBe(1)
    expect(c.calls.n).toBe(2)
  })

  it('T13 [V6] a call that waited during a save is presented once the representation shows the step before it; the transformation runs after each of the two chains', async () => {
    const writes: Write[] = []
    const c = counting()
    const { f } = build(
      boardBase().setRepresentation(c.fn).addStepReaction(persist(writes, { when: accepted('setCount') })),
      boardInput(),
    )
    const log: any[] = []
    onRep(f, () => { log.push([f.representation.count, f.representation.title]) })
    const first = f.actions.setCount(1)
    const second = f.actions.setTitle('B') // waits behind the save
    await settle()
    expect(f.model.title).toBe('Board')
    writes[0].done()
    await first
    await second
    expect(c.calls.n).toBe(3) // the creation, then one run after each chain
    expect(log).toEqual([[0, 'Board'], [1, 'Board'], [1, 'B']])
  })

  it('T14 [V4] a static representation is called once, with the model and the actions; what it returns is the representation itself, a function in it included; it is not called after a step', async () => {
    const calls: any[] = []
    const returned = { label: 'static', say: () => 'hi' }
    const f: any = boardBase()
      .setStaticRepresentation((args: any) => { calls.push(args); return returned })
      .create(boardInput())
    expect(calls).toHaveLength(1)
    is(calls[0].data, f.model)
    is(calls[0].actions, f.actions)
    is(f.representation, returned) // the same reference: not copied, not made observable
    expect(f.representation.say()).toBe('hi')
    is(f.representationContainer, f.container)
    await f.actions.setCount(1)
    await f.actions.setTitle('x')
    expect(calls).toHaveLength(1)
    is(f.representation, returned)
  })

  it('T15 [V4] a factory with a static representation never calls its transformations', async () => {
    const a = counting()
    const b = counting()
    const first: any = boardBase().setRepresentation(a.fn).setStaticRepresentation(() => ({ fixed: 1 })).create(boardInput())
    const second: any = boardBase().setStaticRepresentation(() => ({ fixed: 2 })).setRepresentation(b.fn).create(boardInput())
    await first.actions.setCount(1)
    await second.actions.setCount(1)
    expect(a.calls.n).toBe(0)
    expect(b.calls.n).toBe(0)
    expect(first.representation.fixed).toBe(1)
    expect(second.representation.fixed).toBe(2)
  })

  it('T16 [V9] the representation a reaction receives shows the state before the chain', async () => {
    const seen: any[] = []
    const { f } = build(
      boardBase().setRepresentation(show).addStepReaction({
        runOnInit: false,
        when: accepted('setCount'),
        do: ({ representation, data }: any) => { seen.push({ rep: representation.count, data: data.count, same: representation === f.representation }) },
      }),
      boardInput(),
    )
    await f.actions.setCount(1)
    expect(seen).toEqual([{ rep: 0, data: 1, same: true }]) // a reaction reads its step in `data` and `outcome`
    expect(f.representation.count).toBe(1)
  })

  it('T17 [V5] nothing of the representation is in the batches, the snapshot or the hydration of the model; a write to the representation throws WRITE_OUTSIDE_STEP', async () => {
    const tag = 'only-in-the-representation'
    const { f } = build(
      boardBase().setRepresentation((args: any) => ({ ...show(args), tag })),
      boardInput(),
    )
    const batches: any[] = []
    f.container.subscribe((b: any) => { batches.push(b) })
    await f.actions.setCount(2)
    await f.actions.addTodo('d')
    expect(f.representation.tag).toBe(tag)
    expect(JSON.stringify(getSnapshot(f.model))).not.toContain(tag)
    expect(JSON.stringify(f.container.getHydration())).not.toContain(tag)
    expect(JSON.stringify(batches)).not.toContain(tag)
    expect(batches).toHaveLength(2)
    let code: string | undefined
    try { f.representation.count = 99 } catch (e: any) { code = e.code }
    expect(code).toBe('WRITE_OUTSIDE_STEP')
    expect(f.representation.count).toBe(2)
  })

  it('T18 [V5][Q 1] an observer of the representation container is not woken by a refused proposal nor by the control states; an observer of the model\'s container is not woken by the representation', async () => {
    const { f } = shown()
    // reads the representation, and what is observed with the instance's container
    const view = onRep(f, () => {
      void f.representation.title
      void f.stepId
      void f.controlStates
      void f.lastProposal
      void f.model.note
    })
    await f.actions.never() // a refused proposal: lastProposal moves
    await f.actions.setNote('x') // the model, stepId, lastProposal move; the representation does not show the note
    await f.actions.setCount(7) // the control states change; the title does not
    expect(view.runs()).toBe(1)
    // an observer of the model's container is not woken by a representation that changes
    const model = onModel(f, () => { void f.representation.title })
    await f.actions.setTitle('new')
    expect(f.representation.title).toBe('new')
    expect(model.runs()).toBe(1)
  })

  it('T19 [V5][SPEC-SILENT] a replica made from the hydration of the representation container and fed by its batches has the snapshot of the representation after each chain', async () => {
    const { f } = shown()
    const replica = createFreeContainer({ hydration: f.representationContainer.getHydration() })
    f.representationContainer.subscribe((b: any) => { replica.applyBatch(b) })
    const same = (): void => {
      expect(replica.container.getSnapshot()).toEqual(repOf(f))
      expect(replica.container.getHydration()).toEqual(f.representationContainer.getHydration())
    }
    same()
    await f.actions.setCount(3)
    same()
    await f.actions.addTodo('d')
    same()
    await f.actions.removeFirst()
    same()
    await f.actions.setNote('not shown')
    same()
    expect(replica.container.root).toBeDefined()
  })

  it('T20 [V10] the object the transformation returned is not kept: changing it afterwards changes nothing', async () => {
    const returned: any[] = []
    const { f } = shown({}, boardInput(), (args: any) => { const r = show(args); returned.push(r); return r })
    const reader = onRep(f, () => { void f.representation.count; void f.representation.todos.length })
    await f.actions.setCount(2)
    const before = repOf(f)
    returned.forEach(r => { r.count = 999; r.title = 'changed'; r.todos.push({ $id: 'z', label: 'z', done: true }) })
    expect(repOf(f)).toEqual(before)
    expect(reader.runs()).toBe(2)
    await f.actions.setTitle('next') // and the next run is made from the model, not from the object kept
    expect(f.representation.count).toBe(2)
    expect(f.representation.title).toBe('next')
  })

  it('T21 [V12][C68] a key appears, disappears and comes back; a key is null then an object then null; a reader of an absent key wakes when it appears; a key that changes kind is replaced', async () => {
    const shapes: Array<Record<string, unknown>> = [
      { title: 'x' }, // 0: absent
      { title: 'x', extra: 'now' }, // 1: appears
      { title: 'x' }, // 2: disappears
      { title: 'x', extra: 'back' }, // 3: comes back
      { title: 'x', extra: null }, // 4: null
      { title: 'x', extra: { deep: 1 } }, // 5: an object
      { title: 'x', extra: null }, // 6: null again
      { title: 'x', extra: 5 }, // 7: a number
      { title: 'x', extra: 'str' }, // 8: another kind
    ]
    const { f } = shown({}, boardInput(), ({ data }: any) => shapes[data.count])
    const log: string[] = []
    const reader = onRep(f, () => { log.push(kindOf(f.representation.extra)) })
    for (let n = 1; n < shapes.length; n++) await f.actions.setCount(n)
    expect(log).toEqual([
      'undefined', 'string:now', 'undefined', 'string:back', 'null', 'object', 'null', 'number:5', 'string:str',
    ])
    expect(reader.runs()).toBe(shapes.length)
  })
})
