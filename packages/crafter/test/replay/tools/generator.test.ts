/**
 * Tests of the random tools: seeded generator, schema drawing, input drawing and shrinking.
 * None of them needs the core: the schema is built against a recording fake of the constructors.
 */
import { genCase, genOp, genStep, Case, Op } from './ops'
import { Rng } from './rng'
import { buildSchema, genInput, genSchema, modelOf, Skip, snapshotToInput } from './schema'
import { caseSize, shrinkCase } from './shrink'
import { scanWire } from './exec'

describe('Rng', () => {
  it('same seed, same sequence; different seeds differ', () => {
    const a = new Rng(42)
    const b = new Rng(42)
    const c = new Rng(43)
    const sa = Array.from({ length: 20 }, () => a.next())
    const sb = Array.from({ length: 20 }, () => b.next())
    const sc = Array.from({ length: 20 }, () => c.next())
    expect(sa).toEqual(sb)
    expect(sa).not.toEqual(sc)
    sa.forEach(x => {
      expect(x).toBeGreaterThanOrEqual(0)
      expect(x).toBeLessThan(1)
    })
  })

  it('int, range and pick stay in bounds and cover the domain', () => {
    const r = new Rng(7)
    const seen = new Set<number>()
    for (let i = 0; i < 500; i++) {
      const v = r.range(3, 6)
      expect(v).toBeGreaterThanOrEqual(3)
      expect(v).toBeLessThanOrEqual(6)
      seen.add(v)
    }
    expect(Array.from(seen).sort()).toEqual([3, 4, 5, 6])
    expect(['x', 'y']).toContain(r.pick(['x', 'y']))
  })

  it('weighted pick follows the weights', () => {
    const r = new Rng(1)
    let heavy = 0
    for (let i = 0; i < 2000; i++) if (r.weighted([['heavy', 9], ['light', 1]] as const) === 'heavy') heavy++
    expect(heavy).toBeGreaterThan(1650)
    expect(heavy).toBeLessThan(1950)
  })
})

describe('case generator', () => {
  it('same seed gives the same case; the case is plain JSON', () => {
    const a = genCase(1234, 30)
    const b = genCase(1234, 30)
    expect(a).toEqual(b)
    expect(JSON.parse(JSON.stringify(a))).toEqual(a)
  })

  it('different seeds give different cases', () => {
    expect(genCase(1, 30)).not.toEqual(genCase(2, 30))
  })

  it('draws every operation kind that the plan lists, over enough seeds', () => {
    const kinds = new Set<string>()
    const visit = (ops: Op[]): void => ops.forEach(o => { kinds.add(o.k); if (o.ops) visit(o.ops) })
    for (let seed = 0; seed < 60; seed++) genCase(seed, 50).steps.forEach(s => visit(s.ops))
    for (const k of [
      'setPrim', 'setNullModel', 'setFrozen', 'setOpaque', 'signalCustom', 'replaceCustom',
      'listPush', 'listInsert', 'listRemove', 'listMove', 'listSwap', 'listSet', 'listSetSame', 'readComputed',
      'replaceByCopy', 'moveAcross', 'addThenRemove', 'addThenFill',
      'mapSet', 'mapDelete', 'mapReinsert', 'setAdd', 'setDelete',
      'refSet', 'refNull', 'deleteTarget', 'nested', 'autorunCreate', 'autorunDispose', 'readDead',
    ]) expect(kinds.has(k)).toBe(true)
  })

  it('the option reconcile draws assignEntry, never without it, and leaves the streams of the other options alone', () => {
    const kinds = (options: { reorder?: boolean; reconcile?: boolean }): Set<string> => {
      const found = new Set<string>()
      const visit = (ops: Op[]): void => ops.forEach(o => { found.add(o.k); if (o.ops) visit(o.ops) })
      for (let seed = 1; seed <= 30; seed++) genCase(seed, 50, options).steps.forEach(s => visit(s.ops))
      return found
    }
    expect(kinds({ reconcile: true }).has('assignEntry')).toBe(true)
    expect(kinds({ reconcile: true, reorder: true }).has('assignEntry')).toBe(true)
    expect(kinds({ reconcile: true, reorder: true }).has('listSort')).toBe(true)
    for (const off of [{}, { reconcile: false }, { reorder: true }]) expect(kinds(off).has('assignEntry')).toBe(false)
    // off by default: the case of a seed is the same with the option false or absent
    for (let seed = 1; seed <= 10; seed++) {
      expect(genCase(seed, 40, { reconcile: false })).toEqual(genCase(seed, 40))
      expect(genCase(seed, 40, { reorder: true, reconcile: false })).toEqual(genCase(seed, 40, { reorder: true }))
    }
  })

  it('draws throwing steps, nested steps that throw, and outside autoruns', () => {
    const steps = Array.from({ length: 300 }, (_, i) => genStep(new Rng(i)))
    expect(steps.some(s => s.throwAfter !== null)).toBe(true)
    expect(steps.some(s => s.autorunBefore !== null)).toBe(true)
    const nested = steps.flatMap(s => s.ops).filter(o => o.k === 'nested')
    expect(nested.some(o => o.throws === true)).toBe(true)
    expect(nested.some(o => o.throws === false)).toBe(true)
    expect(nested.every(o => (o.ops || []).every(i => i.k !== 'nested'))).toBe(true)
    expect(genOp(new Rng(5), false).k).not.toBe('nested')
  })
})

describe('schema generator', () => {
  const calls: any[] = []
  const rec = (name: string) => (...args: any[]): any => {
    const node = { name, args }
    calls.push(node)
    return node
  }
  const fake: any = {
    str: { prim: 'str' }, num: { prim: 'num' }, bool: { prim: 'bool' },
    model: rec('model'), list: rec('list'), map: rec('map'), set: rec('set'), nullable: rec('nullable'),
    frozen: rec('frozen'), opaque: rec('opaque'), custom: rec('custom'), reference: rec('reference'),
    late: (fn: () => any) => ({ late: fn }),
  }

  it('same seed, same schema; the schema is plain JSON', () => {
    const a = genSchema(new Rng(99))
    expect(genSchema(new Rng(99))).toEqual(a)
    expect(JSON.parse(JSON.stringify(a))).toEqual(a)
  })

  it('respects the structural rules over many seeds', () => {
    const used = new Set<string>()
    for (let seed = 0; seed < 300; seed++) {
      const schema = genSchema(new Rng(seed))
      expect(schema.models[0].role).toBe('plain')
      expect(schema.models.length).toBeGreaterThanOrEqual(2)
      schema.models.forEach((m, i) => {
        expect(m.fields.some(f => f.spec.k === 'str')).toBe(true)
        expect(m.fields.some(f => f.spec.k === 'num')).toBe(true)
        expect(new Set(m.fields.map(f => f.name)).size).toBe(m.fields.length)
        m.fields.forEach(f => {
          used.add(f.spec.k)
          const s = f.spec
          if (s.k === 'model') {
            const j = schema.models.findIndex(x => x.name === s.name)
            expect(j).toBeGreaterThan(i) // no cycle through required fields
            expect(schema.models[j].role).toBe('plain')
          }
          if (s.k === 'ref' && !s.nullify) {
            expect(m.role).toBe('item') // plain references only where the initial state is not built
            expect(m.hasRequiredRef).toBe(true)
          }
          if (s.k === 'nullModel') modelOf(schema, s.name)
        })
      })
    }
    for (const k of ['str', 'num', 'bool', 'model', 'nullModel', 'list', 'map', 'set', 'frozen', 'opaque', 'custom', 'ref']) {
      expect(used.has(k)).toBe(true)
    }
  })

  it('builds with the constructors in dependency order and resolves late references', () => {
    for (let seed = 0; seed < 100; seed++) {
      calls.length = 0
      const schema = genSchema(new Rng(seed))
      const built = buildSchema(schema, fake)
      expect(Object.keys(built.types).sort()).toEqual(schema.models.map(m => m.name).sort())
      expect(built.root).toBe(built.types[schema.models[0].name])
      expect(calls.filter(c => c.name === 'model')).toHaveLength(schema.models.length)
      // every `late` closure resolves once everything is built
      for (const c of calls) for (const a of c.args) if (a && typeof a.late === 'function') expect(a.late()).toBeDefined()
    }
  })
})

describe('input generator', () => {
  const noRef = (): string | undefined => undefined

  it('is deterministic and never puts an opaque key in an Input', () => {
    for (let seed = 0; seed < 100; seed++) {
      const schema = genSchema(new Rng(seed))
      const a = genInput(schema, schema.models[0].name, new Rng(seed), 0, noRef)
      const b = genInput(schema, schema.models[0].name, new Rng(seed), 0, noRef)
      expect(a).toEqual(b)
      const opaqueFields = schema.models[0].fields.filter(f => f.spec.k === 'opaque').map(f => f.name)
      opaqueFields.forEach(n => expect(a).not.toHaveProperty(n))
    }
  })

  it('gives every required field of the root a value', () => {
    for (let seed = 0; seed < 100; seed++) {
      const schema = genSchema(new Rng(seed))
      const root = schema.models[0]
      const input = genInput(schema, root.name, new Rng(seed + 1), 0, noRef)
      for (const f of root.fields) {
        const k = f.spec.k
        if (['str', 'num', 'bool', 'model'].includes(k) || (k === 'custom' && !(f.spec as any).nullable)) {
          expect(input).toHaveProperty(f.name)
        }
      }
    }
  })

  it('a model with a required reference cannot be built without a live target', () => {
    let tried = 0
    for (let seed = 0; seed < 300 && tried < 5; seed++) {
      const schema = genSchema(new Rng(seed))
      const m = schema.models.find(x => x.hasRequiredRef)
      if (!m) continue
      tried++
      expect(() => genInput(schema, m.name, new Rng(1), 1, noRef)).toThrow(Skip)
      const input = genInput(schema, m.name, new Rng(1), 1, () => 'some-id', true)
      const f = m.fields.find(x => x.spec.k === 'ref' && !(x.spec as any).nullify)!
      expect(input[f.name]).toEqual({ $ref: 'some-id' })
    }
    expect(tried).toBeGreaterThan(0)
  })

  it('snapshotToInput drops opaque markers and keeps the rest', () => {
    for (let seed = 0; seed < 50; seed++) {
      const schema = genSchema(new Rng(seed))
      const root = schema.models[0]
      const input = genInput(schema, root.name, new Rng(seed), 0, noRef)
      const snap: any = {}
      for (const f of root.fields) {
        const s = f.spec
        if (s.k === 'opaque') snap[f.name] = { $opaque: 'Sock' }
        else if (f.name in input) snap[f.name] = input[f.name]
        else snap[f.name] = s.k === 'list' ? [] : s.k === 'map' ? {} : s.k === 'set' ? [] : s.k === 'frozen' ? 1 : null
      }
      const back = snapshotToInput(schema, root.name, snap)
      root.fields.filter(f => f.spec.k === 'opaque').forEach(f => expect(back).not.toHaveProperty(f.name))
    }
  })
})

describe('shrinking', () => {
  const kindsInOrder = (c: Case): string[] => c.steps.flatMap(s => s.ops.map(o => o.k))

  it('reduces a failing case to the shortest one (two steps, one operation each)', () => {
    const big = genCase(2024, 120)
    // failure: some step holds a mapSet and a LATER step holds a refSet
    const fails = (c: Case): boolean => {
      const first = c.steps.findIndex(s => s.ops.some(o => o.k === 'mapSet'))
      if (first < 0) return false
      return c.steps.slice(first + 1).some(s => s.ops.some(o => o.k === 'refSet'))
    }
    expect(fails(big)).toBe(true)
    let calls = 0
    const small = shrinkCase(big, c => {
      calls++
      return fails(c)
    })
    expect(fails(small)).toBe(true)
    expect(small.steps).toHaveLength(2)
    expect(kindsInOrder(small)).toEqual(['mapSet', 'refSet'])
    expect(small.steps.every(s => s.throwAfter === null && s.autorunBefore === null)).toBe(true)
    expect(caseSize(small)).toBe(4)
    expect(small.seed).toBe(big.seed)
    expect(calls).toBeLessThan(5000)
  })

  it('reduces inside a nested step', () => {
    const big = genCase(77, 120)
    const hasNestedSetPrim = (ops: Op[]): boolean => ops.some(o => o.k === 'nested' && (o.ops || []).some(i => i.k === 'setPrim'))
    const fails = (c: Case): boolean => c.steps.some(s => hasNestedSetPrim(s.ops))
    expect(fails(big)).toBe(true)
    const small = shrinkCase(big, fails)
    expect(small.steps).toHaveLength(1)
    expect(small.steps[0].ops).toHaveLength(1)
    expect(small.steps[0].ops[0].ops).toHaveLength(1)
    expect(small.steps[0].ops[0].ops![0].k).toBe('setPrim')
  })

  it('removes the throw and the outside autorun when they are not needed', () => {
    const big = genCase(5, 60)
    const fails = (c: Case): boolean => c.steps.length >= 1
    const small = shrinkCase({ ...big, steps: big.steps.map(s => ({ ...s, throwAfter: 0, autorunBefore: 1 })) }, fails)
    expect(small.steps).toHaveLength(1)
    expect(small.steps[0].ops).toHaveLength(0)
    expect(small.steps[0].throwAfter).toBeNull()
    expect(small.steps[0].autorunBefore).toBeNull()
  })

  it('keeps a case that does not fail unchanged', () => {
    const c = genCase(3, 10)
    expect(shrinkCase(c, () => false)).toBe(c)
  })

  it('is deterministic', () => {
    const big = genCase(2024, 80)
    const fails = (c: Case): boolean => c.steps.some(s => s.ops.some(o => o.k === 'moveAcross'))
    expect(shrinkCase(big, fails)).toEqual(shrinkCase(big, fails))
  })
})

describe('scanWire', () => {
  const scan = (wire: any) => {
    const ids: string[] = []
    const refs: string[] = []
    const problems: string[] = []
    scanWire(wire, ids, refs, problems)
    return { ids, refs, problems }
  }

  it('counts the id of a model list cell once: the cell has the id of its item', () => {
    const wire = { $id: 'r', a: { $list: [{ $id: 'x', value: { $id: 'x', n: 1 } }, { $id: 'y', value: { $id: 'y', n: 2 } }] } }
    const { ids, problems } = scan(wire)
    expect(ids.sort()).toEqual(['r', 'x', 'y'])
    expect(problems).toEqual([])
  })

  it('still sees the same model placed in two cells', () => {
    const wire = { $id: 'r', a: { $list: [{ $id: 'x', value: { $id: 'x' } }, { $id: 'x', value: { $id: 'x' } }] } }
    const { ids } = scan(wire)
    expect(new Set(ids).size).not.toBe(ids.length)
  })

  it('reports a cell whose id differs from the id of its value', () => {
    const { problems } = scan({ $id: 'r', a: { $list: [{ $id: 'x', value: { $id: 'z' } }] } })
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain('x')
  })

  it('collects references without counting them as nodes', () => {
    const { ids, refs } = scan({ $id: 'r', p: { $ref: 'x' } })
    expect(ids).toEqual(['r'])
    expect(refs).toEqual(['x'])
  })
})

describe('snapshotToInput on a vacated required field', () => {
  const schema: any = {
    models: [
      { name: 'M0', role: 'plain', hasRequiredRef: false, fields: [{ name: 'f0', spec: { k: 'model', name: 'M1' } }] },
      { name: 'M1', role: 'plain', hasRequiredRef: false, fields: [{ name: 'f0', spec: { k: 'num' } }] },
    ],
  }

  it('builds an input from a full snapshot', () => {
    expect(snapshotToInput(schema, 'M0', { f0: { f0: 3 } })).toEqual({ f0: { f0: 3 } })
  })

  it('throws Skip when a model field reads null (vacated inside the step)', () => {
    expect(() => snapshotToInput(schema, 'M0', { f0: null })).toThrow(Skip)
  })
})
