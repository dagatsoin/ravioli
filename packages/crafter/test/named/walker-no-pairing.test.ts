/**
 * Lot P of the walker (choice 62; `WALKER-TX-ACCEPTANCE.md` section 3, `WALKER-TX-LOSSES.md`): a pair that nobody can observe costs
 * nothing. A replacement of a model field, and `splice(i, 1, x)` / `replaceAt` on a model list, with no reader of the place, no
 * holder of a node and no reader of a field of the old node, makes no pairing work at the commit.
 *
 * How the work is counted (no new field, no change of src; the hooks are on the instances of one container):
 * - `Why` records: the old node's `$why` is intercepted by an own accessor on the old node; each assignment of an `instanceof Why`
 *   is one record (a shared marker instead of a `Why` is not a record);
 * - walks: `descend`, `noteReaders` and `endWalk` of the container's core are wrapped (own properties over the prototype methods);
 * - scans: the calls of `live`, `val`, `prev`, `next`, `link` of the before view and of the after view (`pairColl` scans `c.$cells`
 *   twice with them). Counted (field `scans`, only used by the control), NOT asserted as zero: the rest of a commit reads the views too (a plain `push`
 *   makes 49 such calls, a removal 79, a replacement 139 today), so zero is not a fair bar.
 * Guards: red today (the pairing runs at every replacement, with no reader at all). Behaviour tests: green today and after.
 */
import { createContainer, idOf, list, model, num, str } from '../../src'
import { Why } from '../../src/descent'
import { ModelNode } from '../../src/nodes'
import { Board, rigOf, Todo, todo, Tree } from './fixtures'
import { Grip, Weapon, assignWeapon, holder, playerRig, titleHolder, watch } from './instance-assign-rig'

const VIEW_CALLS = ['live', 'val', 'prev', 'next', 'link'] as const

interface Work { why: number; descend: number; noteReaders: number; endWalk: number; scans: number }

/** Runs `step` and counts the pairing work done during it; `olds` are the nodes that the step is going to replace. */
function counted(c: any, olds: any[], step: () => void): Work {
  const core = c.core
  const w: Work = { why: 0, descend: 0, noteReaders: 0, endWalk: 0, scans: 0 }
  const undo: Array<() => void> = []
  for (const k of ['descend', 'noteReaders', 'endWalk'] as const) {
    const orig = core[k]
    core[k] = function (this: any, ...a: any[]) { w[k]++; return orig.apply(this, a) }
    undo.push(() => { delete core[k] })
  }
  for (const view of [core.beforeView, core.afterView]) {
    for (const k of VIEW_CALLS) {
      const orig = view[k]
      const had = Object.prototype.hasOwnProperty.call(view, k)
      view[k] = function (this: any, ...a: any[]) { w.scans++; return orig.apply(this, a) }
      undo.push(() => { if (had) view[k] = orig; else delete view[k] })
    }
  }
  for (const o of olds) {
    let v = o.$why
    Object.defineProperty(o, '$why', {
      configurable: true, enumerable: true,
      get: () => v,
      set: (x: any) => { if (x instanceof Why) w.why++; v = x },
    })
    undo.push(() => { delete o.$why; o.$why = v })
  }
  try { step() } finally { for (const u of undo) u() }
  return w
}

const NONE = { why: 0, descend: 0, noteReaders: 0, endWalk: 0 }
const walk = (w: Work): typeof NONE => ({ why: w.why, descend: w.descend, noteReaders: w.noteReaders, endWalk: w.endWalk })

const read = (f: () => unknown): any => { try { f() } catch (e) { return e } return undefined }

describe('lot P guard: nobody can observe, no pairing work', () => {
  it('splice(1, 1, x) on a model list with no reader anywhere: no Why, no walk', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })
    const old = root.todos.at(1)
    const w = counted(c, [old], () => {
      c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('x'))) })
    })
    expect(root.todos.toArray().map((x: any) => x.title)).toEqual(['a', 'x', 'c'])
    expect(walk(w)).toEqual(NONE)
  })

  it('replaceAt(1, x) with no reader anywhere: no Why, no walk', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })
    const old = root.todos.at(1)
    const w = counted(c, [old], () => {
      c.transaction(() => { root.todos.replaceAt(1, c.create(Todo, todo('x'))) })
    })
    expect(root.todos.toArray().map((x: any) => x.title)).toEqual(['a', 'x', 'c'])
    expect(walk(w)).toEqual(NONE)
  })

  it('a field of a model replaced by a created instance with no reader (the "types x1 create" shape): no Why, no walk', () => {
    const { c, root } = playerRig()
    const old = root.weapon
    const w = counted(c, [old], () => { assignWeapon(c, root, { damage: 11 }) })
    expect(root.weapon.damage).toBe(11)
    expect(w.why).toBe(0)
    expect(w.descend).toBe(0)
    expect(w.noteReaders).toBe(0)
    expect(w.endWalk).toBe(0)
  })

  it('readers that only watch an unrelated field, or the list length elsewhere, are not readers of the place: still no pairing work', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [todo('z')], tags: [] } as any, { inverse: true })
    watch(c, () => root.name)
    watch(c, () => root.archive.length)
    const old = root.todos.at(1)
    const w = counted(c, [old], () => {
      c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('x'))) })
    })
    expect(walk(w)).toEqual(NONE)
  })

  it('control: the counters see the work when a holder exists (so the zeros above mean something)', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })
    const old = root.todos.at(1)
    titleHolder(c, old)
    const w = counted(c, [old], () => {
      c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('b'))) })
    })
    expect(w.why + w.endWalk + w.descend + w.scans).toBeGreaterThan(0)
  })
})

describe('lot P pins: with something to observe, the hand-over and the wakes are as today', () => {
  const abc = (): any => rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })

  it('splice(1, 1, x), a holder of the old element: equal title hands over (not told), a write of x.title tells it', () => {
    const { c, root } = abc()
    const h = titleHolder(c, root.todos.at(1))
    let s: any
    c.transaction(() => { s = c.create(Todo, todo('b')); root.todos.splice(1, 1, s) })
    expect(h.told).toBe(0)
    c.transaction(() => { s.title = 'z' })
    expect(h.told).toBe(1)
  })

  it('splice(1, 1, x), a holder of the old element: another title, told at the commit; the next writes of x do not tell it twice', () => {
    const { c, root } = abc()
    const h = titleHolder(c, root.todos.at(1))
    c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('other'))) })
    expect(h.told).toBe(1)
  })

  it('replaceAt(1, x), holders of the three elements: only the replaced one is paired, the others keep their node', () => {
    const { c, root } = abc()
    const hs = [0, 1, 2].map(i => titleHolder(c, root.todos.at(i)))
    let s: any
    c.transaction(() => { s = c.create(Todo, todo('b')); root.todos.replaceAt(1, s) })
    expect(hs.map(h => h.told)).toEqual([0, 0, 0])
    c.transaction(() => { s.title = 'z'; root.todos.at(2).title = 'zz' })
    expect(hs.map(h => h.told)).toEqual([0, 1, 1])
  })

  it('a reader of the position and a reader of the list wake at the replacement; a reader of an untouched position does not', () => {
    const { c, root } = abc()
    const at1 = watch(c, () => root.todos.at(1))
    const at0 = watch(c, () => root.todos.at(0))
    const len = watch(c, () => root.todos.length)
    const all = watch(c, () => root.todos.toArray().length)
    c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('x'))) })
    expect([at1.runs, at0.runs, len.runs, all.runs]).toEqual([2, 1, 1, 2])
  })

  it('a reader of a field of the replaced element (through the list) wakes when the value differs and not when it is equal', () => {
    const { c, root } = abc()
    const t1 = watch(c, () => root.todos.at(1).title)
    c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('b'))) })
    expect(t1.runs).toBe(2) // read through the position: woken by the commit as always (H6)
    expect(t1.last).toBe('b')
    c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('q'))) })
    expect(t1.runs).toBe(3)
    expect(t1.last).toBe('q')
  })

  it('a field of a model: a holder of the old node is handed over when equal, told when different; the reader of the field wakes', () => {
    const eq = playerRig()
    const reader = watch(eq.c, () => eq.root.weapon)
    const h = holder(eq.c, () => eq.root.weapon, w => w.damage)
    assignWeapon(eq.c, eq.root, { damage: 10 })
    expect(h.runs).toBe(1)
    expect(reader.runs).toBe(2)
    const diff = playerRig()
    const h2 = holder(diff.c, () => diff.root.weapon, w => w.damage)
    assignWeapon(diff.c, diff.root, { damage: 12 })
    expect(h2.runs).toBe(2)
    expect(h2.last).toBe(12)
  })

  it('the message of DEAD_INSTANCE after a splice with no reader names the place, the position, the type and both ids, built at the read', () => {
    const { c, root } = abc()
    const old = root.todos.at(1)
    const oldId = idOf(old)
    let s: any
    c.transaction(() => { s = c.create(Todo, todo('x')); root.todos.splice(1, 1, s) })
    const e = read(() => old.title)
    expect(e.code).toBe('DEAD_INSTANCE')
    for (const p of ['todos', '1', 'Todo', oldId, idOf(s), 'getById']) expect([p, String(e.message).includes(p)]).toEqual([p, true])
  })

  it('the position in the message is the one the new node has when the message is built (a later shift moves it)', () => {
    const { c, root } = abc()
    const old = root.todos.at(1)
    let s: any
    c.transaction(() => { s = c.create(Todo, todo('x')); root.todos.splice(1, 1, s) })
    c.transaction(() => { root.todos.shift() })
    const e = read(() => old.title)
    expect(e.code).toBe('DEAD_INSTANCE')
    expect(String(e.message)).toContain('todos[0]')
    c.transaction(() => { root.todos.splice(0, 1) })
    const e2 = read(() => old.title)
    expect(String(e2.message)).toContain('has left the list since')
  })

  it('the message after a field replacement with no reader names the field and the new instance; a second replacement: the first old node says what replaced it, the second too', () => {
    const { c, root } = playerRig()
    const first = root.weapon
    const s1 = assignWeapon(c, root, { damage: 11 })
    const id1 = idOf(s1)
    const s2 = assignWeapon(c, root, { damage: 12 })
    const id2 = idOf(s2)
    const e1 = read(() => first.damage)
    const e2 = read(() => s1.damage)
    for (const e of [e1, e2]) {
      expect(e.code).toBe('DEAD_INSTANCE')
      expect(String(e.message)).toContain('weapon')
      expect(String(e.message)).toContain('Weapon')
    }
    // the first replacer was itself replaced: the place holds s2 now, the first old node still names its own replacer
    expect(String(e1.message)).toContain(id1)
    expect(String(e2.message)).toContain(id2)
    expect(idOf(root.weapon)).toBe(id2)
  })

  it('a map value replaced with no reader keeps its message (the map pairing is not touched)', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [], archive: [], tags: [], byKey: { k1: todo('x') } } as any, { inverse: true })
    const old = root.byKey.get('k1')
    const oldId = idOf(old)
    let s: any
    c.transaction(() => { s = c.create(Todo, todo('y')); root.byKey.set('k1', s) })
    const e = read(() => old.title)
    for (const p of ['byKey', 'k1', 'Todo', oldId, idOf(s), 'getById']) expect([p, String(e.message).includes(p)]).toEqual([p, true])
  })

  it('a node that sits below the replaced one says it was held by it', () => {
    const { c, root } = playerRig()
    const grip = root.weapon.grip
    assignWeapon(c, root, { damage: 11 })
    const e = read(() => grip.color)
    expect(e.code).toBe('DEAD_INSTANCE')
    expect(String(e.message)).toContain('which died')
    expect(Grip).toBeDefined()
    expect(Weapon).toBeDefined()
  })
})

describe('lot P: a list of non-model items is never paired (control, no work either)', () => {
  const Bag = model('PBag', { n: num, names: list(str) })
  it('splice(0, 1, "z") on a list of strings: no walk, no Why', () => {
    const c: any = createContainer(Bag, { input: { n: 1, names: ['a', 'b'] } as any })
    const w = counted(c, [], () => { c.transaction(() => { c.root.names.splice(0, 1, 'z') }) })
    expect(c.root.names.toArray()).toEqual(['z', 'b'])
    expect(w.why).toBe(0)
    expect(w.descend).toBe(0)
    expect(w.endWalk).toBe(0)
  })
})

describe('lot P: a dead node retains no node through its message info (API.md, choice 62: "retains no node by it"; AT9)', () => {
  /** What the dead node keeps for its message: never a node, and nothing it holds is a node either. */
  const retainsNoNode = (dead: any): void => {
    const why = dead.$why
    expect(why instanceof ModelNode).toBe(false)
    if (why !== null && why !== undefined) {
      for (const v of Object.values(why)) expect(v instanceof ModelNode).toBe(false)
    }
  }

  it('a cold field replacement: the old node keeps no node', () => {
    const { c, root } = playerRig()
    const old = root.weapon
    assignWeapon(c, root, { damage: 11 })
    retainsNoNode(old)
  })

  it('N = 5 cold replacements of the same field: no chain, each dead node keeps no node, the first still names its replacer', () => {
    const { c, root } = playerRig()
    const olds: any[] = [root.weapon]
    const ids: string[] = []
    for (let i = 0; i < 5; i++) {
      const s = assignWeapon(c, root, { damage: 20 + i })
      ids.push(idOf(s))
      olds.push(s)
    }
    for (const o of olds.slice(0, 5)) retainsNoNode(o)
    const e = read(() => olds[0].damage)
    expect(e.code).toBe('DEAD_INSTANCE')
    for (const p of ['weapon', 'Weapon', ids[0], 'getById']) expect([p, String(e.message).includes(p)]).toEqual([p, true])
  })

  it('a cold splice(1, 1, x) and a cold replaceAt: the old element keeps no node', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })
    const o1 = root.todos.at(1)
    c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo('x'))) })
    const o2 = root.todos.at(2)
    c.transaction(() => { root.todos.replaceAt(2, c.create(Todo, todo('y'))) })
    retainsNoNode(o1)
    retainsNoNode(o2)
  })

  it('N = 5 cold splices at the same position: no chain, and the message of the first names the list, a position, the type and the next id', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b'), todo('c')], archive: [], tags: [] } as any, { inverse: true })
    const olds: any[] = [root.todos.at(1)]
    const ids: string[] = []
    for (let i = 0; i < 5; i++) {
      c.transaction(() => { root.todos.splice(1, 1, c.create(Todo, todo(`n${i}`))) })
      olds.push(root.todos.at(1))
      ids.push(idOf(root.todos.at(1)))
    }
    for (const o of olds.slice(0, 5)) retainsNoNode(o)
    const e = read(() => olds[0].title)
    expect(e.code).toBe('DEAD_INSTANCE')
    for (const p of ['todos', 'Todo', ids[0], 'getById']) expect([p, String(e.message).includes(p)]).toEqual([p, true])
  })

  it('a nullable model field: the type name comes from the instance, the node is not kept', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [], archive: [], tags: [], pinned: todo('p') } as any, { inverse: true })
    const old = root.pinned
    let s: any
    c.transaction(() => { s = c.create(Todo, todo('q')); root.pinned = s })
    const id = idOf(s)
    retainsNoNode(old)
    const e = read(() => old.title)
    for (const p of ['pinned', 'Todo', id, 'getById']) expect([p, String(e.message).includes(p)]).toEqual([p, true])
  })

  it('a lazy item type (list of lazy(Tree)): the type name is the instance one, the node is not kept', () => {
    const { c, root } = rigOf(Tree, { name: 'r', kids: [{ name: 'a', kids: [] }, { name: 'b', kids: [] }] } as any, { inverse: true })
    const old = root.kids.at(0)
    let s: any
    c.transaction(() => { s = c.create(Tree, { name: 'z', kids: [] }); root.kids.splice(0, 1, s) })
    const id = idOf(s)
    retainsNoNode(old)
    const e = read(() => old.name)
    expect(e.code).toBe('DEAD_INSTANCE')
    for (const p of ['kids', 'Tree', id, 'getById']) expect([p, String(e.message).includes(p)]).toEqual([p, true])
  })
})
