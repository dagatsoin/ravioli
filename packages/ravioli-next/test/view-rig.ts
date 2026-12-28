/**
 * The rig of the view tests (spec/VIEWS.md, lot V1b, minimum version VW15). Written before any code.
 *
 * `view`, `rowId` and `rowKey` are read from the views entry of the package through `any` (VIEWS-ENTRY.md, VE1; VE-T12: Ravioli
 * re-exports the entry of the projections): a name that is missing is a failure of its own test, not of the whole file.
 */
import { bool, CrafterError, getSnapshot, list, map, model, num, set, str } from '@warfog/crafter'
import { createContainer } from '../src'
import * as entry from '../src/views'

export { getSnapshot }
export { accepted, persist, rejected } from './awaited-rig'
export type { Write } from './awaited-rig'

export const view = (collection: unknown): any => (entry as any).view(collection)
export const rowId = (place: string, id: string): string => (entry as any).rowId(place, id)

// ---- the model ------------------------------------------------------------------------------------------------------

export const Todo = model('Todo', { text: str, done: bool, due: num })
export const Unit = model('Unit', { name: str, x: num, y: num, team: str })
export const Player = model('Player', { x: num, y: num })
export const Card = model('Card', { title: str })
export const Shelf = model('Shelf', { cards: list(Card) })
export const Game = model('Game', {
  title: str,
  mode: str,
  todos: list(Todo),
  units: list(Unit),
  player: Player,
  shelf: Shelf,
  byKey: map(Card),
  tags: set(str),
  names: list(str),
  scores: map(num),
})

export const gameInput = (): any => ({
  title: 'Game',
  mode: 'play',
  todos: [
    { text: 'a', done: false, due: 1 },
    { text: 'b', done: false, due: 2 },
    { text: 'c', done: false, due: 3 },
  ],
  units: [
    { name: 'u0', x: 0, y: 0, team: 'red' },
    { name: 'u1', x: 40, y: 0, team: 'blue' },
    { name: 'u2', x: 100, y: 0, team: 'red' },
  ],
  player: { x: 0, y: 0 },
  // no `$id`: the creation does not keep one, the ids are generated
  shelf: { cards: [{ title: 'one' }, { title: 'two' }] },
  byKey: { k1: { title: 'first' } },
  tags: ['x'],
  names: ['n'],
  scores: { s: 1 },
})

/** Acceptors, actions and one control state (EDITING: mode is 'edit'). `all` proposes several mutations in one step. */
export const gameBase = (): any =>
  (createContainer(Game) as any)
    .addAcceptor('setTitle', { mutator: (m: any, title: string) => { m.title = title } })
    .addAcceptor('setMode', { mutator: (m: any, mode: string) => { m.mode = mode } })
    .addAcceptor('toggle', { mutator: (m: any, i: number) => { const t = m.todos.at(i); t.done = !t.done } })
    .addAcceptor('setText', { mutator: (m: any, [i, text]: [number, string]) => { m.todos.at(i).text = text } })
    .addAcceptor('setDue', { mutator: (m: any, [i, due]: [number, number]) => { m.todos.at(i).due = due } })
    .addAcceptor('addTodo', { mutator: (m: any, [text, due]: [string, number]) => { m.todos.push({ text, done: false, due }) } })
    .addAcceptor('removeTodo', { mutator: (m: any, i: number) => { m.todos.splice(i, 1) } })
    .addAcceptor('reverse', { mutator: (m: any) => { m.todos.reverse() } })
    .addAcceptor('replaceTodos', { mutator: (m: any, todos: any[]) => { m.todos = todos } })
    .addAcceptor('movePlayer', { mutator: (m: any, [x, y]: [number, number]) => { m.player.x = x; m.player.y = y } })
    .addAcceptor('moveUnit', { mutator: (m: any, [i, x, y]: [number, number, number]) => { const u = m.units.at(i); u.x = x; u.y = y } })
    // a fresh `$id`: without one Crafter keeps the shelf node and its `cards` list, and nothing above is replaced
    .addAcceptor('replaceShelf', { mutator: (m: any, { id, cards }: { id: string; cards: any[] }) => { m.shelf = { $id: id, cards } } })
    .addAcceptor('never', { condition: () => false, mutator: () => undefined })
    .addControlState('EDITING', ({ data }: any) => data.mode === 'edit')
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      setMode: (m: string) => [{ type: 'setMode', payload: m }],
      toggle: (i: number) => [{ type: 'toggle', payload: i }],
      setText: (i: number, text: string) => [{ type: 'setText', payload: [i, text] }],
      setDue: (i: number, due: number) => [{ type: 'setDue', payload: [i, due] }],
      addTodo: (text: string, due: number) => [{ type: 'addTodo', payload: [text, due] }],
      removeTodo: (i: number) => [{ type: 'removeTodo', payload: i }],
      reverse: () => [{ type: 'reverse' }],
      replaceTodos: (todos: any[]) => [{ type: 'replaceTodos', payload: todos }],
      movePlayer: (x: number, y: number) => [{ type: 'movePlayer', payload: [x, y] }],
      moveUnit: (i: number, x: number, y: number) => [{ type: 'moveUnit', payload: [i, x, y] }],
      replaceShelf: (id: string, cards: any[]) => [{ type: 'replaceShelf', payload: { id, cards } }],
      never: () => [{ type: 'never' }],
      blocked: { isAllowed: () => false, action: () => [{ type: 'setTitle', payload: 'blocked' }] },
      all: (...items: any[]) => items,
    })

// ---- the transformations --------------------------------------------------------------------------------------------

/** The items each function was run on, by their text or name. */
export interface Runs { where: string[]; map: string[]; count: string[] }
export const newRuns = (): Runs => ({ where: [], map: [], count: [] })
export const clear = (runs: Runs): void => { runs.where.length = 0; runs.map.length = 0; runs.count.length = 0 }
export const NONE: Runs = newRuns()

/** A field, a list view (where, map, orderBy) and a count view. */
export const standard = (runs: Runs = newRuns()) => ({ data }: any): any => ({
  title: data.title,
  open: view(data.todos)
    .where((t: any) => { runs.where.push(t.text); return !t.done })
    .map((t: any) => { runs.map.push(t.text); return { text: t.text, due: t.due } })
    .orderBy('due'),
  openCount: view(data.todos).where((t: any) => { runs.count.push(t.text); return !t.done }).count(),
})

// ---- instances and readers ------------------------------------------------------------------------------------------

export interface Built { f: any; errors: any[] }

/** An instance whose `onError` collects. `extend` adds to the factory (a reaction, a bound transformation). */
export function game(transformation: unknown = standard(), extend: (factory: any) => any = x => x, input: any = gameInput()): Built {
  const errors: any[] = []
  const factory = extend(gameBase().setRepresentation(transformation))
  const f = factory.create(input, { journal: () => {}, onError: (e: unknown) => { errors.push(e) } })
  return { f, errors }
}

export function batchesOf(container: any): any[] {
  const batches: any[] = []
  container.subscribe((b: any) => { batches.push(b) })
  return batches
}

export function onRep(f: any, read: () => unknown): { runs(): number; stop(): void } {
  let runs = 0
  const stop = f.representationContainer.autorun(() => { runs++; read() })
  return { runs: () => runs, stop }
}

export const repOf = (f: any): any => getSnapshot(f.representation)
export const rowsOf = (list: any): any[] => Array.from(list as Iterable<any>)
export const textsOf = (list: any): string[] => rowsOf(list).map(r => r.text)
/**
 * What `restore` is given for the state as it is, ids included. On an instance whose history is on it is the wire form of the
 * model, `state.model` (time travel, lot 3: TL27); the history tests of the views use this one.
 */
export const wireOf = (f: any): any => {
  const state = f.container.getHydration().state
  return { data: f.history !== undefined ? state.model : state, controlStates: [...f.controlStates] }
}

export function thrown(call: () => unknown): any {
  try { call() } catch (e) { return e }
  return undefined
}

/** A `CrafterError` of this code; with a sentence, its message ends with it, word for word (VW15). */
export function expectError(e: any, code: string, sentence?: string): void {
  expect(e).toBeInstanceOf(CrafterError)
  expect(e.code).toBe(code)
  if (sentence !== undefined) expect(String(e.message).slice(-sentence.length)).toBe(sentence)
}

export const quiet = (): void => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
}

// ---- the sentences of VW15 ------------------------------------------------------------------------------------------

export const Sentence = {
  where: '`where` takes a function: give the function itself, not its result.',
  map: '`map` takes a function: give the function itself, not its result.',
  orderByKey: '`orderBy` takes the name of a field of the row, or a function of the row: give one of the two.',
  direction: "The direction of `orderBy` is 'asc' or 'desc': give one of the two, or none for 'asc'.",
  sum: '`sum` is not in this version: compute the total in the transformation and return it as a plain value.',
  groupBy: '`groupBy` is not in this version: compute the groups in the transformation and return them as a plain array.',
  context: '`with` takes a plain object whose values are plain data: give the fields you need, not the object itself.',
  place: 'A view stands at a key of the root of the representation in this version: move it there, or write this list as a plain array.',
  source: 'A view reads a list or a Map of models of this instance: give that collection, or write this list as a plain array.',
  changed: 'The views of an instance are fixed at its creation in this version: write this list as a plain array.',
}

/** The faults of the flush, by code. */
export const FaultSentence: Record<string, string> = {
  PROJECTION_FUNCTION_THREW:
    'A function of a view must not throw: make it handle every value it is given, and if it wrote into its item or into the value of `with`, return a new value instead (both are frozen).',
  PROJECTION_BAD_ROW:
    '`map` returns a row for each item, never null or undefined: return a row, or leave the item out with a `where` before the `map`.',
  PROJECTION_BAD_SORT_KEY:
    '`orderBy` sorts by a text or a number other than NaN: make the field or the function give one for every row.',
  PROJECTION_ROW_NOT_WRITABLE:
    'A row of a view holds text, finite numbers, booleans, null, dates, plain objects and lists of one kind: return only those from `map`, or add a `map` that does.',
  PROJECTION_INTERNAL:
    'This is not an error of your code: the views were built again; send this message to the maintainers.',
}
