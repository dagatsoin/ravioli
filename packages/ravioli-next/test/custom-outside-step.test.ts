/**
 * Defect reproduction: a `custom` object held in the model, modified OUTSIDE an action (a method of the object that signals),
 * changes the state of the instance while `stepId` stays and no journal line is written (spec S12b, U12 "not covered").
 * Crafter opens its own root step and emits a batch (the batch id moves).
 * Expected (Daniel's rule): the instance never shows a changed state at the same `stepId` with no journal line. RED today.
 */
import { custom, model, num, str } from '@warfog/crafter'
import { createContainer } from './queue-rig'

interface GState { n: number }

class Gauge {
  n = 0
  listeners = new Set<(s: GState) => void>()
  hydrate(s: GState): void { this.n = s.n }
  subscribe(listener: (s: GState) => void): () => void {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  /** the mutating method application code calls: it signals the change */
  set(n: number): void {
    this.n = n
    for (const l of [...this.listeners]) l({ n })
  }
}

const Panel = model('Panel', { title: str, hits: num, gauge: custom('Gauge', Gauge) })
const input = (): any => ({ title: 't0', hits: 0, gauge: { $custom: 'Gauge', state: { n: 1 } } })

interface Run { f: any; journal: any[]; batches: any[]; gauge: Gauge }

function start(extra: (factory: any) => any = x => x): Run {
  const journal: any[] = []
  const factory = extra(
    createContainer(Panel)
      .addAcceptor('hit', { mutator: (m: any) => { m.hits++ } })
      .addActions({ hit: () => [{ type: 'hit' }] }),
  )
  const f = factory.create(input(), { journal: (o: any) => { journal.push(o) } })
  const batches: any[] = []
  f.container.subscribe((b: any) => batches.push(b))
  return { f, journal, batches, gauge: f.model.gauge }
}

const snap = (f: any): any => JSON.parse(JSON.stringify(f.container.getSnapshot()))
const probe = (f: any, journal: any[], batches: any[]): any => ({
  snapshot: snap(f), stepId: f.stepId, batchId: f.container.batchId, journalLines: journal.length, batches: batches.length,
})

function verdict(before: any, after: any): string {
  return `BEFORE ${JSON.stringify(before)}\nAFTER  ${JSON.stringify(after)}`
}

/** the rule: a changed state at the same stepId with no new journal line must not happen */
function expectNoSilentChange(before: any, after: any): void {
  const stateChanged = JSON.stringify(before.snapshot) !== JSON.stringify(after.snapshot)
  const silent = stateChanged && after.stepId === before.stepId && after.journalLines === before.journalLines
  expect({ silent, trace: verdict(before, after) }).toEqual({ silent: false, trace: verdict(before, after) })
}

describe('a custom object modified outside any action', () => {
  it('application code calls the mutating method: no changed state at the same stepId with no journal line', async () => {
    const { f, journal, batches, gauge } = start()
    await f.actions.hit()
    const before = probe(f, journal, batches)
    gauge.set(42)
    const after = probe(f, journal, batches)
    expectNoSilentChange(before, after)
  })

  it('from inside a step reaction', async () => {
    let gaugeSeen: Gauge | undefined
    const { f, journal, batches, gauge } = start(x => x.addStepReaction({
      runOnInit: false,
      do: () => { if (gaugeSeen !== undefined) gaugeSeen.set(77) },
    }))
    await f.actions.hit()
    const before = probe(f, journal, batches)
    gaugeSeen = gauge
    await f.actions.hit() // the reaction runs after this step and calls gauge.set(77)
    const after = probe(f, journal, batches)
    const trace = `${verdict(before, after)}\n(one more hit expected: hits+1, step+1, 1 more journal line; the gauge change comes on top)`
    expect(after.snapshot.gauge?.state?.n ?? after.snapshot.gauge).toEqual(77) // the reaction's write did land in the state
    // the step made by the second hit is journaled and moves stepId; the gauge write must not be an extra silent change:
    expect({ trace, stepId: after.stepId, journalLines: after.journalLines }).toEqual({ trace, stepId: before.stepId + 1, journalLines: before.journalLines + 1 })
    // and every batch of the container must belong to a step the instance knows
    expect({ trace, batchesAdded: after.batches - before.batches }).toEqual({ trace, batchesAdded: 1 })
  })

  it('from an autorun of the container', async () => {
    const { f, journal, batches, gauge } = start()
    await f.actions.hit()
    let armed = false
    f.container.autorun(() => {
      const hits = f.model.hits
      if (armed && hits > 0) gauge.set(100 + hits)
    })
    const before = probe(f, journal, batches)
    armed = true
    await f.actions.hit()
    const after = probe(f, journal, batches)
    const trace = verdict(before, after)
    expect({ trace, stepId: after.stepId, journalLines: after.journalLines, batchesAdded: after.batches - before.batches })
      .toEqual({ trace, stepId: before.stepId + 1, journalLines: before.journalLines + 1, batchesAdded: 1 })
  })
})
