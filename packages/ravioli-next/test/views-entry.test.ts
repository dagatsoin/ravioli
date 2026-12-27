/**
 * The views entry `@warfog/ravioli-next/views` (spec/VIEWS-ENTRY.md, VE1 to VE9; test cases 1 to 9). Written before any code.
 *
 * The only static imports are the main entry and Crafter, and `view-rig.ts` is never loaded: the slot of the views stays
 * empty until case 8 requires the entry. The cases run in this order.
 */
import { createFreeContainer, CrafterError, getSnapshot, list, model, str } from '@warfog/crafter'
import * as entry from '../src'
import { createContainer } from '../src'

/** `view` of the projections themselves, required when a case asks for it: never before case 1. */
const view = (collection: unknown): any => require('@warfog/projections').view(collection)

const Todo = model('Todo', { text: str })
const Game = model('Game', { title: str, mode: str, todos: list(Todo) })
const input = (): any => ({ title: 'Game', mode: 'plain', todos: [{ text: 'a' }, { text: 'b' }] })

const base = (): any =>
  (createContainer(Game) as any)
    .addAcceptor('setTitle', { mutator: (m: any, title: string) => { m.title = title } })
    .addAcceptor('setMode', { mutator: (m: any, mode: string) => { m.mode = mode } })
    .addActions({
      setTitle: (t: string) => [{ type: 'setTitle', payload: t }],
      setMode: (m: string) => [{ type: 'setMode', payload: m }],
    })

const options = (errors: unknown[] = []): any => ({ journal: () => {}, onError: (e: unknown) => { errors.push(e) } })
const create = (factory: any, errors?: unknown[]): any => factory.create(input(), options(errors))

function thrown(call: () => unknown): any {
  try { call() } catch (e) { return e }
  return undefined
}

/** VE8, word for word. */
const notLoaded = (at: string): string =>
  `[RAVIOLI] A chain stands at \`${at}\`. The views are not loaded: import \`view\` from '@warfog/ravioli-next/views'.`

function expectNotLoaded(e: any, at: string): void {
  expect(e).toBeInstanceOf(CrafterError)
  expect(e.code).toBe('INVALID_VALUE')
  expect(e.message).toBe(notLoaded(at))
}

const chainAtRoot = ({ data }: any): any => ({ open: view(data.todos) })

beforeEach(() => {
  jest.spyOn(console, 'info').mockImplementation(() => undefined)
  jest.spyOn(console, 'error').mockImplementation(() => undefined)
  jest.spyOn(console, 'warn').mockImplementation(() => undefined)
})
afterEach(() => { jest.restoreAllMocks() })

describe('the views entry is not loaded', () => {
  it('VE-T1 VE3 the main entry loads no module of the projections', () => {
    const loaded = Object.keys((require as any).cache)
    // the probe sees modules: if not, it is blind and VE-T10 covers VE3 alone
    expect(loaded.some(key => key.endsWith('src/factory.ts'))).toBe(true)
    expect(loaded.filter(key => key.includes('/packages/projections/'))).toEqual([])
  })

  it('VE-T2 VE2 the main entry has no `view`, `rowId`, `rowKey`', () => {
    expect(['view', 'rowId', 'rowKey'].filter(name => name in entry)).toEqual([])
  })

  it('VE-T3 VE8 a chain at the root, at creation', () => {
    const factory = base().setRepresentation(chainAtRoot)
    const e = thrown(() => create(factory))
    expectNotLoaded(e, '/open')
    expect(e.cause).toBeInstanceOf(CrafterError)
  })

  it('VE-T4 VE8 a chain below the root, at creation', () => {
    const factory = base().setRepresentation(({ data }: any) => ({ panel: { open: view(data.todos) } }))
    const e = thrown(() => create(factory))
    expectNotLoaded(e, '/panel/open')
    expect(e.cause).toBeInstanceOf(CrafterError)
  })

  it('VE-T5 VE8 a chain at a later step: told to onError, the representation stays, the next plain step lands', async () => {
    const errors: any[] = []
    const f = create(base().setRepresentation(({ data }: any) =>
      data.mode === 'chain' ? { title: data.title, open: view(data.todos) } : { title: data.title }), errors)
    const before = getSnapshot(f.representation)

    await f.actions.setMode('chain')
    expect(errors).toHaveLength(1)
    expectNotLoaded(errors[0], '/open')
    expect(errors[0].cause).toBeInstanceOf(CrafterError)
    expect(getSnapshot(f.representation)).toEqual(before)

    await f.actions.setMode('plain')
    await f.actions.setTitle('next')
    expect(errors).toHaveLength(1)
    expect(getSnapshot(f.representation)).toEqual({ title: 'next' })
  })

  it('VE-T6 VE8 a result refused for another reason keeps the error of the container', () => {
    const own = thrown(() => createFreeContainer<any>({ input: { f: () => 1 } }))
    expect(own).toBeInstanceOf(CrafterError)
    const factory = base().setRepresentation(() => ({ f: () => 1 }))
    const e = thrown(() => create(factory))
    expect(e).toBeInstanceOf(CrafterError)
    expect([e.code, e.message]).toEqual([own.code, own.message])
  })

  it('VE-T7 VE9 a static representation that gives a chain: create throws, with no cause', () => {
    const factory = base().setStaticRepresentation(chainAtRoot)
    const e = thrown(() => create(factory))
    expectNotLoaded(e, '/open')
    expect(e.cause).toBeUndefined()
  })

  it('VE-T8 VE6 VW13 a key of a plain result is read once less while the slot is empty', async () => {
    let reads = 0
    const counted = ({ data }: any): any => {
      const title = data.title
      return { get title() { reads++; return title } }
    }
    const readsOfOneStep = async (): Promise<number> => {
      const f = create(base().setRepresentation(counted))
      reads = 0
      await f.actions.setTitle('next')
      expect(getSnapshot(f.representation)).toEqual({ title: 'next' })
      return reads
    }
    const before = await readsOfOneStep()
    require('../src/views')
    const after = await readsOfOneStep()
    expect(before).toBeGreaterThan(0)
    expect(after).toBe(before + 1)
  })
})

describe('once the entry is loaded', () => {
  it('VE-T9 VE1 VE4 the entry exports rowId, rowKey, view of the projections, and a view shows its rows', () => {
    const views = require('../src/views')
    const projections = require('@warfog/projections')
    expect(Object.keys(views).sort()).toEqual(['rowId', 'rowKey', 'view'])
    for (const name of ['rowId', 'rowKey', 'view']) expect(views[name]).toBe(projections[name])

    const f = create(base().setRepresentation(chainAtRoot))
    expect(Array.from(f.representation.open as Iterable<any>, row => row.text)).toEqual(['a', 'b'])
  })
})
