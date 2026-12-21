/**
 * The message of `DEAD_INSTANCE` (spec/API.md section 5, rule H12b; choice 62, tests 66 to 68; Daniel, 2026-12-20). Code that
 * still holds the old instance is woken and gets the error, to signal that it handles a stale object: the message says why.
 * It contains, as plain substrings, the place whose occupant was replaced, the type and the `$id` of the old instance and of
 * the new one when known, and the advice to pass the id and use `getById` (choice 63). Public API only. Written before the code.
 */
import { idOf } from '../../src'
import { Board, rigOf, Todo, todo } from './fixtures'
import { abcBoard, listScenarios, assignWeapon, holder, Player, playerRig, playerWire, rigFromWire, watch, Weapon, weaponInput } from './instance-assign-rig'

const contains = (e: any, parts: string[]): void => {
  expect(e.code).toBe('DEAD_INSTANCE')
  for (const p of parts) expect([p, String(e.message).includes(p)]).toEqual([p, true])
}

describe('H12b 66. a holder woken after a model field was replaced', () => {
  it('H12b 66. reads the old node: DEAD_INSTANCE, the message names the field, the type, the old and the new $id, and getById (to onError, and rethrown to the caller of the step)', () => {
    const errors: any[] = []
    const a = rigFromWire(Player, playerWire(), { onError: e => errors.push(e) })
    const old = a.root.weapon
    watch(a.c, () => old.damage) // a closure that nobody refreshes
    const s = assignWeapon(a.c, a.root, { damage: 11 })
    expect(errors).toHaveLength(1)
    contains(errors[0], ['weapon', 'Weapon', idOf(s), 'getById'])
    expect(String(errors[0].message)).toMatch(/\bw\b/) // the id of the old instance

    const b = playerRig()
    const oldB = b.root.weapon
    watch(b.c, () => oldB.damage)
    let thrown: any
    try { assignWeapon(b.c, b.root, { damage: 11 }) } catch (e) { thrown = e }
    contains(thrown, ['weapon', 'Weapon', idOf(b.root.weapon), 'getById'])
    // a direct read of the old node says the same
    let direct: any
    try { void oldB.damage } catch (e) { direct = e }
    contains(direct, ['weapon', 'Weapon', idOf(b.root.weapon), 'getById'])
    expect(holder).toBeDefined()
  })
})

describe('H12b 67. a list position and a map value', () => {
  it('H12b 67. the message names the field and the position or the key, and both ids', () => {
    const list = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b')], archive: [], tags: [] } as any, { inverse: true })
    const oldTodo = list.root.todos.at(1)
    const oldId = idOf(oldTodo)
    let made: any
    list.c.transaction(() => { made = list.c.create(Todo, todo('c')); list.root.todos.set(1, made) })
    let e1: any
    try { void oldTodo.title } catch (e) { e1 = e }
    contains(e1, ['todos', '1', 'Todo', oldId, idOf(made), 'getById'])

    const map = rigOf(Board, { name: 'b', todos: [], archive: [], tags: [], byKey: { k1: todo('x') } } as any, { inverse: true })
    const oldVal = map.root.byKey.get('k1')
    const oldValId = idOf(oldVal)
    map.c.transaction(() => { made = map.c.create(Todo, todo('y')); map.root.byKey.set('k1', made) })
    let e2: any
    try { void oldVal.title } catch (e) { e2 = e }
    contains(e2, ['byKey', 'k1', 'Todo', oldValId, idOf(made), 'getById'])
  })
})

describe('H12b 73. the message follows the pair (anchor and rank), built when it is thrown', () => {
  const readOf = (node: any): any => { try { void node.title } catch (e) { return e } return undefined }

  it('H12b 73. after 69, c names todos, the position 3 and the ids of c and of s; after 70, b names the position 2 and the id of s, c says removed and names no new instance; after 71, b says removed', () => {
    const a = abcBoard()
    const [, , c69] = [0, 1, 2].map(i => a.root.todos.at(i))
    const idC = idOf(c69)
    const s69 = listScenarios.pair69(a.c, a.root, 'x')
    contains(readOf(c69), ['todos', '3', 'Todo', idC, idOf(s69), 'getById'])

    const b = abcBoard()
    const [, b70, c70] = [0, 1, 2].map(i => b.root.todos.at(i))
    const [idB, idC70] = [idOf(b70), idOf(c70)]
    const s70 = listScenarios.pair70(b.c, b.root, 'x')
    const tId = idOf(b.root.todos.at(0))
    contains(readOf(b70), ['todos', '2', 'Todo', idB, idOf(s70), 'getById'])
    const e = readOf(c70)
    contains(e, ['Todo', idC70, 'removed', 'getById'])
    for (const other of [idOf(s70), tId]) expect([other, String(e.message).includes(other)]).toEqual([other, false])

    const d = abcBoard()
    const [a71, b71] = [0, 1].map(i => d.root.todos.at(i))
    const [idA71, idB71] = [idOf(a71), idOf(b71)]
    const x = listScenarios.none71(d.c, d.root, 'x')
    for (const [old, id] of [[a71, idA71], [b71, idB71]] as const) {
      const e71 = readOf(old)
      contains(e71, ['Todo', id, 'removed', 'getById'])
      expect(String(e71.message).includes(idOf(x))).toBe(false)
    }
  })
})

describe('H12b 68.a removal that no replacement caused', () => {
  it('H12b 68. the message gives the type, the $id and the advice, and names neither a place nor a new instance', () => {
    const { c, root } = rigOf(Board, { name: 'b', todos: [todo('a'), todo('b')], archive: [], tags: [] } as any, { inverse: true })
    const removed = root.todos.at(0)
    const id = idOf(removed)
    const other = idOf(root.todos.at(1))
    c.transaction(() => { root.todos.shift() })
    let e: any
    try { void removed.title } catch (x) { e = x }
    contains(e, ['Todo', id, 'getById'])
    expect(String(e.message).includes(other)).toBe(false) // it invents no new instance
    expect(Weapon).toBeDefined()
    expect(weaponInput).toBeDefined()
  })
})
