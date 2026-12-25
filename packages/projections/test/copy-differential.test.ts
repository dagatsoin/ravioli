/**
 * RC6 on the seeds of the differential rig (spec/VIEWS.md section 19, lot L2a): a bare core fed by `subscribe`, loaded from
 * the hydration; after each batch the copy of each source equals the wire at its path in the document kept by Crafter's
 * reference applier. The sources are the lists of the generated model at the start, and its maps of models (SR8).
 *
 * Environment: VIEWS_SEEDS (how many of the list), VIEWS_STEPS (steps per case, 40), VIEWS_SEED (one seed only).
 */
import * as crafter from '@warfog/crafter'
import type { Batch } from '@warfog/crafter'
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

interface Run { paths: string[]; failures: string[]; compared: number; api: any }

function instrument(c: Case): Run {
  const run: Run = { paths: [], failures: [], compared: 0, api: undefined }
  const fail = (msg: string): void => { if (run.failures.length < 6) run.failures.push(msg) }
  const attach = (cont: any): void => {
    let document: any = copyWire(cont.getHydration().state)
    const engine: Engine = createEngine({
      // a node from a place no source covers: the wire as the batch being fed leaves it (SR7)
      resolve: path => {
        const found = walkWire(document, path)
        return found === undefined ? null : copyWire(found)
      },
    })
    const found = collect(c.schema, cont.root)
    const colls = found.lists.slice(0, 4).concat(found.maps.filter(m => m.item.k === 'model').slice(0, 2))
    // one path that never holds anything: its source stays `absent`, so a seed whose model has no collection checks that
    run.paths = colls.map(x => crafter.pathOf(x.coll) as string).concat('/no-such-collection')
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
    cont.subscribe((b: Batch) => {
      try {
        document = applyPatches(document, b.patches as any)
        engine.feed(b)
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
    expect(run.compared).toBeGreaterThan(0)
    // the generated model of a few seeds (35, 37 and 39 among them) holds no collection at the start: they check the absent path only
    const replayed = run.failures.length > 0 ? [`replay with VIEWS_SEED=${seed} VIEWS_STEPS=${STEPS}; options ${JSON.stringify(optionsOf(seed))}`] : []
    expect(run.failures.concat(replayed)).toEqual([])
  })
})
