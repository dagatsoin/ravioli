/**
 * Shared helpers of the tests of choice 71 as lot 2 reads it (epoch-pair, epoch-batches, epoch-hydration, epoch-ids,
 * epoch-hold). Not a test file. Public API only; the containers are typed `any` (narrow casts: `fork`, `forkFrom` and
 * `opener`-free `ForkOptions` do not exist in the types yet).
 */
import { createContainer, idOf } from '../../src'
import { Board, copyOf, Todo, todo } from './fixtures'
import { listen, lastOf, Mode, modeOptions } from './c68-rig'

export const MODES3: Mode[] = ['listener', 'always', 'inverse']
export const LISTENING: Mode[] = ['listener', 'inverse']

export interface ERig {
  c: any
  root: any
  /** batches received by the listener of the rig (empty in `always`) */
  got: any[]
  mode: Mode
  /** `saved[n]`: `getHydration().state` copied at step n */
  saved: any[]
}

export const INPUT = (): any => ({
  name: 'b', todos: [todo('t0'), todo('t1'), todo('t2')], archive: [todo('old')], tags: ['x', 'y'],
})

export function rig(mode: Mode = 'listener', extra: any = {}): ERig {
  const c: any = createContainer(Board, { input: INPUT(), origin: 'o', ...modeOptions(mode), ...extra })
  const r: ERig = { c, root: c.root, got: listen(c, mode), mode, saved: [] }
  r.saved[0] = copyOf(c.getHydration().state)
  return r
}

/** A container made from a copy of the hydration `h`. */
export function fromHydration(h: any, mode: Mode = 'listener', origin = 'o', extra: any = {}): ERig {
  const c: any = createContainer(Board, { hydration: copyOf(h), origin, ...modeOptions(mode), ...extra })
  return { c, root: c.root, got: listen(c, mode), mode, saved: [] }
}

export const nameStep = (r: ERig, name: string): any => r.c.transaction(() => { r.root.name = name })

/** `n` steps; `saved[k]` keeps the state after step k. */
export function run(r: ERig, n: number): void {
  for (let i = 0; i < n; i++) {
    nameStep(r, `s${r.c.batchId + 1}`)
    r.saved[r.c.batchId] = copyOf(r.c.getHydration().state)
  }
}

/** "Fork to the state of step n". */
export const forkTo = (r: ERig, n: number): any => r.c.fork(() => { r.c.reconcile(copyOf(r.saved[n])) }, { step: n })

/** A step that creates one todo; returns its id. */
export function addTodo(r: ERig, title: string, options?: any): string {
  return r.c.transaction(() => {
    const t = r.c.create(Todo, todo(title))
    r.root.todos.push(t)
    return idOf(t)
  }, options)
}

export const pair = (c: any): [number, number] => [c.epoch, c.batchId]

export const last = (r: ERig): any => lastOf(r.c, r.got)

export const keysOf = (o: any): string[] => Object.keys(o).sort()

/** Everything a refused call must leave as it was. */
export const shown = (r: ERig): string => JSON.stringify({
  h: r.c.getHydration(), s: r.c.getSnapshot(), b: r.c.batchId, e: r.c.epoch, f: r.c.forkFrom, n: r.got.length,
})
