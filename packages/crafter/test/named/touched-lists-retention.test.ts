/**
 * Lever 1 of the gap arbitration: once a step is over (committed, refused, thrown, abandoned, held, released, undone), the
 * stores of the "touched" lists keep no reference to anything the step touched, whatever way they are emptied
 * (`length = 0` today, a counter with cleared words tomorrow).
 *
 * Two readings. The first is behaviour: a node or a collection born and dead in the step is collectable (WeakRef and `gc`,
 * as in hold-undo.test.ts). Born in the step, so that the notebook on the slots of the survivors cannot retain it: only
 * the lists of the kernel could. The second reads the stores (`root.$c`): no word of the whole store, above a counter
 * included, holds an object. Inside the step, `expectListed` checks that the objects did enter the lists (no vacuous pass).
 */
import * as v8 from 'v8'
import * as vm from 'vm'
import { refuse } from '../../src'
import { expectCode } from './fixtures'
import { Item, Leaf, shelf } from './touched-lists-rig'

const STORES = ['modelsTouched', 'refLog', 'collsTouched', 'linkTouched', 'born', 'chansTouched', 'compLog', 'keepStamp']

/** Every object any word of the named store still holds. */
const words = (c: any, store: string): unknown[] =>
  Array.from(c.root.$c[store] as unknown[]).filter(x => x !== null && typeof x === 'object')

const expectNoWord = (c: any): void => {
  for (const store of STORES) expect([store, words(c, store).length]).toEqual([store, 0])
}

const WeakRefCtor = (globalThis as any).WeakRef

async function collect(): Promise<void> {
  v8.setFlagsFromString('--expose-gc')
  const gc: () => void = vm.runInNewContext('gc')
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setImmediate(resolve))
    gc()
  }
}

const expectCollected = async (refs: any[]): Promise<void> => {
  expect(refs.length).toBeGreaterThan(0)
  await collect()
  expect(refs.map(r => r.deref() === undefined)).toEqual(refs.map(() => true))
}

interface Born { leaf: any; item: any }

/** A leaf and an item born in the step, written, listed, referring to one another. */
function grow(c: any, root: any): Born {
  const leaf = c.create(Leaf, { title: 'born' })
  const item = c.create(Item, { title: 'born', tags: [], to: null })
  root.leaves.push(leaf)
  root.items.push(item)
  leaf.title = 'written'
  item.title = 'written'
  item.tags.push('t')
  item.to = leaf
  root.fav = leaf
  return { leaf, item }
}

/** Takes them out again (they die at the commit). */
function prune(root: any): void {
  root.fav = null
  root.items.splice(root.items.length - 1, 1)
  root.leaves.splice(root.leaves.length - 1, 1)
}

const expectListed = (c: any, b: Born): void => {
  const has = (store: string, x: unknown): boolean => words(c, store).includes(x)
  expect([has('modelsTouched', b.leaf), has('modelsTouched', b.item)]).toEqual([true, true])
  expect(has('refLog', b.leaf)).toBe(true)
  expect(has('collsTouched', b.item.tags)).toBe(true)
  expect([has('linkTouched', b.item), has('born', b.item)]).toEqual([true, true])
}

const weak = (b: Born): any[] => [new WeakRefCtor(b.leaf), new WeakRefCtor(b.item), new WeakRefCtor(b.item.tags)]

const boom = new Error('boom')

describe('lever 1 — the lists of channels and computed values', () => {
  it.each(['commit', 'refusal'])('lever 1 — a step that bumps a channel and recomputes a computed value leaves no word after a %s', (end) => {
    const { c, root } = shelf()
    const upper = c.computed(() => String(c.root.name).toUpperCase())
    const seen: string[] = []
    c.autorun(() => { seen.push(upper.get()) })
    c.transaction((rt: any) => {
      rt.name = 'n'
      expect(upper.get()).toBe('N')
      expect(words(c, 'chansTouched').length).toBeGreaterThan(0)
      expect(words(c, 'compLog').length).toBeGreaterThan(0)
      return end === 'refusal' ? refuse('no') : undefined
    })
    expectNoWord(c)
    expect(seen).toEqual(end === 'refusal' ? ['S'] : ['S', 'N'])
    expect(root.name).toBe(end === 'refusal' ? 's' : 'n')
  })
})

describe('lever 1 — nothing is retained after a commit', () => {
  it('lever 1 — nodes and a collection born and removed in a committed step are collectable, the stores hold no word', async () => {
    const { c } = shelf()
    let refs: any[] = []
    const run = (): void => {
      c.transaction((root: any) => {
        const b = grow(c, root)
        expectListed(c, b)
        refs = weak(b)
        prune(root)
        root.name = 'kept'
      })
    }
    run()
    expectNoWord(c)
    await expectCollected(refs)
    c.transaction((root: any) => { root.name = 'after' })
    expect(c.root.name).toBe('after')
  })

  it('lever 1 — after a step of 40 born and removed pairs then a step of one write, no store holds a word', async () => {
    const { c } = shelf()
    const refs: any[] = []
    const run = (): void => {
      c.transaction((root: any) => {
        for (let i = 0; i < 40; i++) {
          refs.push(...weak(grow(c, root)))
          prune(root)
        }
        root.name = 'big'
      })
    }
    run()
    expectNoWord(c)
    c.transaction((root: any) => { root.name = 'small' })
    expectNoWord(c)
    await expectCollected(refs)
  })
})

describe('lever 1 — nothing is retained after a rollback', () => {
  const refused: Array<[string, (c: any, body: (root: any) => void) => void]> = [
    ['a refusal', (c, body) => { c.transaction((root: any) => { body(root); return refuse('no') }) }],
    ['a throw', (c, body) => { expect(() => c.transaction((root: any) => { body(root); throw boom })).toThrow(boom) }],
    ['a commit refused by its checks (dangling reference)', (c, body) => {
      expectCode(() => c.transaction((root: any) => {
        body(root)
        const target = root.leaves.at(root.leaves.length - 1)
        root.items.at(0).to = target
        root.leaves.splice(root.leaves.length - 1, 1)
      }), 'DANGLING_REFERENCE')
    }],
  ]

  it.each(refused)('lever 1 — after %s, what the step created is collectable and the stores hold no word', async (_what, act) => {
    const { c, root } = shelf()
    let refs: any[] = []
    const run = (): void => {
      act(c, (rt: any) => {
        const b = grow(c, rt)
        expectListed(c, b)
        refs = weak(b)
      })
    }
    run()
    expectNoWord(c)
    await expectCollected(refs)
    c.transaction((rt: any) => { rt.name = 'after' })
    expect(root.name).toBe('after')
    expect([root.items.length, root.leaves.length]).toEqual([1, 3])
  })
})

describe('lever 1 — nothing is retained after a nested abandon inside a step that commits', () => {
  const abandons: Array<[string, (c: any, inner: (root: any) => void) => void]> = [
    ['a refusal', (c, inner) => { c.transaction((root: any) => { inner(root); return refuse('n') }) }],
    ['a throw', (c, inner) => { expect(() => c.transaction((root: any) => { inner(root); throw boom })).toThrow(boom) }],
  ]

  it.each(abandons)('lever 1 — abandoned by %s: inside the outer step no store word names the inner nodes, after it they are collectable', async (_what, abandon) => {
    const { c, root } = shelf()
    let refs: any[] = []
    const run = (): void => {
      c.transaction((outer: any) => {
        outer.name = 'outer'
        const before = STORES.map(store => words(c, store))
        let b: Born | null = null
        abandon(c, (inner: any) => {
          b = grow(c, inner)
          expectListed(c, b)
          refs = weak(b)
        })
        const born = b as unknown as Born
        const gone: unknown[] = [born.leaf, born.item]
        STORES.forEach((store, i) => {
          const now = words(c, store)
          expect([store, now.filter(x => gone.includes(x)).length]).toEqual([store, 0])
          // the words of the store are those it had before the level opened
          expect([store, now.length]).toEqual([store, before[i].length])
        })
      })
    }
    run()
    expectNoWord(c)
    await expectCollected(refs)
    expect(root.name).toBe('outer')
    expect([root.items.length, root.leaves.length]).toEqual([1, 3])
  })
})

describe('lever 1 — nothing is retained by a held step once released or undone', () => {
  it('lever 1 — a held step: no store word while held; after release, what it created and removed is collectable', async () => {
    const { c } = shelf()
    c.subscribe(() => undefined)
    let refs: any[] = []
    const run = (): void => {
      c.hold((root: any) => {
        const b = grow(c, root)
        expectListed(c, b)
        refs = weak(b)
        prune(root)
        root.name = 'held'
      })
    }
    run()
    expectNoWord(c)
    c.held.release()
    expectNoWord(c)
    await expectCollected(refs)
  })

  it.each([['removed in the step', true], ['still listed at the commit', false]] as const)(
    'lever 1 — after the undo of a held step, nodes born in it and %s are collectable and the stores hold no word', async (_what, pruned) => {
      const { c, root } = shelf()
      c.subscribe(() => undefined)
      let refs: any[] = []
      const run = (): void => {
        c.hold((rt: any) => {
          refs = weak(grow(c, rt))
          if (pruned) prune(rt)
          rt.name = 'held'
        })
        expect(c.held.undo()).toBe(true)
      }
      run()
      expectNoWord(c)
      await expectCollected(refs)
      expect(root.name).toBe('s')
      expect([root.items.length, root.leaves.length]).toEqual([1, 3])
    })
})

describe('lever 1 — a store past KEEP_WORDS is replaced at the close of the step', () => {
  /** `KEEP_WORDS` of core.ts (not exported). */
  const KEEP = 4096
  /** Leaves written in the big step: each is one entry of `modelsTouched`. */
  const WIDE = KEEP + 4
  /** Writes of `fav` in the big step: 3 words of `refLog` for the first, 6 for each of the others (4197 in all). */
  const TOGGLES = 700

  /** A shelf after one committed step that grew `modelsTouched` and `refLog` past `KEEP_WORDS`; `fav` ends on leaf 1. */
  function widened(): { c: any; root: any; leaf: (i: number) => any } {
    const { c, root } = shelf({
      input: {
        name: 's', items: [], leaves: Array.from({ length: WIDE }, (_, i) => ({ title: `l${i}` })),
        fav: null, scores: {}, labels: [],
      },
    })
    const leaf = (i: number): any => root.leaves.at(i)
    let modelsStore: unknown
    let refStore: unknown
    c.transaction((rt: any) => {
      for (let i = 0; i < WIDE; i++) leaf(i).title = `big${i}`
      for (let i = 0; i < TOGGLES; i++) rt.fav = leaf(i % 2)
      const k = c.root.$c
      expect(k.modelsN).toBeGreaterThan(KEEP)
      expect(k.refN).toBeGreaterThan(KEEP)
      modelsStore = k.modelsTouched
      refStore = k.refLog
    })
    const k = c.root.$c
    expect([k.modelsN, k.refN]).toEqual([0, 0])
    // the grown stores are gone, not merely cleared
    expect(k.modelsTouched).not.toBe(modelsStore)
    expect(k.refLog).not.toBe(refStore)
    return { c, root, leaf }
  }

  const slots = (c: any): any[] => c.stepChanges().slots
  const keys = (c: any): string[] => slots(c).map(s => s.key)

  /** Each slot is the very node, the key and the very value of before. */
  const expectSlots = (c: any, expected: Array<[any, string, unknown]>): void => {
    const got = slots(c)
    expect(got.map(s => s.key)).toEqual(expected.map(e => e[1]))
    expected.forEach(([node, , before], i) => {
      expect(got[i].node).toBe(node)
      expect(got[i].before).toBe(before)
    })
  }

  /** The inverse index says `fav` points at leaf 1 and at no other: only the removal of that leaf nullifies it. */
  const expectFavIndexed = (c: any, root: any, leaf: (i: number) => any): void => {
    const target = leaf(1)
    c.transaction((rt: any) => {
      rt.leaves.splice(2, 1)
      rt.leaves.splice(0, 1)
    })
    expect(root.fav).toBe(target)
    c.transaction((rt: any) => { rt.leaves.splice(0, 1) })
    expect(root.fav).toBe(null)
  }

  it('lever 1 — after a step past KEEP_WORDS, both stores hold no object, the counters are 0 and the stores are short', () => {
    const { c, root, leaf } = widened()
    expectNoWord(c)
    const k = c.root.$c
    expect(k.modelsTouched.length).toBeLessThanOrEqual(KEEP)
    expect(k.refLog.length).toBeLessThanOrEqual(KEEP)
    expect(leaf(WIDE - 1).title).toBe(`big${WIDE - 1}`)
    expect(root.fav).toBe(leaf(1))
  })

  it('lever 1 — after a step past KEEP_WORDS, a small step reads only its own writes', () => {
    const { c, leaf } = widened()
    c.transaction(() => {
      leaf(5).title = 'small'
      expectSlots(c, [[leaf(5), 'title', 'big5']])
      const reading = c.stepChanges()
      expect([reading.lists, reading.maps, reading.sets]).toEqual([[], [], []])
    })
    expectNoWord(c)
    expect(leaf(5).title).toBe('small')
  })

  it('lever 1 — after a step past KEEP_WORDS, a nested abandon inside a committed step reads and keeps the outer writes only', () => {
    const { c, root, leaf } = widened()
    c.transaction((outer: any) => {
      leaf(0).title = 'outer'
      c.transaction((inner: any) => {
        leaf(1).title = 'inner'
        inner.fav = leaf(2)
        leaf(0).title = 'inner'
        expect(keys(c)).toEqual(['title', 'title', 'fav'])
        return refuse('n')
      })
      expectSlots(c, [[leaf(0), 'title', 'big0']])
      outer.name = 'kept'
      expectSlots(c, [[leaf(0), 'title', 'big0'], [outer, 'name', 's']])
    })
    expectNoWord(c)
    expect([leaf(0).title, leaf(1).title, root.name]).toEqual(['outer', 'big1', 'kept'])
    expect(root.fav).toBe(leaf(1))
    expectFavIndexed(c, root, leaf)
  })

  it('lever 1 — after a step past KEEP_WORDS, the undo of a held step gives back the state of before', () => {
    const { c, root, leaf } = widened()
    c.subscribe(() => undefined)
    c.hold((rt: any) => {
      leaf(0).title = 'held'
      rt.name = 'held'
      rt.fav = leaf(2)
    })
    expect([leaf(0).title, root.name]).toEqual(['held', 'held'])
    expect(root.fav).toBe(leaf(2))
    expect(c.held.undo()).toBe(true)
    expectNoWord(c)
    expect([leaf(0).title, root.name]).toEqual(['big0', 's'])
    expect(root.fav).toBe(leaf(1))
    expectFavIndexed(c, root, leaf)
  })

  it('lever 1 — after a step past KEEP_WORDS, an abandon two levels deep under a kept level, then the refusal of the step', () => {
    const { c, root, leaf } = widened()
    c.transaction((outer: any) => {
      leaf(0).title = 'outer'
      c.transaction((middle: any) => {
        leaf(1).title = 'middle'
        middle.fav = leaf(2)
        c.transaction((inner: any) => {
          leaf(2).title = 'inner'
          inner.fav = leaf(0)
          leaf(1).title = 'inner'
          return refuse('n')
        })
      })
      expectSlots(c, [[leaf(0), 'title', 'big0'], [leaf(1), 'title', 'big1'], [outer, 'fav', leaf(1)]])
      expect([leaf(1).title, leaf(2).title]).toEqual(['middle', 'big2'])
      expect(outer.fav).toBe(leaf(2))
      return refuse('no')
    })
    expectNoWord(c)
    expect([leaf(0).title, leaf(1).title, leaf(2).title]).toEqual(['big0', 'big1', 'big2'])
    expect(root.fav).toBe(leaf(1))
    expectFavIndexed(c, root, leaf)
  })
})
