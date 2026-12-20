/**
 * Shared fixtures of the hand-written tests. Everything here goes through the public API of spec/API.md.
 * Containers and instances are typed loosely on purpose: typing is the job of test/types/.
 */
import {
  bool, createContainer, CrafterError, idOf, isAlive, lazy, list, map, model, nullable, num, reference, set, str,
} from '../../src'
import { applyPatches, fingerprint } from '../replay/tools/applier'

export const Todo = model('Todo', { title: str, done: bool })

export const Board = model('Board', {
  name: str,
  todos: list(Todo),
  archive: list(Todo),
  pinned: nullable(Todo),
  tags: list(str),
  scores: map(num),
  labels: set(str),
  byKey: map(Todo),
})

export const Pair = model('Pair', { a: Todo, b: Todo })

export const Tree: any = model('Tree', { name: str, kids: list(lazy(() => Tree)) })

export const todo = (title: string, done = false): { title: string; done: boolean } => ({ title, done })

export interface Rig {
  c: any
  root: any
  batches: any[]
}

export function boardRig(options: { inverse?: boolean; origin?: string } = {}): Rig {
  const c: any = createContainer(Board, {
    input: { name: 'b', todos: [todo('t0'), todo('t1'), todo('t2')], archive: [todo('old')], tags: ['x', 'y'] } as any,
    inverse: options.inverse,
    origin: options.origin,
  })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

export function rigOf(schema: any, input: any, options: { inverse?: boolean; origin?: string } = {}): Rig {
  const c: any = createContainer(schema, { input, ...options })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  return { c, root: c.root, batches }
}

/** Asserts that `fn` throws a CrafterError with this code. */
export function expectCode(fn: () => unknown, code: string): void {
  let thrown: any
  try {
    fn()
  } catch (e) {
    thrown = e
  }
  if (thrown === undefined) throw new Error(`expected a CrafterError ${code}, nothing was thrown`)
  expect(thrown).toBeInstanceOf(CrafterError)
  expect(thrown.code).toBe(code)
}

export const idsOf = (l: any): string[] => l.toArray().map((x: any) => idOf(x))

/** Applies a batch's patches to the hydration wire taken before, and checks it gives the hydration wire after. */
export function expectBatchReplays(beforeWire: any, afterWire: any, patches: any[]): void {
  expect(fingerprint(applyPatches(beforeWire, patches))).toBe(fingerprint(afterWire))
}

export const wireOf = (c: any): any => JSON.parse(JSON.stringify(c.getHydration().state))

export const copyOf = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** A replica of a container, built from its hydration (a plain container: the single writer is Ravioli's layer, not the core's). */
export function replicaOf(schema: any, source: any, origin = 'r'): any {
  return createContainer(schema, { hydration: copyOf(source.getHydration()), origin })
}

/** Feeds a replica with a batch (copied, as if it had crossed a wire). */
export const feed = (replica: any, batch: any): void => replica.applyBatch(copyOf(batch))

/** Patches sorted by path (the order between unrelated collections is not part of the contract). */
export const byPath = (patches: any[]): any[] =>
  patches.slice().sort((a, b) => String(a.path).localeCompare(String(b.path)))

/** Renames the limbo slots by order of first appearance, so that a test does not depend on the numbers the core picks. */
export function normalizeLimbo(patches: any[]): any[] {
  const names = new Map<string, string>()
  const rename = (path: any): any => {
    if (typeof path !== 'string' || !path.startsWith('/$limbo/')) return path
    if (!names.has(path)) names.set(path, `/$limbo/L${names.size}`)
    return names.get(path)
  }
  return patches.map(p => ({ ...p, ...(p.path !== undefined ? { path: rename(p.path) } : {}), ...(p.from !== undefined ? { from: rename(p.from) } : {}) }))
}

/** id to instance table of a tree built from `Tree` (name, kids). */
export function treeTable(root: any, into: Map<string, any> = new Map()): Map<string, any> {
  into.set(idOf(root), root)
  for (const kid of root.kids.toArray()) treeTable(kid, into)
  return into
}

/** id to instance table of a `Board` (todos, archive, pinned, byKey). */
export function boardTable(root: any): Map<string, any> {
  const table = new Map<string, any>([[idOf(root), root]])
  const items = [...root.todos.toArray(), ...root.archive.toArray(), ...Array.from(root.byKey.values())]
  if (root.pinned !== null) items.push(root.pinned)
  for (const t of items) table.set(idOf(t), t)
  return table
}

/**
 * The replica rule of the plan, as one check: after a batch, every id that is in both tables is still the same
 * instance (a move was applied as a move), and every id that left the tree is a dead instance.
 */
export function expectSameIdentities(before: Map<string, any>, after: Map<string, any>): void {
  for (const [id, inst] of before) {
    if (after.has(id)) expect(after.get(id)).toBe(inst)
    else expect(isAlive(inst)).toBe(false)
  }
}
