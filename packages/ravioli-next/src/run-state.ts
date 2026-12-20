/**
 * What an instance shows besides its model: the step number, the control states, the last outcome (spec N27: the
 * "representation" of the contract of the representation, not written yet). PROVISIONAL (lot R2b, until atoms exist: C66b).
 *
 * The three values are plain fields. The engine writes them as the last act of the root transaction of a proposal (`set`) and
 * gives them back if that transaction throws (`restore`): a subscriber or an observer woken by the commit of the model reads
 * the values of its own step, never a mixed pair. The second Crafter container (`createObservableContainer`) is kept as a wake
 * carrier only: after the commit, `wake` bumps its counters for the values that moved, so that an observer that read them is
 * woken. The counters are what an observer tracks; the values are the plain fields.
 *
 * `instance.container` is the model's container with one change: its `autorun` also tracks this carrier, so that one observer
 * can read the model and `stepId`/`controlStates`/`lastProposal` together. It runs a second time when the carrier wakes
 * (known red `[C66b]`, gone with the atoms of R2c).
 */
import { Container, createObservableContainer, ObservableContainer } from '@warfog/crafter'

interface Cell { step: number; states: number; outcome: number }

/** What `set` replaced, to give back. */
export interface Saved<Outcome> {
  step: number
  states: ReadonlyArray<string>
  last: Outcome | undefined
}

export class RunState<Outcome> {
  private readonly obs: ObservableContainer
  private readonly cell: Cell
  private stepValue = 0
  private states: ReadonlyArray<string> = []
  private last: Outcome | undefined

  constructor(onError: (e: unknown) => void) {
    this.obs = createObservableContainer({ onError })
    this.cell = this.obs.observable({ step: 0, states: 0, outcome: 0 })
  }

  /** The step number, a tracked read. */
  get step(): number { void this.cell.step; return this.stepValue }
  /** The control states, a tracked read; a copy. */
  get controlStates(): string[] { void this.cell.states; return this.states.slice() }
  /** The last outcome, a tracked read. */
  get lastProposal(): Outcome | undefined { void this.cell.outcome; return this.last }
  /** The control states, not tracked (the engine's own read). */
  peekStates(): ReadonlyArray<string> { return this.states }

  /** Runs `fn` with no read of the carrier tracked (the model container's own `untracked` does not reach it). */
  untracked<R>(fn: () => R): R { return this.obs.untracked(fn) }

  /** Control states at creation: nothing observes yet. */
  setInitialStates(states: ReadonlyArray<string>): void { this.states = states }

  /** Writes the three values (the control states only when given); returns what to give back. */
  set(outcome: Outcome, step: number, states: ReadonlyArray<string> | undefined): Saved<Outcome> {
    const saved: Saved<Outcome> = { step: this.stepValue, states: this.states, last: this.last }
    this.stepValue = step
    this.last = outcome
    if (states !== undefined) this.states = states
    return saved
  }

  restore(saved: Saved<Outcome>): void {
    this.stepValue = saved.step
    this.states = saved.states
    this.last = saved.last
  }

  /** After the commit: wakes what read the carrier, once, for the values that moved since `saved`. */
  wake(saved: Saved<Outcome>): void {
    this.obs.transaction(() => {
      this.cell.outcome++
      if (this.stepValue !== this.cell.step) this.cell.step = this.stepValue
      if (!sameList(this.states, saved.states)) this.cell.states++
    })
  }

  /** The container the instance shows: the model's, whose `autorun` tracks this carrier too. */
  facade<C extends Container<any>>(model: C): C {
    const state = this.obs
    const facade = Object.create(model) as C
    facade.autorun = (fn: () => void): (() => void) => {
      let disposed = false
      const rerun = (): void => {
        if (disposed) return
        modelTracker.track(() => stateTracker.track(fn))
      }
      const modelTracker = model.tracker(rerun)
      const stateTracker = state.tracker(rerun)
      rerun()
      return () => {
        disposed = true
        modelTracker.dispose()
        stateTracker.dispose()
      }
    }
    return facade
  }
}

const sameList = (a: ReadonlyArray<string>, b: ReadonlyArray<string>): boolean =>
  a.length === b.length && a.every((x, i) => x === b[i])
