/**
 * autorun and a first run that throws (spec/API.md T26; R3 arbitration section 12.4, K1). An autorun that is the outer
 * wake phase drains the queue of transactions and sweeps the dead channels when it ends, whether its run returns or throws.
 */
import { createContainer } from '../../src'
import { Board, todo } from './fixtures'

const boom = new Error('boom')

const rig = (errors: unknown[] = []): any => {
  const c: any = createContainer(Board, {
    input: { name: 'b', todos: [todo('t0')], archive: [], tags: ['x', 'y'] } as any,
    onError: (e: unknown) => { errors.push(e) },
  })
  return { c, root: c.root }
}

describe('autorun that throws: the queued transactions still run (T26)', () => {
  // 44
  it('44. a transaction queued in the first run of an autorun that throws has run when autorun has thrown', () => {
    const { c, root } = rig()
    let queued: any = 'unset'
    expect(() => c.autorun(() => {
      void root.name
      queued = c.transaction(() => { root.tags.push('q') })
      throw boom
    })).toThrow(boom)
    expect(queued).toBeUndefined() // T26: queued, returns undefined
    expect(root.tags.toArray()).toEqual(['x', 'y', 'q'])
  })

  // 45
  it('45. the same, several queued transactions, in order, and one of them that throws goes to onError', () => {
    const errors: unknown[] = []
    const { c, root } = rig(errors)
    const bad = new Error('bad')
    expect(() => c.autorun(() => {
      c.transaction(() => { root.tags.push('1') })
      c.transaction(() => { root.tags.push('2'); throw bad })
      c.transaction(() => { root.tags.push('3') })
      throw boom
    })).toThrow(boom)
    expect(errors).toEqual([bad])
    expect(root.tags.toArray()).toEqual(['x', 'y', '1', '3'])
  })

  // 46
  it('46. pin: a transaction queued in a later run (a wake) that throws has run when the write that woke it returns', () => {
    const { c, root } = rig()
    let armed = false
    c.autorun(() => {
      void root.name
      if (!armed) return
      c.transaction(() => { root.tags.push('q') })
      throw boom
    })
    armed = true
    try { c.transaction(() => { root.name = 'a' }) } catch (e) { /* the error of the run, whatever the contract */ }
    expect(root.tags.toArray()).toEqual(['x', 'y', 'q'])
  })

  // 47
  it('47. pin: a first run that returns drains its queued transaction (the ordinary case)', () => {
    const { c, root } = rig()
    c.autorun(() => { void root.name; c.transaction(() => { root.tags.push('q') }) })
    expect(root.tags.toArray()).toEqual(['x', 'y', 'q'])
  })

  // 48
  it('48. a first run that throws leaves the container usable: the next write is not stuck behind a queue, the queued one runs once', () => {
    const { c, root } = rig()
    expect(() => c.autorun(() => { c.transaction(() => { root.tags.push('q') }); throw boom })).toThrow(boom)
    const seen: string[] = []
    c.autorun(() => { seen.push(root.name) })
    c.transaction(() => { root.name = 'n' })
    expect(seen).toEqual(['b', 'n'])
    expect(root.tags.toArray()).toEqual(['x', 'y', 'q'])
  })
})

describe('autorun that throws: the dead channels are swept', () => {
  // 49
  it('49. pin (green today, the sweep is also reached by other paths): a channel freed in the first run of an autorun that throws is swept when autorun has thrown', () => {
    const { c, root } = rig()
    expect(() => c.autorun(() => {
      const inner = c.autorun(() => { void root.name })
      inner() // the channel of `name` has no observer now: a candidate for the sweep
      throw boom
    })).toThrow(boom)
    expect(root.$c.freeCand).toHaveLength(0)
  })

  // 50
  it('50. pin: the same with a first run that returns', () => {
    const { c, root } = rig()
    c.autorun(() => {
      const inner = c.autorun(() => { void root.name })
      inner()
    })
    expect(root.$c.freeCand).toHaveLength(0)
  })
})
