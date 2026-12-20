/**
 * Guard of item 8 of the walker arbitration (`WALKER-COST-ARBITRATION.md` section 6): `kill` notes the marked children of a node,
 * so the walk that enters a node reads only the fields on the path of a marked child, not every group field of the parent
 * (case C: the root has 250 group fields and `descend` read them all, ~0.13 us per key).
 *
 * Reads are counted on the before view of the container (`c.core.beforeView.leaf`, the container's core), which the walk uses for each slot of the node
 * it leaves; `kill` reads the slots of the dying node directly and is not counted. Only the reads of the replaced (old) node
 * are kept. Written before the code: red while `descend` loops over every field of the node.
 */
import { createContainer, model, num } from '../../src'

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
