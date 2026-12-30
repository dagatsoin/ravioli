/**
 * RC6 on the seeds of the differential rig (spec/VIEWS.md section 19, lot L2a): a bare core fed by `subscribe`, loaded from
 * the hydration; after each batch the copy of each source equals the wire at its path in the document kept by Crafter's
 * reference applier. The sources are the lists of the generated model at the start, and its maps of models (SR8). A seed
 * counts only if its model holds a list of models at the start and one of the sources holds a collection.
 *
 * The test is a feeder (SR7, SR3): its resolver answers from the document as the batch leaves it, `undefined` for an item
 * that the document does not hold, and a source left `unloaded` is loaded again only when the resolver answered
 * `undefined` at or under its path in that batch.
 *
 * Environment: VIEWS_SEEDS (how many of the list), VIEWS_STEPS (steps per case, 40), VIEWS_SEED (one seed only).
 */
import * as crafter from '@warfog/crafter'
import type { ReadonlyBatch } from '@warfog/crafter'
import { createEngine } from '../src/core'
import type { Chain, Engine, Sink } from '../src/core'
import { optionsOf, SEEDS } from './diff-rig'
import { copyWire, isCollectionWire, walkWire } from './rig'
import { applyPatches, collect, genCase, runCase } from './replay-tools'
import type { Case } from './replay-tools'

const env = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}

const STEPS = env('VIEWS_STEPS', 40)
const single = process.env.VIEWS_SEED === undefined || process.env.VIEWS_SEED === '' ? null : Number(process.env.VIEWS_SEED)
const seeds = single !== null ? [single] : SEEDS.slice(0, env('VIEWS_SEEDS', SEEDS.length))

const COUNT: Chain = { head: [], terminal: { kind: 'count' } }
const sink: Sink = { assign: () => undefined, patch: () => undefined }

interface Run { paths: string[]; modelLists: number; held: number; failures: string[]; compared: number; api: any }

function instrument(c: Case): Run {
  const run: Run = { paths: [], modelLists: 0, held: 0, failures: [], compared: 0, api: undefined }
  const fail = (msg: string): void => { if (run.failures.length < 6) run.failures.push(msg) }
  const attach = (cont: any): void => {
    let document: any = copyWire(cont.getHydration().state)
    /** the paths the resolver answered `undefined` for, in the batch being fed */
    let unanswered: string[] = []
    const engine: Engine = createEngine({
      // a node from a place no source covers: the wire as the batch being fed leaves it (SR7)
      resolve: path => {
        const found = walkWire(document, path)
        if (found !== undefined) return copyWire(found)
        // nothing at the path of a source: absent; nothing at the path of an item: no answer
        if (run.paths.includes(path)) return null
        unanswered.push(path)
        return undefined
      },
    })
    const found = collect(c.schema, cont.root)
    const colls = found.lists.slice(0, 4).concat(found.maps.filter(m => m.item.k === 'model').slice(0, 2))
    run.paths = colls.map(x => crafter.pathOf(x.coll) as string)
    run.modelLists = found.lists.filter(l => l.item.k === 'model').length
    run.held = run.paths.filter(path => isCollectionWire(walkWire(document, path))).length
    /** what a feeder owes a source left `unloaded` by an unanswered hole (SR3); any other stays unloaded and fails */
    const reload = (): void => {
      for (const path of run.paths) {
        if (engine.sourceState(path) !== 'unloaded') continue
        if (!unanswered.some(q => q === path || q.startsWith(path + '/'))) continue
        const wire = walkWire(document, path)
        engine.load(path, isCollectionWire(wire) ? copyWire(wire) : null)
      }
    }
    const check = (when: string): void => {
      for (const path of run.paths) {
        const expected = walkWire(document, path)
        const state = engine.sourceState(path)
        run.compared++
        if (!isCollectionWire(expected)) {
          if (state !== 'absent') fail(`${when}, ${path}: the source is ${String(state)}, the document holds no collection there`)
          continue
        }
        if (state !== 'present') { fail(`${when}, ${path}: the source is ${String(state)}, expected present`); continue }
        try {
          expect(engine.sourceWire(path)).toEqual(expected)
        } catch (e: any) {
          fail(`${when}, ${path}: the copy differs from the document: ${String(e && e.message).slice(0, 600)}`)
        }
      }
    }
    for (const path of run.paths) {
      engine.define(path, COUNT, sink)
      engine.load(path, copyWire(walkWire(document, path)))
    }
    check('at the load')
    cont.subscribe((b: ReadonlyBatch) => {
      try {
        document = applyPatches(document, b.patches as any)
        unanswered = []
        engine.feed(b)
        reload()
        check(`after batch ${b.id}`)
      } catch (e: any) { fail(`exception at batch ${b.id}: ${e && e.stack ? e.stack : e}`) }
    })
  }
  run.api = {
    ...crafter,
    createContainer(type: any, options: any): any {
      const cont: any = crafter.createContainer(type, options)
      if (!options || options.origin !== 'r') attach(cont)
      return cont
    },
  }
  return run
}

describe('RC6: the copy of each source equals the document of the reference applier after each batch', () => {
  it.each(seeds)('RC6 FD0 FD3 FD5 SR6 seed %p', seed => {
    const c = genCase(seed, STEPS, optionsOf(seed))
    const run = instrument(c)
    expect(runCase(c, run.api)).toBeNull()
    // a seed that fails here compares nothing: replace it in the list of the rig
    expect({ seed, listOfModels: run.modelLists > 0, collection: run.held > 0 }).toEqual({ seed, listOfModels: true, collection: true })
    expect(run.compared).toBeGreaterThan(0)
    const replayed = run.failures.length > 0 ? [`replay with VIEWS_SEED=${seed} VIEWS_STEPS=${STEPS}; options ${JSON.stringify(optionsOf(seed))}`] : []
    expect(run.failures.concat(replayed)).toEqual([])
  })
})
