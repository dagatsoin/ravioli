/**
 * Shared rig of hold-undo.test.ts and hold-undo-readers.test.ts (spec/API.md section 3, "A held step", HS12 to HS17;
 * choice 67, lot C67b). Not a test file. Public API only, through `any`.
 *
 * `Doc` has one field of each kind the journal of a step must give back: fields, lists, a map and a set of values,
 * a map of nodes, a nullable node, a reference (`nullify`), a frozen value, an opaque object, a date, a custom object.
 * `rig()` builds a container and runs one plain setup step (the reference `fav` points at `todos.at(1)`), so that
 * `base === 1`: the step held next has the number 2, and `got` is emptied after the setup.
 */
import {
  createContainer, custom, date, frozen, idOf, list, map, model, nullable, num, opaque, reference, set, str,
} from '../../src'
import { copyOf, Todo, todo } from './fixtures'

export interface GaugeState { n: number }

export class Gauge {
  static all: Gauge[] = []
  /** run inside `hydrate`, before it assigns (to throw once, for instance) */
  static onHydrate: ((g: Gauge, s: GaugeState) => void) | null = null
  n = 0
  listeners = new Set<(s: GaugeState) => void>()
  hydrateCalls: GaugeState[] = []
  constructor() { Gauge.all.push(this) }
  hydrate(s: GaugeState): void {
    this.hydrateCalls.push(s)
    if (Gauge.onHydrate !== null) Gauge.onHydrate(this, s)
    this.n = s.n
  }
  subscribe(listener: (s: GaugeState) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

export class Socket {
  constructor(public id = 0) {}
}

export const T0 = 1766102400000

/** A node with a subtree (`kid`), a `custom` object (`g`), and a referrer (`Doc.wref`). */
export const Widget = model('Widget', { label: str, g: custom('Gauge', Gauge), kid: Todo })

export const Doc = model('Doc', {
  widgets: list(Widget),
  wref: reference(Widget, { onDelete: 'nullify' }),
  name: str,
  todos: list(Todo),
  archive: list(Todo),
  pinned: nullable(Todo),
  tags: list(str),
  scores: map(num),
  labels: set(str),
  byKey: map(Todo),
  fav: reference(Todo, { onDelete: 'nullify' }),
  cfg: frozen({ theme: 'light', sizes: [1, 2] }),
  sock: opaque('Socket', () => new Socket()),
  due: date,
  g: custom('Gauge', Gauge),
})

export const stateOf = (n: number): any => ({ $custom: 'Gauge', state: { n } })

export const INPUT = (): any => ({
  name: 'b',
  todos: [todo('t0'), todo('t1'), todo('t2')],
  archive: [todo('old')],
  pinned: todo('pin'),
  tags: ['x', 'y'],
  scores: { a: 1 },
  labels: ['l0'],
  byKey: { k: todo('kv') },
  due: new Date(T0),
  g: stateOf(1),
  widgets: [{ label: 'w0', g: stateOf(4), kid: todo('wk') }],
})

export type Mode = 'plain' | 'listener' | 'both'

export interface R {
  c: any
  root: any
  /** the batches the listener received after the setup (empty without one) */
  got: any[]
  errors: unknown[]
  gauge: Gauge
  /** the batch number after the setup (1) */
  base: number
}

export function rig(mode: Mode = 'both', extra: any = {}): R {
  Gauge.all = []
  Gauge.onHydrate = null
  const errors: unknown[] = []
  const c: any = createContainer(Doc, {
    input: INPUT(),
    origin: 'o',
    inverse: mode === 'both',
    alwaysEmit: mode === 'both',
    onError: (e: unknown) => { errors.push(e) },
    ...extra,
  } as any)
  const r: R = { c, root: c.root, got: [], errors, gauge: c.root.g, base: 1 }
  c.transaction((root: any) => { root.fav = root.todos.at(1); root.wref = root.widgets.at(0) })
  if (mode !== 'plain') c.subscribe((b: any) => r.got.push(b))
  return r
}

/** id to instance table of a `Doc` (todos, archive, pinned, byKey values). */
export function docTable(root: any): Map<string, any> {
  const table = new Map<string, any>([[idOf(root), root]])
  const items = [...root.todos.toArray(), ...root.archive.toArray(), ...Array.from(root.byKey.values())]
  if (root.pinned !== null) items.push(root.pinned)
  for (const w of root.widgets.toArray()) { items.push(w); items.push(w.kid) }
  for (const t of items) table.set(idOf(t), t)
  return table
}

/** Everything a container shows, as text and copies (a hydration cannot be read while a step is held). */
export interface Shown {
  snapshot: string
  hydration: any
  batchId: number
  last: string
}
export function show(c: any): Shown {
  return {
    snapshot: JSON.stringify(c.getSnapshot()),
    hydration: copyOf(c.getHydration()),
    batchId: c.batchId,
    last: JSON.stringify(c.lastBatch ?? null),
  }
}

/** The things a step may write, one row each (choice 67, test 13). Each runs as a root transaction body. */
export const ROWS: Array<[string, (root: any, c: any) => void]> = [
  ['a field', root => { root.name = 'n1' }],
  ['a list push', (root, c) => { root.todos.push(c.create(Todo, todo('new'))) }],
  ['a list removal', root => { root.todos.shift() }],
  ['a list move', root => { root.todos.push(root.todos.shift()) }],
  ['a list reorder', root => { root.tags.reverse(); root.todos.reverse() }],
  ['replaceAt', (root, c) => { root.todos.replaceAt(0, c.create(Todo, todo('r'))) }],
  ['a map', root => { root.scores.set('b', 2); root.scores.delete('a') }],
  ['a set', root => { root.labels.add('l1'); root.labels.delete('l0') }],
  ['a map of nodes', (root, c) => { root.byKey.set('k2', c.create(Todo, todo('k2'))); root.byKey.delete('k') }],
  ['a reference retarget', root => { root.fav = root.todos.at(0) }],
  ['a nullify written by the commit', root => { root.todos.splice(1, 1) }],
  ['a node moved between two places', root => { root.archive.push(root.todos.at(0)) }],
  ['an entry that reconciles', root => { root.pinned = { title: 'pin2', done: true } }],
  ['an instance assigned', (root, c) => { root.pinned = c.create(Todo, todo('p2')) }],
  ['frozen', root => { root.cfg = { theme: 'dark', sizes: [3] } }],
  ['opaque', root => { root.sock = new Socket(9) }],
  ['a date', root => { root.due = new Date(T0 + 1000) }],
  ['a custom signal', (root, c) => { void c; root.g.set(7) }],
  ['a custom object replaced', root => { const g = new Gauge(); root.g = g; g.set(6) }],
]

export const thrown = (fn: () => unknown): any => {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('nothing was thrown')
}

export const boom = new Error('boom')
