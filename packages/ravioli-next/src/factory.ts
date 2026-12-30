/**
 * The builder and the step (spec/RAVIOLI-NEXT.md: F1 to F6, N6 to N27). Each builder call copies the tables and returns a
 * new frozen factory; an instance runs one proposal as one root transaction of Crafter, each acceptor (and each group) in
 * a nested one.
 */
import {
  AnyType, Batch, Container, CrafterError, createContainer as crafterContainer, createFreeContainer, Free, FreeContainer, FreeOwner, HeldStep, idOf, InputOf,
  Instance, isRefusal, ReadonlyBatch, refuse, SnapshotOf,
} from '@warfog/crafter'
import {
  ControlStateEntry, evaluateControlStates, findViolation, PredicateArgs, PredicateTree, validateControlStates, validateExclusions,
  violation,
} from './control-state'
import { RavioliCode, ravioliError } from './errors'
import {
  Cut, Entry as StepEntry, History, HistoryActs, HistoryOptions, HistorySettings, historySettings, HistoryStep, KeptTimeline,
  StepCall, Timeline,
} from './history'
import {
  compose, ExaminedOutcome, flatten, Group, isGroup, isMutation, Acceptor, Mutation, Part, Proposal, ProposalOutcome, Reason,
} from './proposal'
import {
  CASCADE_LIMIT, discardRecord, Entry, isThenable, normalizeReaction, Phase, Reaction, ReactionDecl, runReaction, shouldRun, Wait,
} from './queue'
import { ReasonCode } from './reason-code'
import { plainFault } from './plain-data'
import {
  Handed, handedOf, isRefused, judgeProposal, PartMakers, register, Registration, Registrations,
} from './parts'
import { ReadContainer, readFacade } from './read-container'
import { RunState, Saved } from './run-state'
import type { Shown } from './shown'
import { highestNamed, HistorySchema, historyRoot, isPlainObject, Stamp } from './stamp'
import type { Views } from './view-engine'
import { engine, LAND, refuseStrayRoot, segment, strayChain } from './view-slot'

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
 * row 32), which proposes that mutation with the argument as payload; or `{ isAllowed, mutation }`, that shortcut guarded (G1).
 * A guard is pure; only `true` is a yes. It is asked when the control states have changed, never by a call (G2, G9).
 */
export type ActionDecl<Mut, CS extends string, Name extends string> =
  | ActionFn<Mut>
  | { isAllowed?: (args: { controlStates: ReadonlyArray<CS> }) => boolean; isCancelable?: boolean; action: ActionFn<Mut> }
  | { isAllowed?: (args: { controlStates: ReadonlyArray<CS> }) => boolean; isAsync: true; isCancelable?: boolean; action: AsyncActionFn<Mut> }
  | { isAllowed?: (args: { controlStates: ReadonlyArray<CS> }) => boolean; mutation: Name }
  | Name

/** A bound action carries the state of its action, observable with `instance.container` (G8). */
type Tagged<F> = F & { readonly enabled: boolean }

type BoundOf<D, Acc> = D extends (...args: infer A) => any
  ? Tagged<(...args: A) => Promise<void>>
  : D extends { action: (...args: infer A) => any }
    ? Tagged<(...args: A) => Promise<void>>
    : D extends { mutation: infer N }
      ? Tagged<(payload: Acc[N & keyof Acc]) => Promise<void>>
      : D extends keyof Acc ? Tagged<(payload: Acc[D]) => Promise<void>> : never

export type BoundActions<Act, Acc = {}> = { [K in keyof Act]: BoundOf<Act[K], Acc> }

/** The part makers of the factory (G5, G15). */
type MakersOf<Act, Acc> = PartMakers<Act, Acc, Handed<MutationsOf<Acc>>>

/** `instance.compose` (G15), and the `compose` of a reaction. */
export type Compose<Act, Acc = {}> = (
  make: (actions: MakersOf<Act, Acc>) => Group<Handed<MutationsOf<Acc>>> | ReadonlyArray<Part<Handed<MutationsOf<Acc>>>>,
) => Promise<void>

/** Keeps a function from being taken for a record of actions. */
type NotCallable = { readonly [Symbol.hasInstance]?: never }

/** The tags, one boolean for each action (G11). */
type Tags<Act> = Readonly<Record<keyof Act & string, boolean>>

export interface CreateOptions {
  /** receives every outcome, in order (provisional name, N27) */
  journal?: (outcome: ProposalOutcome<any>) => void
  origin?: string
  /**
   * Whether Ravioli checks that a proposal is plain data (A2-P5, A2-P6, A2-P8), `false` by default; read once at `create`.
   * The rule stays written: "a mutation is plain data that goes through JSON unchanged" (A2-D) whatever the setting; this only
   * decides whether Ravioli checks it. Off, a payload that is not plain data is examined as any other, and `NOT_SERIALISABLE`
   * is never given. A later layer (history, link) may require `true` (see `instance.checksProposals`).
   */
  checkProposals?: boolean
  /**
   * The buffer of the steps, to look at the past with `rewindTo` and `fastForward` (spec/TIME-TRAVEL.md, TL1), off by
   * default: `true` keeps 256 steps, a positive integer that many; `false` or 0 is off. Read once at `create`. On, the
   * batches of the container carry their `inverse`, whatever the option `inverse` says (TL6). The object form
   * `{ size?, calls?, open? }` (K1 a) keeps the calls, or makes the history open.
   */
  history?: boolean | number | HistoryOptions
  inverse?: boolean
  alwaysEmit?: boolean
  onError?: (e: unknown) => void
}

/**
 * What `restore` is given (RS1): what a step reaction was given (S11), `data` being an entry of the model (an Input, a snapshot, a wire
 * form). The step number of the given state is `outcome.step` (RS5); without `outcome` it is 0.
 */
export interface RestoreStep<M extends AnyType, Mut, CS extends string> {
  data: InputOf<M> | SnapshotOf<M>
  controlStates: ReadonlyArray<CS>
  previousControlStates?: ReadonlyArray<CS>
  outcome?: ProposalOutcome<Mut> | undefined
}

/** The representation type of a factory that declares none (V3): the instance then shows its model. */
export interface NoRepresentation { readonly noRepresentation: never }
/** What `instance.representation` is: the model when nothing is declared (V3), else what the transformations return (V13). */
export type RepOf<M extends AnyType, Rep> = [Rep] extends [NoRepresentation] ? Instance<M> : Rep
/** The container `instance.representationContainer` is: the model's (V3, V4), or the one Ravioli owns (V5). */
export type RepContainerOf<M extends AnyType, Rep> = [Rep] extends [NoRepresentation] ? ReadContainer<M> : ReadContainer<M> | ReadFreeContainer
/** A `FreeContainer` whose received batches are read-only, as the model's: both members of the union infer alike. */
export type ReadFreeContainer = Omit<FreeContainer<any>, 'subscribe' | 'lastBatch'> & {
  readonly lastBatch: ReadonlyBatch | undefined
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
}
/** A second transformation adds to the type of the first, as the types of bound transformations are a union (V13). */
type AddRep<Rep, R> = [Rep] extends [NoRepresentation] ? R : Rep | R

/**
 * What a transformation is given (V2): the model itself and the control states the instance has when it runs, and the tag of
 * each action (G11), read through a getter: the transformation copies the ones it shows.
 */
export interface TransformationArgs<M extends AnyType, CS extends string, Act = any> {
  readonly data: Instance<M>
  readonly controlStates: ReadonlyArray<CS>
  readonly enabled: Tags<Act>
}

/** A transformation of the representation (V1): given the model and the control states, it returns a plain object. */
export type Transformation<M extends AnyType, CS extends string, R extends object = object, Act = any> =
  (args: TransformationArgs<M, CS, Act>) => R

/** A static transformation (V4): given the model and the bound actions, it returns the value `instance.representation` is. */
export type StaticTransformation<M extends AnyType, Acc = any, Act = any, R = unknown> = (
  args: { readonly data: Instance<M>; readonly actions: BoundActions<Act, Acc> },
) => R

export interface RavioliInstance<M extends AnyType, Acc, Act, CS extends string, Rep = NoRepresentation> {
  readonly model: Instance<M>
  /** A read facade (A2-F): the reads and the observers of the container, no write; the model changes through actions only. */
  readonly container: ReadContainer<M>
  /** What the instance shows (V3 to V5): the model, a static value, or the root of the representation container. */
  readonly representation: RepOf<M, Rep>
  readonly representationContainer: RepContainerOf<M, Rep>
  readonly actions: BoundActions<Act, Acc>
  /**
   * One proposal made of parts of the registered actions, in one step (G15): the function is handed the actions, and returns a
   * list, a `compose(...)` or an `all(...)` of what they give. It is a call: it waits its turn as a call does.
   * Every guard is judged once, on the state of this one step (C7): calling the same guarded action twice in one `compose`
   * is an anti-pattern, as both calls pass the guard; for two judgements, make two steps.
   */
  readonly compose: Compose<Act, Acc>
  /** The `checkProposals` option given at `create` (CP1, CP5): whether Ravioli checks that a proposal is plain data. */
  readonly checksProposals: boolean
  /** The step number (1.9 name kept); an observable read. */
  readonly stepId: number
  readonly lastProposal: ProposalOutcome<MutationsOf<Acc>> | undefined
  /** The control states true after the last step (1.9 name kept); an observable read. */
  readonly controlStates: ReadonlyArray<CS>
  /** 0 at creation, one more after each `restore`, `reset` or `fork` that landed (RS5); it is `container.epoch`; observable. */
  readonly epoch: number
  /**
   * Puts the instance on a given state (RS1 to RS15): not a proposal, synchronous, never queued; `stepId` is `outcome.step` (0 when
   * absent), in a new epoch. Throws `INSTANCE_BUSY` while the instance is busy, and what the landing throws (nothing then changes).
   */
  restore(step: RestoreStep<M, MutationsOf<Acc>, CS>): void
  /** `restore` to a creation state (RS16): the control states are computed, the step number is 0, the creation is replayed. */
  reset(data: InputOf<M>): void
  idOf(node: unknown): string
  /** The buffer of the steps (TL8), `undefined` when the history is off. */
  readonly history: History | undefined
  /** `true` while the instance stands on a step of the past, read-only (TL10b); an observable read. */
  readonly detached: boolean
  /**
   * Moves the instance back to a step of its path (TL10, TL11): not a proposal, synchronous, never queued; it is then
   * detached. Throws `HISTORY_DISABLED`, `INSTANCE_BUSY`, `INVALID_VALUE` (a step above the one it stands on) or
   * `OUT_OF_BUFFER`.
   */
  rewindTo(step: number): void
  /** Moves a detached instance forward, to the head when no step is given; the head takes actions again (TL11). */
  fastForward(step?: number): void
  /**
   * Makes the position the instance stands on the head of a new epoch, with the state, the step number and the control
   * states it shows (TL11): the one way to write from a step of the past. The steps above are dropped, the path below is
   * kept, and the reactions run as after a `restore`; the `outcome` they are given is `FORK_OUTCOME`, and whether a call at
   * the head forks too is `FORKS_AT_THE_HEAD` (both in this file). Throws `HISTORY_DISABLED`,
   * `TRANSACTION_IN_COMPUTED`, `INSTANCE_BUSY`, `INVALID_VALUE` (an argument).
   */
  fork(): void
  /**
   * On an open history (K1 b), called at the head: makes step `step` of the path the last one that stands and, with a
   * batch, writes its step after it; synchronous, all or nothing. With a step below the tip and a batch it notifies twice,
   * once on step `step` as the head and once on the step written; it is one call, so nothing is painted between the two.
   * Throws `HISTORY_DISABLED`, `INVALID_VALUE`, `TRANSACTION_IN_COMPUTED`, `DETACHED_READONLY`, `INSTANCE_BUSY`,
   * `OUT_OF_BUFFER`, `BATCH_GAP`, and what a write that fails throws.
   */
  localFork(step: number, batch?: ReadonlyBatch): void
}

/**
 * What a reaction is given (S11): one frozen object per step, the same for `when` and `do` of every reaction. `data` is the model
 * itself, not a copy (a record of it is `getSnapshot(data)`); `outcome` is `undefined` at creation, where the previous control
 * states are empty. What a reaction calls through `actions` is the NAP, composed in the next step (row 47).
 */
export interface ReactionArgs<M extends AnyType, Mut, CS extends string, Bound, Rep = NoRepresentation, Composer = any> {
  /** `instance.compose` (G15): what it composes is part of the next step, with what `actions` calls. */
  readonly compose: Composer
  readonly data: Instance<M>
  readonly controlStates: ReadonlyArray<CS>
  readonly previousControlStates: ReadonlyArray<CS>
  readonly outcome: ProposalOutcome<Mut> | undefined
  readonly actions: Bound
  /** `instance.representation` itself (V9): with a transformation it shows the state of before the chain. */
  readonly representation: RepOf<M, Rep>
}

type StepReaction = ReactionDecl

/** A transformation and the control state it is bound to (`undefined`: the default one), V18. */
type Declared = readonly [string | undefined, (args: any) => unknown]

interface Def {
  schema: AnyType
  acceptors: ReadonlyMap<string, Acceptor<any, any>>
  actions: Registrations
  controlStates: ReadonlyArray<ControlStateEntry>
  exclusions: ReadonlyArray<ReadonlyArray<string>>
  /** In the order of the last declaration of each (V18). */
  transformations: ReadonlyArray<Declared>
  staticTransformation: ((args: any) => unknown) | undefined
  reactions: ReadonlyArray<StepReaction>
}

export class Factory<M extends AnyType, Acc = {}, Act = {}, CS extends string = never, Rep = NoRepresentation> {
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

  /**
   * The root model of an instance of this factory whose history is on, `{ model, stamp }` (TL26): what a mirror is made with.
   * One per user schema; reading it creates no instance.
   */
  get historySchema(): HistorySchema<M> { return historyRoot(this.def.schema as M) }

  private next<A2, B2, C2 extends string, R2>(patch: Partial<Def>): Factory<M, A2, B2, C2, R2> {
    return new Factory<M, A2, B2, C2, R2>({ ...this.def, ...patch })
  }

  /**
   * Declares the acceptor of the mutations of type `name`.
   *
   * An acceptor (its condition and its mutator) must be deterministic: it reads the model and the payload, and nothing else. No
   * clock, no random number, no call outside. What varies (a time, a draw, a new id, a server's answer) is computed by the action
   * and travels in the payload, as plain data. Side effects (saving, sending, logging, timers) belong in step reactions.
   */
  addAcceptor<N extends string, P = unknown>(
    name: N,
    acceptor: Acceptor<Instance<M>, P>,
  ): Factory<M, Acc & { [K in N]: P }, Act, CS, Rep> {
    if (this.def.acceptors.has(name)) {
      throw ravioliError(RavioliCode.duplicateDeclaration, `This component has already an acceptor bound to ${name}`)
    }
    const copy = { condition: acceptor.condition, mutator: acceptor.mutator }
    return this.next({ acceptors: new Map(this.def.acceptors).set(name, copy) })
  }

  /**
   * Declares a control state: a predicate of the model, evaluated inside the step, which can refuse it (an exclusion).
   *
   * An acceptor (its condition and its mutator) must be deterministic: it reads the model and the payload, and nothing else. No
   * clock, no random number, no call outside. What varies (a time, a draw, a new id, a server's answer) is computed by the action
   * and travels in the payload, as plain data. Side effects (saving, sending, logging, timers) belong in step reactions.
   * The same holds for a control state predicate, which is evaluated inside the step and can refuse it (A2-D1).
   */
  addControlState<I extends string>(
    id: I,
    predicate: PredicateTree<CS, (args: PredicateArgs<Instance<M>, CS | I, MutationsOf<Acc>>) => boolean>,
  ): Factory<M, Acc, Act, CS | I, Rep> {
    if (this.def.controlStates.some(([n]) => n === id)) {
      throw ravioliError(RavioliCode.duplicateDeclaration, `This component has already a control state called ${id}`)
    }
    return this.next({ controlStates: [...this.def.controlStates, [id, predicate] as const] })
  }

  addExclusion(states: ReadonlyArray<CS>): Factory<M, Acc, Act, CS, Rep> {
    return this.next({ exclusions: [...this.def.exclusions, states.slice()] })
  }

  /**
   * Declares actions, each under a name declared once (G1). The function form, `addActions(({ actions }) => ({ ... }))`, is for
   * the actions that compose others (G5): `actions` are those of the earlier calls, each giving its part; what an action of this
   * form proposes is made of those parts only (G7). The function runs once, here.
   */
  addActions<A extends Record<string, ActionDecl<MutationsOf<Acc>, CS, keyof Acc & string>>>(
    actions: A & NotCallable,
  ): Factory<M, Acc, Act & A, CS, Rep>
  addActions<A extends Record<string, ActionDecl<Handed<MutationsOf<Acc>>, CS, keyof Acc & string>>>(
    make: (args: { readonly actions: MakersOf<Act, Acc> }) => A,
  ): Factory<M, Acc, Act & A, CS, Rep>
  addActions(given: unknown): Factory<M, Acc, any, CS, Rep> {
    const composed = typeof given === 'function'
    const record = composed ? (given as Function)({ actions: handedOf(this.def.actions) }) : given
    const added: Record<string, Registration> = {}
    for (const [name, decl] of Object.entries(record as object)) {
      if (Object.prototype.hasOwnProperty.call(this.def.actions, name)) {
        throw ravioliError(RavioliCode.duplicateDeclaration, `This component has already an action called ${name}`)
      }
      added[name] = register(name, decl, composed)
    }
    return this.next({ actions: { ...this.def.actions, ...added } })
  }

  /**
   * The transformation of the representation (V1, V2): the default one, or, given a control state, the one bound to it (V18). Declaring
   * again for the same control state, or the default again, replaces the earlier one and takes the rank of the last call (V18).
   */
  setRepresentation<R extends object>(
    transformation: Transformation<M, CS, R, Act>,
  ): Factory<M, Acc, Act, CS, AddRep<Rep, Shown<R>>>
  setRepresentation<S extends CS, R extends object>(
    controlState: S,
    transformation: Transformation<M, CS, R, Act>,
  ): Factory<M, Acc, Act, CS, AddRep<Rep, Shown<R>>>
  setRepresentation(first: unknown, second?: unknown): Factory<M, Acc, Act, CS, any> {
    const bound = typeof first === 'string'
    const fn = bound ? second : first
    if (typeof fn !== 'function' || (!bound && second !== undefined)) {
      throw ravioliError(RavioliCode.invalidDeclaration, '`setRepresentation` takes a transformation, or a control state and a transformation')
    }
    const key = bound ? first : undefined
    const kept = this.def.transformations.filter(([k]) => k !== key)
    return this.next({ transformations: [...kept, [key, fn as (args: any) => unknown] as const] })
  }

  /** The static representation (V4): called once at creation, what it returns is `instance.representation` as it is. */
  setStaticRepresentation<R>(
    transformation: StaticTransformation<M, Acc, Act, R>,
  ): Factory<M, Acc, Act, CS, R> {
    if (typeof transformation !== 'function') {
      throw ravioliError(RavioliCode.invalidDeclaration, '`setStaticRepresentation` takes a function')
    }
    return this.next({ staticTransformation: transformation as (args: any) => unknown })
  }

  /**
   * Declares a step reaction: what runs after a step, and the place for its side effects (what it calls through `actions` is the
   * next step).
   *
   * An acceptor (its condition and its mutator) must be deterministic: it reads the model and the payload, and nothing else. No
   * clock, no random number, no call outside. What varies (a time, a draw, a new id, a server's answer) is computed by the action
   * and travels in the payload, as plain data. Side effects (saving, sending, logging, timers) belong in step reactions.
   */
  addStepReaction(
    reaction: ReactionDecl<ReactionArgs<M, MutationsOf<Acc>, CS, BoundActions<Act, Acc>, Rep, Compose<Act, Acc>>>,
  ): Factory<M, Acc, Act, CS, Rep> {
    return this.next({ reactions: [...this.def.reactions, reaction as StepReaction] })
  }

  create(input: InputOf<M>, options: CreateOptions = {}): RavioliInstance<M, Acc, Act, CS, Rep> {
    // G-off-1: the class is the setting. An instance whose history is off is a plain Engine and runs no gate.
    // A refused value gives a message: a plain Engine, whose constructor throws INVALID_VALUE where it does today.
    // K1 a: a history that keeps the calls, open or not, is a third class.
    const settings = historySettings(options.history)
    const Kind = typeof settings === 'string' || settings.size === 0 ? Engine : settings.calls ? KeptEngine : TimedEngine
    return new Kind(this.def, input, options, settings) as any
  }
}

export function createContainer<M extends AnyType>(schema: M): Factory<M> {
  return new Factory<M>({
    schema, acceptors: new Map(), actions: {}, controlStates: [], exclusions: [],
    transformations: [], staticTransformation: undefined, reactions: [],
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
  try {
    const m = (error as any)?.message
    return typeof m === 'string' && m !== '' ? m : String(error)
  } catch { return 'an error that can not be read' } // total: a getter that throws, an object with no prototype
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

/** RS3: a jump while the instance is busy. */
const busy = (): Error => ravioliError(RavioliCode.instanceBusy, 'the instance is busy: `restore` and `reset` are not called while a step is built, a chain runs or observers wake')

/** TL2: a call of the history on an instance that has none. */
const historyOff = (name: string): Error =>
  ravioliError(RavioliCode.historyDisabled, `\`${name}\` needs the history of the instance: turn \`history\` on at \`create\``)

/** [Daniel-1] What the reactions of the arrival of a `fork()` are given as `outcome`: none, nothing was proposed. */
const FORK_OUTCOME: ProposalOutcome<any> | undefined = undefined
/** [Daniel-2] `fork()` at the head opens an epoch like any other fork (`false`: it would do nothing). */
const FORKS_AT_THE_HEAD: boolean = true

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
/**
 * What the landing of a jump, or a navigation step, throws when Crafter queued it (it was waking observers) and runs it after the
 * jump or the step was refused: `onError` swallows it.
 */
const JUMP_CANCELLED: object = Object.freeze({ jumpCancelled: true })
/** What `discardCall` answers when its record was queued by Crafter: the entry waits like a proposal (S8). */
const PARKED: unique symbol = Symbol('parked')
/** `resume` restarts a chain at step 0 with the full limit (S13): a landing's first batch, or a batch after the first step, parked would run past it (and skip `finish`). */
const PARKED_PAST_LIMIT = '[RAVIOLI] internal error: a landing\'s first batch, or a batch after the first step, was parked and would run past the cascade limit'

/** What the pass of reactions answers when it is over: `undefined`, or the error of an awaited reaction that undoes the held step (U6). */
type PassEnd = { error: unknown } | undefined
/** What an awaited reaction answers to the pass when the pass goes on. */
const NEXT: unique symbol = Symbol('next')

/**
 * The step in progress, from its commit to its end, and the pass of its reactions. One at a time (the instance is busy while it
 * lasts), so the instance owns one and reuses it: a step with no awaited reaction allocates nothing for it (U16).
 */
class Run {
  published!: ProposalOutcome<any>
  saved!: Saved<ProposalOutcome<any>>
  /** The handle of the step when the container holds it (U4); undefined when it is not held. */
  held: HeldStep | undefined
  /** The errors of the step that do not undo it, and the ones its observers and its journal gave (told by the chain). */
  errors: unknown[] = NONE
  /** What the reactions called through `actions`: the next step (S10). */
  nap: Entry[] = NONE as Entry[]
  args: any
  index = 0
  /** True for the pass of creation: only the reactions that run at creation. */
  initial = false
  /** The `once` reactions that were spent in this pass: given back if the step is undone (U7). */
  spent: Reaction[] | undefined
}

/** The chain in progress (`chain`), kept on the instance for the same reason. */
class ChainState {
  owner: Entry | undefined
  batch: Entry[] = []
  fatal: unknown[] = NONE
  secondary: unknown[] = NONE
  soft: unknown[] = NONE
  napSteps = 0
  limit = CASCADE_LIMIT
}

/** The drain in progress (`drain`): what the loop takes next. */
class DrainState {
  at: Entry | undefined
  these: Entry[] = []
  soft: unknown[] = NONE
  first = true
  limit = CASCADE_LIMIT
}

class Engine {
  /**
   * The Crafter container the engine keeps and writes through (A2-F1). It is not part of the public type (A2-F5): `Engine`
   * is not exported and `create` returns the interface; `protected` lets `TimedEngine` read it (G-off-1). A `#private` field
   * would cost a `WeakMap` read per step at the ES2019 target.
   */
  protected readonly raw: Container<any>
  /** The node of the model the application is handed: the root of `raw`, or with the history on its field `model` (TL25). */
  protected readonly node: any
  /** What a step's root transaction is opened with: nothing, or with the history on the key of the step (TL4). */
  protected readonly openOptions: { key: string } | undefined
  /** What `instance.container` is (A2-F1): the one frozen read facade of `raw`. */
  readonly container: ReadContainer<any>
  private seq = 0
  /** A2-P3: the number of the proposals this instance examined; `restore` and `reset` leave it (as `seq`). */
  protected proposals = 0
  protected readonly origin: string
  /** CP1: the option `checkProposals`, read once at creation; the step path reads this field only. */
  private readonly check: boolean
  /** The errors of the observers woken by the proposal in progress (R2 arbitration, section 5, point 4); null outside one. */
  protected collected: unknown[] | null = null
  protected readonly state: RunState<ProposalOutcome<any>>
  readonly actions: Record<string, (...args: any[]) => Promise<void>> = {}
  /** G8, G9: the tag of each guarded action that was read, a computed of the model's container. */
  private readonly tags = new Map<Registration, { get(): boolean }>()
  /** G11: one getter per action, what a transformation is given. */
  private readonly enabledView: Record<string, boolean> = {}
  /** True when an action of the table is guarded or of the function form: the proposals of the instance are then judged. */
  private readonly judges: boolean
  /** G15: `instance.compose`, and the `compose` of the reactions. */
  readonly compose = (...given: unknown[]): Promise<void> => this.quiet(() => this.composeCall(given))
  // ---- lot R3: the lock, the intent queue, the NAP buffer (src/queue.ts)
  protected phase: Phase = 'idle'
  /** The actions that wait for their turn, in the order they were called (rows 46, 50). */
  protected readonly queue: Entry[] = []
  /** The calls a reaction makes while the reactions of a step run: composed in one next step (row 47). Null outside them. */
  protected nap: Entry[] | null = null
  /** True while Crafter wakes observers of a write that was not a step and the first step is parked: calls only append to the queue. */
  protected parked = false
  /** Records of calls discarded under the lock: journaled once the step is committed, before its own outcome (S18). */
  private deferred: ProposalOutcome<any>[] = []
  private readonly reactions: Reaction[]
  // ---- lot R4: awaited reactions, the held step, its undo
  /** True when the instance declares an awaited reaction at all: when not, the step path does not use `run`, `cs` and `ds` below (`clock` it does); creation still runs through `runPass` (U16). */
  private hasAwaited = false
  /** U13: the steps taken and the undos, never going back. A cancelable action is stale when it moved since its call. */
  protected clock = 0
  /** What a landing gives Crafter's `fork`: one object written at each, so that a landing allocates none. */
  protected readonly landingAt = { step: 0 }
  private readonly run = new Run()
  private readonly cs = new ChainState()
  private readonly ds = new DrainState()
  // ---- lot R5: the representation
  /** What the instance shows (V3 to V5): the model, the static value, or the root of the representation container. */
  readonly representation: any
  readonly representationContainer: any
  /** The owner of the representation container, when a transformation is declared (V5): nobody else writes it. */
  private readonly repOwner: FreeOwner<any> | undefined
  /** The steps that stand in the chain in progress (V6, V7): the transformation runs when the chain is over if one does. */
  protected standing = 0
  /** The errors of the readers of the representation woken by the run in progress (V23); null outside one. */
  private repErrors: unknown[] | null = null
  /** The views of the instance, fixed at its creation; undefined when there is none: nothing of them is then made (VW13). */
  private views: Views | undefined
  /** True when the transformation that ran last is bound to a control state. */
  private bound = false
  // ---- time travel, lot 1
  /** The buffer of the steps (src/history.ts), fixed at `create`: `undefined` when the history is off (TL2). */
  protected readonly timeline: Timeline | undefined

  constructor(protected readonly def: Def, input: unknown, private readonly options: CreateOptions, settings: HistorySettings | string) {
    validateControlStates(def.controlStates)
    validateExclusions(def.controlStates, def.exclusions)
    this.validateRepresentation()
    // Ravioli's own `onError`: during a proposal an observer that throws does not turn a committed step into a failure; the
    // error is kept and handed on once the step is published (`present`). Outside a proposal it goes where the user's goes.
    // It also receives the token of a parked step (S8), which resumes the queue.
    const onError = (e: unknown): void => {
      if (e === PARK) this.resume()
      else if (e === JUMP_CANCELLED) return // a refused jump or navigation step that Crafter had queued (RS3): nothing to resume, nothing to report
      else if (this.collected !== null) this.collected.push(e)
      else this.report(e)
    }
    const { journal, onError: _own, checkProposals, history: _history, ...crafter } = options
    if (checkProposals !== undefined && checkProposals !== true && checkProposals !== false) {
      throw ravioliError(RavioliCode.invalidValue, '`checkProposals` is a boolean')
    }
    if (typeof settings === 'string') throw ravioliError(RavioliCode.invalidValue, settings)
    const size = settings.size
    if (size > 0) crafter.inverse = true // TL6: the way back is the inverse of each step
    this.check = checkProposals === true
    this.origin = options.origin ?? 'o'
    // TL3: with the history on the container is that of the root model, the user's model in its field `model`
    this.raw = size > 0
      ? (crafterContainer as any)(historyRoot(def.schema), { input: { model: input ?? {} }, ...crafter, onError, owned: true })
      : (crafterContainer as any)(def.schema, { input, ...crafter, onError, owned: true })
    this.node = size > 0 ? this.raw.untracked(() => this.raw.root.model) : this.raw.root
    this.openOptions = size > 0 ? { key: '' } : undefined
    this.container = readFacade(this.raw, size > 0 ? this.node : undefined)
    this.state = new RunState<ProposalOutcome<any>>(this.raw)
    const initial = this.evaluate([], [])
    const broken = findViolation(initial, def.exclusions)
    if (broken !== undefined) throw violation(broken, 'in the initial state, at creation')
    this.state.setInitialStates(initial)
    this.timeline = size > 0 ? this.makeTimeline(size, initial) : undefined
    this.judges = Object.values(def.actions).some(reg => reg.isAllowed !== undefined || reg.strict)
    for (const reg of Object.values(def.actions)) {
      this.actions[reg.name] = this.bind(reg)
      Object.defineProperty(this.enabledView, reg.name, { enumerable: true, get: () => this.enabledOf(reg) })
    }
    Object.freeze(this.actions)
    Object.freeze(this.enabledView)
    this.reactions = def.reactions.map(normalizeReaction)
    this.hasAwaited = this.reactions.some(r => r.awaited)
    // V4, V8: the representation exists when the reactions that run at creation run; a transformation that fails makes `create` throw (V22)
    if (def.staticTransformation !== undefined) {
      this.representation = this.quiet(() => def.staticTransformation!({ data: this.node, actions: this.actions }))
      this.representationContainer = this.container // V4: the same facade, never the raw container
      // VW1: a static result is not a container, a chain in it would show nothing
      if (engine === undefined) refuseStrayRoot(this.representation)
      else {
        const chains = engine.rootChains(this.representation)
        if (chains !== undefined) throw engine.viewError({ kind: 'place', at: `/${segment(chains[0][0])}` })
      }
    } else if (def.transformations.length > 0) {
      this.repOwner = this.quiet(() => this.createRepresentation())
      this.representationContainer = this.repOwner.container
      this.representation = this.repOwner.container.root
    } else {
      this.representation = this.node
      this.representationContainer = this.container
    }
    this.runInitialReactions()
  }

  get model(): any { return this.node }

  /** The buffer of an instance whose history is on: a `TimedEngine`, which has the acts of `history`. */
  protected makeTimeline(size: number, initialStates: ReadonlyArray<string>): Timeline {
    return new Timeline(this.raw, size, initialStates, this as unknown as HistoryActs)
  }

  // ---- the representation (lot R5, V1 to V23) -----------------------------------------------------------------------------------

  /** V18, V19: a bound transformation names a declared control state, and a bound one needs a default (checked at `create`). */
  private validateRepresentation(): void {
    const declared = this.def.transformations
    if (this.def.staticTransformation !== undefined || declared.length === 0) return // the transformations are not used (V4)
    const names = this.def.controlStates.map(([n]) => n)
    let hasDefault = false
    for (const [name] of declared) {
      if (name === undefined) hasDefault = true
      else if (!names.includes(name)) {
        throw ravioliError(RavioliCode.invalidDeclaration, `a representation is bound to ${name}, which is not a declared control state`)
      }
    }
    if (!hasDefault) {
      throw ravioliError(RavioliCode.invalidDeclaration, 'a representation is bound to a control state and no default one is declared')
    }
  }

  /** V19: the transformation chosen with the control states of this moment, called with the model and them (V2). */
  private transform(): unknown {
    const states = this.state.peekStates()
    const declared = this.def.transformations
    let chosen: Declared | undefined
    for (let i = declared.length - 1; i >= 0; i--) {
      const name = declared[i][0]
      if (name !== undefined && states.includes(name)) { chosen = declared[i]; break }
    }
    if (chosen === undefined) chosen = declared.find(d => d[0] === undefined)!
    this.bound = chosen[0] !== undefined
    return chosen[1]({ data: this.node, controlStates: states, enabled: this.enabledView })
  }

  /**
   * V8, DV23: the container of the representation, made from the first result without its chains; the views of the
   * instance are those of that result, and their rows land by the first landing.
   */
  private createRepresentation(): FreeOwner<any> {
    const first = this.transform()
    if (first === undefined) throw new CrafterError('INVALID_VALUE', 'a transformation returns a plain object')
    const onError = (e: unknown): void => this.repError(e)
    if (engine === undefined) { // VE6: no key of the result is tested
      try { return createFreeContainer<any>({ input: first as object, onError }) } catch (error) {
        throw strayChain(first, error) ?? error
      }
    }
    const chains = engine.rootChains(first)
    const judged = chains === undefined ? undefined : engine.judge(this.raw.root, chains)
    if (judged !== undefined && this.bound) throw engine.viewError({ kind: 'changed', place: judged[0].key })
    let owner: FreeOwner<any>
    try {
      owner = createFreeContainer<any>({
        input: judged === undefined ? first as object : engine.withoutChains(first, judged), onError,
      })
    } catch (error) {
      throw engine.belowRoot(first) ?? error
    }
    if (judged !== undefined) {
      this.views = engine.views(this.raw, owner, judged, () => [this.state.epoch, this.state.peekStep()])
      this.views.create(first)
    }
    return owner
  }

  /** An error of a reader of the representation (V23): an error of the chain being told, else of the instance. */
  private repError(e: unknown): void {
    if (e === LAND) this.landWaiting()
    else if (this.repErrors !== null) this.repErrors.push(e)
    else this.report(e)
  }

  /**
   * DV25: the landing that waited for the end of a wake of the representation. The promises of its calls have settled:
   * what it throws goes where the error of a queued reconcile goes. The instance is not held busy.
   */
  private landWaiting(): void {
    const errors: unknown[] = []
    try { this.quiet(() => this.views!.landQueued(errors)) } catch (e) { errors.push(e) }
    for (const e of errors) this.report(e)
  }

  /**
   * V6, V7: the chain is over. When a step stands in it the transformation runs, once, and its result is reconciled into the
   * representation in one transaction of its container; what fails (V21) is an error of the chain, told with the others.
   */
  protected present(soft: unknown[]): unknown[] {
    if (this.standing === 0) return soft
    this.standing = 0
    const owner = this.repOwner
    if (owner === undefined) return soft // no declaration, or a static one: nothing runs (V3, V4)
    const errors: unknown[] = []
    this.repErrors = errors
    try { this.show(owner, errors) } catch (e) { errors.push(e) } finally { this.repErrors = null }
    return errors.length === 0 ? soft : cat(soft, errors)
  }

  /** VW9, VW10: the transformation runs; with views its result lands with their rows, without it is reconciled. */
  private show(owner: FreeOwner<any>, errors: unknown[]): void {
    const result = this.transform()
    if (engine === undefined) { // VE6: no key of the result is tested
      try { owner.reconcile(result) } catch (e) { throw strayChain(result, e) ?? e }
      return
    }
    if (this.views !== undefined) return this.views.show(result, this.bound, errors)
    const chains = engine.rootChains(result)
    if (chains !== undefined) { // VW15: the instance was created with no view
      engine.judge(this.raw.root, chains)
      throw engine.viewError({ kind: 'changed', place: chains[0][0] })
    }
    try { owner.reconcile(result) } catch (e) { throw engine.belowRoot(result) ?? e }
  }
  get checksProposals(): boolean { return this.check }
  get stepId(): number { return this.state.step }
  get lastProposal(): ProposalOutcome<any> | undefined { return this.state.lastProposal }
  get controlStates(): string[] { return this.state.controlStates }
  get epoch(): number { return this.state.epoch }
  idOf(node: unknown): string { return idOf(node) }
  get history(): History | undefined { return this.timeline?.view }
  get detached(): boolean { return this.timeline !== undefined && this.timeline.detachedAt(this.state.peekStep()) }

  /** One action of the instance: the function, the tag, the shortcut by name (rows 31 to 33; G1, G8). */
  private bind(reg: Registration): (...args: any[]) => Promise<void> {
    // the guard and the action function run untracked too: an action is called, not read (parity row 37)
    const action = (...args: any[]): Promise<void> => this.quiet(() => this.call(reg, args))
    return Object.defineProperty(action, 'enabled', reg.isAllowed === undefined
      ? { enumerable: true, value: true }
      : { enumerable: true, get: () => this.enabledOf(reg) })
  }

  /**
   * The tag of an action (G8 to G10): a computed of the model's container, made at its first read. The guard runs untracked on a
   * copy of the control states, so the tag depends on them alone; only `true` is a yes (G1); what it throws is thrown to the reader.
   */
  private enabledOf(reg: Registration): boolean {
    const guard = reg.isAllowed
    if (guard === undefined) return true
    let tag = this.tags.get(reg)
    if (tag === undefined) {
      tag = this.raw.computed(() => {
        const controlStates = this.state.controlStates.slice()
        return this.quiet(() => guard({ controlStates })) === true
      })
      this.tags.set(reg, tag!)
    }
    return tag!.get()
  }

  // ---- instance.compose (G15) ----------------------------------------------------------------------------------------------

  /** `compose` is a call (C26): the function runs now, what it returns takes its turn as the proposal of a call does. */
  protected composeCall(given: unknown[]): Promise<void> {
    this.notInComputed()
    const make = given[0]
    if (given.length !== 1 || typeof make !== 'function') throw this.badCompose(given.some(isThenable))
    const locked = this.underLock('compose')
    if (locked !== undefined) return locked
    const made: unknown = make(handedOf(this.def.actions))
    if (isThenable(made)) {
      made.then(undefined, () => {}) // refused: what it settles with is nobody's
      throw this.badCompose(false)
    }
    return this.enqueue({ name: 'compose', composed: true, strict: true, args: [], proposal: compose(made as any), waited: false })
  }

  /** C36 */
  private badCompose(promised: boolean): Error {
    let message = '`compose` takes a function that is handed the actions: instance.compose(({ a, b }) => [a(), b()]).'
    if (promised) message += ' instance.actions.x() is a call: each one given here has already been presented as a step of its own.'
    return ravioliError(RavioliCode.invalidValue, message)
  }

  /** Runs `fn` reading nothing that an observer could depend on (the step state is read through atoms of the container). */
  protected quiet<R>(fn: () => R): R {
    return this.raw.untracked(fn)
  }

  // ---- the lock and the queue (lot R3) ------------------------------------------------------------------------------------

  /** The step number, read without being tracked. */
  private get currentStep(): number { return this.state.peekStep() }

  /** `action` names the disabled action of a refused part (C32); a discarded call says it on its record. */
  private unauthorized(action?: string): Reason {
    const controlStates = this.state.peekStates().slice()
    return {
      code: ReasonCode.unauthorized, message: 'the action is not allowed in the current control states',
      meta: action === undefined ? { controlStates } : { action, controlStates },
    }
  }

  /** The proposal of an entry as it is presented (G6, G7): every tag it needs is read here, before the step is built (G4). */
  protected judged(entry: Entry): unknown {
    // F7: with no guard and no function-form action in the table, no mark can refuse anything but what `strict` already asks
    if (entry.strict !== true && !this.judges) return entry.proposal
    return judgeProposal(entry.proposal, {
      table: this.def.actions,
      strict: entry.strict === true,
      enabled: reg => this.enabledOf(reg),
      unauthorized: action => this.unauthorized(action),
    })
  }

  /**
   * A guard threw at the turn of an entry that is not the owner of its chain (C33): its own promise rejects, and nothing of it
   * is presented. The error is also the chain's: the caller adds it there.
   */
  private rejectAtTurn(entry: Entry, error: unknown): void {
    entry.promise?.catch(() => {}) // a reaction does not wait for what it calls: the chain tells the error
    entry.settle?.reject(error)
  }

  /**
   * An error that no promise can carry (a journal that throws on a record, an observer outside a step): to the user's `onError` when
   * given, else to `console.error`. What `onError` itself throws is logged, never lost and never a stall of the queue (S9).
   */
  protected report(e: unknown): void {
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
  protected flushDeferred(): unknown[] {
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
        this.raw.transaction(() => {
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
   * S1.1, judged up front: the function of a computed is running, whatever else is (nothing is recorded, nothing is queued).
   */
  protected notInComputed(): void {
    if (this.raw.activity === 'computed') {
      throw ravioliError(RavioliCode.transactionInComputed, 'an action is not called from the function of a computed value')
    }
  }

  /** A call made under the lock: discarded now, and what it answers. Undefined when the instance is not locked. */
  private underLock(name: string): Promise<void> | undefined {
    // S5c: a transaction that Ravioli did not open is open (Ravioli is idle and nobody wakes): the call is discarded STEP_LOCKED, now
    if (this.phase === 'idle' && !this.parked && this.raw.activity === 'transaction') {
      this.discardLocked(name)
      const errors = this.flushDeferred()
      if (errors.length === 0) return Promise.resolve()
      // S15: the record is this call's chain; the rule of `finish`: no `onError`, the journal's error rejects; else `onError` tells, what it throws rejects
      let failures = errors
      if (this.options.onError !== undefined) {
        failures = []
        this.tell(errors, failures)
        if (failures.length === 0) return Promise.resolve()
      }
      return Promise.reject(failures.length === 1 ? failures[0] : aggregate(failures))
    }
    if (this.phase === 'locked') {
      this.discardLocked(name)
      return Promise.resolve()
    }
    return undefined
  }

  /**
   * One call of a bound action (rows 31 to 35, 45, 46; S1): under the lock, discarded; the tag at the call (G2), a no makes a
   * discard entry and the function is not run; the action function at the call, in whatever phase, what it throws thrown by the
   * call; then the proposal takes its turn (`submit`). No lock covers the guard or the function (S4, S5b).
   */
  protected call(reg: Registration, args: unknown[]): Promise<void> {
    this.notInComputed()
    const name = reg.name
    const locked = this.underLock(name)
    if (locked !== undefined) return locked
    if (!this.enabledOf(reg)) return this.enqueue({ name, args, discard: this.unauthorized(), waited: false })
    const enabled = reg.isAllowed === undefined ? undefined : () => this.enabledOf(reg)
    const { fn, strict } = reg
    if (fn === undefined) return this.enqueue({ name, args, proposal: [{ type: reg.mutation, payload: args[0] }], enabled, waited: false })
    const cancelable = reg.isCancelable
    if (reg.isAsync) return this.callAsync(reg, args, enabled)
    if (enabled === undefined && !cancelable) { // nothing to ask again at its turn: whether a step overtook it changes nothing (S2)
      return this.enqueue({ name, args, proposal: fn(...args), strict, waited: false })
    }
    const at = this.currentStep // read before the function runs, as 1.9 (S2, question 10)
    const clock = this.clock
    const proposal = fn(...args)
    // a step, a jump or an undone step that overtook the proposal while the function ran makes the call wait: the tag and the stamp
    // are asked again (S2, U13, RS14: the counter is compared, the number can be back where it was)
    return this.enqueue({ name, args, proposal, strict, enabled, stamp: cancelable ? at : undefined, clock: cancelable ? clock : undefined, waited: this.currentStep !== at || this.clock !== clock })
  }

  /** An asynchronous action: its function runs now; the proposal it resolves with takes its turn then (rows 34, 35). */
  private callAsync(reg: Registration, args: unknown[], enabled: Entry['enabled']): Promise<void> {
    const { name, strict, isCancelable: cancelable } = reg
    const fn = reg.fn!
    const stamp = cancelable ? this.currentStep : undefined // read before the function runs (S2, question 10)
    const clock = cancelable ? this.clock : undefined
    let pending: Promise<unknown>
    try { pending = Promise.resolve(fn(...args)) } catch (error) { return Promise.reject(error) }
    return new Promise<void>((resolve, reject) => {
      pending.then(proposal => {
        const entry: Entry = { name, args, proposal, strict, enabled, stamp, clock, waited: true, settle: { resolve, reject } }
        try { this.quiet(() => this.submit(entry)) } catch (error) { reject(error) }
      }, reject)
    })
  }

  /** An entry that arrives: it takes its turn at once when nothing runs, otherwise it waits (or is part of the NAP). */
  private enqueue(entry: Entry): Promise<void> {
    const promise = this.promiseOf(entry)
    entry.promise = promise
    this.submit(entry)
    return promise
  }

  /** Its callers (`enqueue` from `bind`, `callAsync`, `resume`) already run untracked: `drain` does not wrap again. */
  protected submit(entry: Entry): void {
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
  protected drain(owner: Entry | undefined, batch: Entry[], preset: unknown[] = NONE, limit: number = CASCADE_LIMIT): void {
    this.phase = 'busy'
    if (this.hasAwaited) { // the loop that can wait for an awaited reaction (its state lives on the instance)
      const d = this.ds
      d.at = owner
      d.these = batch
      d.soft = preset
      d.first = true
      d.limit = limit
      this.loop(undefined)
      return
    }
    // no awaited reaction in this instance (a step never waits): the loop with its state in locals, the speed of 0d75f09 (U16)
    // kept in step with `loop` (its twin for the awaited case)
    let thrown: { error: unknown } | undefined
    try {
      let at: Entry | undefined = owner
      let these = batch
      let soft = preset
      let first = true
      let cut = limit
      for (;;) {
        if (this.parked) break
        try {
          if (this.chainPlain(at, these, soft, cut)) break
        } catch (error) {
          this.standing = 0
          if (first && (error as any)?.code === 'TRANSACTION_IN_COMPUTED') { thrown = { error }; break }
          if (at?.settle !== undefined) at.settle.reject(error)
          else this.report(error)
        }
        first = false
        cut = CASCADE_LIMIT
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
   * The loop of `drain`. `resume` is given when a chain that waited for an awaited reaction goes on (U2): the instance stays busy
   * while it waits (`phase` is not lifted), and the loop is entered again when the thenable has settled.
   * Kept in step with the plain branch of `drain`, its twin in locals.
   */
  private loop(resume: (() => boolean | Wait<boolean>) | undefined): void {
    const d = this.ds
    let thrown: { error: unknown } | undefined
    let waiting = false
    try {
      // every caller of `drain` already runs untracked (`bind`, `callAsync`, `resume`, `runInitialReactions`): no second `quiet` here
      for (;;) {
        if (resume === undefined && this.parked) break
        try {
          const done = resume !== undefined ? resume() : this.chain(d.at, d.these, d.soft, d.limit)
          resume = undefined
          if (done === true) break
          if (done !== false) { waiting = true; d.first = false; this.hook(done, failure => this.loop(() => done.next(failure))); break }
        } catch (error) {
          resume = undefined
          this.standing = 0
          if (d.first && (error as any)?.code === 'TRANSACTION_IN_COMPUTED') { thrown = { error }; break }
          if (d.at?.settle !== undefined) d.at.settle.reject(error)
          else this.report(error)
        }
        d.first = false
        d.limit = CASCADE_LIMIT
        d.soft = NONE
        const next = this.queue.shift()
        if (next === undefined) break
        d.at = next
        d.these = [next]
      }
    } finally {
      if (!waiting) this.phase = 'idle'
    }
    if (thrown !== undefined) throw thrown.error
  }

  /** Calls `go` once, untracked, when the thenable of `wait` has settled: with `undefined` when fulfilled, `{ error }` when rejected (U2, U6). */
  private hook(wait: Wait<unknown>, go: (failure: { error: unknown } | undefined) => void): void {
    let used = false
    const once = (failure: { error: unknown } | undefined): void => {
      if (used) return
      used = true
      this.quiet(() => go(failure))
    }
    // always a microtask: a thenable that calls back inside `then` does not re-enter the loop (and a `then` that throws is a rejection)
    Promise.resolve(wait.on).then(() => once(undefined), error => once({ error }))
  }

  /** `chain` of an instance with no awaited reaction: the same steps and accounting as `chainFrom` and `account`, in locals (U16). */
  private chainPlain(owner: Entry | undefined, first: Entry[], preset: unknown[], limit: number): boolean {
    let fatal: unknown[] = NONE
    let secondary: unknown[] = NONE
    let soft: unknown[] = preset
    let batch = first
    let napSteps = 0
    while (batch.length > 0) {
      const report = this.stepOnce(batch, owner) as StepReport
      if (report.parked !== undefined) {
        if (!(owner !== undefined && napSteps === 0)) throw new Error(PARKED_PAST_LIMIT) // only the first batch of an owned chain may park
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
      if (napSteps >= limit && !this.onlyRefused(report.nap)) {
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

  /**
   * One chain: the steps of `batch`, then the steps the reactions of each one propose (NAP), up to the cascade limit (row 49).
   * What went wrong is delivered to the owner of the chain, whose promise is settled when the chain is done (row 40). A step
   * proposed by reactions that fails is an error of the chain, not of the owner's proposal: the owner's step stands (S15).
   * Answers true when the first step was parked: the chain is not done, its entries wait at the head of the queue.
   */
  private chain(owner: Entry | undefined, first: Entry[], preset: unknown[], limit: number): boolean | Wait<boolean> {
    // the three lists start as the shared empty one and are only ever concatenated (`cat`), never pushed to
    const c = this.cs
    c.owner = owner
    c.batch = first
    c.fatal = NONE
    c.secondary = NONE
    c.soft = preset
    c.napSteps = 0
    c.limit = limit
    return this.chainFrom(c)
  }

  /** The steps of the chain from `c.batch` on, until the chain is done, parked or waits for an awaited reaction (U2). */
  private chainFrom(c: ChainState): boolean | Wait<boolean> {
    while (c.batch.length > 0) {
      const report = this.stepOnce(c.batch, c.owner)
      if (report instanceof Wait) return new Wait(report.on, failure => this.chainResume(c, report.next(failure)))
      const stop = this.account(c, report)
      if (stop !== undefined) return this.close(c, stop)
    }
    return this.close(c, false)
  }

  /** A step of the chain that waited has ended (or waits again). */
  private chainResume(c: ChainState, report: StepReport | Wait<StepReport>): boolean | Wait<boolean> {
    if (report instanceof Wait) return new Wait(report.on, failure => this.chainResume(c, report.next(failure)))
    const stop = this.account(c, report)
    return stop === undefined ? this.chainFrom(c) : this.close(c, stop)
  }

  /** Done: `true` when the first step was parked (the chain is not over), `false` after the owner was told. */
  private close(c: ChainState, parked: boolean): boolean {
    if (!parked) this.finish(c.owner, c.fatal, c.secondary, c.soft)
    return parked
  }

  /**
   * What one step of the chain says to the chain: `true` parked, `false` the chain ends here, `undefined` the chain goes on with `c.batch`.
   * Kept in step with the body of `chainPlain`, its twin in locals.
   */
  private account(c: ChainState, report: StepReport): boolean | undefined {
    const batch = c.batch
    const owner = c.owner
    if (report.parked !== undefined) {
      if (!(owner !== undefined && c.napSteps === 0)) throw new Error(PARKED_PAST_LIMIT) // only the first batch of an owned chain may park
      for (const e of report.soft) this.report(e)
      for (const entry of batch) if (!report.parked.includes(entry) && entry !== owner) entry.settle?.resolve()
      for (const entry of report.parked) entry.waited = true
      this.queue.unshift(...report.parked)
      this.parked = true
      return true
    }
    if (c.napSteps > 0) c.soft = cat(cat(c.soft, report.fatal), report.secondary)
    else { c.fatal = cat(c.fatal, report.fatal); c.secondary = cat(c.secondary, report.secondary) }
    c.soft = cat(c.soft, report.soft)
    for (const entry of batch) if (entry !== owner) entry.settle?.resolve() // a reaction's call is answered; its errors are the owner's
    if (report.nap.length === 0) return false
    if (c.napSteps >= c.limit && !this.onlyRefused(report.nap)) {
      for (const entry of report.nap) {
        const made = this.discardCall(entry.name, entry.discard ?? { code: ReasonCode.reactionsDidNotSettle, message: `the reactions did not settle after ${CASCADE_LIMIT} steps` })
        if (made === PARKED) throw new Error('[RAVIOLI] internal error: a discard at the cascade cut was parked, nobody wakes there')
        c.soft = cat(c.soft, made)
        entry.settle?.resolve()
      }
      c.soft = cat(c.soft, [ravioliError(RavioliCode.reactionsDidNotSettle, `the reactions did not settle after ${CASCADE_LIMIT} steps`)])
      return false
    }
    c.napSteps++
    c.batch = report.nap
    return undefined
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
    soft = this.present(soft) // V6: the representation shows the chain before its errors are told and its promise settles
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
      const run = this.run
      run.errors = []
      run.nap = []
      run.index = 0
      run.initial = true
      run.held = undefined
      run.spent = undefined
      run.args = Object.freeze({
        data: this.node, controlStates: this.state.peekStates(), previousControlStates: Object.freeze([]), outcome: undefined, actions: this.actions,
        representation: this.representation, compose: this.compose,
      })
      this.afterInitial(this.runPass(), true)
    })
  }

  /** The pass of creation is over, or waits (U3): then what the reactions proposed is a chain of its own, and the queue goes on. */
  private afterInitial(end: PassEnd | Wait<PassEnd>, sync: boolean): void {
    if (end instanceof Wait) { // `create` returns here, the instance busy; what the reactions of creation say goes to `onError` (S16)
      this.hook(end, failure => this.afterInitial(end.next(failure), false))
      return
    }
    const run = this.run
    run.initial = false
    const { nap, errors } = run
    // the first batch is already the first step of the reactions: the chain has one step fewer to give (S13, RS10)
    if (sync) this.drain(undefined, nap, errors, CASCADE_LIMIT - 1)
    else {
      try { this.drain(undefined, nap, errors, CASCADE_LIMIT - 1) } catch (e) { this.report(e) }
    }
  }

  // ---- restore and reset (lot R5, RS1 to RS16) ----------------------------------------------------------------------------------

  /** RS3, after the computed check: a transaction that Ravioli did not open is open, or observers of the container wake. */
  protected foreign(): boolean {
    const activity = this.raw.activity
    return activity === 'transaction' || activity === 'waking'
  }

  /** S5c, AC1: the function of a computed is running: judged first, before the arguments and before the busy and foreign checks. */
  private jumpInComputed(): void {
    if (this.raw.activity === 'computed') {
      throw ravioliError(RavioliCode.transactionInComputed, '`restore` and `reset` are not called from the function of a computed value')
    }
  }

  /** RS1 to RS10: the instance lands on the given state, at the step number of `step.outcome` (0 without), in a new epoch. */
  restore(step: any): void {
    this.jumpInComputed()
    if (this.timeline !== undefined && this.past()) throw this.readOnlyPast()
    if (this.phase !== 'idle' || this.parked || this.foreign()) throw busy()
    if (step === null || typeof step !== 'object' || !('data' in step) || !Array.isArray(step.controlStates)) {
      throw ravioliError(RavioliCode.invalidValue, '`restore` takes { data, controlStates, previousControlStates?, outcome? }')
    }
    const outcome: ProposalOutcome<any> | undefined = step.outcome === undefined || step.outcome === null ? undefined : step.outcome
    const k: unknown = outcome === undefined ? 0 : (outcome as any).step
    if (typeof k !== 'number' || !Number.isSafeInteger(k) || k < 0) {
      throw ravioliError(RavioliCode.invalidValue, `the step number of the given outcome is not a non-negative safe integer: ${String(k)}`)
    }
    const previous = Object.freeze(Array.isArray(step.previousControlStates) ? step.previousControlStates.slice() : [])
    // G13: declared names only; their values are not computed again (U7)
    for (const name of [...step.controlStates, ...previous]) {
      if (!this.def.controlStates.some(([n]) => n === name)) {
        throw ravioliError(RavioliCode.invalidValue, `\`restore\` is given ${String(name)}, which is not a declared control state`)
      }
    }
    const kept = outcome === undefined ? undefined : Object.freeze({ ...outcome }) as ProposalOutcome<any>
    this.quiet(() => this.jump(step.data, Object.freeze(step.controlStates.slice()), k, previous, kept))
  }

  /** RS16: a `restore` to a creation state. */
  reset(data: unknown): void {
    this.jumpInComputed()
    if (this.timeline !== undefined && this.past()) throw this.readOnlyPast()
    if (this.phase !== 'idle' || this.parked || this.foreign()) throw busy()
    this.quiet(() => this.jump(data, undefined, 0, Object.freeze([]), undefined))
  }

  /**
   * The landing (RS4): one root transaction of the model's container, Crafter's `fork` on the step landed on (TL20), in which the model is reconciled with `data`, the control states
   * are the given ones (or computed, for a reset), and the step number, the epoch and `lastProposal` are written. The instance is
   * locked while it runs (RS9). A landing that fails changes nothing (RS7). Then the arrival is replayed (RS10).
   */
  private jump(
    data: unknown, given: ReadonlyArray<string> | undefined, step: number, previous: ReadonlyArray<string>, outcome: ProposalOutcome<any> | undefined,
  ): void {
    const errors: unknown[] = []
    let saved: Saved<ProposalOutcome<any>> | undefined
    let ticked = false
    let entered = false
    let cancelled = false
    let cut: Cut | undefined
    this.phase = 'locked'
    this.collected = errors
    try {
      this.landingAt.step = step
      this.raw.fork(() => {
        // Crafter queued this function (it was waking observers of a write that was not a step): the jump was refused below (RS3)
        if (cancelled) throw JUMP_CANCELLED
        entered = true
        this.reconcileLanding(data)
        let states = given
        if (states === undefined) {
          states = this.evaluate([], [])
          const broken = findViolation(states, this.def.exclusions)
          if (broken !== undefined) throw violation(broken, 'in the state of a reset')
        }
        this.clock++ // RS14: every jump that landed makes a cancelable action stale (U13)
        ticked = true
        saved = this.state.land(step, states)
        if (this.timeline !== undefined) cut = this.timeline.cut(step, states, previous) // TL6: before the batch of the landing leaves
        this.phase = 'busy' // the commit follows, then the observers wake: what they call waits, a jump is refused (RS3)
      }, this.landingAt)
    } catch (error) {
      this.collected = null
      this.phase = 'idle'
      if (saved !== undefined) this.state.restore(saved)
      if (cut !== undefined) this.timeline!.uncut(cut)
      if (ticked) this.clock--
      for (const e of [...errors, ...this.flushDeferred()]) this.report(e)
      throw error
    }
    if (!entered) { // Crafter is waking observers and queued the landing (T26): whoever woke them owns the instance, the jump is refused (RS3)
      cancelled = true
      this.collected = null
      this.phase = 'idle'
      throw busy()
    }
    this.arrive(errors, previous, outcome, given === undefined)
  }

  /** The write of a landing in the model, made inside its fork transaction. `TimedEngine` overrides it (TL27). */
  protected reconcileLanding(data: unknown): void {
    this.raw.reconcile(data as any)
  }

  /** The landing has committed: the arrival is replayed (RS10), `initial` for that of a creation (a `reset`). */
  protected arrive(errors: unknown[], previous: ReadonlyArray<string>, outcome: ProposalOutcome<any> | undefined, initial: boolean): void {
    this.collected = null
    for (const e of this.flushDeferred()) errors.push(e)
    const states = this.state.peekStates()
    const run = this.run
    run.errors = errors
    run.nap = []
    run.index = 0
    run.initial = initial
    run.held = undefined
    run.spent = undefined
    run.args = Object.freeze({
      data: this.node, controlStates: states, previousControlStates: previous, outcome, actions: this.actions, representation: this.representation,
      compose: this.compose,
    })
    this.standing = 1 // RS11: the transformation runs when the chain of the arrival is over, whatever differs
    this.phase = 'busy'
    this.afterInitial(this.runPass(), true)
  }

  // ---- time travel, lot 1 (spec/TIME-TRAVEL.md, TL10, TL10b, TL11) ----------------------------------------------------------------

  /** The history is on (the caller tested it) and the instance stands below its head; not tracked. */
  protected past(): boolean { return this.state.peekStep() !== this.timeline!.tip }

  protected readOnlyPast(): Error {
    return ravioliError(RavioliCode.detachedReadonly,
      `this instance is detached at (epoch ${this.state.peekEpoch()}, step ${this.state.peekStep()}) and read-only: fastForward() goes back to the head, fork() makes this state the head of a new epoch`)
  }

  /** TL11: with the history off there is nothing to fork from. `TimedEngine` overrides it: no test of the setting. */
  fork(_argument?: unknown): void {
    throw historyOff('fork')
  }

  /** K1 b: the same, `TimedEngine` and `KeptEngine` override it. */
  localFork(_step?: unknown, _batch?: unknown): void {
    throw historyOff('localFork')
  }

  rewindTo(step: number): void { this.moveTo(step, true) }

  fastForward(step?: number): void { this.moveTo(step, false) }

  /** TL11: the judgments of a navigation call, in their order; a refusal changes nothing. */
  private moveTo(step: unknown, back: boolean): void {
    const timeline = this.timeline
    const name = back ? 'rewindTo' : 'fastForward'
    if (timeline === undefined) throw historyOff(name)
    if (this.raw.activity === 'computed') {
      throw ravioliError(RavioliCode.transactionInComputed, `\`${name}\` is not called from the function of a computed value`)
    }
    if (this.phase !== 'idle' || this.parked || this.foreign()) {
      throw ravioliError(RavioliCode.instanceBusy, `the instance is busy: \`${name}\` is not called while a step is built, a chain runs or observers wake`)
    }
    const at = this.state.peekStep()
    const target = step === undefined && !back ? timeline.tip : step
    if (typeof target !== 'number' || !Number.isSafeInteger(target) || target < 0) {
      throw ravioliError(RavioliCode.invalidValue, `\`${name}\` takes a step number, a non-negative safe integer: ${String(target)}`)
    }
    if (back ? target > at : target < at) {
      throw ravioliError(RavioliCode.invalidValue, `\`${name}(${target})\` goes the wrong way from step ${at}: call \`${back ? 'fastForward' : 'rewindTo'}\``)
    }
    if (target < timeline.oldest || target > timeline.tip) {
      throw ravioliError(RavioliCode.outOfBuffer, `step ${target} is not held: the history goes from step ${timeline.oldest} to step ${timeline.tip}`)
    }
    if (target !== at) this.quiet(() => this.navigate(timeline, target))
  }

  /**
   * One navigation call (TL10): the model walks to `target`, then the end of the chain runs once, and what waited takes its
   * turn. A walk that fails puts the container back on the step it left, then the call throws.
   */
  private navigate(timeline: Timeline, target: number): void {
    const left = this.state.peekStep()
    let errors: unknown[] = []
    let failure: { error: unknown } | undefined
    this.collected = errors
    timeline.navigating = true
    try {
      try {
        this.walk(timeline, target)
      } catch (error) {
        failure = { error }
        try { this.walk(timeline, left) } catch (e) { errors.push(e) }
      } finally {
        timeline.navigating = false
        this.collected = null
      }
      for (const e of this.flushDeferred()) errors.push(e)
      // V6, V7: the representation lands where the model stands, also when the walk back failed and left it elsewhere
      if (failure === undefined || this.state.peekStep() !== left) {
        this.standing = 1
        errors = this.present(errors)
      }
      for (const e of errors) this.report(e) // S16: the navigation stands
    } finally {
      this.phase = 'idle'
    }
    // what an observer called at the head while the navigation woke it
    const first = this.queue.shift()
    if (first !== undefined) this.drain(first, [first])
    if (failure !== undefined) throw failure.error
  }

  private walk(timeline: Timeline, target: number): void {
    while (this.state.peekStep() !== target) this.navigationStep(timeline, target)
  }

  /**
   * One root transaction towards `target`, one `applyPatches` call per entry crossed. It ends before an entry that Crafter
   * refuses after others (an id removed and added again, AP8): the next navigation step starts with it.
   */
  private navigationStep(timeline: Timeline, target: number): void {
    const from = this.state.peekStep()
    const way = target > from ? 1 : -1
    let saved: Saved<ProposalOutcome<any>> | undefined
    let ticked = false
    let entered = false
    let cancelled = false
    this.phase = 'locked'
    try {
      this.raw.transaction(() => {
        // Crafter queued this function: the step failed below, it must not write anything when the queue is drained
        if (cancelled) throw JUMP_CANCELLED
        entered = true
        let at = from
        while (at !== target) {
          const batch = timeline.batchAt(way > 0 ? at + 1 : at)
          try {
            this.raw.applyPatches(way > 0 ? batch.patches : batch.inverse!)
          } catch (error) {
            if (at !== from && (error as any)?.code === 'BAD_PATCH') break
            throw error
          }
          at += way
          // TL28: a step a fork was made on reads, reached from below, with the stamp of that fork
          const forked = way > 0 ? timeline.forkAt(at) : undefined
          if (forked !== undefined) this.raw.root.stamp = forked
        }
        saved = this.state.walk(at, timeline.statesAt(at))
        timeline.moved(from, at)
        this.clock++ // RS14, as at a jump
        ticked = true
        this.phase = 'busy' // the commit follows, then the observers wake
      })
    } catch (error) {
      if (saved !== undefined) this.state.restore(saved)
      if (ticked) this.clock--
      this.phase = 'busy'
      throw error
    }
    // Crafter queued the function instead of running it: `moveTo` refuses that case, and without this `walk` would never end
    if (!entered) {
      cancelled = true
      throw new Error('[RAVIOLI] internal error: a navigation step did not run')
    }
  }

  /**
   * The turn of an entry: why it is not presented, or undefined. A call that waited is asked again: `isAllowed`, then the step number
   * of a cancelable one (S2). A refusal moves nothing, so only a step, an undone step (U13) or a jump (`restore`, `reset`) makes a
   * proposal stale: each moves the counter (RS14).
   */
  private whyNot(entry: Entry): Reason | undefined {
    if (entry.discard !== undefined) return entry.discard
    if (!entry.waited) return undefined
    if (entry.enabled !== undefined && !entry.enabled()) return this.unauthorized()
    if (entry.stamp !== undefined && entry.clock !== this.clock) { // a step taken since the call, undone or not (U13)
      return { code: ReasonCode.staleProposal, message: 'a step was taken since the call', meta: { proposalStepId: entry.stamp } }
    }
    return undefined
  }

  /**
   * S13: a call refused at the call is discarded at its turn and is no step, so a batch made only of such calls is not cut. The NAP
   * buffer holds no waited entry (those go to the queue); if one ever reached it, it would simply be cut, as in 1.x.
   */
  private onlyRefused(nap: Entry[]): boolean {
    for (const entry of nap) if (entry.discard === undefined) return false
    return true
  }

  /** Gives each entry of `batch` its turn: the records of the discarded ones, in the order of the calls, then one step for the rest. */
  protected stepOnce(batch: Entry[], owner: Entry | undefined): StepReport | Wait<StepReport> {
    if (batch.length === 1) { // the common case, without the lists of the general one
      const entry = batch[0]
      let reason: Reason | undefined
      let proposal: unknown
      try {
        reason = this.whyNot(entry)
        if (reason === undefined) proposal = this.judged(entry)
      } catch (error) { // G12: nothing is examined, no record
        if (entry === owner) return { fatal: [error], secondary: [], soft: [], nap: [] }
        this.rejectAtTurn(entry, error)
        return { fatal: [], secondary: [], soft: [error], nap: [] }
      }
      if (reason === undefined) {
        const made = this.step(proposal, entry.composed === true ? undefined : entry.name)
        if (this.hasAwaited && made instanceof Wait) return made // only an instance with an awaited reaction can wait
        const report = made as StepReport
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
      let reason: Reason | undefined
      let presented: unknown
      try {
        reason = this.whyNot(entry)
        if (reason === undefined) presented = this.judged(entry)
      } catch (error) { // C33: it takes its own call out, not the calls joined with it
        this.rejectAtTurn(entry, error)
        soft.push(error)
        continue
      }
      if (reason !== undefined) {
        const made = this.discardCall(entry.name, reason)
        // Crafter queued the record: this entry and what follows it have no record yet and wait, after the proposals gathered so far
        if (made === PARKED) return { fatal: [], secondary: [], soft, nap: [], parked: [...real, ...batch.slice(i)] }
        soft.push(...made)
      } else { real.push(entry); proposals.push(presented) }
    }
    if (proposals.length === 0) return { fatal: [], secondary: [], soft, nap: [] }
    // what several calls propose together is a plain list: partial acceptance, each item keeps its own path (N5b, row 47)
    const proposal = proposals.length === 1 ? proposals[0] : compose(...(proposals as any[]))
    return this.joined(this.step(proposal, real.length === 1 && real[0].composed !== true ? real[0].name : undefined), soft, real)
  }

  /** What the step of several calls says, with the errors of the records made before it (and the entries it parked). */
  private joined(report: StepReport | Wait<StepReport>, soft: unknown[], real: Entry[]): StepReport | Wait<StepReport> {
    if (report instanceof Wait) return new Wait(report.on, failure => this.joined(report.next(failure), soft, real))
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

  /** U4: true when an awaited reaction that is not spent can still run for the step about to be taken (decided before the step). */
  private awaitedCanRun(): boolean {
    const reactions = this.reactions
    for (let i = 0; i < reactions.length; i++) if (reactions[i].awaited && !reactions[i].spent) return true
    return false
  }

  protected evaluate(accepted: ReadonlyArray<unknown>, previous: ReadonlyArray<string>): ReadonlyArray<string> {
    return Object.freeze(evaluateControlStates(this.def.controlStates, { data: this.node, previous, accepted }))
  }

  /** A2-P6: the refusal of a mutation whose payload `payload` (read by the caller) is not plain data; undefined when it is plain. */
  private examineData(mutation: Mutation, payload: unknown): Verdict | undefined {
    const bad = plainFault(mutation, payload)
    if (bad === undefined) return undefined
    return {
      kind: 'rejected',
      reason: { code: ReasonCode.notSerialisable, message: `not plain data at ${bad.at.join('.')}: ${bad.found}`, meta: { at: bad.at, found: bad.found } },
    }
  }

  /** One mutation: unknown acceptor, condition, mutator; the acceptor runs in its own nested transaction (N8, N21). */
  protected examine(mutation: unknown, checked = false): Verdict {
    if (!isMutation(mutation)) return { kind: 'rejected', reason: { code: ReasonCode.malformedItem } }
    // A2-P6: the payload is plain data, or the mutation is refused before the acceptor is looked up (the order is MALFORMED_ITEM,
    // NOT_SERIALISABLE, UNKNOWN_ACCEPTOR). A2-P9, A2-G4: the payload is read once; an absent, null or primitive one costs one `typeof`
    // and comparisons (no call, no loop, no try); the walk is called for an object, a number that is not finite, a function, a symbol
    // or a bigint.
    // CP2: off, neither the test nor the walk runs.
    if (this.check && !checked) {
      const p = mutation.payload
      const t = typeof p
      if (t !== 'string' && t !== 'undefined' && t !== 'boolean' && (t === 'number' ? (p as number) - (p as number) !== 0 : p !== null)) {
        const refused = this.examineData(mutation, p)
        if (refused !== undefined) return refused
      }
    }
    const acceptor = this.def.acceptors.get(mutation.type)
    if (acceptor === undefined) return { kind: 'rejected', reason: { code: ReasonCode.unknownAcceptor } }
    let result: unknown
    try {
      result = this.raw.transaction(() => {
        if (acceptor.condition !== undefined) {
          const c: unknown = acceptor.condition(this.node, mutation.payload)
          if (c !== true) return refuse(isRefusal(c) ? reasonOf(c.reason, ReasonCode.conditionFailed) : { code: ReasonCode.conditionFailed })
        }
        const out: unknown = acceptor.mutator(this.node, mutation.payload)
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
  protected step(proposal: unknown, action?: string): StepReport | Wait<StepReport> {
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
    let ticked = false
    // RS5b: the step number is the instance's own; after a jump it is not the batch number of the container any more
    const before = this.state.peekStep()
    const collected: unknown[] = []
    this.collected = collected
    // U4: a step is held when an awaited reaction can still run for it; the commit is then `container.hold`, the rest is the same
    const holdable = this.hasAwaited && this.awaitedCanRun()
    try {
      const root = (): void => {
        // Crafter queued this function (it was waking observers of a write that was not a step) and runs it once the wake phase is
        // over: the token tells `onError` to resume the queue (S8)
        if (cancelled) throw PARK
        entered = true
        this.phase = 'locked' // the root transaction is open: an action called now is discarded (row 45, S4)
        const n = items.length // read once, as `forEach` does
        for (let i = 0; i < n; i++) {
          if (!(i in items)) continue // a hole is skipped, as `forEach` did
          const item = items[i]
          if (!isGroup(item)) {
            if (isRefused(item)) record([i], item.mutation, { kind: 'rejected', reason: item.reason })
            else record([i], item, this.examine(item))
            continue
          }
          const members = flatten(item.all)
          if (members.length === 0) continue
          // G6, C3: a refused member undoes the group; none of it runs
          const first = members.findIndex(isRefused)
          if (first >= 0) {
            members.forEach((m, k) => {
              if (isRefused(m)) record([i, k], m.mutation, { kind: 'rejected', reason: m.reason })
              else record([i, k], m, { kind: 'rejected', reason: { code: ReasonCode.transactionRefused, meta: { cause: [i, first] } } })
            })
            continue
          }
          const verdicts: Verdict[] = []
          let cause = -1
          // A2-P6: a group with a member that is not plain data is refused whole before any of it runs (one walk per member)
          let unplain = -1
          for (let k = 0; this.check && k < members.length; k++) {
            const member = members[k]
            if (!isMutation(member)) continue // MALFORMED_ITEM, told when it runs
            const p = member.payload // the same inline test as in `examine`
            const t = typeof p
            if (t !== 'string' && t !== 'undefined' && t !== 'boolean' && (t === 'number' ? (p as number) - (p as number) !== 0 : p !== null)) {
              const v = this.examineData(member, p)
              if (v !== undefined) { unplain = k; verdicts[k] = v; break }
            }
          }
          const kept = unplain >= 0 ? (cause = unplain, refuse(undefined)) : this.raw.transaction(() => {
            for (let k = 0; k < members.length; k++) {
              const v = this.examine(members[k], true)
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
        const net = this.raw.hasNetChange()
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
        // A2-P3: the proposal takes the next number when it is presented, as it takes its `seq`; both are given back together
        outcome = Object.freeze({
          proposalId: Object.freeze({ origin: this.origin, n: this.proposals + 1 }),
          seq: this.seq + 1, step: net ? before + 1 : before,
          status: accepted.length === 0 ? 'rejected' : net ? 'stepped' : 'unchanged',
          accepted: freezeAll(accepted), rejected: freezeAll(rejected), failed: freezeAll(failed),
        }) as ProposalOutcome<any>
        seqBefore = this.seq
        this.seq = outcome.seq
        this.proposals = (outcome as ExaminedOutcome<any>).proposalId.n
        // U13: a step is taken, at the moment the observers can see it (they may call a cancelable action in this very wake)
        if (outcome.status === 'stepped') { this.clock++; ticked = true }
        saved = this.state.set(outcome, outcome.step, net ? nextStates : undefined)
        if (this.timeline !== undefined && ticked) this.timeline.push(this.state.peekStates()) // TL6: the entry of a step that stands
        this.phase = 'busy' // the commit follows, then the observers wake: what they call waits (row 46)
      }
      if (holdable) this.raw.hold(root, this.openOptions)
      else this.raw.transaction(root, this.openOptions)
    } catch (error) {
      this.collected = null
      this.phase = 'busy'
      if (saved !== undefined) { // the commit refused what the root function had written: the proposal is undone whole, no number taken
        this.state.restore(saved)
        this.seq = seqBefore
        this.proposals--
        if (ticked) this.clock--
        if (this.timeline !== undefined && ticked) this.timeline.unpush()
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
    const stepped = published.status === 'stepped'
    if (stepped) this.standing++ // V7: a step that stands makes the representation run at the end of the chain (an undo takes it back)
    // after the commit and the wake of the model: the records made under the lock, then the step's own outcome (S18); the reactions. An error of an observer, of the journal or of a reaction does not undo the
    // step: it is kept and handed on at the end.
    if (this.deferred.length > 0) collected.push(...this.flushDeferred())
    if (!this.hasAwaited) { // nothing is held, nothing waits: the reactions run in locals (U16)
      this.journalPublished(published, collected)
      return stepped && this.reactionCanRun() ? this.plainPass(published, saved!, collected) : this.plainEnd(collected)
    }
    // the awaited branch: kept in step with `plainPass` / `plainEnd` below (same reactions, same errors, same NAP)
    // a held step is journaled once, when it is released or undone (U5, U8): the journal is something that leaves the instance
    const held = holdable && stepped ? this.raw.held : undefined
    if (held === undefined) this.journalPublished(published, collected)
    // the reactions run; what they call through `actions` is the NAP, composed in the next step (row 47).
    // The argument is built once, and only for a reaction that can still run (S11); `data` is the model, not a copy.
    if (stepped && (held !== undefined || this.reactionCanRun())) {
      const run = this.run
      run.published = published
      run.saved = saved!
      run.held = held
      run.errors = collected
      run.nap = []
      run.index = 0
      run.initial = false
      run.spent = undefined
      run.args = Object.freeze({
        data: this.node, controlStates: this.state.peekStates(), previousControlStates: saved!.states, outcome: published, actions: this.actions,
        representation: this.representation, compose: this.compose,
      })
      return this.endPass(this.runPass())
    }
    return this.plainEnd(collected)
  }

  /** A step with no reaction to run. Kept in step with the end of the awaited branch of `step` (`complete`). */
  private plainEnd(collected: unknown[]): StepReport {
    this.collected = null
    return { fatal: [], secondary: [], soft: collected, nap: NONE as Entry[] }
  }

  /**
   * The reactions of a step of an instance with no awaited reaction (not awaited, row 51); what they call through `actions` is the NAP.
   * Kept in step with the awaited branch of `step` (`runPass`, `complete`): same args, same errors, same NAP.
   */
  private plainPass(published: ProposalOutcome<any>, saved: Saved<ProposalOutcome<any>>, collected: unknown[]): StepReport {
    const nap: Entry[] = []
    const args = Object.freeze({
      data: this.node, controlStates: this.state.peekStates(), previousControlStates: saved.states, outcome: published, actions: this.actions,
      representation: this.representation, compose: this.compose,
    })
    this.nap = nap
    const reactions = this.reactions
    for (let i = 0; i < reactions.length; i++) {
      try { runReaction(reactions[i], args) } catch (e) { collected.push(e) }
    }
    this.nap = null
    this.collected = null
    return { fatal: [], secondary: [], soft: collected, nap }
  }

  /** The record of a step to the journal (no journal: what its acceptors threw is logged). What the journal throws is kept in `errors`. */
  private journalPublished(published: ProposalOutcome<any>, errors: unknown[]): void {
    try {
      if (this.options.journal !== undefined) this.options.journal(published)
      else for (const f of published.failed as ReadonlyArray<{ path: number[]; error: unknown }>) (globalThis as any).console.error(`[RAVIOLI] acceptor error at path [${f.path.join(', ')}]:`, f.error)
    } catch (e) { errors.push(e) }
  }

  // ---- the pass of the reactions of a step, awaited ones included (lot R4) ---------------------------------------------------

  /**
   * Runs the reactions of `this.run` from `run.index`, in the order of their declaration (S10, U2). An awaited reaction that hands back a
   * thenable makes the pass wait (the instance stays busy, nothing is tracked, what is called meanwhile waits in the queue: `this.nap` is
   * null). Answers `undefined` when every reaction has run, `{ error }` when an awaited reaction of a held step failed and the step is to
   * be undone (U6), or the wait.
   */
  protected runPass(): PassEnd | Wait<PassEnd> {
    const run = this.run
    const reactions = this.reactions
    this.nap = run.nap
    while (run.index < reactions.length) {
      const r = reactions[run.index++]
      if (run.initial && !r.runOnInit) continue
      if (!r.awaited) {
        const was = r.spent
        try { runReaction(r, run.args) } catch (e) { run.errors.push(e) }
        if (r.once && r.spent && !was) (run.spent ??= []).push(r)
        continue
      }
      const out = this.awaiting(r, run)
      if (out !== NEXT) {
        this.nap = null
        return out
      }
    }
    this.nap = null
    return undefined
  }

  /** One awaited reaction: `NEXT` when the pass goes on (no thenable, or an error that does not undo the step). */
  private awaiting(r: Reaction, run: Run): PassEnd | Wait<PassEnd> | typeof NEXT {
    const was = r.spent
    try {
      if (!shouldRun(r, run.args)) return NEXT
    } catch (e) { run.errors.push(e); return NEXT } // the `when` of an awaited reaction does not undo the step (U6)
    if (r.once && !was) (run.spent ??= []).push(r)
    let value: unknown
    try {
      value = r.do(run.args)
      if (!isThenable(value)) return NEXT // reading `then` may throw: that is a failure of the reaction too (U6)
    } catch (e) { return this.failed(run, e) }
    return new Wait<PassEnd>(value as PromiseLike<unknown>, failure => {
      const out = failure === undefined ? NEXT : this.failed(run, failure.error)
      return out === NEXT ? this.runPass() : out
    })
  }

  /**
   * The `do` of an awaited reaction threw, or its thenable was rejected. In a held step that can be taken back, the step is undone
   * (the pass is over, U9). When something else wrote the container since the commit, nothing is taken back and the step stands: the
   * error is `STEP_NOT_UNDONE`, whose cause is the reaction's error (U12). Out of a held step (creation) it is an error of the chain (S16).
   * Answers `NEXT` when the pass goes on.
   */
  private failed(run: Run, error: unknown): PassEnd | typeof NEXT {
    const held = run.held
    if (held === undefined) { run.errors.push(error); return NEXT }
    if (!held.undoable) {
      run.errors.push(ravioliError(RavioliCode.stepNotUndone, 'the step could not be undone: the container was written since its commit', error))
      return NEXT
    }
    return { error }
  }

  /** The pass of a step is over, or waits: release the step, or undo it. */
  private endPass(end: PassEnd | Wait<PassEnd>): StepReport | Wait<StepReport> {
    if (end instanceof Wait) { // the observers are not collected while the step waits: what they throw goes where an error outside a step goes
      this.collected = null
      return new Wait(end.on, failure => {
        this.collected = this.run.errors
        return this.endPass(end.next(failure))
      })
    }
    return end === undefined ? this.complete(this.run) : this.undo(this.run, end.error)
  }

  /** Every reaction has run (U5): the step leaves, then it is journaled, once; the next step is presented by the chain. */
  private complete(run: Run): StepReport {
    const errors = run.errors
    if (run.held !== undefined) {
      try { run.held.release() } catch (e) { errors.push(e) } // what a listener throws goes to `onError`, so to `errors`
      // a release that threw HOLD_NOT_AT_REST released nothing: the step is journaled when it leaves
      if (this.raw.held === undefined) this.journalPublished(run.published, errors)
    }
    this.collected = null
    return { fatal: [], secondary: [], soft: errors, nap: run.nap }
  }

  /**
   * The undo of a held step whose awaited reaction failed (U7 to U11), in this order: take what waited (what the reactions called, then
   * the queue); put the step number, the control states and the record `undone` back as plain values; move the clock; give the `once`
   * runs back; `held.undo()` (the model and the atoms wake once); journal the record; record each call that waited; tell the error.
   */
  private undo(run: Run, error: unknown): StepReport | Wait<StepReport> {
    const held = run.held!
    const errors = run.errors
    const published = run.published
    if (!held.undoable) { // U12: nothing is taken back, the step stands and the chain goes on (`failed` checks it too; nothing runs between)
      errors.push(ravioliError(RavioliCode.stepNotUndone, 'the step could not be undone: the container was written since its commit', error))
      return this.endPass(this.runPass())
    }
    const stepAfter = this.state.peekStep()
    const statesAfter = this.state.peekStates()
    const waiting: Entry[] = run.nap.length === 0 ? this.queue.splice(0) : [...run.nap, ...this.queue.splice(0)]
    const undone = Object.freeze({
      proposalId: (published as ExaminedOutcome<any>).proposalId, seq: published.seq, step: run.saved.step, status: 'undone' as const,
      accepted: published.accepted, rejected: published.rejected, failed: published.failed, error, message: messageOf(error),
    }) as ProposalOutcome<any>
    this.state.put(run.saved.step, run.saved.states, undone)
    this.clock++
    if (run.spent !== undefined) for (const r of run.spent) r.spent = false
    const unpushed = this.timeline?.unpush() // before `held.undo()` wakes the observers
    this.collected = errors
    // `undoable` was true and nothing ran since, so the undo takes the step back (its `false` is not reachable). An undo is never cut:
    // what is thrown comes after the state is back; but a HOLD_NOT_AT_REST left the step held, and that is an internal error.
    try { held.undo() } catch (e) { errors.push(e) }
    this.collected = null
    if (this.raw.held !== undefined) { // the undo threw before it took anything back (not at rest): the step stands (U12)
      this.state.put(stepAfter, statesAfter, published)
      if (unpushed !== undefined) this.timeline!.repush(unpushed)
      this.clock--
      if (run.spent !== undefined) for (const r of run.spent) r.spent = true
      this.queue.unshift(...waiting.filter(w => !run.nap.includes(w)))
      errors.push(ravioliError(RavioliCode.stepNotUndone, 'the step could not be undone', error))
      this.collected = errors
      return this.endPass(this.runPass())
    }
    this.standing-- // V7: the step is undone, the representation never showed it
    this.journalPublished(undone, errors)
    const reason: Reason = {
      code: ReasonCode.precedingStepUndone, message: 'the step this call waited behind was undone', meta: { stepId: published.step },
    }
    for (const entry of waiting) {
      const made = this.discardCall(entry.name, reason)
      if (made === PARKED) throw new Error('[RAVIOLI] internal error: a record made after an undo was parked, nobody wakes there')
      for (const e of made) errors.push(e)
      entry.settle?.resolve()
    }
    return { fatal: [], secondary: [], soft: [error, ...errors], nap: NONE as Entry[] }
  }
}

/** An instance whose history is on (TL1): the read-only gate of TL10b, which a plain Engine never runs (TL2, G-off-1). */
class TimedEngine extends Engine {
  // `declare`: no field is defined after `super`, whose initial reactions already run the overrides below
  /** The stamp in place when the proposal in progress was opened, and that of the proposal, built at its first write. */
  private declare stampBefore: Stamp
  private declare stamp: Stamp | undefined
  /** Who proposes what `step` is about to examine, and the list the calls of the reactions were last gathered in. */
  private declare from: 'action' | 'reaction'
  private declare gathered: Entry[] | undefined
  /** The highest proposal number the ids of the `data` of the landing in progress name (TL4). */
  private declare named: number

  protected stepOnce(batch: Entry[], owner: Entry | undefined): StepReport | Wait<StepReport> {
    this.from = batch === this.gathered ? 'reaction' : 'action'
    return super.stepOnce(batch, owner)
  }

  /** TL4: the step is opened with the key `<origin>#<n>`, n the number the proposal is about to take. */
  protected step(proposal: unknown, action?: string): StepReport | Wait<StepReport> {
    this.openOptions!.key = `${this.origin}#${this.proposals + 1}`
    this.stampBefore = this.raw.root.stamp
    this.stamp = undefined
    return super.step(proposal, action)
  }

  /**
   * TL24: after each accepted mutation, the stamp of the proposal is in the state exactly when the model has a net change.
   * Written inside the savepoint of a group, so a refused group takes it back.
   */
  protected examine(mutation: unknown, checked = false): Verdict {
    const verdict = super.examine(mutation, checked)
    if (verdict.kind !== 'accepted') return verdict
    const root: any = this.raw.root
    if (this.stamp !== undefined && root.stamp === this.stamp) root.stamp = this.stampBefore
    if (this.raw.hasNetChange()) {
      root.stamp = this.stamp ??= {
        step: this.state.peekStep() + 1, origin: this.origin, n: this.proposals + 1, from: this.from,
        on: { epoch: this.state.peekEpoch(), step: this.state.peekStep() },
      }
    }
    return verdict
  }

  /** The stamp of a landing on step `step`, made from the position the instance stands on (TL27). */
  private landingStamp(step: number): Stamp {
    return { step, origin: null, n: null, from: 'fork', on: { epoch: this.state.peekEpoch(), step: this.state.peekStep() } }
  }

  /** TL27: `data` is an entry of the model; TL4: the numbers its ids name are read once Crafter has taken it. */
  protected reconcileLanding(data: unknown): void {
    if (data !== this.node) { // the model itself changes nothing, as the root with the history off
      if (!isPlainObject(data)) throw ravioliError(RavioliCode.invalidValue, '`data` is plain data: an entry of the model')
      if (data.$id !== undefined && data.$id !== idOf(this.node)) {
        throw ravioliError(RavioliCode.invalidValue,
          'the $id of `data` is not the id of the model: with the history on, the wire form of the model is `getHydration().state.model`')
      }
    }
    this.raw.reconcile({ model: data, stamp: this.landingStamp(this.landingAt.step) } as any)
    this.named = highestNamed(data, this.origin)
  }

  /** TL4: the landing has committed, the count goes on from what its `data` named, before the reactions propose. */
  protected arrive(errors: unknown[], previous: ReadonlyArray<string>, outcome: ProposalOutcome<any> | undefined, initial: boolean): void {
    if (this.named > this.proposals) this.proposals = this.named
    super.arrive(errors, previous, outcome, initial)
  }

  /** TL11: the judgments in their order (a refusal changes nothing), then the landing on the position. */
  fork(argument?: unknown): void {
    if (this.raw.activity === 'computed') {
      throw ravioliError(RavioliCode.transactionInComputed, '`fork` is not called from the function of a computed value')
    }
    if (this.phase !== 'idle' || this.parked || this.foreign()) {
      throw ravioliError(RavioliCode.instanceBusy, 'the instance is busy: `fork` is not called while a step is built, a chain runs or observers wake')
    }
    if (argument !== undefined) {
      throw ravioliError(RavioliCode.invalidValue, '`fork` takes no step, it forks where the instance stands: `rewindTo(step)` first')
    }
    if (!FORKS_AT_THE_HEAD && !this.past()) return
    this.quiet(() => this.forkHere(this.timeline!))
  }

  /**
   * The landing of a fork (TL11, TL20): Crafter's `fork` on the step the instance stands on, in which the stamp alone is written,
   * the branch ahead leaves the buffer, the epoch moves and the calls in flight go stale. Then the arrival is replayed.
   */
  private forkHere(timeline: Timeline): void {
    const step = this.state.peekStep()
    const states = this.state.peekStates()
    const previous = timeline.statesBefore(step)
    const errors: unknown[] = []
    let saved: Saved<ProposalOutcome<any>> | undefined
    let dropped: ReturnType<Timeline['drop']>
    let kept: { was: unknown } | undefined
    let entered = false
    let cancelled = false
    this.named = 0 // a fork takes no `data`: nothing of a landing that was refused is left
    this.phase = 'locked'
    this.collected = errors
    try {
      this.landingAt.step = step
      this.raw.fork(() => {
        // Crafter queued this function: the fork was refused below (RS3)
        if (cancelled) throw JUMP_CANCELLED
        entered = true
        this.clock++ // RS14
        const stamp = this.landingStamp(step) // TL27: before the position moves
        const root: any = this.raw.root
        root.stamp = stamp
        saved = this.state.land(step, states)
        dropped = timeline.drop(step) // TL6: before the fork batch leaves
        kept = { was: timeline.keepFork(step, stamp) } // TL28
        this.phase = 'busy'
      }, this.landingAt)
    } catch (error) {
      this.collected = null
      this.phase = 'idle'
      if (saved !== undefined) {
        this.state.restore(saved)
        this.clock--
      }
      if (dropped !== undefined) timeline.undrop(dropped)
      if (kept !== undefined) timeline.keepFork(step, kept.was)
      for (const e of [...errors, ...this.flushDeferred()]) this.report(e)
      throw error
    }
    if (!entered) {
      cancelled = true
      this.collected = null
      this.phase = 'idle'
      throw busy()
    }
    this.arrive(errors, previous, FORK_OUTCOME, false)
  }

  /** K1 b, judgment 2: the history of this class is not open. */
  localFork(_step?: unknown, _batch?: unknown): void {
    throw ravioliError(RavioliCode.invalidValue, '`localFork` needs an open history: turn `history.open` on at `create`')
  }

  /** K1 c: one step of the path; a plain read, nothing is tracked. */
  protected stepAt(step: unknown): HistoryStep {
    const timeline = this.timeline!
    if (typeof step !== 'number' || !Number.isSafeInteger(step) || step < 0) {
      throw ravioliError(RavioliCode.invalidValue, `\`history.at\` takes a step number, a non-negative safe integer: ${String(step)}`)
    }
    if (step <= timeline.oldest || step > timeline.tip) {
      const held = timeline.length === 0
        ? `the history holds no step, it stands on its base, step ${timeline.oldest}`
        : `the steps go from ${timeline.oldest + 1} to ${timeline.tip}`
      throw ravioliError(RavioliCode.outOfBuffer, `nothing is kept for step ${step}: ${held}`)
    }
    const { batch, calls } = timeline.entryAt(step)
    // while the step is held its batch has not left: the stamp is the one in place
    const stamp: Stamp = batch === undefined ? this.quiet(() => this.raw.root.stamp) : (batch.patches.find(isStampPatch) as any).value as Stamp
    return Object.freeze({ stamp, calls, batch })
  }

  /** K1 d: the judgments in their order (a refusal changes nothing), then the path forgets what is below `step`. */
  protected trimTo(step: unknown): void {
    const timeline = this.timeline!
    if (this.raw.activity === 'computed') {
      throw ravioliError(RavioliCode.transactionInComputed, '`trim` is not called from the function of a computed value')
    }
    if (this.past()) throw this.readOnlyPast()
    if (this.phase !== 'idle' || this.parked || this.foreign()) {
      throw ravioliError(RavioliCode.instanceBusy, 'the instance is busy: `trim` is not called while a step is built, a chain runs or observers wake')
    }
    if (typeof step !== 'number' || !Number.isSafeInteger(step) || step < 0) {
      throw ravioliError(RavioliCode.invalidValue, `\`trim\` takes a step number, a non-negative safe integer: ${String(step)}`)
    }
    if (step < timeline.oldest || step > timeline.tip) {
      throw ravioliError(RavioliCode.outOfBuffer, `step ${step} is not held: the history goes from step ${timeline.oldest} to step ${timeline.tip}`)
    }
    if (step === timeline.oldest) return
    this.quiet(() => {
      const errors: unknown[] = []
      this.collected = errors
      this.phase = 'locked'
      try {
        // only atoms change: the transaction has no batch and no number
        this.raw.transaction(() => {
          timeline.trim(step)
          this.phase = 'busy' // the commit follows, then the observers wake: what they call waits
        })
        for (const e of this.flushDeferred()) errors.push(e)
        for (const e of errors) this.report(e)
      } finally {
        this.collected = null
        this.phase = 'idle'
      }
      this.takeWaiting()
    })
  }

  /** What an observer called while an act on time woke it takes its turn, on the head. */
  protected takeWaiting(): void {
    const first = this.queue.shift()
    if (first !== undefined) this.drain(first, [first])
  }

  /**
   * K1 b, the cut: from the head, step `step` becomes the head, `oldest <= step <= tip`; the entries above leave the path in
   * the same transaction as the model walks back. More than one transaction where Crafter refuses an id added again. It
   * judges nothing, runs no reaction and does not run the end of the chain: its caller does. Returns the put-back, which
   * brings the branch and the state back; a cut that fails puts itself back. A put-back that fails is told to the errors of
   * the caller, and the instance stays on the step it reached.
   */
  protected cutTo(step: number): () => void {
    const timeline = this.timeline!
    const left = this.state.peekStep()
    const branch: { entries: StepEntry[] } = { entries: [] }
    const walkTo = (target: number): void => {
      while (this.state.peekStep() !== target) this.branchStep(timeline, target, branch)
    }
    const putBack = (): void => {
      try { walkTo(left) } catch (e) { this.collected!.push(e) }
    }
    try { walkTo(step) } catch (error) { putBack(); throw error }
    return putBack
  }

  /**
   * One root transaction towards `target`, one `applyPatches` call per entry crossed, the path moving with the model:
   * downwards the entries leave into `branch`, upwards they come back from it.
   */
  private branchStep(timeline: Timeline, target: number, branch: { entries: StepEntry[] }): void {
    const from = this.state.peekStep()
    const down = target < from
    let saved: Saved<ProposalOutcome<any>> | undefined
    let moved: StepEntry[] | undefined
    let entered = false
    let cancelled = false
    this.phase = 'locked'
    try {
      this.raw.transaction(() => {
        // Crafter queued this function: the step failed below, it must not write anything when the queue is drained
        if (cancelled) throw JUMP_CANCELLED
        entered = true
        let at = from
        while (at !== target) {
          const entry = down ? undefined : branch.entries[at - from]
          const batch = down ? timeline.batchAt(at) : entry!.batch!
          try {
            this.raw.applyPatches(down ? batch.inverse! : batch.patches)
          } catch (error) {
            if (at !== from && (error as any)?.code === 'BAD_PATCH') break
            throw error
          }
          at += down ? -1 : 1
          if (entry !== undefined && entry.fork !== undefined) this.raw.root.stamp = entry.fork // TL28
        }
        if (down) moved = timeline.shorten(at)
        else timeline.extend(moved = branch.entries.slice(0, at - from))
        saved = this.state.walk(at, timeline.statesAt(at))
        this.clock++ // RS14
        this.phase = 'busy' // the commit follows, then the observers wake
      })
    } catch (error) {
      if (saved !== undefined) {
        this.state.restore(saved)
        this.clock--
      }
      if (moved !== undefined) {
        if (down) timeline.unshorten(moved)
        else timeline.unextend(from)
      }
      this.phase = 'busy'
      throw error
    }
    if (!entered) {
      cancelled = true
      throw new Error('[RAVIOLI] internal error: a step of a cut did not run')
    }
    branch.entries = down ? moved!.concat(branch.entries) : branch.entries.slice(moved!.length)
  }

  /** TL10b: at the head of the call, after the check of a computed (S1.1) and before everything else. */
  protected call(reg: Registration, args: unknown[]): Promise<void> {
    this.notInComputed()
    if (this.past()) throw this.readOnlyPast()
    return super.call(reg, args)
  }

  /** TL10b, G15: `compose` is a call: detached, it throws and its function is not run. */
  protected composeCall(given: unknown[]): Promise<void> {
    this.notInComputed()
    if (this.past()) throw this.readOnlyPast()
    return super.composeCall(given)
  }

  /** TL10b: a proposal that reaches its turn while the instance is detached is not presented, and no record is made. */
  protected submit(entry: Entry): void {
    if (this.phase === 'idle' && !this.parked && this.past()) { entry.settle?.reject(this.readOnlyPast()); return }
    // TL3, `from`: what `super.submit` is about to gather in the list of the reactions
    if (this.nap !== null && (this.phase !== 'idle' || this.parked)) this.gathered = this.nap
    super.submit(entry)
  }
}

/** An instance whose history keeps the calls, open or not (K1 a): the third class. */
class KeptEngine extends TimedEngine {
  /**
   * The entries presented in the step in progress: none yet (`undefined`), the only one, which allocates nothing, or the
   * list from the second on. Null when what makes the step has no calls to keep (a composition, a batch written by
   * `localFork`), and out of a step: no entry stays referenced. `declare`: the initial reactions run before the fields of
   * this class would be defined.
   */
  private declare noted: Entry | Entry[] | null | undefined

  protected makeTimeline(size: number, initialStates: ReadonlyArray<string>): Timeline {
    return new KeptTimeline(this.raw, size, initialStates, this as unknown as HistoryActs, () => this.callsOfStep())
  }

  /** An open history has no size (K1 a): the one setting that reads `Infinity`. */
  private get isOpen(): boolean { return this.timeline!.size === Infinity }

  /** K1 c, TL32: one `{ name, args }` for each call presented, frozen; the arguments by reference. */
  private callsOfStep(): ReadonlyArray<StepCall> | undefined {
    const noted = this.noted
    this.noted = null // the entries of the step are not kept past it
    if (noted === null || noted === undefined) return undefined
    // made at their size: a `push` on an empty list reserves 17 places
    if (!Array.isArray(noted)) return Object.freeze([keptCall(noted)])
    const calls = new Array<StepCall>(noted.length)
    for (let i = 0; i < noted.length; i++) calls[i] = keptCall(noted[i])
    return Object.freeze(calls)
  }

  protected stepOnce(batch: Entry[], owner: Entry | undefined): StepReport | Wait<StepReport> {
    this.noted = undefined
    try {
      return super.stepOnce(batch, owner)
    } finally {
      this.noted = null // also when the step is refused, or a `judged` threw before any entry was pushed
    }
  }

  protected judged(entry: Entry): unknown {
    const proposal = super.judged(entry)
    const noted = this.noted
    if (entry.composed === true) this.noted = null
    else if (noted === undefined) this.noted = entry
    else if (noted !== null) {
      if (Array.isArray(noted)) noted.push(entry)
      else this.noted = [noted, entry]
    }
    return proposal
  }

  // ---- what an open history refuses (K1 a): it makes no landing and keeps calls only, so no composition

  private notOnOpen(member: string, instead: string = 'it makes no landing'): Error {
    return ravioliError(RavioliCode.invalidValue, `\`${member}\` is refused on an open history (\`history.open\`): ${instead}`)
  }

  restore(step: any): void {
    if (this.isOpen) throw this.notOnOpen('restore')
    super.restore(step)
  }

  reset(data: unknown): void {
    if (this.isOpen) throw this.notOnOpen('reset')
    super.reset(data)
  }

  fork(argument?: unknown): void {
    if (this.isOpen) throw this.notOnOpen('fork')
    super.fork(argument)
  }

  protected composeCall(given: unknown[]): Promise<void> {
    if (this.isOpen) throw this.notOnOpen('compose', 'only the calls are kept, call an action')
    return super.composeCall(given)
  }

  /** K1 a: an open history has no `fork()`, and `localFork` is refused from the past: the way out is `fastForward()`. */
  protected readOnlyPast(): Error {
    if (!this.isOpen) return super.readOnlyPast()
    return ravioliError(RavioliCode.detachedReadonly,
      `this instance is detached at (epoch ${this.state.peekEpoch()}, step ${this.state.peekStep()}) and read-only: fastForward() goes back to the head`)
  }

  // ---- localFork (K1 b) -------------------------------------------------------------------------------------------------

  /** The judgments in their order (a refusal changes nothing), then the cut and the write. */
  localFork(step?: unknown, batch?: unknown): void {
    if (!this.isOpen) return super.localFork(step, batch)
    const timeline = this.timeline!
    if (this.raw.activity === 'computed') {
      throw ravioliError(RavioliCode.transactionInComputed, '`localFork` is not called from the function of a computed value')
    }
    if (this.past()) throw this.readOnlyPast()
    if (this.phase !== 'idle' || this.parked || this.foreign()) {
      throw ravioliError(RavioliCode.instanceBusy, 'the instance is busy: `localFork` is not called while a step is built, a chain runs or observers wake')
    }
    if (typeof step !== 'number' || !Number.isSafeInteger(step) || step < 0) {
      throw ravioliError(RavioliCode.invalidValue, `\`localFork\` takes a step number, a non-negative safe integer: ${String(step)}`)
    }
    if (batch !== undefined && !isStepBatch(batch)) {
      throw ravioliError(RavioliCode.invalidValue, '`localFork` takes nothing or the batch of a step of an instance whose history is on')
    }
    if (step < timeline.oldest || step > timeline.tip) {
      throw ravioliError(RavioliCode.outOfBuffer, `step ${step} is not held: the history goes from step ${timeline.oldest} to step ${timeline.tip}`)
    }
    if (batch !== undefined && !this.quiet(() => this.follows(batch as Batch, step))) {
      throw ravioliError(RavioliCode.batchGap, `the batch does not follow step ${step}`)
    }
    if (batch === undefined && step === timeline.tip) return
    this.quiet(() => this.forkLocally(step, batch as Batch | undefined))
  }

  /** TL34, for a step given: the epoch, the stamp of the batch and the stamp the path holds at that step. */
  private follows(batch: Batch, step: number): boolean {
    const timeline = this.timeline!
    const epoch = this.state.peekEpoch()
    const next: any = stampPatches(batch.patches)[0].value
    if ((batch.epoch ?? 0) !== epoch || next.step !== step + 1 || next.on?.epoch !== epoch || next.on.step !== step) return false
    const held = step === timeline.tip ? this.raw.root.stamp : stampPatches(timeline.batchAt(step + 1).inverse!)[0].value
    return sameStamp(stampPatches(batch.inverse!)[0].value, held)
  }

  /**
   * The cut, then the write, then what a chain ends with. A write that fails gives the branch back, and its error is thrown.
   * The instance is busy from the first transaction to the end.
   */
  private forkLocally(step: number, batch: Batch | undefined): void {
    const timeline = this.timeline!
    const errors: unknown[] = []
    const left = this.state.peekStep()
    let failure: { error: unknown } | undefined
    let putBack: (() => void) | undefined // set once the cut stands
    let written: Stamp | undefined
    let previous: ReadonlyArray<string> = NO_RECORDS
    this.collected = errors
    this.phase = 'busy'
    try {
      if (step < timeline.tip) putBack = this.cutTo(step)
      if (batch !== undefined) {
        previous = this.state.peekStates()
        written = this.write(batch)
      }
    } catch (error) {
      failure = { error }
      if (putBack !== undefined) putBack()
    }
    if (written !== undefined) {
      // the count stays above what the stamp written names for this origin; it moves only once the write has committed
      if (written.origin === this.origin && written.n !== null && written.n > this.proposals) this.proposals = written.n
      if (written.origin !== this.origin) { // TL34: the arrival; it ends the chain and takes what waited
        this.arrive(errors, previous, undefined, false)
        return
      }
    }
    this.collected = null
    for (const e of this.flushDeferred()) errors.push(e)
    let told = errors
    try {
      // as a navigation (TL10): a cut that fails and is put back does not end a chain; a cut that stood does, given back or not
      if (written !== undefined || putBack !== undefined || this.state.peekStep() !== left) {
        this.standing = 1
        told = this.present(errors)
      }
      for (const e of told) this.report(e) // S16
    } finally {
      this.phase = 'idle'
    }
    this.takeWaiting()
    if (failure !== undefined) throw failure.error
  }

  /**
   * The write (K1 b): one root transaction opened with no key, the patches of the batch by one `applyPatches`, the control
   * states computed from what is written, the exclusions judged. No proposal is examined. Returns the stamp written.
   */
  private write(batch: Batch): Stamp {
    const timeline = this.timeline!
    const step = this.state.peekStep()
    let saved: Saved<ProposalOutcome<any>> | undefined
    let stamp: Stamp | undefined
    let pushed = false
    let entered = false
    let cancelled = false
    this.noted = null
    this.phase = 'locked'
    try {
      this.raw.transaction(() => {
        if (cancelled) throw JUMP_CANCELLED
        entered = true
        this.raw.applyPatches(batch.patches)
        const states = this.evaluate([], this.state.peekStates())
        const broken = findViolation(states, this.def.exclusions)
        if (broken !== undefined) throw violation(broken, `at step ${step + 1}, written by localFork`)
        stamp = this.raw.root.stamp as Stamp
        this.clock++ // the calls in flight go stale
        saved = this.state.walk(step + 1, states)
        timeline.push(states)
        pushed = true
        this.phase = 'busy' // the commit follows, then the observers wake: what they call waits
      })
    } catch (error) {
      if (saved !== undefined) {
        this.state.restore(saved)
        this.clock--
      }
      if (pushed) timeline.unpush()
      this.phase = 'busy'
      throw error
    }
    if (!entered) {
      cancelled = true
      throw new Error('[RAVIOLI] internal error: the write of a localFork did not run')
    }
    return stamp!
  }
}

/**
 * What a history keeps of a call. `args` is Ravioli's own list (the rest parameter of the bound action, spread to the
 * function, never handed over): it is frozen in place, not copied.
 */
const keptCall = (entry: Entry): StepCall => Object.freeze({ name: entry.name, args: Object.freeze(entry.args) })

const isStampPatch = (p: any): boolean => p !== null && typeof p === 'object' && p.path === '/stamp'

/** The patches of the stamp among those of a batch. */
const stampPatches = (patches: ReadonlyArray<any>): any[] => patches.filter(isStampPatch)

/** TL11, judgment 4: the form of the batch of a step of an instance whose history is on; a landing is not one. */
function isStepBatch(batch: unknown): boolean {
  if (!isPlainObject(batch) || batch.forkFrom !== undefined || !Array.isArray(batch.patches) || !Array.isArray(batch.inverse)) return false
  const next = stampPatches(batch.patches)
  if (next.length !== 1 || next[0].op !== 'replace' || stampPatches(batch.inverse).length !== 1) return false
  const value = next[0].value
  return isPlainObject(value) && (value.from === 'action' || value.from === 'reaction')
}

/** Two stamps equal on the fields of a stamp that this version knows, and on no other (TL37). */
function sameStamp(a: any, b: any): boolean {
  if (a === null || typeof a !== 'object') return false
  if (a.step !== b.step || a.origin !== b.origin || a.n !== b.n || a.from !== b.from) return false
  if (!a.on || !b.on) return a.on === b.on
  return a.on.epoch === b.on.epoch && a.on.step === b.on.step
}
