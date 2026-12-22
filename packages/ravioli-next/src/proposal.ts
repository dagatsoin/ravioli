/**
 * The proposal is a tree (spec/RAVIOLI-NEXT.md, N1 to N5b). Plain data, read by its shape; no instance needed.
 */
import type { Refusal } from '@warfog/crafter'

export type Reason = { code: string; message?: string; meta?: unknown }
export type Mutation<T extends string = string, P = unknown> = { type: T; payload?: P }
export interface Group<M> { readonly all: ReadonlyArray<M> }
export type Item<M> = M | Group<M>
export type Proposal<M> = ReadonlyArray<Item<M>>
export type Part<M> = M | Group<M> | ReadonlyArray<Part<M>>

/**
 * The identity of a proposal the model examined (A2-P1 to A2-P3): `origin` is the option `origin` of `create` (default `'o'`), `n`
 * counts the proposals of the instance that were examined, from 1, without a gap. Two ids are equal when both members are.
 */
export interface ProposalId { readonly origin: string; readonly n: number }

/**
 * An acceptor: a `condition` and a `mutator`.
 *
 * An acceptor (its condition and its mutator) must be deterministic: it reads the model and the payload, and nothing else. No
 * clock, no random number, no call outside. What varies (a time, a draw, a new id, a server's answer) is computed by the action
 * and travels in the payload, as plain data. Side effects (saving, sending, logging, timers) belong in step reactions.
 * Ravioli does not check it (A2-D1 to A2-D4).
 */
export type Acceptor<Model, P = unknown> = {
  condition?: (model: Model, payload: P) => true | Refusal<string | Reason>
  mutator: (model: Model, payload: P) => void | Refusal<string | Reason>
}

/** What became of a proposal that was examined (S17: the three lists are filled). */
export interface ExaminedOutcome<M> {
  readonly proposalId: ProposalId
  seq: number
  step: number
  status: 'stepped' | 'unchanged' | 'rejected'
  accepted: ReadonlyArray<{ path: number[]; mutation: M }>
  rejected: ReadonlyArray<{ path: number[]; mutation: M; reason: Reason }>
  failed: ReadonlyArray<{ path: number[]; mutation: M; error: unknown; message: string }>
}

/**
 * A call that was not presented (not allowed, locked, stale, cut): the action and the reason, the three lists empty (S17, [Q 1]).
 * `step` is the step number at the moment of the record; it never carries a mutation.
 */
export interface DiscardedOutcome {
  seq: number
  step: number
  status: 'discarded'
  action: string
  reason: Reason
  accepted: ReadonlyArray<never>
  rejected: ReadonlyArray<never>
  failed: ReadonlyArray<never>
}

/**
 * A step that was held and then undone because an awaited reaction failed (U8): the record of the step, with the error. It is the
 * only line the journal has for that proposal; `step` is the number after the undo.
 */
export interface UndoneOutcome<M> {
  /** The id of the record it replaces (A2-P3). */
  readonly proposalId: ProposalId
  seq: number
  step: number
  status: 'undone'
  accepted: ReadonlyArray<{ path: number[]; mutation: M }>
  rejected: ReadonlyArray<{ path: number[]; mutation: M; reason: Reason }>
  failed: ReadonlyArray<{ path: number[]; mutation: M; error: unknown; message: string }>
  error: unknown
  message: string
}

export type ProposalOutcome<M> = ExaminedOutcome<M> | DiscardedOutcome | UndoneOutcome<M>

/** A mutation: an object whose `type` is a string (N2). */
export const isMutation = (x: unknown): x is Mutation =>
  typeof x === 'object' && x !== null && !Array.isArray(x) && typeof (x as any).type === 'string'

/** A group: an object without a string `type` whose `all` is an array (N2). */
export const isGroup = (x: unknown): x is Group<unknown> =>
  typeof x === 'object' && x !== null && !Array.isArray(x) && typeof (x as any).type !== 'string' &&
  Array.isArray((x as any).all)

/** Every list and group found inside `parts`, depth first, replaced by its members. */
export function flatten(parts: ReadonlyArray<unknown>, out: unknown[] = []): unknown[] {
  for (const p of parts) {
    if (Array.isArray(p)) flatten(p, out)
    else if (isGroup(p)) flatten(p.all, out)
    else out.push(p)
  }
  return out
}

/** N1: an atomic group, all or nothing; frozen and flat. */
export function all<M = Mutation>(...parts: ReadonlyArray<Part<M>>): Group<M> {
  return Object.freeze({ all: Object.freeze(flatten(parts) as M[]) })
}

/** N5b: a plain list; lists are flattened, groups and mutations stay one item each. */
export function compose<M = Mutation>(...parts: ReadonlyArray<Part<M>>): Proposal<M> {
  const out: unknown[] = []
  const walk = (list: ReadonlyArray<unknown>): void => {
    for (const p of list) if (Array.isArray(p)) walk(p); else out.push(p)
  }
  walk(parts)
  return Object.freeze(out) as Proposal<M>
}
