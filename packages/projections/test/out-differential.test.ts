/**
 * The differential test of the output (spec/VIEWS.md, part "Output", lot L3c): the seeds and draws of the rig of L2
 * (`diff-rig.ts`), a sink of one output for each projection. After each flush and commit, the second oracle, recompute then
 * reconcile: a twin free container reconciled with what each projection recomputes, through its form. The joint draw
 * (lot L3d, SK38): a part beside the places that the owner writes, drawn again at each flush, landed by `commitWith`.
 *
 * The recording sink of the rig is kept, and forwards each call to a real sink; the flush of the harness is followed by the
 * commit and the comparison. `diff-rig.ts` is used as it is.
 *
 * Environment: VIEWS_SEEDS (how many of the list; the whole list by default; on the shared Mac, VIEWS_SEEDS=12),
 * VIEWS_STEPS (steps per case, 40), VIEWS_SEED (one seed only, to replay a failure).
 */
import { isDeepStrictEqual } from 'util'
import { createFreeContainer } from '@warfog/crafter'
import type { ReadonlyBatch } from '@warfog/crafter'
import type { Content, Chain } from '../src/core'
import { wireAt } from '../src/core'
import { attachRepresentation } from '../src/adapters/representation'
import { instrument, optionsOf, SEEDS } from './diff-rig'
import type { Harness } from './diff-rig'
import { rid, setup } from './out-rig'
import { genCase, Rng, runCase } from './replay-tools'

const env = (name: string, fallback: number): number => {
  const v = process.env[name]
  return v === undefined || v === '' ? fallback : Number(v)
}
const STEPS = env('VIEWS_STEPS', 40)
const single = process.env.VIEWS_SEED === undefined || process.env.VIEWS_SEED === '' ? null : Number(process.env.VIEWS_SEED)
const seeds = single !== null ? [single] : SEEDS.slice(0, env('VIEWS_SEEDS', SEEDS.length))

/** What the run compared, so that it is seen not to be empty: landed batches, rows kept, terminals compared. */
interface Tally { batches: number; alone: number; kept: number; kinds: Set<string> }
const tally = (): Tally => ({ batches: 0, alone: 0, kept: 0, kinds: new Set<string>() })
const seen = tally()
const seenJoint = tally()

/** The part of the joint draw, beside the places: a few keys, an object, a list with `$id`. */
function drawPart(rng: Rng): Record<string, unknown> {
  const ids = ['x0', 'x1', 'x2', 'x3'].filter(() => rng.bool(0.5))
  if (rng.bool(0.3)) ids.reverse()
  return {
    title: `t${rng.int(3)}`,
    ...(rng.bool(0.5) ? { extra: rng.int(3) } : {}),
    meta: { n: rng.int(3), flag: rng.bool(0.5) },
    items: ids.map($id => ({ $id, v: rng.int(3) })),
  }
}

/** A wire or a snapshot as plain JSON, so that two of them compare by content. */
const plain = (v: unknown): any => (v === undefined ? v : JSON.parse(JSON.stringify(v)))

/** SK5: no `$id`, no `undefined`, `-0` is `0`. */
const asWritten = (v: any): any => {
  if (Array.isArray(v)) return v.map(asWritten)
  if (v === null || typeof v !== 'object') return Object.is(v, -0) ? 0 : v
  const out: any = {}
  for (const k of Object.keys(v)) if (k !== '$id' && v[k] !== undefined) out[k] = asWritten(v[k])
  return out
}

/** What the entry of the twin gives at a place: each row through its form, with the id of its row. */
const entryAt = (place: string, chain: Chain, content: Content): unknown => {
  if (content.kind === 'scalar') return content.value
  return content.entries.map(e => {
    const key = String(e.key)
    const row = chain.terminal.kind === 'group' ? { key, values: e.row } : e.row
    return { ...asWritten(row), $id: rid(place, key) }
  })
}

const groupForm = (key: string, values: unknown): unknown => ({ key, values })

/** The owner of the representation: the counting one of the rig, or a free container itself, which has `writeStep`. */
function ownerOf(joint: boolean): { c: any; output: ReturnType<typeof attachRepresentation> } {
  if (!joint) return setup()
  const owner = createFreeContainer<any>({ input: {}, origin: 'repr' })
  return { c: owner.container, output: attachRepresentation(owner) }
}

/**
 * Gives each projection of a harness a real sink, and follows each of its flushes by a commit (or, with `part`, by
 * `commitWith` of the drawn part and what each sink carries) and the comparison.
 */
function follow(h: Harness, failures: string[], run: { compared: number }, seen: Tally, part?: () => Record<string, unknown>): void {
  if (h.views.length === 0) return
  const r = ownerOf(part !== undefined)
  const twin = createFreeContainer<any>({ input: {} })
  const replica = createFreeContainer<any>({ hydration: r.c.getHydration() })
  let received = 0
  r.c.subscribe((b: ReadonlyBatch) => { received++; replica.applyBatch(b) })

  const tracked = h.views.map(t => {
    const place = '/' + t.tag
    const real = r.output.sink(place, t.chain.terminal.kind === 'group' ? groupForm : undefined)
    const assign = t.sink.assign
    const patch = t.sink.patch
    t.sink.assign = (state, date) => { assign(state, date); real.assign(state) }
    t.sink.patch = (patches, date) => { patch(patches, date); real.patch(patches) }
    return { ...t, place, real, tag: t.tag, chain: t.chain, view: t.view }
  })
  const entry: Record<string, unknown> = {}
  let flushes = 0

  const fail = (msg: string): void => {
    if (failures.length < 12) failures.push(`${h.role}, flush ${flushes}: ${msg}`)
  }
  /** by key, the node of each row of a place and what it reads */
  const rowsAt = (place: string, tag: string): Map<string, { node: any; value: unknown }> => {
    const out = new Map<string, { node: any; value: unknown }>()
    const list: any = r.c.root[tag]
    if (list === undefined || list === null || typeof list !== 'object') return out
    const values: any[] = plain((r.c.getSnapshot() as any)[tag])
    const ids: string[] = (wireAt(r.c.getHydration().state, place) as any).$list.map((c: any) => c.$id)
    ids.forEach((id, i) => out.set(id, { node: list.getById(id), value: values[i] }))
    return out
  }

  const inner = (h as any).flushNow.bind(h) as () => void
  ;(h as any).flushNow = (): void => {
    flushes++
    const before = tracked.map(t => rowsAt(t.place, t.tag))
    inner()
    const beside = part === undefined ? {} : part()
    const number = r.c.batchId
    const had = received
    let calls = 0
    try {
      const answered = part === undefined ? r.output.commit() : r.output.commitWith(() => {
        calls++
        const out: Record<string, unknown> = { ...beside }
        // SK34: at each place whose `carried()` answers, the entry gives it
        for (const t of tracked) {
          const held = t.real.carried()
          if (held !== undefined) out[t.tag] = held
        }
        return out
      })
      if (answered !== null) seen.batches++
      else seen.alone++
      if (part !== undefined) {
        if (calls !== 1) fail(`entry was called ${calls} times`)
        if (received - had > 1 || r.c.batchId - number > 1) fail(`${received - had} batches for one step`)
      }
    } catch (e: any) {
      fail(`the commit threw: ${e && e.kind} ${e && e.cause ? (e.cause as any).message : e && e.message}`)
      return
    }
    for (const t of tracked) {
      // a lost projection is not called: its node keeps the rows of the last flush (SK30), and so does the twin
      if (t.view.state === 'live') entry[t.tag] = entryAt(t.place, t.chain, h.feed.recompute(t.view))
      else if (t.view.state !== 'lost') fail(`${t.tag}: state ${t.view.state}`)
    }
    twin.reconcile({ ...beside, ...entry })

    const got = plain(r.c.getSnapshot())
    const want = plain(twin.container.getSnapshot())
    if (!isDeepStrictEqual(got, want)) fail(`the snapshot differs from the twin's: ${JSON.stringify(got).slice(0, 300)} / ${JSON.stringify(want).slice(0, 300)}`)
    for (const t of tracked) {
      if (entry[t.tag] === undefined) continue
      run.compared++
      seen.kinds.add(t.chain.terminal.kind)
    }
    const state = r.c.getHydration().state
    const twinState = twin.container.getHydration().state
    const idsOf = (s: unknown, place: string): string => {
      const list: any = wireAt(s, place)
      return list === undefined || list === null ? 'nothing' : list.$list.map((c: any) => c.$id).join()
    }
    if (part !== undefined && idsOf(state, '/items') !== idsOf(twinState, '/items')) {
      fail(`items: the ids or the order differ: ${idsOf(state, '/items')} / ${idsOf(twinState, '/items')}`)
    }
    tracked.forEach((t, i) => {
      if (!Array.isArray(entry[t.tag])) return
      if (wireAt(state, t.place) === undefined) return fail(`${t.tag}: nothing at its place`)
      const ids = (s: unknown): string[] => (wireAt(s, t.place) as any).$list.map((c: any) => c.$id)
      if (!isDeepStrictEqual(ids(state), ids(twinState))) fail(`${t.tag}: the ids or the order differ: ${ids(state).join()} / ${ids(twinState).join()}`)
      const after = rowsAt(t.place, t.tag)
      for (const [id, row] of Array.from(before[i])) {
        const now = after.get(id)
        if (now === undefined || !isDeepStrictEqual(now.value, row.value)) continue
        if (row.node === undefined || now.node === undefined) {
          fail(`${t.tag}: the row ${id} is not found by its id`)
          continue
        }
        seen.kept++
        if (now.node !== row.node) fail(`${t.tag}: the row ${id} did not change and is another object`)
      }
    })
    if (!isDeepStrictEqual(plain(replica.container.getHydration()), plain(r.c.getHydration()))) fail('the replica differs from the representation')
  }
}

/** One case of the rig, each of its containers followed; `joint` draws the part beside the places (L3d). */
function runSeed(seed: number, into: Tally, joint: boolean): void {
  const c = genCase(seed, STEPS, optionsOf(seed))
  const { api, harnesses } = instrument(c, true)
  const failures: string[] = []
  const run = { compared: 0 }
  const create = api.createContainer
  api.createContainer = (type: any, options: any): any => {
    const container = create(type, options)
    const rng = new Rng(seed * 7919 + harnesses.length)
    follow(harnesses[harnesses.length - 1], failures, run, into, joint ? () => drawPart(rng) : undefined)
    return container
  }
  const failure = runCase(c, api)
  harnesses.forEach(h => h.finish())
  const msg = [failure, ...harnesses.flatMap(h => h.failures), ...failures].filter(x => x !== null)
  if (msg.length > 0) msg.push(`replay with VIEWS_SEED=${seed} VIEWS_STEPS=${STEPS}`)
  expect(msg).toEqual([])
  const views = harnesses.flatMap(h => h.views)
  expect(views.length).toBeGreaterThan(0)
  // a seed compares at least once, unless the rig drew nothing to compare: the source of every view was gone at every
  // flush (the harness fails a view lost while its path holds a collection), so the engine never called a sink (seed 93)
  if (run.compared === 0) {
    const drawn = views.map(v => `${v.tag} ${v.view.state} ${v.sink.calls.length}`)
    expect(drawn).toEqual(views.map(v => `${v.tag} lost 0`))
    expect(harnesses.every(h => h.views.length === 0 || h.flushes > 0)).toBe(true)
  }
}

describe('SK13 SK18 SK21: the output against recompute then reconcile', () => {
  it.each(seeds)('SK4 SK12 SK13 SK14 SK21 RC5 seed %p', seed => {
    runSeed(seed, seen, false)
  })

  it('SK13 the run landed batches, kept rows and compared every terminal (the comparison is not empty)', () => {
    if (single !== null) return
    expect(seen.batches).toBeGreaterThan(5 * seeds.length)
    expect(seen.kept).toBeGreaterThan(20 * seeds.length)
    expect(Array.from(seen.kinds).sort()).toEqual(['count', 'group', 'list', 'sum'])
  })
})

describe('SK38: the joint draw, a part beside the places that the owner writes, every flush landed by commitWith', () => {
  it.each(seeds)('SK38 SK34 SK37 one batch per step at most, against the twin, seed %p', seed => {
    runSeed(seed, seenJoint, true)
  })

  it('SK38 the joint draw landed joint batches, kept rows and compared every terminal (the comparison is not empty)', () => {
    if (single !== null) return
    expect(seenJoint.batches).toBeGreaterThan(5 * seeds.length)
    expect(seenJoint.alone).toBeGreaterThan(0)
    expect(seenJoint.kept).toBeGreaterThan(20 * seeds.length)
    expect(Array.from(seenJoint.kinds).sort()).toEqual(['count', 'group', 'list', 'sum'])
  })
})
