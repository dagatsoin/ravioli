/**
 * One shape per batch kind (lot 2 of time travel, M-fork-3). Speed cannot be tested reliably, so the test checks the
 * shape: a batch has the V8 hidden class of an object written as ONE literal with the same keys in the same order. A field
 * added after the literal (`epoch`, `inverse`, the fork's `epoch`, `forkFrom`, `base`) gives the batch another hidden
 * class. Written before the fix.
 *
 * The keys and their order are asserted as they are today: the wire does not change. The values of each reference literal
 * have the types of those of the batch.
 */
import v8 from 'node:v8'
import { ERig, last, nameStep, rig } from './epoch-rig'

v8.setFlagsFromString('--allow-natives-syntax')
// built after the flag is set: the natives syntax is read when the function is compiled
const sameMap = new Function('a', 'b', 'return %HaveSameMap(a, b)') as (a: object, b: object) => boolean

const base = (): any => ({ epoch: 0, id: 0 })

/** The keys of `batch` in their order, then its shape against the one-literal `reference`. */
function expectShape(batch: any, reference: any): void {
  expect(Object.keys(batch)).toEqual(Object.keys(reference))
  expect(sameMap(batch, reference)).toBe(true)
}

/** Two successive steps of `r`: the two batches they build. */
function twoSteps(r: ERig): [any, any] {
  nameStep(r, 'a')
  const first = last(r)
  nameStep(r, 'b')
  const second = last(r)
  expect(second).not.toBe(first)
  return [first, second]
}

/** A container in epoch 1, by an empty fork. */
function inEpoch1(mode: 'listener' | 'inverse'): ERig {
  const r = rig(mode)
  r.c.fork(() => {}, { step: 0 })
  expect(r.c.epoch).toBe(1)
  return r
}

describe('one shape per batch kind', () => {
  it('control of the check: two literals of the same keys share a map, a field added after a literal does not', () => {
    const grown: any = { a: 1 }
    grown.b = 2
    expect(sameMap({ a: 1, b: 2 }, { a: 3, b: 4 })).toBe(true)
    expect(sameMap(grown, { a: 1, b: 2 })).toBe(false)
  })

  describe('step batches', () => {
    it('(a) epoch 0, no inverse', () => {
      const [first, second] = twoSteps(rig('listener'))
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) expectShape(b, { id: 1, origin: 'o', patches: [] })
    })

    it('(b) epoch 1, no inverse', () => {
      const [first, second] = twoSteps(inEpoch1('listener'))
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) expectShape(b, { id: 1, origin: 'o', patches: [], epoch: 1 })
    })

    it('(c) epoch 0, inverse', () => {
      const [first, second] = twoSteps(rig('inverse'))
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) expectShape(b, { id: 1, origin: 'o', patches: [], inverse: [] })
    })

    it('(d) epoch 1, inverse', () => {
      const [first, second] = twoSteps(inEpoch1('inverse'))
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) expectShape(b, { id: 1, origin: 'o', patches: [], epoch: 1, inverse: [] })
    })
  })

  describe('(e) fork batches', () => {
    /** A fork that changes the name: its batch is the one `prepare` built, with the fields of the fork. */
    const forkChanging = (r: ERig, name: string): any => {
      r.c.fork(() => { r.root.name = name }, { step: 0 })
      const b = last(r)
      expect(b.patches.length).toBeGreaterThan(0)
      return b
    }
    /** A fork that changes nothing: the batch with no patch, built by fork.ts itself (EP9). */
    const forkEmpty = (r: ERig): any => {
      r.c.fork(() => {}, { step: 0 })
      const b = last(r)
      expect(b.patches).toEqual([])
      return b
    }

    it('(e1) a fork with changes from epoch 0, no inverse', () => {
      const b = forkChanging(rig('listener'), 'forked')
      expectShape(b, { id: 0, origin: 'o', patches: [], epoch: 1, forkFrom: 0, base: base() })
    })

    it('(e2) a fork with changes from epoch 0, inverse', () => {
      const b = forkChanging(rig('inverse'), 'forked')
      expectShape(b, { id: 0, origin: 'o', patches: [], inverse: [], epoch: 1, forkFrom: 0, base: base() })
    })

    it('(e3) two forks with changes from epoch 1 and 2, no inverse', () => {
      const r = inEpoch1('listener')
      const first = forkChanging(r, 'one')
      const second = forkChanging(r, 'two')
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) expectShape(b, { id: 0, origin: 'o', patches: [], epoch: 2, forkFrom: 0, base: base() })
    })

    it('(e4) two forks with changes from epoch 1 and 2, inverse', () => {
      const r = inEpoch1('inverse')
      const first = forkChanging(r, 'one')
      const second = forkChanging(r, 'two')
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) {
        expectShape(b, { id: 0, origin: 'o', patches: [], epoch: 2, inverse: [], forkFrom: 0, base: base() })
      }
    })

    it('(e5) two empty forks, no inverse', () => {
      const r = rig('listener')
      const first = forkEmpty(r)
      const second = forkEmpty(r)
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) expectShape(b, { id: 0, epoch: 1, origin: 'o', patches: [], forkFrom: 0, base: base() })
    })

    it('(e6) two empty forks, inverse', () => {
      const r = rig('inverse')
      const first = forkEmpty(r)
      const second = forkEmpty(r)
      expect(sameMap(first, second)).toBe(true)
      for (const b of [first, second]) {
        expectShape(b, { id: 0, epoch: 1, origin: 'o', patches: [], forkFrom: 0, base: base(), inverse: [] })
      }
    })
  })
})
