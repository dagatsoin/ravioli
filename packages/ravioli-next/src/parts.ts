/**
 * The registered actions and the parts they make (the guards contract: G1, G5 to G7, G15; C32).
 *
 * A registration is the wrapper of one declaration: factory level data, shared by the factories derived from the one that
 * declared it. A part is a copy of each mutation an action proposes, marked with the registrations it came through, innermost
 * first. The mark lives beside the object (a `WeakMap`): a copy, a spread of a mutation or a trip through JSON has none.
 */
import { RavioliCode, ravioliError } from './errors'
import { flatten, Group, isGroup, isMutation, Proposal, Reason } from './proposal'
import { ReasonCode } from './reason-code'

export type Guard = (args: { controlStates: ReadonlyArray<string> }) => boolean

export interface Registration {
  readonly name: string
  /** The action function; absent for a shortcut to an acceptor. */
  readonly fn?: (...args: any[]) => unknown
  /** The type a shortcut proposes. */
  readonly mutation?: string
  readonly isAllowed?: Guard
  readonly isAsync: boolean
  readonly isCancelable: boolean
  /** G7: an action function declared through the function form of `addActions`: what it proposes came through handed actions. */
  readonly strict: boolean
}

/** One declaration as given to `addActions`, read once. */
export function register(name: string, decl: any, composed: boolean): Registration {
  if (typeof decl === 'string') {
    return Object.freeze({ name, mutation: decl, isAsync: false, isCancelable: false, strict: false })
  }
  if (typeof decl === 'function') {
    return Object.freeze({ name, fn: decl, isAsync: false, isCancelable: false, strict: composed })
  }
  const malformed = (what: string): Error => ravioliError(RavioliCode.invalidDeclaration, `the action ${name} is declared ${what}`)
  if (decl === null || typeof decl !== 'object' || (decl.action === undefined && decl.mutation === undefined)) {
    throw malformed('with neither `action` nor `mutation`')
  }
  const fn = decl.action
  if (fn !== undefined && typeof fn !== 'function') throw malformed('with an `action` that is not a function')
  if (decl.mutation !== undefined && typeof decl.mutation !== 'string') throw malformed('with a `mutation` that is not a string')
  return Object.freeze({
    name, fn, mutation: decl.mutation, isAllowed: decl.isAllowed,
    isAsync: decl.isAsync === true, isCancelable: decl.isCancelable === true,
    strict: composed && fn !== undefined,
  })
}

export type Registrations = Readonly<Record<string, Registration>>

/**
 * What a part carries: the registrations it came through, and the type it had when it was first made. A part is not frozen; one
 * whose type was written since is no longer a part (C38): a composition refuses it, a record-form action has it as its own
 * (C39). Its payload is the action's own data, under the same guard, and is not checked (C41).
 */
interface Mark {
  readonly chain: ReadonlyArray<Registration>
  readonly type: string
}

const marks = new WeakMap<object, Mark>()

/**
 * G5: what `reg` proposed, as a part: each mutation made again and marked with `reg`. The given objects are never marked.
 * C44, A2-P9: a part is `{ type, payload }` from one read of each; no prototype is read and no key is listed.
 */
function partOf(reg: Registration, out: unknown): unknown {
  if (Array.isArray(out)) return out.map(x => partOf(reg, x))
  // a part turned into a group stays one refused item in a composition; a record-form action has it as its own group
  if (isGroup(out)) return reg.strict && marks.has(out) ? out : Object.freeze({ all: Object.freeze(out.all.map(x => partOf(reg, x))) })
  if (!isMutation(out)) return out
  const { type, payload } = out
  const copy = payload === undefined ? { type } : { type, payload }
  let inner = marks.get(out)
  // a rewritten part is a record-form action's own, as a copy is; through a composition it stays rewritten
  if (inner !== undefined && inner.type !== type && !reg.strict) inner = undefined
  marks.set(copy, inner === undefined ? { chain: [reg], type } : { chain: [...inner.chain, reg], type: inner.type })
  return copy
}

const handed = new WeakMap<Registrations, Readonly<Record<string, (...args: any[]) => unknown>>>()

/** The part makers of a table of actions (G5, G15 f): every action but the `isAsync` ones, frozen, made once. */
export function handedOf(table: Registrations): Readonly<Record<string, (...args: any[]) => unknown>> {
  let makers = handed.get(table)
  if (makers !== undefined) return makers
  const out: Record<string, (...args: any[]) => unknown> = {}
  for (const reg of Object.values(table)) {
    if (reg.isAsync) continue
    const fn = reg.fn
    out[reg.name] = fn !== undefined
      ? (...args) => partOf(reg, fn(...args))
      : (payload?: unknown) => partOf(reg, [{ type: reg.mutation, payload }])
  }
  makers = Object.freeze(out)
  handed.set(table, makers)
  return makers
}

const refusals = new WeakSet<object>()

/** An item of a proposal that is refused before the step is built: the step records it with its reason. */
export class Refused {
  constructor(readonly mutation: unknown, readonly reason: Reason) {
    refusals.add(this)
  }
}

/** A2-P9: asked by identity. `instanceof` would read the prototype of the item, which is the developer's mutation object. */
export const isRefused = (item: unknown): item is Refused => refusals.has(item as object)

/** What the judgement of a proposal asks of the instance. */
export interface Judge {
  /** the actions of the instance: a mark counts only when its registration is in this table */
  readonly table: Registrations
  /** G7, G15 c: only handed parts are accepted */
  readonly strict: boolean
  /** the tag of the action (G8); throws what its guard throws */
  enabled(reg: Registration): boolean
  unauthorized(action: string): Reason
}

const unregistered = (): Reason => ({ code: ReasonCode.unregisteredPart, message: 'not a part made by a registered action' })

/** Why `item` is refused, or undefined. The disabled action named is the one nearest to the mutation (C32). */
function refusalOf(item: unknown, judge: Judge): Reason | undefined {
  const mark = typeof item === 'object' && item !== null ? marks.get(item) : undefined
  let counted = false
  if (mark !== undefined) {
    // C39: rewritten, it is no part: refused in a composition, a record-form action's own otherwise
    if ((item as { type?: unknown }).type !== mark.type) return judge.strict ? unregistered() : undefined
    for (const reg of mark.chain) {
      if (judge.table[reg.name] !== reg) continue
      // the innermost action that counts is the one whose function made the object: of the function form, it made it by hand
      if (!counted && reg.strict) return unregistered()
      counted = true
      if (!judge.enabled(reg)) return judge.unauthorized(reg.name)
    }
  }
  return !counted && judge.strict ? unregistered() : undefined
}

function judged(item: unknown, judge: Judge): unknown {
  const reason = refusalOf(item, judge)
  return reason === undefined ? item : new Refused(item, reason)
}

/**
 * The proposal with its refused items replaced (G6, G7); the proposal itself when none is. Every tag it needs is read here,
 * before the step is built (G4); what a guard throws is thrown.
 */
export function judgeProposal(proposal: unknown, judge: Judge): unknown {
  const items: unknown[] = Array.isArray(proposal) ? proposal : [proposal]
  let out: unknown[] | undefined
  items.forEach((item, i) => {
    let next: unknown = item
    // in a composition a marked object that reads as a group is a part rewritten: refused below, as one item
    if (isGroup(item) && !(judge.strict && marks.has(item))) {
      const members = flatten(item.all)
      const checked = members.map(m => judged(m, judge))
      if (checked.some((m, k) => m !== members[k])) next = { all: checked }
    } else next = judged(item, judge)
    if (next !== item) (out ??= items.slice())[i] = next
  })
  return out ?? proposal
}

// ---- types -----------------------------------------------------------------------------------------------------------

declare const HANDED: unique symbol
/** A mutation that came through a handed action. A type only: nothing is written on the object. */
export type Handed<M> = M & { readonly [HANDED]: true }

type PartOfResult<R, M> = R extends Group<any> ? Group<M> : Proposal<M>

type MakerOf<D, Acc, M> = D extends (...args: infer A) => infer R
  ? (...args: A) => PartOfResult<R, M>
  : D extends { action: (...args: infer A) => infer R }
    ? (...args: A) => PartOfResult<R, M>
    : D extends { mutation: infer N }
      ? (payload: Acc[N & keyof Acc]) => Proposal<M>
      : D extends keyof Acc ? (payload: Acc[D]) => Proposal<M> : never

/** The handed actions, as the function form of `addActions` and `instance.compose` are given them. */
export type PartMakers<Act, Acc, M> = {
  readonly [K in keyof Act as Act[K] extends { isAsync: true } ? never : K]: MakerOf<Act[K], Acc, M>
}
