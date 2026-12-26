/**
 * The intent queue, the NAP buffer and the step reactions (lot R3; spec/RAVIOLI-NEXT.md, D2, S1 to S19).
 * PROVISIONAL: every name below is a reading of an open point (see the head of test/queue-rig.ts); a later decision of Daniel
 * changes this file (and `reason-code.ts`, `errors.ts`) only.
 *
 * Phases of an instance, one at a time:
 *  - `idle`   nothing runs: an action called now is presented at once, and everything that waits behind it is drained. The action
 *             function and `isAllowed` run at the call, in whatever phase: they are never under the lock;
 *  - `locked` the root transaction of a step is open (the conditions, the mutators, the control state predicates, and whatever they
 *             call): an action called now is discarded (STEP_LOCKED), not presented, not queued (row 45). Nothing else is locked;
 *  - `busy`   after the commit: the observers wake, the journal and the reactions run; an action called now waits in the queue,
 *             or, from a reaction, in the NAP buffer (rows 46, 47).
 */
import type { DiscardedOutcome, Reason } from './proposal'

export type Phase = 'idle' | 'locked' | 'busy'

/** A step reaction that is kept after the chain of steps it started is longer than this is cut (row 49; "50 steps in a row"). */
export const CASCADE_LIMIT = 50

/** One action waiting for its turn (or taking it at once): the proposal its function gave, and what is asked again at its turn. */
export interface Entry {
  /** the declared name of the action */
  readonly name: string
  readonly args: ReadonlyArray<unknown>
  /** What the action function gave (at the call, or when the promise of an asynchronous one resolved). */
  readonly proposal?: unknown
  /** Set when the call is not to be presented (not allowed at the call): its record is made at its turn. */
  readonly discard?: Reason
  /** The tag of a guarded action (G10), read again at the turn of an entry that waited. */
  readonly enabled?: () => boolean
  /** G7: only handed parts are accepted from this proposal. */
  readonly strict?: boolean
  /** The call of `instance.compose` (C34): `name` is then only what a discard record says. */
  readonly composed?: boolean
  /** The step number at the call of a cancelable action: told in the reason of a stale proposal (`proposalStepId`). */
  readonly stamp?: number
  /** The clock of the instance (steps taken and undos, never going back) at the call of a cancelable action: a step taken since, undone or not, discards the proposal (U13). */
  readonly clock?: number
  /** True once the entry waited (queued, parked, or the continuation of an asynchronous action): the gate and the stamp are checked again. */
  waited: boolean
  /** The promise given to the caller. A call of a reaction (NAP) resolves, unless a guard threw at its turn (G12). */
  promise?: Promise<void>
  settle?: { resolve(): void; reject(e: unknown): void }
}

// ---- the step reactions -------------------------------------------------------------------------------------------------

export type ReactionDecl<Args = any> =
  | ((args: Args) => unknown)
  | { when?: (args: Args) => boolean; do: (args: Args) => unknown; runOnInit?: boolean; once?: boolean; awaited?: boolean; debugName?: string }

/** One reaction of an instance (the flags `spent` is the instance's own: a factory is shared by its instances). */
export interface Reaction {
  readonly when?: (args: any) => boolean
  readonly do: (args: any) => unknown
  readonly runOnInit: boolean
  readonly once: boolean
  /** U1: when `do` hands back a thenable, the reactions wait for it. */
  readonly awaited: boolean
  readonly debugName?: string
  spent: boolean
}

/**
 * A plain function is the R2 form: it runs at the steps, not at creation. The object form is the 1.9 one, whose `runOnInit` is
 * true unless said otherwise (row 53).
 */
export function normalizeReaction(decl: ReactionDecl): Reaction {
  if (typeof decl === 'function') return { do: decl, runOnInit: false, once: false, awaited: false, spent: false }
  // `awaitAsync`, the name of the option before 1.8, is not read (D12, U1)
  return {
    when: decl.when, do: decl.do, runOnInit: decl.runOnInit !== false, once: decl.once === true, awaited: decl.awaited === true,
    debugName: decl.debugName, spent: false,
  }
}

/** Asks `when` (rows 52, 54, 55): a `once` reaction is spent before it runs, so what it starts can not run it again. True when `do` is to run. */
export function shouldRun(reaction: Reaction, args: any): boolean {
  if (reaction.spent) return false
  if (reaction.when !== undefined && !reaction.when(args)) return false
  if (reaction.once) reaction.spent = true
  if (reaction.debugName !== undefined) (globalThis as any).console.info('[SAM] reaction:', reaction.debugName)
  return true
}

/** Asks `when`, then runs `do`. */
export function runReaction(reaction: Reaction, args: any): void {
  if (shouldRun(reaction, args)) reaction.do(args)
}

/** U1: an object or a function whose `then` is a function. */
export function isThenable(value: unknown): value is PromiseLike<unknown> {
  return (typeof value === 'object' && value !== null || typeof value === 'function') && typeof (value as any).then === 'function'
}

/**
 * A step of the chain that is not done: it waits for a thenable (U2). `next` is called when it has settled (`undefined` when it was
 * fulfilled, `{ error }` when it was rejected) and answers what the step answers, or another wait. Made only when something is awaited.
 */
export class Wait<T> {
  constructor(readonly on: PromiseLike<unknown>, readonly next: (failure: { error: unknown } | undefined) => T | Wait<T>) {}
}

// ---- the record of a call that was not presented ------------------------------------------------------------------------------

/**
 * The record of a call that was discarded (S17): not allowed, locked, stale, or cut with its chain. The action is a member of the
 * record, never written as a mutation.
 */
export function discardRecord(seq: number, step: number, action: string, reason: Reason): DiscardedOutcome {
  const none = Object.freeze([]) as ReadonlyArray<never>
  return Object.freeze({ seq, step, status: 'discarded', action, reason: Object.freeze({ ...reason }), accepted: none, rejected: none, failed: none })
}
