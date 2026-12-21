/**
 * Decision W2, arbitrated (spec/API.md section 5): random walk, the same steps on two containers, one of which also
 * reads the computed values inside the steps. The records of the autoruns and the errors reported must be the same:
 * a read inside a step never changes the wake-up.
 */
import { createContainer, isAlive, list, model, nullable, num } from '../../src'

const Item = model('WalkItem', { x: num })
const Holder = model('WalkHolder', { items: list(Item), b: nullable(Item), y: num, pick: num, other: num })

function rng(seed: number): () => number {
  let t = seed >>> 0
  return () => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

const show = (fn: () => unknown): string => {
  try { return String(fn()) } catch (e: any) { return String(e.code ?? e.message) }
}

interface World {
  c: any
  root: any
  n: any[]
  ks: Array<{ get(): any }>
  logs: string[][]
  errors: string[]
}

function world(): World {
  const errors: string[] = []
  const c: any = createContainer(Holder, {
    input: { items: [{ x: 1 }, { x: 2 }, { x: 3 }, { x: 4 }], b: null, y: 1, pick: 0, other: 0 } as any,
    onError: (e: any) => { errors.push(String(e.code ?? e.message)) },
  })
  const root = c.root
  const n = [0, 1, 2, 3].map(i => root.items.at(i))
  const k0 = c.computed(() => (root.pick === 0 ? n[0].x : root.other))
  const k1 = c.computed(() => n[1].x + root.y)
  const k2 = c.computed(() => (root.b ? root.b.x : root.y))
  const k3 = c.computed(() => k0.get() + k1.get())
  const k4 = c.computed(() => (root.pick === 1 ? k2.get() : n[2].x))
  const k5 = c.computed(() => (root.pick === 2 ? root.other + n[3].x : n[3].x))
  const k6 = c.computed(() => (root.items.length > 2 ? k4.get() : k5.get() + root.other))
  const k7 = c.computed(() => { if (root.pick === 3) throw new Error('boom'); return k1.get() })
  const ks = [k0, k1, k2, k3, k4, k5, k6, k7]
  const logs: string[][] = []
  ks.forEach((k, i) => {
    logs.push([])
    c.autorun(() => { logs[i].push(show(() => k.get())) })
  })
  logs.push([])
  c.autorun(() => { logs[8].push(`${root.other}|${show(() => k0.get())}|${show(() => k5.get())}`) })
  logs.push([])
  // an autorun that does not catch
  c.autorun(() => { logs[9].push('run'); k3.get(); k6.get() })
  return { c, root, n, ks, logs, errors }
}

type Op = (w: World, reads: boolean) => void

function plan(rnd: () => number): Op[] {
  const int = (m: number): number => Math.floor(rnd() * m)
  const ops: Op[] = []
  for (let i = 1 + int(7); i > 0; i--) {
    const r = rnd()
    if (r < 0.14) { const v = int(4); ops.push(w => { w.root.y = v }) }
    else if (r < 0.3) { const v = int(4); ops.push(w => { w.root.pick = v }) }
    else if (r < 0.4) { const v = int(4); ops.push(w => { w.root.other = v }) }
    else if (r < 0.52) {
      const j = int(4)
      const v = int(5)
      ops.push(w => { if (isAlive(w.n[j])) w.n[j].x = v })
    } else if (r < 0.58) {
      const v = int(5)
      ops.push(w => { w.root.b = w.c.create(Item, { x: v }) })
    } else if (r < 0.63) ops.push(w => { w.root.b = null })
    else if (r < 0.67) {
      const head = rnd() < 0.5
      ops.push(w => { if (w.root.items.length > 0) { if (head) w.root.items.shift(); else w.root.items.pop() } })
    } else if (r < 0.7) {
      // take a node out and put it back: it does not die
      ops.push(w => {
        if (w.root.items.length > 0) {
          const first = w.root.items.at(0)
          w.root.items.shift()
          w.root.items.push(first)
        }
      })
    } else {
      const j = int(8)
      ops.push((w, reads) => { if (reads) show(() => w.ks[j].get()) })
    }
  }
  return ops
}

function walk(seed: number, steps: number): void {
  const rnd = rng(seed)
  const plain = world()
  const reader = world()
  for (let s = 0; s < steps; s++) {
    const ops = plan(rnd)
    plain.c.transaction(() => { for (const op of ops) op(plain, false) })
    reader.c.transaction(() => { for (const op of ops) op(reader, true) })
    expect({ seed, s, logs: reader.logs, errors: reader.errors }).toEqual({ seed, s, logs: plain.logs, errors: plain.errors })
  }
  expect(reader.ks.map(k => show(() => k.get()))).toEqual(plain.ks.map(k => show(() => k.get())))
}

describe('computed sources in a step: W2 random walk, with and without reads inside the steps (300 seeds x 40 steps)', () => {
  it.each(Array.from({ length: 300 }, (_, i) => i + 1))('(defect) seed %i', (seed) => {
    walk(seed, 40)
  })
})
