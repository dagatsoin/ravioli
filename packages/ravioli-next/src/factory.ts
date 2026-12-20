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
import { compose, flatten, Group, isGroup, isMutation, Acceptor, Mutation, Proposal, ProposalOutcome, Reason } from './proposal'
import { CASCADE_LIMIT, discardRecord, Entry, normalizeReaction, Phase, Reaction, ReactionDecl, runReaction } from './queue'
import { ReasonCode } from './reason-code'
import { RunState, Saved } from './run-state'

/** The mutation an acceptor takes: the payload is required when the acceptor declares one, optional when it declares none. */
type MutationOf<K extends string, P> = unknown extends P ? Mutation<K, P> : { type: K; payload: P }

export type MutationsOf<Acc> = [keyof Acc & string] extends [never]
  ? Mutation
  : { [K in keyof Acc & string]: MutationOf<K, Acc[K]> }[keyof Acc & string]

type ActionFn<Mut> = (...args: any[]) => Proposal<Mut> | Group<Mut>
type AsyncActionFn<Mut> = (...args: any[]) => Promise<Proposal<Mut> | Group<Mut>>

/**
 * An action: its function; or `{ isAllowed, action }`, gated by the control states of the last step (1.9 form); or
 * `{ isAsync: true, isCancelable?, action }`, whose function answers a promise of the proposal (rows 34, 35: `isCancelable`
 * drops the proposal if a step was taken since the call); or the name of an acceptor (1.9 shortcut, "may be taken back in 2.0":
 * row 32), which proposes that mutation with the argument as payload.
 */
export type ActionDecl<Mut, CS extends string, Name extends string> =
  | ActionFn<Mut>
  | { isAllowed?: (args: { controlStates: ReadonlyArray<CS> }) => boolean; isCancelable?: boolean; action: ActionFn<Mut> }
  | { isAllowed?: (args: { controlStates: ReadonlyArray<CS> }) => boolean; isAsync: true; isCancelable?: boolean; action: AsyncActionFn<Mut> }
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

/**
 * What a reaction is given (S11): one frozen object per step, the same for `when` and `do` of every reaction. `data` is the model
 * itself, not a copy (a record of it is `getSnapshot(data)`); `outcome` is `undefined` at creation, where the previous control
 * states are empty. What a reaction calls through `actions` is the NAP, composed in the next step (row 47).
 */
export interface ReactionArgs<M extends AnyType, Mut, CS extends string, Bound> {
  readonly data: Instance<M>
  readonly controlStates: ReadonlyArray<CS>
  readonly previousControlStates: ReadonlyArray<CS>
  readonly outcome: ProposalOutcome<Mut> | undefined
  readonly actions: Bound
}

type StepReaction = ReactionDecl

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

  addStepReaction(reaction: ReactionDecl<ReactionArgs<M, MutationsOf<Acc>, CS, BoundActions<Act, Acc>>>): Factory<M, Acc, Act, CS> {
    return this.next({ reactions: [...this.def.reactions, reaction as StepReaction] })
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

/** The verdict of every accepted mutation: one shared object (nobody writes to a verdict). */
const ACCEPTED: Verdict = Object.freeze({ kind: 'accepted' as const })
/** The empty list, shared and frozen: what a chain holds until something is added to it (never pushed to, only concatenated). */
const NONE: unknown[] = Object.freeze([]) as unknown as unknown[]
const NO_RECORDS: ReadonlyArray<never> = Object.freeze([])

/** `a` then `b`, without a copy when one of them is empty. Neither is written to. */
const cat = (a: unknown[], b: ReadonlyArray<unknown>): unknown[] => b.length === 0 ? a : a.length === 0 ? b as unknown[] : a.concat(b as unknown[])

const aggregate = (errors: unknown[]): unknown => {
  const Agg = (globalThis as any).AggregateError
  return Agg ? new Agg(errors, 'several observers failed') : Object.assign(new Error('several observers failed'), { errors })
}

/** The entries of an outcome, frozen each and as a list; an empty list is the shared one. */
const freezeAll = <T extends object>(list: T[]): ReadonlyArray<T> => {
  if (list.length === 0) return NO_RECORDS
  for (let i = 0; i < list.length; i++) Object.freeze(list[i])
  return Object.freeze(list)
}

/** What one step tells its chain. */
interface StepReport {
  /** errors that undid the proposal (a failed commit check): the promise of the chain rejects with the first one */
  fatal: unknown[]
  /** errors of observers that were woken by a proposal that was undone: they come second, never lost */
  secondary: unknown[]
  /** errors of observers, of the journal, of reactions: the step stands */
  soft: unknown[]
  /** what the reactions of the step called: the next step (NAP) */
  nap: Entry[]
  /** Set when Crafter was waking the observers of a write that was not a step (a step or a discard was queued): nothing was examined or recorded; these entries wait (S8). */
  parked?: Entry[]
}

/**
 * What the function Ravioli gave to Crafter (a step, or the record of a discard) throws when Crafter, waking observers, queued it (T26) and runs it once the wake phase
 * is over: Crafter undoes that empty transaction and hands the token to the container's `onError`, which resumes the queue.
 */
const PARK: object = Object.freeze({ parked: true })
/** What `discardCall` answers when its record was queued by Crafter: the entry waits like a proposal (S8). */
const PARKED: unique symbol = Symbol('parked')

class Engine {
  readonly container: Container<any>
  private seq = 0
  /** The errors of the observers woken by the proposal in progress (R2 arbitration, section 5, point 4); null outside one. */
  private collected: unknown[] | null = null
  private readonly state: RunState<ProposalOutcome<any>>
  readonly actions: Record<string, (...args: any[]) => Promise<void>> = {}
  // ---- lot R3: the lock, the intent queue, the NAP buffer (src/queue.ts)
  private phase: Phase = 'idle'
  /** The actions that wait for their turn, in the order they were called (rows 46, 50). */
  private readonly queue: Entry[] = []
  /** The calls a reaction makes while the reactions of a step run: composed in one next step (row 47). Null outside them. */
  private nap: Entry[] | null = null
  /** True while Crafter wakes observers of a write that was not a step and the first step is parked: calls only append to the queue. */
  private parked = false
  /** Records of calls discarded under the lock: journaled once the step is committed, before its own outcome (S18). */
  private deferred: ProposalOutcome<any>[] = []
  private readonly reactions: Reaction[]

  constructor(private readonly def: Def, input: unknown, private readonly options: CreateOptions) {
    validateControlStates(def.controlStates)
    validateExclusions(def.controlStates, def.exclusions)
    // Ravioli's own `onError`: during a proposal an observer that throws does not turn a committed step into a failure; the
    // error is kept and handed on once the step is published (`present`). Outside a proposal it goes where the user's goes.
    // It also receives the token of a parked step (S8), which resumes the queue.
    const onError = (e: unknown): void => {
      if (e === PARK) this.resume()
      else if (this.collected !== null) this.collected.push(e)
      else this.report(e)
    }
    const { journal, onError: _own, ...crafter } = options
    this.container = (crafterContainer as any)(def.schema, { input, ...crafter, onError })
    this.state = new RunState<ProposalOutcome<any>>(this.container)
    const initial = this.evaluate([], [])
    const broken = findViolation(initial, def.exclusions)
    if (broken !== undefined) throw violation(broken, 'in the initial state, at creation')
    this.state.setInitialStates(initial)
    for (const [name, decl] of Object.entries(def.actions)) this.actions[name] = this.bind(name, decl)
    Object.freeze(this.actions)
    this.reactions = def.reactions.map(normalizeReaction)
    this.runInitialReactions()
  }

  get model(): any { return this.container.root }
  get stepId(): number { return this.state.step }
  get lastProposal(): ProposalOutcome<any> | undefined { return this.state.lastProposal }
  get controlStates(): string[] { return this.state.controlStates }
  idOf(node: unknown): string { return idOf(node) }

  /** One action of the instance: the function, the gate, the shortcut by name (rows 31 to 33). */
  private bind(name: string, decl: ActionDecl<any, string, string>): (...args: any[]) => Promise<void> {
    // the gate and the action function run untracked too: an action is called, not read (parity row 37)
    return (...args: any[]) => this.quiet(() => this.call(name, decl, args))
  }

  /** Runs `fn` reading nothing that an observer could depend on (the step state is read through atoms of the container). */
  private quiet<R>(fn: () => R): R {
    return this.container.untracked(fn)
  }

  // ---- the lock and the queue (lot R3) ------------------------------------------------------------------------------------

  /** The step number, read without being tracked. */
  private get currentStep(): number { return this.state.peekStep() }

  private isAllowedNow(isAllowed: Entry['isAllowed']): boolean {
    return isAllowed === undefined || isAllowed({ controlStates: this.state.peekStates().slice() })
  }

  private unauthorized(): Reason {
    return { code: ReasonCode.unauthorized, message: 'the action is not allowed in the current control states', meta: { controlStates: this.state.peekStates().slice() } }
  }

  /**
   * An error that no promise can carry (a journal that throws on a record, an observer outside a step): to the user's `onError` when
   * given, else to `console.error`. What `onError` itself throws is logged, never lost and never a stall of the queue (S9).
   */
  private report(e: unknown): void {
    const console = (globalThis as any).console
    if (this.options.onError === undefined) { console.error(e); return }
    try { this.options.onError(e) } catch (thrown) { console.error(thrown) }
  }

  /** Hands one record to the journal; no journal: a record made under the lock is written to `console.warn` (S19). */
  private journalRecord(record: ProposalOutcome<any>, errors: unknown[]): void {
    if (this.options.journal !== undefined) {
      try { this.options.journal(record) } catch (e) { errors.push(e) }
    } else if (record.status === 'discarded' && record.reason.code === ReasonCode.stepLocked) {
      (globalThis as any).console.warn(`[RAVIOLI] the call to ${record.action} was discarded: ${record.reason.code}, an action is not called while a step is built`)
    }
  }

  /** A call made while the root transaction of a step is open: numbered now, journaled after the commit, never `lastProposal` (S18). */
  private discardLocked(action: string): void {
    this.deferred.push(discardRecord(++this.seq, this.currentStep, action, { code: ReasonCode.stepLocked, message: 'an action was called while a step is built' }))
  }

  /** The records made under the lock, to the journal, in the order they were made. Errors are returned, not thrown. */
  private flushDeferred(): unknown[] {
    if (this.deferred.length === 0) return NONE
    const errors: unknown[] = []
    for (const record of this.deferred.splice(0)) this.journalRecord(record, errors)
    return errors
  }

  /**
   * A call that is not presented, at its turn: numbered, published as `lastProposal`, journaled, as one act. Returns the errors it met,
   * or `PARKED` when Crafter was waking observers (T26): it queued the record's transaction, nothing is numbered or journaled, and the
   * entry waits in Ravioli's queue like a proposal (S8). A call from the function of a computed throws `TRANSACTION_IN_COMPUTED` (S1.1).
   */
  private discardCall(action: string, reason: Reason): unknown[] | typeof PARKED {
    const errors: unknown[] = []
    const previous = this.collected
    this.collected = errors
    let entered = false
    let cancelled = false
    let record: ProposalOutcome<any> | undefined
    let saved: Saved<ProposalOutcome<any>> | undefined
    const seqBefore = this.seq
    try {
      try {
        // only atoms change: the transaction has no batch and no number; the observers of `lastProposal` wake at its commit
        this.container.transaction(() => {
          if (cancelled) throw PARK
          entered = true
          record = discardRecord(++this.seq, this.currentStep, action, reason)
          saved = this.state.set(record, record.step, undefined)
        })
      } catch (e) {
        if (!entered) throw e // raised before the function ran (T27 and the like): thrown by the call, nothing is recorded
        if (saved !== undefined) this.state.restore(saved)
        if (entered) { this.seq = seqBefore; record = undefined }
        errors.push(e)
      }
      if (!entered) { cancelled = true; return PARKED }
      if (record !== undefined) this.journalRecord(record, errors)
    } finally { this.collected = previous }
    return errors
  }

  private promiseOf(entry: Entry): Promise<void> {
    return new Promise<void>((resolve, reject) => { entry.settle = { resolve, reject } })
  }

  /**
   * One call of a bound action (rows 31 to 35, 45, 46; S1): under the lock, discarded; the gate at the call, a no makes a discard
   * entry and the function is not run; the action function at the call, in whatever phase, what it throws thrown by the call;
   * then the proposal takes its turn (`submit`). No lock covers the gate or the function (S4, S5b).
   */
  private call(name: string, decl: ActionDecl<any, string, string>, args: unknown[]): Promise<void> {
    if (this.phase === 'locked') {
      this.discardLocked(name)
      return Promise.resolve()
    }
    if (typeof decl === 'string') return this.enqueue({ name, args, proposal: [{ type: decl, payload: args[0] }], waited: false })
    const fn = typeof decl === 'function' ? decl : decl.action
    const isAllowed = typeof decl === 'function' ? undefined : decl.isAllowed
    if (!this.isAllowedNow(isAllowed)) return this.enqueue({ name, args, discard: this.unauthorized(), waited: false })
    const cancelable = typeof decl === 'object' && decl.isCancelable === true
    if (typeof decl === 'object' && (decl as any).isAsync === true) return this.callAsync(name, args, fn, isAllowed, cancelable)
    if (isAllowed === undefined && !cancelable) { // nothing to ask again at its turn: whether a step overtook it changes nothing (S2)
      return this.enqueue({ name, args, proposal: fn(...args), isAllowed: undefined, stamp: undefined, waited: false })
    }
    const at = this.currentStep // read before the function runs, as 1.9 (S2, question 10)
    const proposal = fn(...args)
    // a step that overtook the proposal while the function ran makes the call wait: the gate and the stamp are asked again (S2)
    return this.enqueue({ name, args, proposal, isAllowed, stamp: cancelable ? at : undefined, waited: this.currentStep !== at })
  }

  /** An asynchronous action: its function runs now; the proposal it resolves with takes its turn then (rows 34, 35). */
  private callAsync(
    name: string, args: unknown[], fn: (...args: any[]) => unknown, isAllowed: Entry['isAllowed'], cancelable: boolean,
  ): Promise<void> {
    const stamp = cancelable ? this.currentStep : undefined // read before the function runs (S2, question 10)
    let pending: Promise<unknown>
    try { pending = Promise.resolve(fn(...args)) } catch (error) { return Promise.reject(error) }
    return new Promise<void>((resolve, reject) => {
      pending.then(proposal => {
        const entry: Entry = { name, args, proposal, isAllowed, stamp, waited: true, settle: { resolve, reject } }
        try { this.quiet(() => this.submit(entry)) } catch (error) { reject(error) }
      }, reject)
    })
  }

  /** An entry that arrives: it takes its turn at once when nothing runs, otherwise it waits (or is part of the NAP). */
  private enqueue(entry: Entry): Promise<void> {
    const promise = this.promiseOf(entry)
    this.submit(entry)
    return promise
  }

  /** Its callers (`enqueue` from `bind`, `callAsync`, `resume`) already run untracked: `drain` does not wrap again. */
  private submit(entry: Entry): void {
    if (this.phase !== 'idle' || this.parked) { // while the observers wake: a reaction's calls are the NAP, the others wait (rows 46, 47, 50)
      if (this.nap !== null) this.nap.push(entry)
      else { entry.waited = true; this.queue.push(entry) }
      return
    }
    this.drain(entry, [entry])
  }

  /**
   * Crafter queued the function of a parked step (T26) and has run it, once its wake phase was over: nothing is open and nobody
   * wakes. The queue goes on from its head (S8).
   */
  private resume(): void {
    this.parked = false
    if (this.phase !== 'idle') return // a drain is running: it takes what waits
    const first = this.queue.shift()
    if (first === undefined) return
    this.quiet(() => this.drain(first, [first]))
  }

  /**
   * Runs what is given, then every action which waited behind it, one chain after the other: a loop, not a recursion. Runs untracked
   * (S10). Whatever leaves a chain settles its owner and the loop goes on (S9); the error of a step that can not be taken because the
   * call comes from the function of a computed is thrown by the call (N20b).
   */
  private drain(owner: Entry | undefined, batch: Entry[], preset: unknown[] = NONE): void {
    this.phase = 'busy'
    let thrown: { error: unknown } | undefined
    try {
      // every caller of `drain` already runs untracked (`bind`, `callAsync`, `resume`, `runInitialReactions`): no second `quiet` here
      let at: Entry | undefined = owner
      let these = batch
      let soft = preset
      let first = true
      for (;;) {
        if (this.parked) break
        try {
          if (this.chain(at, these, soft)) break
        } catch (error) {
          if (first && (error as any)?.code === 'TRANSACTION_IN_COMPUTED') { thrown = { error }; break }
          if (at?.settle !== undefined) at.settle.reject(error)
          else this.report(error)
        }
        first = false
        soft = NONE
        const waiting = this.queue.shift()
        if (waiting === undefined) break
        at = waiting
        these = [waiting]
      }
    } finally {
      this.phase = 'idle'
    }
    if (thrown !== undefined) throw thrown.error
  }

  /**
   * One chain: the steps of `batch`, then the steps the reactions of each one propose (NAP), up to the cascade limit (row 49).
   * What went wrong is delivered to the owner of the chain, whose promise is settled when the chain is done (row 40). A step
   * proposed by reactions that fails is an error of the chain, not of the owner's proposal: the owner's step stands (S15).
   * Answers true when the first step was parked: the chain is not done, its entries wait at the head of the queue.
   */
  private chain(owner: Entry | undefined, first: Entry[], preset: unknown[]): boolean {
    // the three lists start as the shared empty one and are only ever concatenated (`cat`), never pushed to
    let fatal: unknown[] = NONE
    let secondary: unknown[] = NONE
    let soft: unknown[] = preset
    let batch = first
    let napSteps = 0
    while (batch.length > 0) {
      const report = this.stepOnce(batch)
      if (report.parked !== undefined) {
        for (const e of report.soft) this.report(e)
        for (const entry of batch) if (!report.parked.includes(entry) && entry !== owner) entry.settle?.resolve()
        for (const entry of report.parked) entry.waited = true
        this.queue.unshift(...report.parked)
        this.parked = true
        return true
      }
      if (napSteps > 0) soft = cat(cat(soft, report.fatal), report.secondary)
      else { fatal = cat(fatal, report.fatal); secondary = cat(secondary, report.secondary) }
      soft = cat(soft, report.soft)
      for (const entry of batch) if (entry !== owner) entry.settle?.resolve() // a reaction's call is answered; its errors are the owner's
      if (report.nap.length === 0) break
      if (napSteps >= CASCADE_LIMIT) {
        for (const entry of report.nap) {
          const made = this.discardCall(entry.name, entry.discard ?? { code: ReasonCode.reactionsDidNotSettle, message: `the reactions did not settle after ${CASCADE_LIMIT} steps` })
          if (made === PARKED) throw new Error('[RAVIOLI] internal error: a discard at the cascade cut was parked, nobody wakes there')
          soft = cat(soft, made)
          entry.settle?.resolve()
        }
        soft = cat(soft, [ravioliError(RavioliCode.reactionsDidNotSettle, `the reactions did not settle after ${CASCADE_LIMIT} steps`)])
        break
      }
      napSteps++
      batch = report.nap
    }
    this.finish(owner, fatal, secondary, soft)
    return false
  }

  /** What `onError` throws is the failure of the chain (S9): given to `deliver`, it is gathered in `thrown`. */
  private tell(errors: ReadonlyArray<unknown>, thrown: unknown[]): void {
    const onError = this.options.onError!
    for (const e of errors) {
      try { onError(e) } catch (x) { thrown.push(x) }
    }
  }

  /**
   * Delivers the errors of a chain: a failed commit always rejects; the other errors go to `onError` when given (R2 section 5).
   * What `onError` throws never stalls the queue: it is the failure of the chain, and rejects the owner (S9, P5). With no owner
   * (creation), nothing is thrown: the error goes to `onError`, else to `console.error` (S16).
   */
  private finish(owner: Entry | undefined, fatal: unknown[], secondary: unknown[], soft: unknown[]): void {
    if (fatal.length === 0 && soft.length === 0) { // a clean chain: nothing to hand on, nothing to tell
      if (owner !== undefined) owner.settle?.resolve()
      return
    }
    const thrown: unknown[] = []
    let failure: { error: unknown } | undefined
    if (fatal.length > 0) {
      failure = { error: fatal[0] }
      this.handOn(fatal[0], [...fatal.slice(1), ...secondary, ...soft], thrown)
    } else if (soft.length > 0) {
      if (this.options.onError !== undefined) this.tell(soft, thrown)
      else failure = { error: soft.length === 1 ? soft[0] : aggregate(soft) }
    }
    const fromOnError = failure === undefined && thrown.length > 0
    if (fromOnError) failure = { error: thrown.length === 1 ? thrown[0] : aggregate(thrown) }
    else for (const x of thrown) (globalThis as any).console.error(x) // the chain already has its failure: never lost
    if (owner !== undefined) {
      if (failure === undefined) owner.settle?.resolve()
      else owner.settle?.reject(failure.error)
    } else if (failure !== undefined) { // creation: no promise to carry it
      if (fromOnError || this.options.onError === undefined) (globalThis as any).console.error(failure.error)
      else this.report(failure.error)
    }
  }

  /** The reactions that run at creation (row 53): what they propose is a chain of its own, run before `create` returns. */
  private runInitialReactions(): void {
    if (!this.reactions.some(r => r.runOnInit)) return
    this.quiet(() => {
      this.phase = 'busy'
      const soft: unknown[] = []
      const nap: Entry[] = []
      this.nap = nap
      const args = Object.freeze({
        data: this.container.root, controlStates: this.state.peekStates(), previousControlStates: Object.freeze([]), outcome: undefined, actions: this.actions,
      })
      for (const r of this.reactions) {
        if (!r.runOnInit) continue
        try { runReaction(r, args) } catch (e) { soft.push(e) }
      }
      this.nap = null
      this.phase = 'idle'
      this.drain(undefined, nap, soft)
    })
  }

  /**
   * The turn of an entry: why it is not presented, or undefined. A call that waited is asked again: `isAllowed`, then the step number
   * of a cancelable one (S2). A refusal moves nothing, so only a step makes a proposal stale.
   */
  private whyNot(entry: Entry): Reason | undefined {
    if (entry.discard !== undefined) return entry.discard
    if (!entry.waited) return undefined
    if (!this.isAllowedNow(entry.isAllowed)) return this.unauthorized()
    if (entry.stamp !== undefined && entry.stamp !== this.currentStep) {
      return { code: ReasonCode.staleProposal, message: 'a step was taken since the call', meta: { proposalStepId: entry.stamp } }
    }
    return undefined
  }

  /** Gives each entry of `batch` its turn: the records of the discarded ones, in the order of the calls, then one step for the rest. */
  private stepOnce(batch: Entry[]): StepReport {
    if (batch.length === 1) { // the common case, without the lists of the general one
      const entry = batch[0]
      const reason = this.whyNot(entry)
      if (reason === undefined) {
        const report = this.step(entry.proposal, entry.name)
        if (report.parked !== undefined) report.parked = batch
        return report
      }
      const made = this.discardCall(entry.name, reason)
      if (made === PARKED) return { fatal: [], secondary: [], soft: [], nap: [], parked: batch }
      return { fatal: [], secondary: [], soft: made, nap: [] }
    }
    const proposals: unknown[] = []
    const real: Entry[] = []
    const soft: unknown[] = []
    for (let i = 0; i < batch.length; i++) {
      const entry = batch[i]
      const reason = this.whyNot(entry)
      if (reason !== undefined) {
        const made = this.discardCall(entry.name, reason)
        // Crafter queued the record: this entry and what follows it have no record yet and wait, after the proposals gathered so far
        if (made === PARKED) return { fatal: [], secondary: [], soft, nap: [], parked: [...real, ...batch.slice(i)] }
        soft.push(...made)
      } else { real.push(entry); proposals.push(entry.proposal) }
    }
    if (proposals.length === 0) return { fatal: [], secondary: [], soft, nap: [] }
    // what several calls propose together is a plain list: partial acceptance, each item keeps its own path (N5b, row 47)
    const proposal = proposals.length === 1 ? proposals[0] : compose(...(proposals as any[]))
    const report = this.step(proposal, real.length === 1 ? real[0].name : undefined)
    if (report.parked !== undefined) report.parked = real
    report.soft.unshift(...soft)
    return report
  }

  /** True when one reaction at least is not spent (a loop, no closure: asked at every step). */
  private reactionCanRun(): boolean {
    const reactions = this.reactions
    for (let i = 0; i < reactions.length; i++) if (!reactions[i].spent) return true
    return false
  }

  private evaluate(accepted: ReadonlyArray<unknown>, previous: ReadonlyArray<string>): ReadonlyArray<string> {
    return Object.freeze(evaluateControlStates(this.def.controlStates, { data: this.container.root, previous, accepted }))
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
    return isRefusal(result) ? { kind: 'rejected', reason: result.reason as Reason } : ACCEPTED
  }

  /**
   * Errors raised while a proposal is undone (a `hydrate` that throws in the rollback) come second to the error that undid it,
   * which is what the caller learns (N21b); they are never lost: to the user's `onError` when given, otherwise attached to the
   * rejection as `errors`, or logged when it can not carry them.
   */
  private handOn(error: unknown, secondary: ReadonlyArray<unknown>, thrown: unknown[]): void {
    if (secondary.length === 0) return
    if (this.options.onError !== undefined) {
      this.tell(secondary, thrown)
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

  /** One proposal as one step; what went wrong is reported to the chain (`fatal`: the proposal was undone), not thrown. */
  private step(proposal: unknown, action?: string): StepReport {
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
    const collected: unknown[] = []
    this.collected = collected
    try {
      this.container.transaction(() => {
        // Crafter queued this function (it was waking observers of a write that was not a step) and runs it once the wake phase is
        // over: the token tells `onError` to resume the queue (S8)
        if (cancelled) throw PARK
        entered = true
        this.phase = 'locked' // the root transaction is open: an action called now is discarded (row 45, S4)
        const n = items.length // read once, as `forEach` does
        for (let i = 0; i < n; i++) {
          if (!(i in items)) continue // a hole is skipped, as `forEach` did
          const item = items[i]
          if (!isGroup(item)) { record([i], item, this.examine(item)); continue }
          const members = flatten(item.all)
          if (members.length === 0) continue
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
            if (!isRefusal(kept)) record(path, m, ACCEPTED)
            else if (k === cause) record(path, m, verdicts[k])
            else record(path, m, { kind: 'rejected', reason: { code: ReasonCode.transactionRefused, meta: { cause: [i, cause] } } })
          })
        }
        // control states are computed inside the step, for a net change only (rows 65, 66): what a predicate or an exclusion
        // throws here undoes the whole proposal, as a failed commit check (N21b, the test author's reading)
        // The net change is Crafter's own answer, read once after the items: what the commit will do (choice 66).
        const net = this.container.hasNetChange()
        let nextStates: ReadonlyArray<string> | undefined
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
        outcome = Object.freeze({
          seq: this.seq + 1, step: net ? before + 1 : before,
          status: accepted.length === 0 ? 'rejected' : net ? 'stepped' : 'unchanged',
          accepted: freezeAll(accepted), rejected: freezeAll(rejected), failed: freezeAll(failed),
        }) as ProposalOutcome<any>
        seqBefore = this.seq
        this.seq = outcome.seq
        saved = this.state.set(outcome, outcome.step, net ? nextStates : undefined)
        this.phase = 'busy' // the commit follows, then the observers wake: what they call waits (row 46)
      })
    } catch (error) {
      this.collected = null
      this.phase = 'busy'
      if (saved !== undefined) { // the commit refused what the root function had written: the proposal is undone whole, no number taken
        this.state.restore(saved)
        this.seq = seqBefore
      }
      // thrown at the call itself: no promise is made (N20b)
      if (!entered && (error as any)?.code === 'TRANSACTION_IN_COMPUTED') throw error
      const extra = this.flushDeferred()
      return { fatal: [error], secondary: [...collected, ...extra], soft: [], nap: [] } // a failed commit check undid the whole proposal
    }
    if (!entered) {
      // Crafter is waking the observers of a write that was not a step of Ravioli: it queued the function (T26). Nothing was
      // examined and no number was taken: the entries wait in Ravioli's queue and take their turn when the wake phase is over (S8).
      this.collected = null
      cancelled = true
      return { fatal: [], secondary: [], soft: [], nap: [], parked: [] }
    }
    const published = outcome as unknown as ProposalOutcome<any>
    // after the commit and the wake of the model: the records made under the lock, then the step's own outcome (S18); the reactions. An error of an observer, of the journal or of a reaction does not undo the
    // step: it is kept and handed on at the end.
    if (this.deferred.length > 0) collected.push(...this.flushDeferred())
    try {
      if (this.options.journal !== undefined) this.options.journal(published)
      else for (const f of failed) (globalThis as any).console.error(`[RAVIOLI] acceptor error at path [${f.path.join(', ')}]:`, f.error)
    } catch (e) { collected.push(e) }
    // the reactions run (not awaited, row 51); what they call through `actions` is the NAP, composed in the next step (row 47).
    // The argument is built once, and only for a reaction that can still run (S11); `data` is the model, not a copy.
    let nap: Entry[] = NONE as Entry[]
    if (published.status === 'stepped' && this.reactionCanRun()) {
      nap = []
      const args = Object.freeze({
        data: this.container.root, controlStates: this.state.peekStates(), previousControlStates: saved!.states, outcome: published, actions: this.actions,
      })
      this.nap = nap
      for (const r of this.reactions) {
        try { runReaction(r, args) } catch (e) { collected.push(e) }
      }
      this.nap = null
    }
    this.collected = null
    return { fatal: [], secondary: [], soft: collected, nap }
  }
}
