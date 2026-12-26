/**
 * What an instance shows besides its model: the step number, the control states, the last outcome (spec N27: the
 * "representation" of the contract of the representation, not written yet).
 *
 * The three values are plain fields kept outside the model, each with one atom of the model's container (`createAtom`). The
 * engine writes them (`set`) as the last act of the root transaction of a proposal and reports the atoms of the values that
 * moved; Crafter wakes the observers of the atoms in the wake phase of that same commit, with the readers of the model: one run
 * per phase, in the order of creation, and a computed that read them is out of date. If the transaction is undone, the atoms
 * are undone with it (AT5) and `restore` gives the plain fields back.
 */
import { Container } from '@warfog/crafter'

/** What `set` replaced, to give back. */
export interface Saved<Outcome> {
  step: number
  states: ReadonlyArray<string>
  last: Outcome | undefined
  /** the epoch (RS5), given back with the rest when a landing is refused */
  epoch: number
}

interface Atom { reportObserved(): void; reportChanged(): void }

export class RunState<Outcome> {
  private readonly stepAtom: Atom
  private readonly statesAtom: Atom
  private readonly outcomeAtom: Atom
  private readonly epochAtom: Atom
  private epochValue = 0
  private stepValue = 0
  private states: ReadonlyArray<string> = []
  private last: Outcome | undefined

  constructor(container: Container<any>) {
    this.stepAtom = container.createAtom('ravioli.stepId')
    this.statesAtom = container.createAtom('ravioli.controlStates')
    this.outcomeAtom = container.createAtom('ravioli.lastProposal')
    this.epochAtom = container.createAtom('ravioli.epoch')
  }

  /** The epoch (RS5), a tracked read: it moves at a jump that landed, at no step. */
  get epoch(): number { this.epochAtom.reportObserved(); return this.epochValue }

  /** The step number, a tracked read. */
  get step(): number { this.stepAtom.reportObserved(); return this.stepValue }
  /** The control states, a tracked read; the frozen list the instance holds (RS4). */
  get controlStates(): string[] { this.statesAtom.reportObserved(); return this.states as string[] }
  /** The last outcome, a tracked read. */
  get lastProposal(): Outcome | undefined { this.outcomeAtom.reportObserved(); return this.last }
  /** The step number, not tracked (the engine's own read, made where nothing tracks). */
  peekStep(): number { return this.stepValue }
  /** The control states, not tracked (the engine's own read). */
  peekStates(): ReadonlyArray<string> { return this.states }

  /** The epoch, not tracked. */
  peekEpoch(): number { return this.epochValue }

  /**
   * A navigation step (TL10): the step number and the control states of the position, and nothing else. Must be called inside a
   * transaction of the container; returns what to give back.
   */
  walk(step: number, states: ReadonlyArray<string>): Saved<Outcome> {
    const saved: Saved<Outcome> = { step: this.stepValue, states: this.states, last: this.last, epoch: this.epochValue }
    this.stepValue = step
    this.states = states
    if (this.stepValue !== saved.step) this.stepAtom.reportChanged()
    if (!sameList(this.states, saved.states)) this.statesAtom.reportChanged()
    return saved
  }

  /** Control states at creation: nothing observes yet. */
  setInitialStates(states: ReadonlyArray<string>): void { this.states = states }

  /**
   * Writes the three values (the control states only when given) and reports the atoms of those that moved. Must be called
   * inside a transaction of the container; returns what to give back.
   */
  set(outcome: Outcome, step: number, states: ReadonlyArray<string> | undefined): Saved<Outcome> {
    const saved: Saved<Outcome> = { step: this.stepValue, states: this.states, last: this.last, epoch: this.epochValue }
    this.stepValue = step
    this.last = outcome
    if (states !== undefined) this.states = states
    this.outcomeAtom.reportChanged()
    if (this.stepValue !== saved.step) this.stepAtom.reportChanged()
    if (!sameList(this.states, saved.states)) this.statesAtom.reportChanged()
    return saved
  }

  /**
   * The landing of a jump (RS4, RS5): the step number `step`, the given control states, no last outcome, one more epoch. Must be
   * called inside a transaction of the container; returns what to give back.
   */
  land(step: number, states: ReadonlyArray<string>): Saved<Outcome> {
    const saved: Saved<Outcome> = { step: this.stepValue, states: this.states, last: this.last, epoch: this.epochValue }
    this.stepValue = step
    this.states = states
    this.last = undefined
    this.epochValue = saved.epoch + 1
    this.epochAtom.reportChanged()
    if (saved.last !== undefined) this.outcomeAtom.reportChanged()
    if (this.stepValue !== saved.step) this.stepAtom.reportChanged()
    if (!sameList(this.states, saved.states)) this.statesAtom.reportChanged()
    return saved
  }

  restore(saved: Saved<Outcome>): void {
    this.stepValue = saved.step
    this.states = saved.states
    this.last = saved.last
    this.epochValue = saved.epoch
  }

  /**
   * The three plain values given back to a step that is undone, with `last` the record of the undo (U7, U8). No atom is reported:
   * the undo of the container reports the ones the held step reported, and the observers wake once, with the model's.
   */
  put(step: number, states: ReadonlyArray<string>, last: Outcome | undefined): void {
    this.stepValue = step
    this.states = states
    this.last = last
  }
}

const sameList = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i])
