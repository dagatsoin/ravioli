/**
 * Time travel, lot 1 (spec/TIME-TRAVEL.md, TL6 one path, TL7, TL8): the buffer of the steps of one instance. It exists only when
 * `history` is on. It keeps no state of the past: one entry per step that stands (its batch, by reference, and the control states
 * after it), and under the oldest entry the base (the step number and the control states of the state that entry applies on).
 * Its reads are plain values, each with one atom of the model's container, reported when the value moves: the writes that report
 * (`push`, `cut`, `moved`) are made inside a root transaction of that container, which takes the reports back when it is undone;
 * the plain values are then given back by `unpush` or `uncut`.
 */
import { Container, ReadonlyBatch } from '@warfog/crafter'
import { isPlainObject, Stamp } from './stamp'

/** One call that made a step (K1 c): the arguments are the values of the caller, by reference. */
export interface StepCall {
  readonly name: string
  readonly args: ReadonlyArray<unknown>
}

/** What `history.at(step)` gives (K1 c). */
export interface HistoryStep {
  readonly stamp: Stamp
  /** `undefined` when the history does not keep the calls, or the step was written by `localFork` or made by a composition */
  readonly calls: ReadonlyArray<StepCall> | undefined
  /**
   * `undefined` while the step is held. Read-only by the types alone; a write inside a patch value is not refused by them.
   * Writing into a received batch past the types (a cast, plain JavaScript) corrupts the history, with no error.
   */
  readonly batch: ReadonlyBatch | undefined
}

/** The object form of the option `history` (K1 a). */
export interface HistoryOptions {
  /** the most steps the path holds, 256 by default; not with `open` */
  size?: number
  /** keep, with each step, the calls that made it */
  calls?: boolean
  /** an open history: the calls are kept, no step leaves because of a size, `localFork` is allowed */
  open?: boolean
}

/** What the engine does for the members of `history` that judge the instance. */
export interface HistoryActs {
  stepAt(step: unknown): HistoryStep
  trimTo(step: unknown): void
}

/** What `instance.history` is (TL8): one object for the life of the instance; every read but `lastStepBatch` is observable. */
export interface History {
  /** the setting: the most steps the path holds */
  readonly size: number
  /** the number of steps the path holds */
  readonly length: number
  /** the lowest step a rewind can reach (the base) */
  readonly oldest: number
  /** the step of the head, `oldest + length` */
  readonly tip: number
  /** the `id` of the last batch the timeline made (a step, a `restore`, a `reset`, a `fork`), never a navigation's; a plain read */
  readonly lastStepBatch: number | undefined
  /** K1 c: one step of the path, `oldest < step <= tip`; a plain read, allowed while detached */
  at(step: number): HistoryStep
  /** K1 d: the path forgets what is below `step`; refused while detached or busy */
  trim(step: number): void
}

export interface Entry {
  readonly states: ReadonlyArray<string>
  /** attached when the batch of the step leaves: at its commit, or at the release of a held step; released once the entry is dead */
  batch: ReadonlyBatch | undefined
  /** TL28: the stamp of the last `fork()` made on this step, written by a walk that crosses the entry upward */
  fork: unknown
  /** K1 c: set by a history that keeps the calls only */
  calls?: ReadonlyArray<StepCall>
}

/** What `cut` replaced, to give back. */
export interface Cut { entries: Entry[]; start: number; base: number; baseStates: ReadonlyArray<string> }

interface Atom { reportObserved(): void; reportChanged(): void }

const NO_STATES: ReadonlyArray<string> = Object.freeze([])

export class Timeline {
  readonly view: History
  /** True while Ravioli writes a navigation step: its batch is not one of the timeline. */
  navigating = false
  /**
   * The path is `entries` from `start` on; what is before `start` left it, and is kept until a later `push` compacts. The batch of a
   * dead entry is released as soon as the step that pushed it out can not be taken back (`received`).
   */
  protected entries: Entry[] = []
  protected start = 0
  /** The step number of the base. */
  private base = 0
  private baseStates: ReadonlyArray<string>
  /** The control states of the base before the last `push` moved it; undefined when that push pushed nothing out. */
  protected under: ReadonlyArray<string> | undefined
  /** TL6: the control states of the step before the base; what a `fork` made at the base gives its reactions. */
  private beforeStates: ReadonlyArray<string> = NO_STATES
  /** `beforeStates` before the last `push` that moved the base, or before the last `cut`, to give back. */
  private underBefore: ReadonlyArray<string> = NO_STATES
  /** `under` before the last `drop`, to give back. */
  private underDropped: ReadonlyArray<string> | undefined
  private lastStepBatch: number | undefined
  protected readonly lengthAtom: Atom
  protected readonly oldestAtom: Atom
  protected readonly tipAtom: Atom
  private readonly detachedAtom: Atom

  /**
   * Made at `create`, before anybody can subscribe: the listener is the first of the container (TL6, TL8). `acts` is what
   * the engine does for `at` and `trim`: every instance gives it.
   */
  constructor(container: Container<any>, readonly size: number, initialStates: ReadonlyArray<string>, acts: HistoryActs) {
    this.baseStates = initialStates
    this.lengthAtom = container.createAtom('ravioli.history.length')
    this.oldestAtom = container.createAtom('ravioli.history.oldest')
    this.tipAtom = container.createAtom('ravioli.history.tip')
    this.detachedAtom = container.createAtom('ravioli.detached')
    const self = this
    this.view = Object.freeze({
      size,
      get length() { self.lengthAtom.reportObserved(); return self.length },
      get oldest() { self.oldestAtom.reportObserved(); return self.base },
      get tip() { self.tipAtom.reportObserved(); return self.tip },
      get lastStepBatch() { return self.lastStepBatch },
      at: (step: number) => acts.stepAt(step),
      trim: (step: number) => acts.trimTo(step),
    })
    container.subscribe(batch => this.received(batch))
  }

  /** Plain reads, not tracked. */
  get length(): number { return this.entries.length - this.start }
  get oldest(): number { return this.base }
  get tip(): number { return this.base + this.length }

  /** The tracked read of `instance.detached`, for an instance that stands on `step`. */
  detachedAt(step: number): boolean {
    this.detachedAtom.reportObserved()
    return step !== this.tip
  }

  /** The control states recorded for a step of the path. */
  statesAt(step: number): ReadonlyArray<string> {
    return step === this.base ? this.baseStates : this.entries[this.start + step - this.base - 1].states
  }

  /** The control states recorded for the step before a step of the path (TL11). */
  statesBefore(step: number): ReadonlyArray<string> {
    return step === this.base ? this.beforeStates : this.statesAt(step - 1)
  }

  /** The batch of the step `step` of the path, `oldest < step <= tip`: it leads from `step - 1` to `step`, and its inverse back. */
  batchAt(step: number): ReadonlyBatch {
    const batch = this.entries[this.start + step - this.base - 1]?.batch
    if (batch === undefined) throw new Error(`[RAVIOLI] internal error: the step ${step} of the history has no batch`)
    return batch
  }

  /** The entry of the step `step` of the path, `oldest < step <= tip`. */
  entryAt(step: number): Entry { return this.entries[this.start + step - this.base - 1] }

  /**
   * K1 d: the entries at or below `step` leave the path, `oldest < step <= tip`, and `step` is the base. Made inside a root
   * transaction of the container that writes no node.
   */
  trim(step: number): void {
    const states = this.statesAt(step)
    const before = this.statesBefore(step)
    const length = this.length
    this.entries.splice(0, this.start + step - this.base)
    this.start = 0
    this.base = step
    this.baseStates = states
    this.beforeStates = before
    this.under = undefined
    this.oldestAtom.reportChanged()
    if (this.length !== length) this.lengthAtom.reportChanged()
  }

  /**
   * K1 b, the cut: the entries above `step` leave the path, the instance standing on `step` in the same transaction, so
   * `detached` does not move. Returns what left, lowest first.
   */
  shorten(step: number): Entry[] {
    const left = this.entries.splice(this.start + step - this.base)
    this.under = undefined
    this.lengthAtom.reportChanged()
    this.tipAtom.reportChanged()
    return left
  }

  /** K1 b, the put-back: `entries`, lowest first, come back at the end of the path. */
  extend(entries: ReadonlyArray<Entry>): void {
    for (const entry of entries) this.entries.push(entry)
    this.lengthAtom.reportChanged()
    this.tipAtom.reportChanged()
  }

  /**
   * A `shorten` whose transaction did not commit is given back. Nothing is reported: the undo of the container has undone
   * the reports, and a report made out of a step is refused (`WRITE_OUTSIDE_STEP`).
   */
  unshorten(left: ReadonlyArray<Entry>): void {
    for (const entry of left) this.entries.push(entry)
  }

  /** An `extend` whose transaction did not commit is given back: `step` is the tip again. Nothing is reported. */
  unextend(step: number): void {
    this.entries.length = this.start + step - this.base
  }

  /** The stamp of a fork that the entry of `step` keeps, `oldest < step <= tip` (TL28). */
  forkAt(step: number): unknown { return this.entries[this.start + step - this.base - 1]?.fork }

  /** Gives the entry of `step` the stamp of a fork; returns what it held. The base has no entry: nothing is kept there. */
  keepFork(step: number, stamp: unknown): unknown {
    if (step <= this.base) return undefined
    const entry = this.entries[this.start + step - this.base - 1]
    const was = entry.fork
    entry.fork = stamp
    return was
  }

  /** A step that stands: one entry more, the oldest one leaving when the path is full. */
  push(states: ReadonlyArray<string>): void {
    if (this.start >= this.size) {
      this.entries.splice(0, this.start)
      this.start = 0
    }
    this.add({ states, batch: undefined, fork: undefined })
    this.tipAtom.reportChanged()
    if (this.under === undefined) this.lengthAtom.reportChanged()
    else this.oldestAtom.reportChanged()
  }

  protected add(entry: Entry): void {
    this.entries.push(entry)
    if (this.length <= this.size) {
      this.under = undefined
      return
    }
    this.under = this.baseStates
    this.underBefore = this.beforeStates
    this.beforeStates = this.baseStates
    this.baseStates = this.entries[this.start].states
    this.base++
    this.start++
  }

  /** The last `push` is taken back, the entry it pushed out included: a step refused at its commit, or undone. */
  unpush(): Entry {
    const entry = this.entries.pop()!
    if (this.under !== undefined) {
      this.start--
      this.base--
      this.baseStates = this.under
      this.beforeStates = this.underBefore
      this.under = undefined
    }
    return entry
  }

  /** The undo that `unpush` prepared did not happen: the entry is back, nothing is reported. */
  repush(entry: Entry): void { this.add(entry) }

  /** A landing of `restore` or `reset`: the path is emptied, its base is the landing (TL6). */
  cut(step: number, states: ReadonlyArray<string>, before: ReadonlyArray<string>): Cut {
    const saved: Cut = { entries: this.entries, start: this.start, base: this.base, baseStates: this.baseStates }
    const length = this.length
    const tip = this.tip
    this.entries = []
    this.start = 0
    this.base = step
    this.baseStates = states
    this.under = undefined
    this.underBefore = this.beforeStates
    this.beforeStates = before
    if (length !== 0) this.lengthAtom.reportChanged()
    if (step !== saved.base) this.oldestAtom.reportChanged()
    if (step !== tip) this.tipAtom.reportChanged()
    return saved
  }

  uncut(saved: Cut): void {
    this.entries = saved.entries
    this.start = saved.start
    this.base = saved.base
    this.baseStates = saved.baseStates
    this.beforeStates = this.underBefore
  }

  /**
   * A landing of `fork` on `step` (TL6): the branch ahead leaves, the path below is kept. Returns what left, to give back;
   * nothing is made at the tip. The cost is that of what leaves, not of the path below (M-fork-2).
   */
  drop(step: number): Entry[] | undefined {
    if (step === this.tip) return undefined
    const dropped = this.entries.splice(this.start + step - this.base)
    this.underDropped = this.under
    this.under = undefined
    this.lengthAtom.reportChanged()
    this.tipAtom.reportChanged()
    this.detachedAtom.reportChanged()
    return dropped
  }

  undrop(dropped: Entry[]): void {
    for (const entry of dropped) this.entries.push(entry)
    this.under = this.underDropped
  }

  /** A navigation step moved the instance from `from` to `to`. */
  moved(from: number, to: number): void {
    const tip = this.tip
    if ((from !== tip) !== (to !== tip)) this.detachedAtom.reportChanged()
  }

  private received(batch: ReadonlyBatch): void {
    if (this.navigating) return
    this.lastStepBatch = batch.id
    if (this.length === 0) return // the landing of a jump: the path was cut before its batch left
    const last = this.entries[this.entries.length - 1]
    if (last.batch !== undefined) return
    last.batch = batch
    // this step can not be taken back any more: the entry it pushed out is dead until `push` compacts, its batch goes now
    if (this.start > 0) this.entries[this.start - 1].batch = undefined
  }
}

/** K1 c: the buffer of a history that keeps the calls; `callsOfStep` is asked once for each step that is pushed. */
export class KeptTimeline extends Timeline {
  constructor(
    container: Container<any>, size: number, initialStates: ReadonlyArray<string>, acts: HistoryActs,
    private readonly callsOfStep: () => ReadonlyArray<StepCall> | undefined,
  ) {
    super(container, size, initialStates, acts)
  }

  /**
   * `Timeline.push` with `calls` in the literal of the entry: set afterwards, the field has no room in the object and costs
   * a property array at each step. Keep the two alike.
   */
  push(states: ReadonlyArray<string>): void {
    if (this.start >= this.size) {
      this.entries.splice(0, this.start)
      this.start = 0
    }
    this.add({ states, batch: undefined, fork: undefined, calls: this.callsOfStep() })
    this.tipAtom.reportChanged()
    if (this.under === undefined) this.lengthAtom.reportChanged()
    else this.oldestAtom.reportChanged()
  }
}

/** What the option `history` asks for: `size` 0 when off, `Infinity` for an open history. */
export interface HistorySettings { readonly size: number; readonly calls: boolean }

const positive = (value: unknown): boolean => typeof value === 'number' && Number.isSafeInteger(value) && value > 0

const OFF: HistorySettings = Object.freeze({ size: 0, calls: false })
const ON: HistorySettings = Object.freeze({ size: 256, calls: false })

/** TL1, K1 a: the settings the option asks for; for a value that is refused, the message of the refusal. */
export function historySettings(setting: unknown): HistorySettings | string {
  if (setting === undefined || setting === false || setting === 0) return OFF
  if (setting === true) return ON
  if (positive(setting)) return { size: setting as number, calls: false }
  if (!isPlainObject(setting)) return '`history` is a boolean, a positive safe integer or { size?, calls?, open? }'
  for (const key of Object.keys(setting)) {
    if (key !== 'size' && key !== 'calls' && key !== 'open') return `\`history\` has no key \`${key}\``
  }
  const { size, calls, open } = setting
  if (size !== undefined && !positive(size)) return '`history.size` is a positive safe integer'
  if (calls !== undefined && calls !== true && calls !== false) return '`history.calls` is a boolean'
  if (open !== undefined && open !== true && open !== false) return '`history.open` is a boolean'
  if (open === true) {
    if (size !== undefined) return '`history.size` is not given with `open`: an open history has no size'
    if (calls === false) return '`history.calls` is not `false` with `open`: an open history keeps the calls'
    return { size: Infinity, calls: true }
  }
  return { size: (size as number | undefined) ?? 256, calls: calls === true }
}
