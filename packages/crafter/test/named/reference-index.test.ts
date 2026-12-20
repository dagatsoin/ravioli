/**
 * Guards of the reverse index of references (performance lot of 2026-12-20, behaviour unchanged; spec/API.md section 4
 * "cost of a reference write", choice 61, choice 62). Writing or retargeting a reference costs O(1) amortised whatever
 * the number of referrers: the index may change, what is seen may not. Public API only; the timing is the bench's job.
 * What is pinned: the `nullify` order (referrers by `$id`, then field name), `DANGLING_REFERENCE`, the return of all
 * references after an abandon or a rollback, a referrer that dies, no redirection at a replacement, a replica.
 */
import { createContainer, idOf, isAlive, list, model, reference, refuse, str } from '../../src'
import { copyOf, expectCode, feed, wireOf } from './fixtures'

const Person = model('Person', { name: str })
const Fan = model('Fan', { a: reference(Person, { onDelete: 'nullify' }), b: reference(Person, { onDelete: 'nullify' }) })
const Strict = model('Strict', { who: reference(Person) })
const Team = model('Team', { people: list(Person), fans: list(Fan), strict: list(Strict) })

const N = 30
const pid = (i: number): string => `p${i}`
const fid = (i: number): string => `f${String(i).padStart(3, '0')}`

function team(origin = 'p'): { c: any; root: any; batches: any[] } {
  const c: any = createContainer(Team, {
    input: { people: [], fans: [], strict: [] } as any,
    origin,
  })
  const batches: any[] = []
  c.subscribe((b: any) => batches.push(b))
  const root = c.root
  c.transaction(() => { for (let i = 0; i < 4; i++) root.people.push({ $id: pid(i), name: pid(i) }) })
  // the referrers are pushed in a scrambled order, all on p0, so that the order of the writes is not the order of the ids
  c.transaction(() => {
    for (let k = 0; k < N; k++) {
      const i = (k * 7) % N
      root.fans.push({ $id: fid(i), a: { $ref: pid(0) }, b: { $ref: pid(0) } })
    }
  })
  batches.length = 0
  return { c, root, batches }
}

const fan = (root: any, i: number): any => root.fans.getById(fid(i))
const person = (root: any, i: number): any => root.people.getById(pid(i))

/** The retargets common to the scenarios: three groups, written in a reverse and scrambled order. */
function retarget(root: any, only?: (i: number) => boolean): void {
  for (let k = N - 1; k >= 0; k--) {
    const i = (k * 11) % N
    if (only && !only(i)) continue
    if (i % 3 === 1) fan(root, i).a = person(root, 1)
    if (i % 3 === 2) { fan(root, i).a = person(root, 2); fan(root, i).b = person(root, 2) }
  }
}

const left = (i: number): string[] => (i % 3 === 0 ? ['a', 'b'] : i % 3 === 1 ? ['b'] : [])

/** The nullifying patches of a batch, as paths, in the order they come. */
const nulls = (b: any): string[] => b.patches.filter((p: any) => p.op === 'replace' && p.value === null).map((p: any) => p.path)

/** What the commit that removes p0 must write: the fields still on p0, by referrer id then field name. */
function expectedNulls(): string[] {
  const out: string[] = []
  for (let i = 0; i < N; i++) for (const p of left(i)) out.push(`/fans/${fid(i)}/${p}`)
  return out.sort((x, y) => {
    const [, , ix, px] = x.split('/')
    const [, , iy, py] = y.split('/')
    return ix < iy ? -1 : ix > iy ? 1 : px < py ? -1 : px > py ? 1 : 0
  })
}

function expectAllNulled(root: any): void {
  for (let i = 0; i < N; i++) {
    const f = fan(root, i)
    expect(f.a).toBe(i % 3 === 0 ? null : person(root, i % 3))
    expect(f.b).toBe(i % 3 === 2 ? person(root, 2) : null)
  }
}

describe('reference index: many referrers, retargets, then the target dies', () => {
  it('the nullify patches come in the canonical order and every referrer of the dead target is nulled; the others are untouched', () => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root) })
    batches.length = 0
    const p0 = person(root, 0)
    c.transaction(() => { root.people.shift() })
    expect(isAlive(p0)).toBe(false)
    expect(nulls(batches[0])).toEqual(expectedNulls())
    expect(nulls(batches[0])).toHaveLength(N / 3 * 2 + N / 3)
    expectAllNulled(root)
  })

  it('the same result when the retargets are written one step at a time, or the other way round (the order of the writes is no part of the state)', () => {
    const one = team()
    one.c.transaction(() => { retarget(one.root) })
    one.batches.length = 0
    one.c.transaction(() => { one.root.people.shift() })
    const two = team()
    for (let i = N - 1; i >= 0; i--) two.c.transaction(() => { retarget(two.root, (j) => j === i) })
    two.batches.length = 0
    two.c.transaction(() => { two.root.people.shift() })
    expect(nulls(two.batches[0])).toEqual(nulls(one.batches[0]))
    expect(wireOf(two.c)).toEqual(wireOf(one.c))
  })

  it('a reference written back to the old target, and a reference written twice to the same target, count once', () => {
    const { c, root, batches } = team()
    c.transaction(() => {
      for (let i = 0; i < N; i++) { fan(root, i).a = person(root, 1); fan(root, i).a = person(root, 0); fan(root, i).b = person(root, 0) }
    })
    batches.length = 0
    c.transaction(() => { root.people.shift() })
    expect(nulls(batches[0])).toHaveLength(2 * N)
    expect(nulls(batches[0])).toEqual(nulls(batches[0]).slice().sort((x, y) => {
      const [, , ix, px] = x.split('/'); const [, , iy, py] = y.split('/')
      return ix < iy ? -1 : ix > iy ? 1 : px < py ? -1 : 1
    }))
    expect(fan(root, 5).a).toBeNull()
  })

  it('a plain reference: DANGLING_REFERENCE while one referrer is left on the target, accepted when the last one has left', () => {
    const { c, root } = team()
    c.transaction(() => { for (let i = 0; i < 10; i++) root.strict.push({ $id: `s${i}`, who: { $ref: pid(0) } }) })
    const s = (i: number): any => root.strict.getById(`s${i}`)
    c.transaction(() => { for (let i = 9; i >= 1; i--) s(i).who = person(root, 1) })
    expectCode(() => c.transaction(() => { root.people.shift() }), 'DANGLING_REFERENCE')
    expect(isAlive(person(root, 0))).toBe(true)
    expect(s(0).who).toBe(person(root, 0))
    c.transaction(() => { s(0).who = person(root, 2) })
    c.transaction(() => { root.people.shift() })
    expect(root.people.length).toBe(3)
    expect(s(0).who).toBe(person(root, 2))
  })
})

describe('reference index: refused nested level, rolled-back root', () => {
  const control = (): { nulls: string[]; wire: any } => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root, (i) => i % 2 === 0) })
    batches.length = 0
    c.transaction(() => { root.people.shift() })
    return { nulls: nulls(batches[0]), wire: wireOf(c) }
  }

  it('a nested level that retargets and is refused, three times, leaves the references and the order as if it had not run', () => {
    const want = control()
    const { c, root, batches } = team()
    c.transaction(() => {
      retarget(root, (i) => i % 2 === 0)
      for (let level = 0; level < 3; level++) {
        c.transaction(() => {
          retarget(root, (i) => i % 2 === 1)
          for (let i = 0; i < N; i += 5) fan(root, i).b = person(root, 3)
          return refuse('no')
        })
      }
    })
    batches.length = 0
    c.transaction(() => { root.people.shift() })
    expect(nulls(batches[0])).toEqual(want.nulls)
    expect(wireOf(c)).toEqual(want.wire)
  })

  it('a nested level that removes the target and is refused: the referrers are back on it, the next removal nulls them in the canonical order', () => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root) })
    batches.length = 0
    c.transaction(() => {
      c.transaction(() => {
        for (let i = 0; i < N; i++) { fan(root, i).a = person(root, 3); fan(root, i).b = person(root, 3) }
        return refuse('no')
      })
    })
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.people.shift() })
    expect(nulls(batches[0])).toEqual(expectedNulls())
  })

  it('a refused root transaction (a throw) that retargets everything: nothing written, references back, the next removal in the canonical order', () => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root) })
    batches.length = 0
    const before = wireOf(c)
    expect(() => c.transaction(() => {
      for (let i = N - 1; i >= 0; i--) { fan(root, i).a = person(root, 3); fan(root, i).b = person(root, 1) }
      throw new Error('boom')
    })).toThrow('boom')
    expect(batches).toHaveLength(0)
    expect(wireOf(c)).toEqual(before)
    c.transaction(() => { root.people.shift() })
    expect(nulls(batches[0])).toEqual(expectedNulls())
    expectAllNulled(root)
  })

  it('a root transaction that fails at the commit (DANGLING_REFERENCE of a plain reference) restores every reference; the retry of the right step works', () => {
    const { c, root, batches } = team()
    c.transaction(() => { for (let i = 0; i < 6; i++) root.strict.push({ $id: `s${i}`, who: { $ref: pid(0) } }) })
    batches.length = 0
    const before = wireOf(c)
    expectCode(() => c.transaction(() => {
      retarget(root)
      root.strict.getById('s3').who = person(root, 1)
      root.people.shift()
    }), 'DANGLING_REFERENCE')
    expect(wireOf(c)).toEqual(before)
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.strict.clear(); root.people.shift() })
    expect(nulls(batches[0])).toHaveLength(2 * N)
  })
})

describe('reference index: a referrer that dies, a target that is replaced', () => {
  it('a referrer removed before the target dies is not nulled and does not refuse the step; the others are, in order', () => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root) })
    const gone = new Set([0, 3, 4, 9, 29])
    c.transaction(() => { for (const i of [...gone].sort((x, y) => y - x)) root.fans.splice(root.fans.indexOf(fan(root, i)), 1) })
    batches.length = 0
    c.transaction(() => { root.people.shift() })
    expect(nulls(batches[0])).toEqual(expectedNulls().filter((p) => !gone.has(Number(p.split('/')[2].slice(1)))))
  })

  it('a referrer and its target removed in the same step: accepted, nothing nulled; a plain one too', () => {
    const { c, root, batches } = team()
    c.transaction(() => { root.strict.push({ $id: 's0', who: { $ref: pid(0) } }) })
    batches.length = 0
    c.transaction(() => { root.fans.clear(); root.strict.clear(); root.people.shift() })
    expect(nulls(batches[0])).toEqual([])
    expect(root.people.length).toBe(3)
  })

  it('a referrer moved to the end of its list, or removed and put back, keeps its reference and is nulled in the canonical order', () => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root) })
    c.transaction(() => { const f = root.fans.shift(); root.fans.push(f) })
    c.transaction(() => { root.fans.reverse() })
    batches.length = 0
    c.transaction(() => { root.people.shift() })
    expect(nulls(batches[0])).toEqual(expectedNulls())
  })

  it('choice 62: a replaced target is not redirected; its nullify referrers become null in the canonical order, and the new node starts with no referrer', () => {
    const { c, root, batches } = team()
    c.transaction(() => { retarget(root) })
    batches.length = 0
    const old = person(root, 0)
    c.transaction(() => { root.people.replaceAt(0, c.create(Person, { name: 'new' })) })
    expect(isAlive(old)).toBe(false)
    expect(nulls(batches[0])).toEqual(expectedNulls())
    expectAllNulled(root)
    const fresh = root.people.at(0)
    batches.length = 0
    c.transaction(() => { for (let i = 0; i < N; i++) fan(root, i).a = fresh })
    c.transaction(() => { root.people.replaceAt(0, c.create(Person, { name: 'newer' })) })
    expect(nulls(batches[1])).toEqual(Array.from({ length: N }, (_, i) => `/fans/${fid(i)}/a`))
  })

  it('choice 62: a plain reference to a replaced target refuses the step, the target stays; the reference written to the new node in the same step is accepted', () => {
    const { c, root } = team()
    c.transaction(() => { for (let i = 0; i < 5; i++) root.strict.push({ $id: `s${i}`, who: { $ref: pid(0) } }) })
    const old = person(root, 0)
    expectCode(() => c.transaction(() => { root.people.replaceAt(0, c.create(Person, { name: 'new' })) }), 'DANGLING_REFERENCE')
    expect(root.people.at(0)).toBe(old)
    c.transaction(() => {
      const n = c.create(Person, { name: 'new' })
      root.people.replaceAt(0, n)
      for (let i = 0; i < 5; i++) root.strict.getById(`s${i}`).who = n
    })
    expect(isAlive(old)).toBe(false)
    expect(root.strict.getById('s4').who).toBe(root.people.at(0))
  })
})

describe('reference index: a replica applying the same steps ends equal', () => {
  it('batches of retargets, a refused level, a removal with nullify and a replacement, fed to a replica built from the first state', () => {
    const { c, root, batches } = team()
    const replica: any = createContainer(Team, { hydration: copyOf(c.getHydration()), origin: 'r' })
    c.transaction(() => { retarget(root) })
    c.transaction(() => { c.transaction(() => { fan(root, 3).a = person(root, 3); return refuse('no') }); fan(root, 6).b = person(root, 1) })
    c.transaction(() => { root.people.shift() })
    c.transaction(() => { root.people.replaceAt(2, c.create(Person, { name: 'r' })) })
    c.transaction(() => { for (let i = 0; i < N; i += 2) fan(root, i).a = root.people.at(0) })
    for (const b of batches) feed(replica, b)
    expect(wireOf(replica)).toEqual(wireOf(c))
    // the replica removes a target the same way as the source
    c.transaction(() => { root.people.shift() })
    feed(replica, batches[batches.length - 1])
    expect(wireOf(replica)).toEqual(wireOf(c))
    expect(idOf(replica.root.people.at(0))).toBe(idOf(root.people.at(0)))
  })
})

describe('reference index: smoke, a retarget loop over 10 000 referrers finishes', () => {
  it('10 000 referrers are written to a target, retargeted one by one, then the target dies and all are nulled', () => {
    const M = 10000
    const c: any = createContainer(Team, { input: { people: [], fans: [], strict: [] } as any, origin: 'p' })
    const root = c.root
    c.transaction(() => { root.people.push({ $id: 'x', name: 'x' }); root.people.push({ $id: 'y', name: 'y' }) })
    c.transaction(() => { for (let i = 0; i < M; i++) root.fans.push({ $id: `g${i}`, a: { $ref: 'x' }, b: { $ref: 'x' } }) })
    c.transaction(() => { for (let i = 0; i < M; i++) root.fans.getById(`g${i}`).a = root.people.getById('y') })
    for (let i = 0; i < 200; i++) c.transaction(() => { root.fans.getById(`g${i}`).a = root.people.getById('x') })
    c.transaction(() => { root.people.splice(0, 1) })
    expect(root.fans.getById('g0').b).toBeNull()
    expect(root.fans.getById('g199').a).toBeNull()
    expect(root.fans.getById('g200').a).toBe(root.people.at(0))
  })
})
