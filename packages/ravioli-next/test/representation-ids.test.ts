/**
 * R5, `$id` and the items of a list (V14 to V17; T22 to T28). Red by construction. Tags as in representation.test.ts.
 * An item carries `$id: label` (the rig's `show`): the `$id` of an item is known in advance.
 */
import { boardInput, collecting, getSnapshot, idOf, is, isAlive, isnt, onRep, quiet, repOf, showFlat, shown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

describe('a list whose items carry $id is followed by identity', () => {
  it('T22 [V15][C68] items with $id, the first one removed: the others are the same objects; a reader that holds one is not woken, a reader of the length is', async () => {
    const { f } = shown()
    const rep = f.representation
    const [a, b, c] = [rep.todos.at(0), rep.todos.at(1), rep.todos.at(2)]
    const held = onRep(f, () => { void b.label; void b.done })
    const length = onRep(f, () => { void rep.todos.length })
    await f.actions.removeFirst()
    is(rep.todos.at(0), b)
    is(rep.todos.at(1), c)
    expect(rep.todos.length).toBe(2)
    expect(held.runs()).toBe(1)
    expect(length.runs()).toBe(2)
    expect(isAlive(a)).toBe(false)
  })

  it('T23 [V15][C68] items with $id in another order: the same objects in the new order; a reader of a field of an item is not woken, a reader of position 0 is', async () => {
    const { f } = shown()
    const rep = f.representation
    const [a, b, c] = [rep.todos.at(0), rep.todos.at(1), rep.todos.at(2)]
    const field = onRep(f, () => { void a.label; void a.done })
    const first = onRep(f, () => { void rep.todos.at(0) })
    await f.actions.reverse()
    is(rep.todos.at(0), c)
    is(rep.todos.at(1), b)
    is(rep.todos.at(2), a)
    expect(field.runs()).toBe(1)
    expect(first.runs()).toBe(2)
  })

  it('T24 [V14][V15][C68] an item whose $id is gone is dead; a new $id is a new object; idOf and getById answer by $id, and item.$id is undefined', async () => {
    const { f } = shown()
    const rep = f.representation
    const a = rep.todos.at(0)
    const b = rep.todos.at(1)
    expect(idOf(a)).toBe('a')
    expect(idOf(b)).toBe('b')
    is(rep.todos.getById('b'), b)
    is(rep.todos.getById('zz'), undefined)
    is(a.$id, undefined) // it is not a field
    expect(Object.keys(getSnapshot(a))).not.toContain('$id')
    await f.actions.removeFirst()
    expect(isAlive(a)).toBe(false) // dead: its readers are released
    expect(() => a.label).toThrow()
    is(rep.todos.getById('a'), undefined)
    await f.actions.addTodo('d')
    const d = rep.todos.at(2)
    isnt(d, a)
    isnt(d, b)
    expect(idOf(d)).toBe('d')
    is(rep.todos.getById('d'), d)
    is(rep.todos.getById('b'), b)
  })
})

describe('the items of a list without $id', () => {
  it('T25 [V16] objects without $id are followed by position: the first one removed, the object at position 0 is the same object with the content of the next', async () => {
    const { f } = shown({}, boardInput(), showFlat)
    const rep = f.representation
    const first = rep.todos.at(0)
    const second = rep.todos.at(1)
    const label = onRep(f, () => { void first.label })
    expect(first.label).toBe('a')
    await f.actions.removeFirst()
    expect(rep.todos.length).toBe(2)
    is(rep.todos.at(0), first)
    expect(first.label).toBe('b') // the content of the next
    is(rep.todos.at(1), second)
    expect(second.label).toBe('c')
    expect(label.runs()).toBe(2)
  })

  it('T26 [V16] scalars are followed by value: [1, 2, 3] then [0, 1, 2, 3] is one add in the batch of the representation container', async () => {
    const { f } = shown({}, boardInput(), ({ data }: any) => ({ nums: data.count === 0 ? [1, 2, 3] : [0, 1, 2, 3] }))
    const batches: any[] = []
    f.representationContainer.subscribe((b: any) => { batches.push(b) })
    await f.actions.setCount(1)
    expect([...f.representation.nums]).toEqual([0, 1, 2, 3])
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toHaveLength(1)
    expect(batches[0].patches[0].op).toBe('add')
  })
})

describe('one $id names one object in the whole representation', () => {
  it('T27 [V17][V21][C68] the same $id twice in one result, in one list or in two, is an invalid result', async () => {
    const twice = (data: any): any => {
      if (data.count === 1) return { open: [{ $id: 'x', label: 'x' }, { $id: 'x', label: 'y' }], done: [] }
      if (data.count === 2) return { open: [{ $id: 'x', label: 'x' }], done: [{ $id: 'x', label: 'x' }] }
      return { open: [{ $id: 'x', label: 'x' }], done: [] }
    }
    const { errors, options } = collecting()
    const { f, calls } = shown(options, boardInput(), ({ data }: any) => twice(data))
    const before = repOf(f)
    await f.actions.setCount(1) // in one list
    expect(errors).toHaveLength(1)
    expect(errors[0].code).toBe('INVALID_VALUE')
    expect(String(errors[0].message)).toMatch(/open/)
    expect(repOf(f)).toEqual(before) // nothing of the failed run is shown
    await f.actions.setCount(2) // in two lists
    expect(errors).toHaveLength(2)
    expect(errors[1].code).toBe('INVALID_VALUE')
    expect(String(errors[1].message)).toMatch(/open/)
    expect(String(errors[1].message)).toMatch(/done/)
    expect(repOf(f)).toEqual(before)
    expect(f.model.count).toBe(2) // the steps stand
    expect(calls.n).toBe(3)
  })

  it('T28 [V17][Q 2][C68] an item that carries its $id from one list to another is the same object', async () => {
    const { f } = shown({}, boardInput(), ({ data }: any) => ({
      open: data.count === 0 ? [{ $id: 'x', label: 'x' }] : [],
      done: data.count === 0 ? [] : [{ $id: 'x', label: 'x' }],
    }))
    const rep = f.representation
    const x = rep.open.at(0)
    const label = onRep(f, () => { void x.label })
    await f.actions.setCount(1)
    expect(rep.open.length).toBe(0)
    is(rep.done.at(0), x)
    expect(isAlive(x)).toBe(true)
    expect(label.runs()).toBe(1) // moved, not made again
  })
})
