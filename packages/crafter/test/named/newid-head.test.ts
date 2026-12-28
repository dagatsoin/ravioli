/**
 * The head of the default ids above epoch 0 (spec/NEWID-BYTES.md, tests NB-T1 to NB-T6 of section 5). It reads `c.core`
 * (`idHead`, `idHeadEpoch`), as held-id-index-internals.test.ts reads its internals. Written before the code.
 *
 * "Mints" is a step with no key that pushes one new node into the tree: one id, and a net change. "A head planted" is
 * `core.idHead = 'X:9.'` written after a first mint in epoch 1, `idHeadEpoch` left as it is.
 *
 * Red on 82502cc: NB-T1, NB-T2, NB-T3, NB-T4. Green before and after (pins): NB-T4p, NB-T5, NB-T6.
 */
import { createContainer, idOf } from '../../src'
import { Board, boardRig, copyOf, replicaOf, Rig, Todo, todo } from './fixtures'

/** A step that creates `n` todos and pushes them in `root.todos`; returns their ids. No options: the default key. */
function mint(c: any, n = 1, options?: { key?: string | number }): string[] {
  return c.transaction(() => {
    const out: string[] = []
    for (let i = 0; i < n; i++) {
      const t = c.create(Todo, todo(`m${i}`))
      c.root.todos.push(t)
      out.push(idOf(t))
    }
    return out
  }, options)
}

/** A landing that changes nothing: the next epoch, at step `step`. */
const land = (c: any, step = 0): void => { c.fork(() => {}, { step }) }

/** A rig in epoch 1, at step 0. */
function inEpoch1(origin = 'o'): Rig {
  const r = boardRig({ origin })
  land(r.c)
  expect(r.c.epoch).toBe(1)
  return r
}

const headOf = (c: any): [unknown, unknown] => [c.core.idHead, c.core.idHeadEpoch]

describe('NB-T1: the prefix is read from the head, not built again', () => {
  it('NB-T1 [NB1] after a first mint in epoch 1, a head planted is the head of the next id', () => {
    const { c } = inEpoch1()
    expect(mint(c)).toEqual(['o:1.1:0'])
    c.core.idHead = 'X:9.'
    expect(mint(c)).toEqual(['X:9.2:0'])
  })
})

describe('NB-T2: the text of the head and its epoch', () => {
  it('NB-T2 [NB2] after the first mint in epoch 1 the head is o:1. and its epoch 1', () => {
    const { c } = inEpoch1()
    mint(c)
    expect(headOf(c)).toEqual(['o:1.', 1])
  })

  it('NB-T2 [NB2] the head holds the origin escaped', () => {
    const { c } = inEpoch1('a:b\\c')
    const ids = mint(c)
    expect(headOf(c)).toEqual(['a\\:b\\\\c:1.', 1])
    expect(ids).toEqual(['a\\:b\\\\c:1.1:0'])
  })
})

describe('NB-T3: nothing is built where nothing is needed', () => {
  const nothingBuilt = (c: any): void => { expect(headOf(c)).toEqual(['', 0]) }

  it('NB-T3 [NB3] steps that mint in epoch 0, with and without a key', () => {
    const { c } = boardRig({ origin: 'o' })
    expect(mint(c)).toEqual(['o:1:0'])
    expect(mint(c, 1, { key: 'k' })).toEqual(['o:k:0'])
    expect(c.epoch).toBe(0)
    nothingBuilt(c)
  })

  it('NB-T3 [NB3] a landing with no key that pushes a node', () => {
    const { c } = boardRig({ origin: 'o' })
    expect(c.fork(() => mint(c), { step: 0 })).toEqual(['o:1.0:0'])
    expect(c.epoch).toBe(1)
    nothingBuilt(c)
  })

  it('NB-T3 [NB3] a landing under a key that pushes a node', () => {
    const { c } = boardRig({ origin: 'o' })
    expect(c.fork(() => mint(c), { step: 0, key: 'k' })).toEqual(['o:k:0'])
    expect(c.epoch).toBe(1)
    nothingBuilt(c)
  })

  it('NB-T3 [NB3] a step under a key given that mints in epoch 1', () => {
    const { c } = inEpoch1()
    expect(mint(c, 1, { key: 'k' })).toEqual(['o:k:0'])
    nothingBuilt(c)
  })

  it('NB-T3 [NB3] a step with no key in epoch 1 that mints nothing', () => {
    const { c, root } = inEpoch1()
    c.transaction(() => { root.name = 'x' })
    expect(c.batchId).toBe(1)
    nothingBuilt(c)
  })
})

// ---- the three scenarios of NB-T4 and NB-T4p -----------------------------------------------------------------------

/** (i) A head planted in epoch 1, then a second landing. */
function plantedThenLanded(): any {
  const { c } = inEpoch1()
  expect(mint(c)).toEqual(['o:1.1:0'])
  c.core.idHead = 'X:9.'
  land(c)
  expect([c.epoch, c.batchId]).toEqual([2, 0])
  return c
}

/** (ii) A container made from a hydration in epoch 2 at batch 3. */
function hydratedInEpoch2(): any {
  const { c } = inEpoch1()
  land(c, 3)
  const h: any = copyOf(c.getHydration())
  expect([h.epoch, h.batch]).toEqual([2, 3])
  return createContainer(Board, { hydration: h, origin: 'o' })
}

/** (iii) A replica of origin r that applied a fork batch: epoch 1, batch 4. */
function replicaAfterAFork(): any {
  const src = boardRig({ origin: 'o' })
  const replica: any = replicaOf(Board, src.c, 'r')
  src.c.fork(() => { src.root.name = 'forked' }, { step: 4 })
  replica.applyBatch(copyOf(src.batches[src.batches.length - 1]))
  expect([replica.epoch, replica.batchId]).toEqual([1, 4])
  return replica
}

describe('NB-T4: the head follows the epoch', () => {
  it('NB-T4 [NB2] (i) a head planted, a second landing, a mint: the head is o:2. of epoch 2', () => {
    const c = plantedThenLanded()
    mint(c)
    expect(headOf(c)).toEqual(['o:2.', 2])
  })

  it('NB-T4 [NB2] (ii) a container hydrated in epoch 2, a mint: the head is o:2. of epoch 2', () => {
    const c = hydratedInEpoch2()
    mint(c)
    expect(headOf(c)).toEqual(['o:2.', 2])
  })

  it('NB-T4 [NB2] (iii) a replica that applied a fork batch, a mint: the head is r:1. of epoch 1', () => {
    const c = replicaAfterAFork()
    mint(c)
    expect(headOf(c)).toEqual(['r:1.', 1])
  })
})

describe('NB-T4p: the ids of the same three scenarios', () => {
  it('NB-T4p [NB2] (i) a head built for another epoch is not used: o:2.1:0', () => {
    expect(mint(plantedThenLanded())).toEqual(['o:2.1:0'])
  })

  it('NB-T4p [NB2] (ii) a container hydrated in epoch 2 at batch 3 mints o:2.4:0', () => {
    expect(mint(hydratedInEpoch2())).toEqual(['o:2.4:0'])
  })

  it('NB-T4p [NB2] (iii) a replica that applied a fork batch mints r:1.5:0', () => {
    expect(mint(replicaAfterAFork())).toEqual(['r:1.5:0'])
  })
})

describe('NB-T5: ids to the character', () => {
  it('NB-T5 epoch 0, default key: o:1:0, o:1:1, o:1:2 in the first step, o:2:0 in the next', () => {
    const { c } = boardRig({ origin: 'o' })
    expect(mint(c, 3)).toEqual(['o:1:0', 'o:1:1', 'o:1:2'])
    expect(mint(c)).toEqual(['o:2:0'])
  })

  it('NB-T5 epoch 1: three ids of one step share the prefix', () => {
    const { c } = inEpoch1()
    expect(mint(c, 3)).toEqual(['o:1.1:0', 'o:1.1:1', 'o:1.1:2'])
  })

  it('NB-T5 the default key in epochs 1, 2 and 10', () => {
    const { c } = inEpoch1()
    expect(mint(c)).toEqual(['o:1.1:0'])
    land(c)
    expect(mint(c)).toEqual(['o:2.1:0'])
    while (c.epoch < 10) land(c)
    expect(mint(c)).toEqual(['o:10.1:0'])
    expect(mint(c)).toEqual(['o:10.2:0'])
  })

  const keys: Array<[string, string | number, string]> = [
    ['a number', 7, 'o:7:0'],
    ['a text', 'k', 'o:k:0'],
    ['a text with : and \\', 'a:b\\c', 'o:a\\:b\\\\c:0'],
    ['the text 1.2 itself', '1.2', 'o:1.2:0'],
  ]

  it.each(keys)('NB-T5 a key given in epoch 1, %s', (_name, key, id) => {
    const { c } = inEpoch1()
    expect(mint(c, 1, { key })).toEqual([id])
  })

  it('NB-T5 in epoch 1 a mint with no key that meets a held id takes the next rank', () => {
    const { c } = inEpoch1()
    expect(mint(c, 1, { key: '1.2' })).toEqual(['o:1.2:0'])
    expect(mint(c)).toEqual(['o:1.2:1'])
  })
})

describe('NB-T6: twins', () => {
  it('NB-T6 [section 4] A lands and mints, B is made from its hydration: the same steps give equal hydrations and batches', () => {
    const a = inEpoch1()
    expect(mint(a.c)).toEqual(['o:1.1:0'])
    const b: any = createContainer(Board, { hydration: copyOf(a.c.getHydration()), origin: 'o' })
    const bBatches: any[] = []
    b.subscribe((batch: any) => { bBatches.push(batch) })
    const before = a.batches.length
    for (let step = 1; step <= 3; step++) {
      const fromA = mint(a.c, step)
      expect(mint(b, step)).toEqual(fromA)
      expect(b.getHydration()).toEqual(a.c.getHydration())
      expect(a.batches).toHaveLength(before + step)
      expect(bBatches).toHaveLength(step)
      expect(bBatches[step - 1]).toEqual(a.batches[a.batches.length - 1])
    }
  })
})
