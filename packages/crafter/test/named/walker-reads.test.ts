/**
 * Guard of item 8 of the walker arbitration (`WALKER-COST-ARBITRATION.md` section 6): `kill` notes the marked children of a node,
 * so the walk that enters a node reads only the fields on the path of a marked child, not every group field of the parent
 * (case C: the root has 250 group fields and `descend` read them all, ~0.13 us per key).
 *
 * Reads are counted on the before view of the container (`c.core.beforeView.leaf`, the container's core), which the walk uses for each slot of the node
 * it leaves; `kill` reads the slots of the dying node directly and is not counted. Only the reads of the replaced (old) node
 * are kept. Written before the code: red while `descend` loops over every field of the node.
 */
import { autorun, createContainer, model, nullable, num, observable, remove, update } from '../../src'

const WIDTH = 250
const HOT = [3, 77, 200]

const Cell = model('WalkCell', { power: num })
const wideFields: Record<string, any> = {}
for (let i = 0; i < WIDTH; i++) wideFields[`g${i}`] = Cell
const Wide = model('WalkWide', wideFields)
const Top = model('WalkTop', { big: Wide })

const wideInput = (power: number): any => Object.fromEntries(Array.from({ length: WIDTH }, (_, i) => [`g${i}`, { power }]))

function rig(): { c: any; root: any } {
  const c: any = createContainer(Top, { input: { big: wideInput(1) } as any })
  return { c, root: c.root }
}

/** An autorun that counts its runs. */
const watch = (c: any, read: () => unknown): { runs: number } => {
  const w = { runs: 0 }
  c.autorun(() => { w.runs++; read() })
  return w
}

/** A holder of the group field `g<i>`: the parent reader refreshes a plain variable with it, the holder reads `power` through it. */
function holder(c: any, root: any, i: number): { runs: number } {
  let held: any
  c.autorun(() => { held = root.big[`g${i}`] })
  return watch(c, () => held.power)
}

/** Runs `step` and returns the props of `node` read through the before view during it. */
function readsOf(c: any, node: any, step: () => void): string[] {
  const view = c.core.beforeView
  const orig = view.leaf
  const seen: string[] = []
  view.leaf = function (n: any, prop: string) {
    if (n === node) seen.push(prop)
    return orig.call(this, n, prop)
  }
  try {
    step()
  } finally {
    view.leaf = orig
  }
  return seen
}

describe('walker item 8: the walk reads the fields of marked children only', () => {
  it('a root of 250 group fields with holders on 3: the replaced node is read at those 3 fields, not at the 247 others', () => {
    const { c, root } = rig()
    const holders = HOT.map(i => holder(c, root, i))
    const old = root.big
    const reads = readsOf(c, old, () => {
      c.transaction(() => { root.big = c.create(Wide, wideInput(1)) })
    })
    // the walk really ran: the holders were handed over to the new node, equal content, nobody woke
    expect(holders.map(h => h.runs)).toEqual([1, 1, 1])
    const cold = reads.filter(p => !HOT.includes(Number(p.slice(1))))
    expect(cold).toEqual([])
    expect(reads.length).toBeLessThanOrEqual(HOT.length)
  })

  it('no holder under the node: the walk does not read a field of it at all', () => {
    const { c, root } = rig()
    const field = watch(c, () => root.big)
    const old = root.big
    const reads = readsOf(c, old, () => {
      c.transaction(() => { root.big = c.create(Wide, wideInput(2)) })
    })
    expect(field.runs).toBe(2)
    expect(reads).toEqual([])
  })

  it('a holder that sees a changed field wakes, and still only the marked fields are read', () => {
    const { c, root } = rig()
    const changed = holder(c, root, 77)
    const same = holder(c, root, 3)
    const old = root.big
    const reads = readsOf(c, old, () => {
      c.transaction(() => {
        const input = wideInput(1)
        input.g77 = { power: 9 }
        root.big = c.create(Wide, input)
      })
    })
    expect([changed.runs, same.runs]).toEqual([2, 1])
    expect(reads.filter(p => p !== 'g77' && p !== 'g3')).toEqual([])
  })
})

// ---- behaviour: a marked child that left its field before the node died is still handed over or woken -----------------------
// `kill` runs after the commit's writes, `descend` reads the state before them: the child that sat in the field before the step,
// died with its own replacement and is no longer in the field when the parent dies must still reach its holders.
describe('walker item 8: a marked child that left its field in the step', () => {
  const Kid = model('LeftKid', { v: num })
  const Par = model('LeftPar', { child: nullable(Kid) })
  const Top2 = model('LeftTop', { n: Par })
  const rig2 = (): { c: any; root: any } => {
    const c: any = createContainer(Top2, { input: { n: { child: { v: 1 } } } as any })
    return { c, root: c.root }
  }
  /** The holder of the child of `root.n`: the parent reader refreshes a plain variable, the holder reads `v` through it. */
  function kidHolder(c: any, root: any): { runs: number; last: unknown } {
    let held: any
    c.autorun(() => { held = root.n.child })
    const w = { runs: 0, last: undefined as unknown }
    c.autorun(() => { w.runs++; w.last = held?.v })
    return w
  }

  for (const [label, v, runs] of [['same content', 1, 1], ['changed content', 2, 2]] as const) {
    it(`child replaced, then n replaced in one step (${label}): the holder is ${runs === 1 ? 'handed over' : 'woken'}`, () => {
      const { c, root } = rig2()
      const h = kidHolder(c, root)
      c.transaction(() => {
        root.n.child = c.create(Kid, { v })
        root.n = c.create(Par, { child: { v } })
      })
      expect([h.runs, h.last]).toEqual([runs, v])
      // it follows the new child from now on
      c.transaction(() => { root.n.child.v = 50 })
      expect(h.last).toBe(50)
    })

    it(`child set to null, then n replaced in one step (${label}): the holder follows the new child`, () => {
      const { c, root } = rig2()
      const h = kidHolder(c, root)
      c.transaction(() => {
        root.n.child = null
        root.n = c.create(Par, { child: { v } })
      })
      expect(h.last).toBe(v)
      expect(root.n.child.v).toBe(v)
      c.transaction(() => { root.n.child.v = 50 })
      expect(h.last).toBe(50)
    })
  }

  for (const how of ['remove', 'replace'] as const) {
    it(`observable(): an added key holding a child is ${how}d, then the instance is replaced in the same step`, () => {
      const o: any = observable({ n: { a: 1 } })
      update(() => { o.n.k = { v: 1 } })()
      let held: any
      autorun(() => { held = o.n.k })
      const w = { runs: 0, last: undefined as unknown }
      autorun(() => { w.runs++; w.last = held?.v })
      update(() => {
        if (how === 'remove') remove(o.n, 'k')
        else o.n.k = observable({ v: 1 })
        const next: any = observable({ a: 1 })
        next.k = { v: 1 }
        o.n = next
      })()
      expect(o.n.k.v).toBe(1)
      expect(w.last).toBe(1)
      expect(w.runs).toBeLessThanOrEqual(2)
      update(() => { o.n.k.v = 5 })()
      expect(w.last).toBe(5)
    })
  }
})
