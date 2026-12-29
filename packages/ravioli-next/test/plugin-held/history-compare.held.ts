/**
 * PLUGIN, NOT THE CORE, AND NOT RUN (the name is no `.test.ts`). The tests of `history-compare.test.ts` of lot 4 (commits
 * fede040, e9c508e; P19 to P26), whole: `history.compareTo` is not the core's (spec/K1-OPEN-HISTORY.md, j)). Bodies as lot 4
 * wrote them.
 *
 * CONTRACT-QUESTION: j) counts 12 tests in this file, on their titles; it has 13 declarations (68 is then 69, the plugin's 29
 * are 30). All 13 are here.
 */
import { frozen } from '@warfog/crafter'
import { code, copy, counts, stepOf } from '../history-rig'
import { createContainer, model, str } from '../rig'
import { batchesOf, boardBase, is, persist, quiet as silence, settle, thrown } from '../r5-rig'
import type { Write } from '../r5-rig'
import { pred, quiet, twin } from './rig'

beforeEach(silence)
afterEach(() => { jest.restoreAllMocks() })

const lessStamp = (patches: any[]): any[] => copy(patches.filter((p: any) => p.path !== '/stamp'))

/** A JSON value with the keys of every object in the reverse order; lists keep theirs. */
const reversed = (v: any): any => {
  if (Array.isArray(v)) return v.map(reversed)
  if (v === null || typeof v !== 'object') return v
  return Object.fromEntries(Object.keys(v).reverse().map(k => [k, reversed(v[k])]))
}

const Holder = model('Holder', { title: str, bag: frozen({} as any) })
const holderInput = (): any => ({ title: '', bag: {} })
const holder = (): any =>
  (createContainer(Holder) as any)
    .addAcceptor('put', { mutator: (m: any, bag: any) => { m.bag = bag } })
    .addActions({ put: (bag: any) => [{ type: 'put', payload: bag }] })

describe('plugin: compareTo, is my step the one these patches make?', () => {
  it('P19 [TL9] the same step: equal, the four keys, a read that wakes nobody', async () => {
    const run = pred()
    const f: any = run.f
    const t: any = twin().f
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(1))
    const kept = batchesOf(f.container)

    let r: any
    expect(quiet(run, () => { r = f.history.compareTo(0, b.patches) })).toBeUndefined()
    expect(Object.keys(r).sort()).toEqual(['equal', 'from', 'mine', 'theirs'])
    expect(r.from).toBe(0)
    expect(r.equal).toBe(true)
    is(r.theirs, b.patches)
    expect(r.mine).toEqual(b.patches)
    expect(kept).toHaveLength(0)
  })

  it('P20 [TL9] another value: not equal', async () => {
    const f: any = pred().f
    const t: any = twin().f
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(2))
    expect(f.history.compareTo(0, b.patches).equal).toBe(false)
  })

  it('P21 [TL9] the same change of the model by another proposal is not the same step', async () => {
    const f: any = pred({ origin: 'f' }).f
    const t: any = twin({ origin: 'a' }).f
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(1))
    const r = f.history.compareTo(0, b.patches)
    expect(lessStamp(r.mine)).toEqual(lessStamp(b.patches))
    expect(r.equal).toBe(false)
  })

  it('P22 [TL9] the length counts', async () => {
    const f: any = pred().f
    const t: any = twin().f
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.compose((a: any) => [a.setCount(1), a.setTitle('x')]))
    expect(f.history.compareTo(0, b.patches).equal).toBe(false)
  })

  it('P22 [TL9] the order counts', async () => {
    const f: any = pred().f
    const t: any = twin().f
    await f.compose((a: any) => [a.setCount(1), a.setTitle('x')])
    const b = await stepOf(t, t => t.compose((a: any) => [a.setTitle('x'), a.setCount(1)]))
    expect(f.history.compareTo(0, b.patches).equal).toBe(false)
  })

  it('P23 [TL9] by value, not by identity nor by the order of keys; an array item by item; one key more is not equal', async () => {
    const f: any = pred({}, holder(), holderInput()).f
    const t: any = twin({}, holder(), holderInput()).f
    const bag = { n: 1, list: [1, 2, 3] }
    await f.actions.put(bag)
    const b = await stepOf(t, t => t.actions.put(bag))
    const equal = (theirs: any): boolean => f.history.compareTo(0, theirs).equal

    expect(equal(reversed(copy(b.patches)))).toBe(true)

    const swapped = copy(b.patches)
    const list = swapped.find((p: any) => p.path !== '/stamp').value.list
    ;[list[0], list[1]] = [list[1], list[0]]
    expect(equal(swapped)).toBe(false)

    const more = copy(b.patches)
    ;(more.find((p: any) => p.path !== '/stamp') as any).extra = true
    expect(equal(more)).toBe(false)
  })

  it('P23 [TL9; TL37 of lot 3] a field of the stamp that is not known is not compared; a known one is', async () => {
    const f: any = pred().f
    const t: any = twin().f
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(1))
    const extended = (): any => {
      const theirs = copy(b.patches)
      const stamp = theirs.find((p: any) => p.path === '/stamp').value
      stamp.extra = { deep: [1] }
      stamp.on.more = 'x'
      return theirs
    }
    const stampIn = (patches: any[]): any => patches.find((p: any) => p.path === '/stamp').value

    const theirs = extended()
    const r = f.history.compareTo(0, theirs)
    expect(r.equal).toBe(true)
    is(r.theirs, theirs)
    expect(stampIn(r.theirs).extra).toEqual({ deep: [1] })
    expect(stampIn(r.theirs).on.more).toBe('x')

    const otherNumber = extended()
    stampIn(otherNumber).n += 1
    expect(f.history.compareTo(0, otherNumber).equal).toBe(false)

    const otherPosition = extended()
    stampIn(otherPosition).on.step += 1
    expect(f.history.compareTo(0, otherPosition).equal).toBe(false)
  })

  it('P24 [TL9; Finding 26] a step that creates a node, one origin: equal', async () => {
    const f: any = pred().f
    const t: any = twin().f
    await f.actions.addTodo('d')
    const b = await stepOf(t, t => t.actions.addTodo('d'))
    expect(f.history.compareTo(0, b.patches).equal).toBe(true)
  })

  it('P24 [TL9; Finding 26] a step that creates a node, two origins: not equal, the /stamp patches apart too', async () => {
    const f: any = pred({ origin: 'f' }).f
    const t: any = twin({ origin: 'a' }).f
    await f.actions.addTodo('d')
    const b = await stepOf(t, t => t.actions.addTodo('d'))
    const r = f.history.compareTo(0, b.patches)
    expect(r.equal).toBe(false)
    expect(lessStamp(r.mine)).not.toEqual(lessStamp(r.theirs))
  })

  /** The batches of the steps 4 and 5 of a board that does not predict, five steps `setCount(1)` to `setCount(5)`. */
  async function authority(): Promise<{ b4: any; b5: any }> {
    const t: any = twin().f
    await counts(t, 3)
    const b4 = await stepOf(t, t => t.actions.setCount(4))
    const b5 = await stepOf(t, t => t.actions.setCount(5))
    return { b4, b5 }
  }

  it.each<[string, () => any]>([['predicting', () => pred()], ['stand-alone', () => twin()]])(
    'P25 [TL9] where it reads, %s: any entry of the path, above the position too',
    async (_name, make) => {
      const f: any = make().f
      await counts(f, 5)
      const { b4, b5 } = await authority()

      const r = f.history.compareTo(4, b5.patches)
      expect([r.from, r.equal]).toEqual([4, true])
      expect(r.mine).toEqual(b5.patches)
      expect(code(() => f.history.compareTo(5, []))).toBe('OUT_OF_BUFFER')
      f.rewindTo(1)
      expect(f.history.compareTo(3, b4.patches).equal).toBe(true)

      for (const call of [
        () => f.history.compareTo(-1, []), () => f.history.compareTo(1.5, []), () => f.history.compareTo('1', []),
        () => f.history.compareTo(1), () => f.history.compareTo(1, {}),
      ]) expect(thrown(call)?.code).toBe('INVALID_VALUE')
    },
  )

  it('P25 [TL9] an entry that left the history: OUT_OF_BUFFER', async () => {
    const f: any = pred({ history: 3 }).f
    await counts(f, 5)
    f.confirm(5)
    expect(code(() => f.history.compareTo(1, []))).toBe('OUT_OF_BUFFER')
  })

  it('P25 [TL9] the entry of a held step, on a stand-alone instance: INSTANCE_BUSY', async () => {
    const writes: Write[] = []
    const f: any = twin({}, boardBase().addStepReaction(persist(writes))).f
    const call = f.actions.setCount(1)
    await settle()
    expect(code(() => f.history.compareTo(0, []))).toBe('INSTANCE_BUSY')
    writes[0].done()
    await call
  })

  it('P26 [TL9] a plain read: a computed that calls it does not run again at a later step; an observer may call it', async () => {
    const f: any = pred().f
    const t: any = twin().f
    await f.actions.setCount(1)
    const b = await stepOf(t, t => t.actions.setCount(1))

    let runs = 0
    const computed = f.container.computed(() => { runs++; return f.history.compareTo(0, b.patches).equal })
    f.container.autorun(() => { void computed.get() })
    expect(computed.get()).toBe(true)
    const before = runs

    let armed = false
    const told: boolean[] = []
    f.container.autorun(() => {
      if (f.model.count === 2 && armed) {
        armed = false
        told.push(f.history.compareTo(0, b.patches).equal)
      }
    })
    armed = true
    await f.actions.setCount(2)
    expect(told).toEqual([true])
    expect(runs).toBe(before)
  })
})
