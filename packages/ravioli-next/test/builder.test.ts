/**
 * The chained declaration (spec/RAVIOLI-NEXT.md, F1 to F6 and the schema of the General form): each builder call returns a
 * new factory, the one it was called on is unchanged. Red until `packages/ravioli-next` exists (rig.ts imports '../src').
 */
import { createContainer, goldOf, inventoryOf, outcomeOf, piece, Player, presentTo, startOf } from './rig'

const unknownAcceptor = (instance: any, type: string): boolean => {
  presentTo(instance, { type })
  const o = outcomeOf(instance)
  return o.rejected.length === 1 && o.rejected[0].reason.code === 'UNKNOWN_ACCEPTOR'
}

describe('a builder call copies', () => {
  it('37. each builder call returns a new factory (F1)', () => {
    const base = piece()
    const calls: Array<[string, () => any]> = [
      ['addAcceptor', () => base.addAcceptor('b', { mutator: () => undefined })],
      ['addControlState', () => base.addControlState('rich', (m: any) => m.gold > 50)],
      ['addExclusion', () => base.addExclusion(['rich', 'poor'])],
      ['addActions', () => base.addActions({ other: () => [] })],
      ['setRepresentation', () => base.setRepresentation(({ data }: any) => ({ gold: data.gold }))],
      ['setStaticRepresentation', () => base.setStaticRepresentation(() => ({}))],
      ['addStepReaction', () => base.addStepReaction(() => undefined)],
    ]
    for (const [name, call] of calls) {
      const next = call()
      expect([name, next !== base, next !== undefined]).toEqual([name, true, true])
    }
  })

  it('38. the factory it was called on is unchanged: its instances do not know what was added (F2)', () => {
    const base = piece()
    const seen = { predicate: 0, reaction: 0 }
    const extended = base
      .addAcceptor('b', { mutator: (m: any) => { m.gold += 1 } })
      .addActions({ added: () => [{ type: 'b' }] })
      .addControlState('rich', (m: any) => { seen.predicate++; return m.gold > 50 })
      .addStepReaction(() => { seen.reaction++ })
    const fromBase = base.create(startOf())
    const fromExtended = extended.create(startOf())
    // an acceptor
    expect(unknownAcceptor(fromBase, 'b')).toBe(true)
    presentTo(fromExtended, { type: 'b' })
    expect(goldOf(fromExtended)).toBe(101)
    // an action
    expect(fromBase.actions.added).toBeUndefined()
    expect(typeof fromExtended.actions.added).toBe('function')
    // a control state and a step reaction: what was added to the new factory runs on its instances only
    const before = { ...seen }
    presentTo(fromBase, { type: 'payTax', payload: { rate: 0.1 } })
    expect(seen).toEqual(before)
    presentTo(fromExtended, { type: 'payTax', payload: { rate: 0.1 } })
    expect(seen.predicate).toBeGreaterThan(before.predicate)
    expect(seen.reaction).toBeGreaterThan(before.reaction)
  })

  it('39. two extensions of one piece do not see each other (F3)', () => {
    const base = piece()
    const x = base.addAcceptor('b', { mutator: (m: any) => { m.gold += 1 } })
    const y = base.addAcceptor('c', { mutator: (m: any) => { m.gold += 2 } })
    const ix = x.create(startOf())
    const iy = y.create(startOf())
    presentTo(ix, { type: 'payTax', payload: { rate: 0.1 } }, { type: 'b' })
    expect(goldOf(ix)).toBe(91) // base and b
    expect(unknownAcceptor(ix, 'c')).toBe(true)
    presentTo(iy, { type: 'payTax', payload: { rate: 0.1 } }, { type: 'c' })
    expect(goldOf(iy)).toBe(92) // base and c
    expect(unknownAcceptor(iy, 'b')).toBe(true)
  })

  it('40. a factory is frozen, and what was given to a call is read at the call (F4)', () => {
    const base = piece()
    expect(Object.isFrozen(base)).toBe(true)
    const extended = base.addAcceptor('b', { mutator: () => undefined })
    expect(Object.isFrozen(extended)).toBe(true)
    const record: any = { first: () => [{ type: 'b' }] }
    const acceptor: any = { mutator: (m: any) => { m.gold += 1 } }
    const withBoth = base.addAcceptor('b', acceptor).addActions(record)
    record.later = () => []
    acceptor.mutator = (m: any) => { m.gold += 100 }
    const instance = withBoth.create(startOf())
    expect(instance.actions.later).toBeUndefined()
    expect(typeof instance.actions.first).toBe('function')
    presentTo(instance, { type: 'b' })
    expect(goldOf(instance)).toBe(101) // the mutator of the call, not the replaced one
    const another = base.addAcceptor('b', acceptor).addActions({ ...record }).create(startOf())
    expect(another.actions.later).toBeDefined() // control: a later call reads what is there then
  })

  it('41. an instance created before an extension is untouched; two instances of one factory share no state (F5)', () => {
    const base = piece()
    const before = base.create(startOf())
    const extended = base.addAcceptor('b', { mutator: (m: any) => { m.gold += 1 } }).addActions({ added: () => [] })
    expect(unknownAcceptor(before, 'b')).toBe(true)
    expect(before.actions.added).toBeUndefined()
    expect(extended.create(startOf())).not.toBe(before)
    expect(Object.isFrozen(base)).toBe(true) // create changes nothing in the factory
    const i1 = base.create(startOf())
    const i2 = base.create(startOf())
    presentTo(i1, { type: 'payTax', payload: { rate: 0.5 } })
    expect(goldOf(i1)).toBe(50)
    expect(goldOf(i2)).toBe(100)
    expect(outcomeOf(i2)).toBeUndefined()
  })
})

describe('the model is a Crafter schema', () => {
  it('42. create builds the model from an input, and the mutators write a Crafter instance; an input the schema refuses makes create throw the error of API.md', () => {
    const shop = createContainer(Player)
      .addAcceptor('store', { mutator: (m: any, { item }: { item: string }) => { m.inventory.push(item); m.gold -= 1 } })
      .addActions({ raw: (...items: any[]) => items })
    const instance = shop.create({ gold: 100, capacity: 3, inventory: ['a'] })
    presentTo(instance, { type: 'store', payload: { item: 'b' } })
    expect(inventoryOf(instance)).toEqual(['a', 'b']) // a Crafter list
    expect(goldOf(instance)).toBe(99)
    let code: string | undefined
    try { shop.create({ gold: 'x', capacity: 3, inventory: [] } as any) } catch (e: any) { code = e.code }
    expect(code).toBe('INVALID_VALUE')
  })
})
