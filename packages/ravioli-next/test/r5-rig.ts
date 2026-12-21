/**
 * The rig of the R5 tests (the representation by reconciliation, `restore` and `reset`: spec/RAVIOLI-NEXT.md, "The
 * representation, restore and reset (lot R5)", rules V1 to V23 and RS1 to RS16). It builds on `queue-rig.ts` (R3) and
 * `awaited-rig.ts` (R4).
 *
 * Names the contract gives and the rig reads (nothing of lot R5 is coded: every test that needs them is red by construction):
 *  - `factory.setRepresentation(transformation)`, `factory.setRepresentation(controlState, transformation)`,
 *    `factory.setStaticRepresentation(fn)` (V1, V4, V18);
 *  - `instance.representation`, `instance.representationContainer` (V3, V5), `instance.restore(step)`, `instance.reset(data)`
 *    (RS1);
 *  - `args.representation` in what a reaction is given (V9).
 *
 * Choices of the rig where the contract is silent (reported with the tests, tag [SPEC-SILENT]):
 *  - the representation container is read as the container of `observable()` (`createObservableContainer`, API.md "Observable
 *    objects without schema"): `autorun`, `subscribe`, `getHydration`, `getSnapshot` and `root`; its replica is another
 *    `createObservableContainer({ hydration })` fed by `applyBatch`, and the representation is its top-level object `root.at(0)`;
 *  - an item of a list carries `$id: label` (labels are unique in a test: the `$id` of an item is then known in advance).
 */
import {
  bool, CrafterError, createContainer as crafterContainer, createObservableContainer, getSnapshot, idOf, isAlive, list, model, num, str,
} from '@warfog/crafter'
import { accepted, persist, rejected } from './awaited-rig'
import type { Write } from './awaited-rig'
import { build, createContainer, deferred, ReasonCode, refuse, settle } from './queue-rig'
import type { Run } from './queue-rig'

export {
  accepted, bool, build, CrafterError, crafterContainer, createContainer, createObservableContainer, deferred, getSnapshot, idOf, isAlive, list, model, num,
  persist, ReasonCode, refuse, rejected, settle, str,
}
export type { Run, Write }

// ---- a board: a title, a note, a count, and a list of todos -------------------------------------------------------------
export const Todo = model('Todo', { label: str, done: bool })
export const Board = model('Board', { title: str, note: str, count: num, todos: list(Todo) })

export const boardInput = (labels: string[] = ['a', 'b', 'c']): any => ({
  title: 'Board', note: '', count: 0, todos: labels.map(label => ({ label, done: false })),
})

/** The board: the acceptors, the actions and two control states (POSITIVE: count > 0; BIG: count > 5). */
export const boardBase = (): any =>
  createContainer(Board)
    .addAcceptor('setTitle', { mutator: (m: any, title: string) => { m.title = title } })
    .addAcceptor('setNote', { mutator: (m: any, note: string) => { m.note = note } })
    .addAcceptor('setCount', { mutator: (m: any, count: number) => { m.count = count } })
    .addAcceptor('addTodo', { mutator: (m: any, label: string) => { m.todos.push({ label, done: false }) } })
    .addAcceptor('removeFirst', { mutator: (m: any) => { m.todos.splice(0, 1) } })
    .addAcceptor('reverse', { mutator: (m: any) => { m.todos.reverse() } })
    .addAcceptor('toggle', { mutator: (m: any, i: number) => { const t = m.todos.at(i); t.done = !t.done } })
    .addAcceptor('never', { condition: () => refuse('NEVER'), mutator: () => undefined })
    .addControlState('POSITIVE', ({ data }: any) => data.count > 0)
    .addControlState('BIG', ({ data }: any) => data.count > 5)
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      setNote: (n: string) => [{ type: 'setNote', payload: n }],
      setCount: (n: number) => [{ type: 'setCount', payload: n }],
      addTodo: (l: string) => [{ type: 'addTodo', payload: l }],
      removeFirst: () => [{ type: 'removeFirst' }],
      reverse: () => [{ type: 'reverse' }],
      toggle: (i: number) => [{ type: 'toggle', payload: i }],
      never: () => [{ type: 'never' }],
      blocked: { isAllowed: () => false, action: () => [{ type: 'setNote', payload: 'blocked' }] },
      raw: (...items: any[]) => items,
    })

// ---- the transformations ------------------------------------------------------------------------------------------------
/** A list mirrored with its `$id`s, the title and the count (the note is not shown). */
export const show = ({ data }: any): any => ({
  title: data.title,
  count: data.count,
  todos: data.todos.toArray().map((t: any) => ({ $id: t.label, label: t.label, done: t.done })),
})

/** The same with no `$id`: the items are followed by position. */
export const showFlat = ({ data }: any): any => ({
  title: data.title,
  count: data.count,
  todos: data.todos.toArray().map((t: any) => ({ label: t.label, done: t.done })),
})

export interface Counted { n: number; args: any[] }
/** `fn` that counts its runs and keeps what it was given. */
export function counting(fn: (args: any) => any = show): { fn: (args: any) => any; calls: Counted } {
  const calls: Counted = { n: 0, args: [] }
  return { fn: (args: any) => { calls.n++; calls.args.push(args); return fn(args) }, calls }
}

// ---- runs ---------------------------------------------------------------------------------------------------------------
/** What the instance told `onError`, and the option that collects it. */
export function collecting(): { errors: any[]; options: { onError: (e: unknown) => void } } {
  const errors: any[] = []
  return { errors, options: { onError: (e: unknown) => { errors.push(e) } } }
}

/** A board with `show` declared, counted. */
export function shown(options: any = {}, input: any = boardInput(), transformation = show): { run: Run; f: any; calls: Counted } {
  const c = counting(transformation)
  const run = build(boardBase().setRepresentation(c.fn), input, options)
  return { run, f: run.f, calls: c.calls }
}

// ---- readers, counted ---------------------------------------------------------------------------------------------------
/** An autorun of the REPRESENTATION container: runs counted. */
export function onRep(f: any, read: () => unknown): { runs(): number; stop(): void } {
  let runs = 0
  const stop = f.representationContainer.autorun(() => { runs++; read() })
  return { runs: () => runs, stop }
}

/** An autorun of the MODEL container (the container of the instance): runs counted. */
export function onModel(f: any, read: () => unknown): { runs(): number; stop(): void } {
  let runs = 0
  const stop = f.container.autorun(() => { runs++; read() })
  return { runs: () => runs, stop }
}

/** The batches of the model container, and of the representation container. */
export function batchesOf(container: any): any[] {
  const batches: any[] = []
  container.subscribe((b: any) => { batches.push(b) })
  return batches
}

// ---- the states a jump is given -----------------------------------------------------------------------------------------
/** What a step reaction was given, with `data` as a user snapshot (no ids): the entry of `restore` (RS1). */
export const nowOf = (f: any, extra: Record<string, unknown> = {}): any => ({
  data: getSnapshot(f.model), controlStates: [...f.controlStates], ...extra,
})

/** The same with `data` in wire form, which carries the ids (`getHydration().state`, RS1). */
export const wireOf = (f: any, extra: Record<string, unknown> = {}): any => ({
  data: f.container.getHydration().state, controlStates: [...f.controlStates], ...extra,
})

/**
 * Identity, asserted without handing the objects to `expect(...).toBe`: a failing `toBe` on a Crafter node, container or factory
 * puts a circular structure in the matcher result, and a jest worker can not send that (the whole suite then "failed to run").
 */
export const is = (a: unknown, b: unknown): void => { expect(a === b).toBe(true) }
export const isnt = (a: unknown, b: unknown): void => { expect(a !== b).toBe(true) }

/** The error that a call throws, or undefined. */
export function thrown(call: () => unknown): any {
  try { call() } catch (e) { return e }
  return undefined
}

/** The plain content of the representation. */
export const repOf = (f: any): any => getSnapshot(f.representation)

/** The kind of a value, for the logs of readers. */
export const kindOf = (v: unknown): string =>
  v === undefined ? 'undefined' : v === null ? 'null' : typeof v === 'object' ? 'object' : `${typeof v}:${String(v)}`

export const quiet = (): void => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
}
