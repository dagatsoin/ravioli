/**
 * The rig of the R2 tests (the SAM step: control states, exclusions, actions, outcomes). It builds on `rig.ts` (which is the
 * only file that reaches the package for the nesting tests) and adds what R2 needs: models, small factories, and the
 * accesses that the contract of the representation does not name yet.
 *
 * PROVISIONAL NAMES (spec/RAVIOLI-NEXT.md does not name them: contract points left open, reported with the tests):
 *  - `instance.stepId`: the step number (1.9 name kept; D5 "one logical clock that never goes back"); an observable read;
 *  - `instance.controlStates`: the names of the control states true after the last step (1.9 name kept); an observable read;
 *  - `instance.lastProposal`: the outcome of N27 (published frozen), the successor of the 1.9 `lastAttempt`;
 *  - the argument of a control state predicate: `{ data, previousControlStates, acceptedMutations }` (1.9 shape kept);
 *  - `addControlState(name, predicate | tree)` and `addExclusion(names)` as in 1.9 (the contract names the builder calls);
 *  - an action declared `{ isAllowed({ controlStates }), action }` as in 1.9.
 */
import { bool, CrafterError, model, num, str } from '@warfog/crafter'
import * as ravioli from '../src'
import { all, compose, createContainer as typedCreateContainer, list, refuse } from './rig'

export { all, bool, compose, CrafterError, list, model, num, refuse, str }

/**
 * `createContainer` WITHOUT its layered types: the runtime tests of R2 are written loosely (predicates, trees and actions as
 * the 1.9 specs wrote them), so that a typing that is not there yet turns one test red, not the whole file. The typing of the
 * chain is tested in test/types/step.ts and test/types/builder.ts.
 */
export const createContainer: (schema: any) => any = typedCreateContainer as any

/** `ReasonCode` is not in the contract yet: read at run time, so that its absence fails the test that needs it only. */
export const ReasonCode: any = (ravioli as any).ReasonCode

// ---- a hero: two numbers, and the control states of controlStateTree.spec.ts -------------------------------------------
export const Hero = model('Hero', { hp: num, mp: num })
export const ALIVE = ({ data }: { data: { hp: number } }) => data.hp > 0
export const WOUNDED = ({ data }: { data: { hp: number } }) => data.hp < 5
export const MANA = ({ data }: { data: { mp: number } }) => data.mp > 0

export const heroBase = (): any =>
  createContainer(Hero)
    .addAcceptor('setHP', { mutator: (m: any, hp: number) => { m.hp = hp } })
    .addAcceptor('setMP', { mutator: (m: any, mp: number) => { m.mp = mp } })
    .addActions({
      setHP: (hp: number) => [{ type: 'setHP', payload: hp }],
      setMP: (mp: number) => [{ type: 'setMP', payload: mp }],
      // a proposal presented as it is
      raw: (...items: any[]) => items,
    })

/** A hero with the given control states, added in the order of the keys (so a forward reference can be written on purpose). */
export function hero(predicates: Record<string, any>, data: { hp: number; mp: number } = { hp: 10, mp: 5 }): any {
  let factory: any = heroBase()
  Object.keys(predicates).forEach(name => { factory = factory.addControlState(name, predicates[name]) })
  return factory.create(data)
}

export const states = (instance: any): string[] => [...instance.controlStates].sort()

/** The error a promise rejects with (a failed commit check), or undefined when it resolves. */
export async function rejection(promise: Promise<unknown>): Promise<any> {
  try { await promise } catch (e) { return e }
  return undefined
}

/** What a synchronous throw, or a promise that rejects, says: the error of a call that failed either way. */
export async function failure(call: () => Promise<unknown> | unknown): Promise<any> {
  try { await call() } catch (e) { return e }
  return undefined
}

// ---- a door: the model of excludes.spec.ts ---------------------------------------------------------------------------
export const Door = model('Door', { door: str, lights: bool, broken: bool })
export const doorInput = { door: 'closed', lights: false, broken: false }

export const doorBase = (): any =>
  createContainer(Door)
    .addAcceptor('set', { mutator: (m: any, door: string) => { m.door = door } })
    .addAcceptor('breakIt', { mutator: (m: any) => { m.broken = true } })
    .addControlState('OPEN', ({ data }: any) => data.door === 'open')
    .addControlState('CLOSED', ({ data }: any) => data.door === 'closed')
    .addControlState('LOCKED', ({ data }: any) => data.door === 'locked')

export const doorWithActions = (factory: any = doorBase()): any =>
  factory.addActions({
    open: () => [{ type: 'set', payload: 'open' }],
    lock: () => [{ type: 'set', payload: 'locked' }],
    breakIt: () => [{ type: 'breakIt' }],
    raw: (...items: any[]) => items,
  })

// ---- a counter: the three outcomes ------------------------------------------------------------------------------------
export const Counter = model('Counter', { n: num })
export const counter = (): any =>
  createContainer(Counter)
    .addAcceptor('set', {
      condition: (_m: any, n: number) => n >= 0 || refuse('NEGATIVE'),
      mutator: (m: any, n: number) => { m.n = n },
    })
    .addActions({ set: (n: number) => [{ type: 'set', payload: n }] })
    .create({ n: 0 })

/** What an observer of the instance sees, counted: runs of an autorun reading what `read` reads. */
export function watch(instance: any, read: () => unknown): { runs(): number; stop(): void } {
  let runs = 0
  const stop = instance.container.autorun(() => { runs++; read() })
  return { runs: () => runs, stop }
}
