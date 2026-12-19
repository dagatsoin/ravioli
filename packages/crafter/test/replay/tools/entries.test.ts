/**
 * Tests of the entry drawing of the operation `assignEntry` (tools/entries.ts), against the core as it is today: they only
 * read the state, never assign an entry, so they do not wait for the reconciliation. An entry drawn without edit is the
 * content of its place: the plan must say it is not edited, and its postconditions must hold on the place as it is
 * (the content read from the entry equals the content read from the live state; the nodes it keeps are the ones that
 * hold the places; sets and maps read in the order the entry says). A plan that fails here would fail the replay for the
 * wrong reason.
 */
import * as crafter from '../../../src'
import { EntryEnv, placesOf, planEntry } from './entries'
import { collect, subtreeOf } from './exec'
import { genCase } from './ops'
import { Rng } from './rng'
import { buildSchema, genInput, Skip } from './schema'

describe('planEntry on an entry that is the content of its place', () => {
  it('the content, the kept nodes and the order read from the entry agree with the live state', () => {
    let unedited = 0
    let edited = 0
    let places = 0
    for (let seed = 1; seed <= 80; seed++) {
      const { schema, init } = genCase(seed, 1)
      const { root: rootType } = buildSchema(schema, crafter)
      let input: any
      try {
        input = genInput(schema, schema.models[0].name, new Rng(init), 0, () => undefined)
      } catch (e) {
        if (e instanceof Skip) continue
        throw e
      }
      const c: any = crafter.createContainer(rootType, { input, origin: 'p' })
      const col = collect(schema, c.root)
      const env: EntryEnv = {
        schema,
        api: crafter,
        models: col.models.map(m => ({ inst: m.inst, spec: m.spec })),
        subtreeOf: (inst, spec) => subtreeOf(schema, { inst, spec, via: null }),
        refIdFor: target => {
          const m = col.models.find(x => x.spec.name === target)
          return m ? crafter.idOf(m.inst) : undefined
        },
      }
      for (const place of placesOf(col)) {
        places++
        for (let form = 0; form < 16; form++) {
          let plan
          try {
            plan = planEntry(env, place, new Rng(seed * 131 + form), form)
          } catch (e) {
            if (e instanceof Skip) continue
            throw e
          }
          if (plan.edited) {
            edited++
            continue
          }
          unedited++
          const problems = plan.check(place.owner[place.field])
          expect({ seed, field: place.field, form, problems }).toEqual({ seed, field: place.field, form, problems: [] })
        }
      }
    }
    expect(places).toBeGreaterThan(100)
    expect(unedited).toBeGreaterThan(200)
    expect(edited).toBeGreaterThan(0)
  })
})
