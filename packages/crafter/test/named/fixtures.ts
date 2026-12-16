/**
 * Shared fixtures of the hand-written tests. Everything here goes through the public API of spec/API.md.
 * Containers and instances are typed loosely on purpose: typing is the job of test/types/.
 */
import {
  bool, createContainer, CrafterError, idOf, late, list, map, model, nullable, num, reference, set, str,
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

export const Tree: any = model('Tree', { name: str, kids: list(late(() => Tree)) })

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
