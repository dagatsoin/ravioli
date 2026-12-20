/**
 * The builder and the step (spec/RAVIOLI-NEXT.md: F1 to F6, N6 to N27). Each builder call copies the tables and returns a
 * new frozen factory; an instance runs one proposal as one root transaction of Crafter, each acceptor (and each group) in
 * a nested one.
 */
import {
  AnyType, Container, createContainer as crafterContainer, idOf, InputOf, Instance, isRefusal, refuse,
} from '@warfog/crafter'
import {
  ControlStateEntry, evaluateControlStates, findViolation, PredicateArgs, PredicateTree, validateControlStates, validateExclusions,
  violation,
} from './control-state'
import { RavioliCode, ravioliError } from './errors'
import { flatten, Group, isGroup, isMutation, Acceptor, Mutation, Proposal, ProposalOutcome, Reason } from './proposal'
import { ReasonCode } from './reason-code'
import { RunState, Saved } from './run-state'

/** The mutation an acceptor takes: the payload is required when the acceptor declares one, optional when it declares none. */
type MutationOf<K extends string, P> = unknown extends P ? Mutation<K, P> : { type: K; payload: P }

export type MutationsOf<Acc> = [keyof Acc & string] extends [never]
  ? Mutation
  : { [K in keyof Acc & string]: MutationOf<K, Acc[K]> }[keyof Acc & string]

type ActionFn<Mut> = (...args: any[]) => Proposal<Mut> | Group<Mut>

/**
 * An action: its function; or `{ isAllowed, action }`, gated by the control states of the last step (1.9 form); or the name of
 * an acceptor (1.9 shortcut, "may be taken back in 2.0": row 32), which proposes that mutation with the argument as payload.
 */
export type ActionDecl<Mut, CS extends string, Name extends string> =
  | ActionFn<Mut>
  | { isAllowed: (args: { controlStates: ReadonlyArray<CS> }) => boolean; action: ActionFn<Mut> }
  | Name

type BoundOf<D, Acc> = D extends (...args: infer A) => any
  ? (...args: A) => Promise<void>
  : D extends { action: (...args: infer A) => any }
    ? (...args: A) => Promise<void>
    : D extends keyof Acc ? (payload: Acc[D]) => Promise<void> : never

export type BoundActions<Act, Acc = {}> = { [K in keyof Act]: BoundOf<Act[K], Acc> }

export interface CreateOptions {
  /** receives every outcome, in order (provisional name, N27) */
  journal?: (outcome: ProposalOutcome<any>) => void
  origin?: string
  inverse?: boolean
  alwaysEmit?: boolean
  onError?: (e: unknown) => void
}

export interface RavioliInstance<M extends AnyType, Acc, Act, CS extends string> {
  readonly model: Instance<M>
  readonly container: Container<M>
  readonly actions: BoundActions<Act, Acc>
  /** The step number (1.9 name kept); an observable read. */
  readonly stepId: number
  readonly lastProposal: ProposalOutcome<MutationsOf<Acc>> | undefined
  /** The control states true after the last step (1.9 name kept); an observable read. */
  readonly controlStates: ReadonlyArray<CS>
  idOf(node: unknown): string
}

type StepReaction = ((args: any) => unknown) | { when?: (a: any) => boolean; do: (a: any) => unknown }

interface Def {
  schema: AnyType
  acceptors: ReadonlyMap<string, Acceptor<any, any>>
  actions: Readonly<Record<string, ActionDecl<any, string, string>>>
  controlStates: ReadonlyArray<ControlStateEntry>
  exclusions: ReadonlyArray<ReadonlyArray<string>>
  transformation: unknown
  staticTransformation: unknown
  reactions: ReadonlyArray<StepReaction>
}

export class Factory<M extends AnyType, Acc = {}, Act = {}, CS extends string = never> {
  /** @internal */
  readonly def: Def
  constructor(def: Def) {
    this.def = Object.freeze(def)
    Object.freeze(this)
  }

  /** A phantom: it carries the union of the mutations the acceptors declare, for the types only (1.9 `Mutations`). */
  get Mutations(): MutationsOf<Acc> {
    throw ravioliError(RavioliCode.typingOnly, '`Mutations` is a property for typing purpose only: it can not be read at run time.')
  }

  private next<A2, B2, C2 extends string>(patch: Partial<Def>): Factory<M, A2, B2, C2> {
    return new Factory<M, A2, B2, C2>({ ...this.def, ...patch })
  }

  addAcceptor<N extends string, P = unknown>(
    name: N,
    acceptor: Acceptor<Instance<M>, P>,
  ): Factory<M, Acc & { [K in N]: P }, Act, CS> {
    if (this.def.acceptors.has(name)) {
      throw ravioliError(RavioliCode.duplicateDeclaration, `This component has already an acceptor bound to ${name}`)
    }
    const copy = { condition: acceptor.condition, mutator: acceptor.mutator }
    return this.next({ acceptors: new Map(this.def.acceptors).set(name, copy) })
  }

  addControlState<I extends string>(
    id: I,
    predicate: PredicateTree<CS, (args: PredicateArgs<Instance<M>, CS | I, MutationsOf<Acc>>) => boolean>,
  ): Factory<M, Acc, Act, CS | I> {
    if (this.def.controlStates.some(([n]) => n === id)) {
      throw ravioliError(RavioliCode.duplicateDeclaration, `This component has already a control state called ${id}`)
    }
    return this.next({ controlStates: [...this.def.controlStates, [id, predicate] as const] })
  }

  addExclusion(states: ReadonlyArray<CS>): Factory<M, Acc, Act, CS> {
    return this.next({ exclusions: [...this.def.exclusions, states.slice()] })
  }

  addActions<A extends Record<string, ActionDecl<MutationsOf<Acc>, CS, keyof Acc & string>>>(actions: A): Factory<M, Acc, Act & A, CS> {
    const copy: Record<string, ActionDecl<any, string, string>> = {}
    for (const [name, decl] of Object.entries(actions) as Array<[string, any]>) copy[name] = typeof decl === 'object' ? { ...decl } : decl
    return this.next({ actions: { ...this.def.actions, ...copy } })
  }

  addTransformation(transformation: (...args: any[]) => unknown): Factory<M, Acc, Act, CS> {
    return this.next({ transformation })
  }

  addStaticTransformation(transformation: (...args: any[]) => unknown): Factory<M, Acc, Act, CS> {
    return this.next({ staticTransformation: transformation })
  }

  addStepReaction(reaction: StepReaction): Factory<M, Acc, Act, CS> {
    return this.next({ reactions: [...this.def.reactions, reaction] })
  }

  create(input: InputOf<M>, options: CreateOptions = {}): RavioliInstance<M, Acc, Act, CS> {
    return new Engine(this.def, input, options) as any
  }
}

export function createContainer<M extends AnyType>(schema: M): Factory<M> {
  return new Factory<M>({
    schema, acceptors: new Map(), actions: {}, controlStates: [], exclusions: [],
    transformation: undefined, staticTransformation: undefined, reactions: [],
  })
}

// ---- the step -------------------------------------------------------------------------------------------------

/** N19: the reason as published. */
function reasonOf(value: unknown, fallback: string): Reason {
  if (typeof value === 'string') return { code: value }
  if (typeof value === 'object' && value !== null && typeof (value as any).code === 'string') return { ...(value as Reason) }
  return value === undefined ? { code: fallback } : { code: fallback, meta: value }
}

const messageOf = (error: unknown): string => {
  const m = (error as any)?.message
  return typeof m === 'string' && m !== '' ? m : String(error)
}

type Verdict =
  | { kind: 'accepted' }
  | { kind: 'rejected'; reason: Reason }
  | { kind: 'failed'; error: unknown }

class Engine {
  readonly container: Container<any>
  private seq = 0
  /** The errors of the observers woken by the proposal in progress (R2 arbitration, section 5, point 4); null outside one. */
  private collected: unknown[] | null = null
  private readonly state: RunState<ProposalOutcome<any>>
  readonly actions: Record<string, (...args: any[]) => Promise<void>> = {}

  constructor(private readonly def: Def, input: unknown, private readonly options: CreateOptions) {
    validateControlStates(def.controlStates)
    validateExclusions(def.controlStates, def.exclusions)
    // Ravioli's own `onError`: during a proposal an observer that throws does not turn a committed step into a failure; the
    // error is kept and handed on once the step is published (`present`). Outside a proposal it goes where the user's goes.
    const onError = (e: unknown): void => {
      if (this.collected !== null) this.collected.push(e)
      else if (options.onError !== undefined) options.onError(e)
      else (globalThis as any).console.error(e)
    }
    this.state = new RunState<ProposalOutcome<any>>(onError)
    const { journal, onError: _own, ...crafter } = options
    const model: Container<any> = (crafterContainer as any)(def.schema, { input, ...crafter, onError })
    this.container = this.state.facade(model)
    const initial = this.evaluate([], [])
    const broken = findViolation(initial, def.exclusions)
    if (broken !== undefined) throw violation(broken, 'in the initial state, at creation')
    this.state.setInitialStates(initial)
    for (const [name, decl] of Object.entries(def.actions)) this.actions[name] = this.bind(name, decl)
    Object.freeze(this.actions)
  }

  get model(): any { return this.container.root }
  get stepId(): number { return this.state.step }
  get lastProposal(): ProposalOutcome<any> | undefined { return this.state.lastProposal }
  get controlStates(): string[] { return this.state.controlStates }
  idOf(node: unknown): string { return idOf(node) }

  /** One action of the instance: the function, the gate, the shortcut by name (rows 31 to 33). */
  private bind(name: string, decl: ActionDecl<any, string, string>): (...args: any[]) => Promise<void> {
    if (typeof decl === 'string') return (payload?: unknown) => this.present([{ type: decl, payload }], name)
    const fn = typeof decl === 'function' ? decl : decl.action
    const isAllowed = typeof decl === 'function' ? undefined : decl.isAllowed
    // the gate and the action function run untracked too: an action is called, not read (parity row 37)
    return (...args: any[]) => this.quiet(() => {
      // not allowed: nothing is asked of the action and nothing is presented; how it is reported is an open point (row 33)
      if (isAllowed !== undefined && !isAllowed({ controlStates: this.state.peekStates().slice() })) return Promise.resolve()
      return this.step(fn(...args), name) // already inside `quiet`: not through `present`, which would nest it again
    })
  }

  /** Runs `fn` reading nothing that an observer could depend on: neither the model's container nor the step state's carrier. */
  private quiet<R>(fn: () => R): R {
    return this.container.untracked(() => this.state.untracked(fn))
  }

  private evaluate(accepted: ReadonlyArray<unknown>, previous: ReadonlyArray<string>): string[] {
    return evaluateControlStates(this.def.controlStates, { data: this.container.root, previous, accepted })
  }

  /** One mutation: unknown acceptor, condition, mutator; the acceptor runs in its own nested transaction (N8, N21). */
  private examine(mutation: unknown): Verdict {
    if (!isMutation(mutation)) return { kind: 'rejected', reason: { code: ReasonCode.malformedItem } }
    const acceptor = this.def.acceptors.get(mutation.type)
    if (acceptor === undefined) return { kind: 'rejected', reason: { code: ReasonCode.unknownAcceptor } }
    let result: unknown
    try {
      result = this.container.transaction(root => {
        if (acceptor.condition !== undefined) {
          const c: unknown = acceptor.condition(root, mutation.payload)
          if (c !== true) return refuse(isRefusal(c) ? reasonOf(c.reason, ReasonCode.conditionFailed) : { code: ReasonCode.conditionFailed })
        }
        const out: unknown = acceptor.mutator(root, mutation.payload)
        if (isRefusal(out)) return refuse(reasonOf(out.reason, ReasonCode.mutatorRefused))
        return undefined
      })
    } catch (error) {
      return { kind: 'failed', error }
    }
    return isRefusal(result) ? { kind: 'rejected', reason: result.reason as Reason } : { kind: 'accepted' }
  }

  /** An action is called, not read (parity row 37): nothing of the proposal is tracked by an observer that calls it. */
  private present(proposal: unknown, action?: string): Promise<void> {
    return this.quiet(() => this.step(proposal, action))
  }

  /**
   * Errors raised while a proposal is undone (a `hydrate` that throws in the rollback) come second to the error that undid it,
   * which is what the caller learns (N21b); they are never lost: to the user's `onError` when given, otherwise attached to the
   * rejection as `errors`, or logged when it can not carry them.
   */
  private handOn(error: unknown, secondary: ReadonlyArray<unknown>): void {
    if (secondary.length === 0) return
    if (this.options.onError !== undefined) {
      for (const e of secondary) this.options.onError(e)
      return
    }
    if (typeof error === 'object' && error !== null && !('errors' in error)) {
      try {
        Object.defineProperty(error, 'errors', { value: secondary.slice(), enumerable: true, configurable: true, writable: true })
        return
      } catch { /* frozen: logged below */ }
    }
    for (const e of secondary) (globalThis as any).console.error(e)
  }

  private step(proposal: unknown, action?: string): Promise<void> {
    const items: unknown[] = Array.isArray(proposal) ? proposal : [proposal]
    const accepted: Array<{ path: number[]; mutation: unknown }> = []
    const rejected: Array<{ path: number[]; mutation: unknown; reason: Reason }> = []
    const failed: Array<{ path: number[]; mutation: unknown; error: unknown; message: string }> = []
    const record = (path: number[], mutation: unknown, v: Verdict): void => {
      if (v.kind === 'accepted') accepted.push({ path, mutation })
      else if (v.kind === 'rejected') rejected.push({ path, mutation, reason: v.reason })
      else failed.push({ path, mutation, error: v.error, message: messageOf(v.error) })
    }
    const watching = this.def.controlStates.length > 0
    let entered = false
    let cancelled = false
    let outcome: ProposalOutcome<any> | undefined
    let saved: Saved<ProposalOutcome<any>> | undefined
    let seqBefore = this.seq
    const before = this.container.batchId
    const outer = this.collected
    const collected: unknown[] = []
    this.collected = collected
    try {
      this.container.transaction(() => {
        if (cancelled) return
        entered = true
        items.forEach((item, i) => {
          if (!isGroup(item)) return record([i], item, this.examine(item))
          const members = flatten(item.all)
          if (members.length === 0) return
          const verdicts: Verdict[] = []
          let cause = -1
          const kept = this.container.transaction(() => {
            for (let k = 0; k < members.length; k++) {
              const v = this.examine(members[k])
              verdicts.push(v)
              if (v.kind !== 'accepted') { cause = k; return refuse(undefined) }
            }
            return undefined
          })
          members.forEach((m, k) => {
            const path = [i, k]
            if (!isRefusal(kept)) record(path, m, { kind: 'accepted' })
            else if (k === cause) record(path, m, verdicts[k])
            else record(path, m, { kind: 'rejected', reason: { code: ReasonCode.transactionRefused, meta: { cause: [i, cause] } } })
          })
        })
        // control states are computed inside the step, for a net change only (rows 65, 66): what a predicate or an exclusion
        // throws here undoes the whole proposal, as a failed commit check (N21b, the test author's reading)
        // The net change is Crafter's own answer, read once after the items: what the commit will do (choice 66).
        const net = this.container.hasNetChange()
        let nextStates: string[] | undefined
        if (watching && net) {
          const mutations = accepted.map(a => a.mutation)
          nextStates = this.evaluate(mutations, this.state.peekStates())
          const broken = findViolation(nextStates, this.def.exclusions)
          if (broken !== undefined) {
            const by = action !== undefined ? `the action ${action}` : 'a proposal'
            const types = mutations.map(m => (m as Mutation).type).join(', ')
            throw violation(broken, `at step ${before + 1}, after ${by} (mutations: ${types})`)
          }
        }
        // The last act of the root transaction: the outcome is built and the three values are written, so that no subscriber
        // and no observer woken by this commit reads a mixed pair. Given back by the catch below if the commit is refused.
        const freezeAll = <T extends object>(list: T[]): ReadonlyArray<T> => Object.freeze(list.map(e => Object.freeze(e)))
        outcome = Object.freeze({
          seq: this.seq + 1, step: net ? before + 1 : before,
          status: accepted.length === 0 ? 'rejected' : net ? 'stepped' : 'unchanged',
          accepted: freezeAll(accepted), rejected: freezeAll(rejected), failed: freezeAll(failed),
        }) as ProposalOutcome<any>
        seqBefore = this.seq
        this.seq = outcome.seq
        saved = this.state.set(outcome, outcome.step, net ? nextStates : undefined)
      })
    } catch (error) {
      this.collected = outer
      if (saved !== undefined) { // the commit refused what the root function had written: the proposal is undone whole, no number taken
        this.state.restore(saved)
        this.seq = seqBefore
      }
      // thrown at the call itself: no promise is made (N20b)
      if (!entered && (error as any)?.code === 'TRANSACTION_IN_COMPUTED') throw error
      this.handOn(error, collected)
      return Promise.reject(error) // a failed commit check undid the whole proposal
    }
    if (!entered) {
      this.collected = outer
      cancelled = true // queued behind a wake phase: the intent queue is lot R3
      throw ravioliError(RavioliCode.actionWhileWaking, 'an action called while observers wake needs the intent queue (lot R3)')
    }
    const published = outcome as unknown as ProposalOutcome<any>
    // after the commit and the wake of the model: the carrier wakes what read the step state; the journal; the reactions.
    // An error of an observer, of the journal or of a reaction does not undo the step: it is kept and handed on at the end.
    const attempt = (fn: () => void): void => {
      try { fn() } catch (e) { collected.push(e) }
    }
    attempt(() => this.state.wake(saved!))
    attempt(() => {
      if (this.options.journal !== undefined) this.options.journal(published)
      else for (const f of failed) (globalThis as any).console.error(`[RAVIOLI] acceptor error at path [${f.path.join(', ')}]:`, f.error)
    })
    if (published.status === 'stepped') {
      for (const r of this.def.reactions) {
        attempt(() => {
          const args = { data: this.container.root, controlStates: this.state.peekStates().slice(), outcome: published }
          if (typeof r === 'function') r(args)
          else if (r.when === undefined || r.when(args)) r.do(args)
        })
      }
    }
    this.collected = outer
    if (collected.length === 0) return Promise.resolve()
    if (this.options.onError !== undefined) {
      for (const e of collected) this.options.onError(e)
      return Promise.resolve()
    }
    const Agg = (globalThis as any).AggregateError
    if (collected.length === 1) return Promise.reject(collected[0])
    return Promise.reject(Agg ? new Agg(collected, 'several observers failed') : Object.assign(new Error('several observers failed'), { errors: collected }))
  }
}
