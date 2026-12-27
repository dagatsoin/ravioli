/**
 * The value of `with` (spec/VIEWS.md, lot V1b: VW2, VW5, D4). Written before any code.
 */
import { batchesOf, game, quiet, repOf, view } from './view-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

interface Seen { where: string[]; map: string[]; other: string[] }
const newSeen = (): Seen => ({ where: [], map: [], other: [] })
const clear = (s: Seen): void => { s.where.length = 0; s.map.length = 0; s.other.length = 0 }

/** `near` reads what `value` computes, by `with`; `all` is another view. */
const near = (seen: Seen, value: (args: any) => object) => (args: any): any => ({
  title: args.data.title,
  near: view(args.data.units)
    .with(value(args))
    .where((u: any, c: any) => { seen.where.push(u.name); return Math.abs(u.x - (c.px ?? 0)) < 50 })
    .map((u: any, c: any) => { seen.map.push(u.name); return { name: u.name, dx: u.x - (c.px ?? 0) } }),
  all: view(args.data.units).map((u: any) => { seen.other.push(u.name); return { name: u.name } }),
})
const player = ({ data }: any): object => ({ px: data.player.x })
const names = (f: any): string[] => Array.from(f.representation.near as Iterable<any>, (r: any) => r.name)

describe('the value of with (VW2, VW5)', () => {
  it('VW2 the functions receive the value of with as their second argument', () => {
    const { f } = game(near(newSeen(), player))
    expect(repOf(f).near).toEqual([{ name: 'u0', dx: 0 }, { name: 'u1', dx: 40 }])
  })

  it('VW5 EQ1 an equal value of with runs no function', async () => {
    const seen = newSeen()
    const { f } = game(near(seen, ({ data }) => ({ far: data.player.x > 1000 })))
    clear(seen)
    await f.actions.movePlayer(5, 5)
    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after')
    expect(seen).toEqual({ where: [], map: [], other: [] })
  })

  it('VW2 S4 a key of with given as undefined is absent: it is equal to the value without the key', async () => {
    const seen = newSeen()
    const { f, errors } = game(near(seen, ({ data }) => (data.title === 'Game' ? { px: 0, k: undefined } : { px: 0 })))
    clear(seen)
    await f.actions.setTitle('after')
    expect(f.representation.title).toBe('after')
    expect(seen).toEqual({ where: [], map: [], other: [] })
    expect(errors).toEqual([])
  })

  it('VW5 a changed value reads the view again, once, in one batch, and no other view', async () => {
    const seen = newSeen()
    const { f } = game(near(seen, player))
    const batches = batchesOf(f.representationContainer)
    clear(seen)
    await f.actions.movePlayer(80, 0)
    expect(seen.where).toEqual(['u0', 'u1', 'u2'])
    expect(seen.map).toEqual(['u1', 'u2'])
    expect(seen.other).toEqual([])
    expect(names(f)).toEqual(['u1', 'u2'])
    expect(batches).toHaveLength(1)
  })

  it('VW2 D4 the value of a computed reaches a view by with', async () => {
    let computed: any
    const seen = newSeen()
    const { f } = game(near(seen, () => ({ px: computed === undefined ? 0 : computed.get() })))
    computed = f.container.computed(() => f.model.player.x * 2)
    clear(seen)
    await f.actions.movePlayer(40, 0)
    expect(names(f)).toEqual(['u1', 'u2'])
    expect(f.representation.near.at(0).dx).toBe(-40)
    expect(seen.where).toEqual(['u0', 'u1', 'u2'])
  })

  it('VW2 VW5 a value that depends on the control states reads the view again when they change it', async () => {
    const seen = newSeen()
    const { f } = game(near(seen, ({ controlStates }) => ({ px: controlStates.includes('EDITING') ? 100 : 0 })))
    clear(seen)
    await f.actions.setMode('edit')
    expect(names(f)).toEqual(['u2'])
    expect(seen.where).toEqual(['u0', 'u1', 'u2'])
    expect(seen.other).toEqual([])
  })

  it('VW5 one item changes under a with: its functions run once, with the value in place', async () => {
    const seen = newSeen()
    const { f } = game(near(seen, player))
    clear(seen)
    await f.actions.moveUnit(1, 30, 0)
    expect(seen).toEqual({ where: ['u1'], map: ['u1'], other: ['u1'] })
    expect(f.representation.near.at(1).dx).toBe(30)
  })
})
