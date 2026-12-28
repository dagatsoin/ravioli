/**
 * The ids and the default keys across epochs (spec/API.md, choice 71 as lot 2 reads it: EP19, EP20; test 39 is amended by
 * lot 2). The numbers are those of "Tests to write" of choice 71. Public API only, through `any`. Written before the
 * code: red until `fork` and the key that carries the epoch exist (35 and parts of 39 and 41 guard what is today's).
 *
 * FR-T13 and FR-T14 are those of spec/FREE-RANK.md (FR9, a landing), written before its code: red until a landing with
 * no key takes the next free rank; the pin of FR-T13 (a fork given a key stays loud) is green before it.
 * FR-T16 (FR9: the boolean is cleared when the function of the fork throws or refuses) is added to the list of section 5
 * after its review; green before the code, it catches a boolean left set.
 * FR-T17 to FR-T20 are hardening tests owed by the review of the code: written after it, green with it.
 */
import { createContainer, idOf, isAlive, isRefusal, refuse } from '../../src'
import { copyOf, expectCode, idsOf, Pair, Todo, todo } from './fixtures'
import { addTodo, ERig, forkTo, fromHydration, last, nameStep, pair, rig, run, shown } from './epoch-rig'

const nothing = (): undefined => undefined

/** The ids of every todo alive on the rig. */
const live = (r: ERig): string[] => [...idsOf(r.root.todos), ...idsOf(r.root.archive)]

const todoById = (r: ERig, id: string): any => r.root.todos.toArray().find((t: any) => idOf(t) === id)

describe('ids across epochs (choice 71, EP19, EP20)', () => {
  it('35 [EP19] in epoch 0 the ids are those of today: a pinned list on the rig', () => {
    const r = rig('listener')
    expect(addTodo(r, 'a')).toBe('o:1:0')
    expect(addTodo(r, 'b')).toBe('o:2:0')
    const two = r.c.transaction(() => {
      const x = r.c.create(Todo, todo('x'))
      const y = r.c.create(Todo, todo('y'))
      r.root.todos.push(x)
      r.root.todos.push(y)
      return [idOf(x), idOf(y)]
    })
    expect(two).toEqual(['o:3:0', 'o:3:1'])
  })

  it('36 [EP19] after a fork to k: a node made inside the fork has the key <epoch>.<k>, one made by the next step the key <epoch>.<k + 1>', () => {
    const r = rig('listener')
    run(r, 3)
    const inside = r.c.fork(() => addTodo(r, 'in'), { step: 2 })
    expect(inside).toBe('o:1.2:0')
    expect(addTodo(r, 'next')).toBe('o:1.3:0')
    const again = r.c.fork(() => addTodo(r, 'in again'), { step: 5 })
    expect(again).toBe('o:2.5:0')
    expect(addTodo(r, 'next again')).toBe('o:2.6:0')
  })

  it('37 [EP19, EP20] a fork to step 0 of a wire state that holds nodes minted under the keys 1 and 2: the next two steps create nodes with no DUPLICATE_ID, under ids no live node has', () => {
    const r = rig('listener')
    const a = addTodo(r, 'a')
    const b = addTodo(r, 'b')
    expect([a, b]).toEqual(['o:1:0', 'o:2:0'])
    r.saved[2] = copyOf(r.c.getHydration().state)
    r.c.fork(() => { r.c.reconcile(copyOf(r.saved[2])) }, { step: 0 })
    expect(pair(r.c)).toEqual([1, 0])
    const taken = live(r)
    const c = addTodo(r, 'c')
    const d = addTodo(r, 'd')
    expect([c, d]).toEqual(['o:1.1:0', 'o:1.2:0'])
    expect(taken).not.toContain(c)
    expect(taken).not.toContain(d)
    expect(new Set(live(r)).size).toBe(live(r).length)
  })

  it('38 [EP19, EP20] (0, 2) abandoned and (1, 2): two ids; a fork to the saved state of (0, 2) gives a node with the first id, and the second node is dead', () => {
    const r = rig('listener')
    run(r, 1)
    const first = addTodo(r, 'first')
    expect(first).toBe('o:2:0')
    r.saved[2] = copyOf(r.c.getHydration().state)
    forkTo(r, 1)
    const second = addTodo(r, 'second')
    expect(pair(r.c)).toEqual([1, 2])
    expect(second).toBe('o:1.2:0')
    expect(second).not.toBe(first)
    const secondNode = todoById(r, second)
    r.c.fork(() => { r.c.reconcile(copyOf(r.saved[2])) }, { step: 2 })
    expect(idsOf(r.root.todos)).toContain(first)
    expect(idsOf(r.root.todos)).not.toContain(second)
    expect(isAlive(secondNode)).toBe(false)
    expect(todoById(r, first).title).toBe('first')
  })

  it('39 [EP19, amended by lot 2] a key given by the caller gives the same ids in every epoch, and resent after a fork while its nodes live it is DUPLICATE_ID', () => {
    const plain = rig('listener')
    const forked = rig('listener')
    forked.c.fork(nothing, { step: 0 })
    expect(addTodo(plain, 'k', { key: 'k' })).toBe('o:k:0')
    expect(addTodo(forked, 'k', { key: 'k' })).toBe('o:k:0')
    forked.c.fork(nothing, { step: 1 })
    const before = copyOf(forked.c.getHydration())
    expectCode(() => addTodo(forked, 'again', { key: 'k' }), 'DUPLICATE_ID')
    expect(forked.c.getHydration()).toEqual(before)
  })

  it('39b [EP19, amended by lot 2] in epoch 1, a key given as the very number the default would use, batchId + 1: the id carries no epoch', () => {
    const make = (): ERig => {
      const r = rig('listener')
      r.c.fork(nothing, { step: 7 })
      expect(pair(r.c)).toEqual([1, 7])
      return r
    }
    expect(addTodo(make(), 'default')).toBe('o:1.8:0')
    expect(addTodo(make(), 'given', { key: 8 })).toBe('o:8:0')
    // the same number given as text is the caller's too
    expect(addTodo(make(), 'text', { key: '8' })).toBe('o:8:0')
  })

  it('40 [EP17, EP19] a container hydrated in epoch 1 mints at its next step the ids the source mints', () => {
    const r = rig('listener')
    run(r, 3)
    forkTo(r, 2)
    const other = fromHydration(r.c.getHydration())
    const a = addTodo(r, 'x')
    expect(a).toBe('o:1.3:0')
    expect(addTodo(other, 'x')).toBe(a)
    expect(last(other)).toEqual(last(r))
  })

  it('41 [EP19] the same calls on a fresh container of the same origin give the same pairs and the same ids', () => {
    const build = (): any => {
      const r = rig('listener')
      const seen: any[] = []
      seen.push(addTodo(r, 'a'), pair(r.c))
      run(r, 1)
      seen.push(r.c.fork(() => addTodo(r, 'f'), { step: 1 }), pair(r.c))
      seen.push(addTodo(r, 'b'), pair(r.c))
      nameStep(r, 'n')
      seen.push(r.c.fork(() => addTodo(r, 'g'), { step: 0 }), pair(r.c))
      return seen
    }
    const first = build()
    expect(build()).toEqual(first)
    expect(first[2]).toBe('o:1.1:0')
    expect(first[6]).toBe('o:2.0:0')
  })

  it('42 [EP19, EP21] a held step undone in epoch 1: the next step takes its key and its ids, with no DUPLICATE_ID', () => {
    const r = rig('listener')
    run(r, 2)
    forkTo(r, 1)
    const held = r.c.hold(() => addTodo(r, 'held'))
    expect(held).toBe('o:1.2:0')
    expect(r.c.held.undo()).toBe(true)
    expect(pair(r.c)).toEqual([1, 1])
    expect(addTodo(r, 'retried')).toBe(held)
    expect(pair(r.c)).toEqual([1, 2])
  })
})

describe('a landing on a state that holds the ids of its key (FREE-RANK.md, FR9)', () => {
  /** A step under a key given: the state then holds `o:<key>:0`. */
  const holding = (r: ERig, key: string): void => {
    expect(addTodo(r, `held ${key}`, { key })).toBe(`o:${key}:0`)
  }

  it('[FR9] FR-T13: a fork with no key on a state that holds o:1.0:0 lands on (1, 0), its node is o:1.0:1, and the fork batch carries that id', () => {
    const r = rig('listener')
    holding(r, '1.0')
    const id = r.c.fork(() => addTodo(r, 'in'), { step: 0 })
    expect(id).toBe('o:1.0:1')
    expect(pair(r.c)).toEqual([1, 0])
    expect(last(r).patches.filter((p: any) => p.op === 'add').map((p: any) => p.value.$id)).toEqual(['o:1.0:1'])
    expect(live(r)).toContain('o:1.0:0')
    expect(live(r)).toContain('o:1.0:1')
  })

  it('[FR9, FR5] FR-T13 pin, green before the code: a fork given { key: \'k\' } on a state that holds o:k:0 is DUPLICATE_ID, the pair and the state as before', () => {
    const r = rig('listener')
    holding(r, 'k')
    const before = shown(r)
    expectCode(() => r.c.fork(() => addTodo(r, 'in'), { step: 0, key: 'k' }), 'DUPLICATE_ID')
    expect(pair(r.c)).toEqual([0, 1])
    expect(shown(r)).toBe(before)
  })

  it.each(['listener', 'autorun'])('[FR9] FR-T14: a root step given a key, opened by an observer (%s) of the landing commit, stays loud: DUPLICATE_ID to onError, nothing written; the landing took a free rank', observer => {
    const errors: any[] = []
    const r = rig('listener', { onError: (e: unknown) => { errors.push(e) } })
    holding(r, '1.0')
    holding(r, 'k')
    let armed = false
    let asked = 0
    let landed = ''
    const open = (): void => {
      if (!armed) return
      armed = false
      asked++
      landed = shown(r)
      expect(r.c.transaction(() => addTodo(r, 'queued'), { key: 'k' })).toBeUndefined()
    }
    if (observer === 'listener') r.c.subscribe(open)
    else r.c.autorun(() => { void r.root.name; open() })
    armed = true
    const id = r.c.fork(() => { r.root.name = 'forked'; return addTodo(r, 'in') }, { step: 0 })
    expect(id).toBe('o:1.0:1')
    expect(asked).toBe(1)
    expect(errors.map(e => e.code)).toEqual(['DUPLICATE_ID'])
    expect(shown(r)).toBe(landed)
    expect(pair(r.c)).toEqual([1, 0])
  })

  const thrower = (r: ERig): void => {
    expect(() => r.c.fork(() => { r.root.name = 'thrown'; throw new Error('the fork throws') }, { step: 0 })).toThrow('the fork throws')
  }
  const refuser = (r: ERig): void => {
    expect(isRefusal(r.c.fork(() => { r.root.name = 'refused'; return refuse('no') }, { step: 0 }))).toBe(true)
  }

  it.each([['throws', thrower], ['returns a refusal', refuser]] as Array<[string, (r: ERig) => void]>)('[FR9, FR5] FR-T16 pin, green before the code: after a fork with no key whose function %s, a step given a key that meets a held id is DUPLICATE_ID, nothing written', (_name, landing) => {
    const r = rig('listener')
    holding(r, 'k')
    const before = shown(r)
    landing(r)
    expect(shown(r)).toBe(before)
    expectCode(() => addTodo(r, 'after', { key: 'k' }), 'DUPLICATE_ID')
    expect(pair(r.c)).toEqual([0, 1])
    expect(shown(r)).toBe(before)
  })

  /** The keys of the cells of `tags`, from the wire form. */
  const tagKeys = (r: ERig): string[] => r.c.getHydration().state.tags.$list.map((e: any) => e.$id)

  it('[FR9, FR1] FR-T17: the mint of an entry in a landing with no key: plain data pushed on a state that holds o:1.0:0 is the node o:1.0:1', () => {
    const r = rig('listener')
    holding(r, '1.0')
    r.c.fork(() => { r.root.todos.push(todo('plain')) }, { step: 0 })
    expect(pair(r.c)).toEqual([1, 0])
    const born = r.root.todos.at(r.root.todos.length - 1)
    expect(born.title).toBe('plain')
    expect(idOf(born)).toBe('o:1.0:1')
    expect(live(r)).toContain('o:1.0:0')
  })

  it('[FR9, FR3] FR-T17: the mint of a cell in a landing with no key: a primitive pushed into a list that holds the cell o:1.0:0 takes the key o:1.0:1', () => {
    const r = rig('listener')
    r.c.transaction(() => { r.root.tags.push('held') }, { key: '1.0' })
    expect(tagKeys(r)).toContain('o:1.0:0')
    r.c.fork(() => { r.root.tags.push('new') }, { step: 0 })
    expect(pair(r.c)).toEqual([1, 0])
    expect(r.root.tags.toArray().slice(-2)).toEqual(['held', 'new'])
    expect(tagKeys(r).slice(-2)).toEqual(['o:1.0:0', 'o:1.0:1'])
  })

  it('[FR9, FR4] FR-T18: a fork given { step: 0, key: undefined } is a fork with no key: its node is o:1.0:1', () => {
    const r = rig('listener')
    holding(r, '1.0')
    expect(r.c.fork(() => addTodo(r, 'in'), { step: 0, key: undefined })).toBe('o:1.0:1')
    expect(pair(r.c)).toEqual([1, 0])
  })

  it('[FR9, FR5] FR-T19: after a fork with no key whose commit is refused (REQUIRED_SLOT_VACATED), a step given a key that meets a held id is DUPLICATE_ID, nothing written', () => {
    const c: any = createContainer(Pair, { input: { a: todo('a'), b: todo('b') } as any, origin: 'o' })
    const batches: any[] = []
    c.subscribe((b: any) => { batches.push(b) })
    c.transaction(() => { c.root.a = c.create(Todo, todo('held')) }, { key: 'k' })
    expect(idOf(c.root.a)).toBe('o:k:0')
    const read = (): string => JSON.stringify({ h: c.getHydration(), s: c.getSnapshot(), n: batches.length })
    const before = read()
    expectCode(() => c.fork(() => { c.root.a = c.root.b }, { step: 0 }), 'REQUIRED_SLOT_VACATED')
    expect(read()).toBe(before)
    expectCode(() => c.transaction(() => { c.root.a = c.create(Todo, todo('after')) }, { key: 'k' }), 'DUPLICATE_ID')
    expect(pair(c)).toEqual([0, 1])
    expect(read()).toBe(before)
  })

  it('[FR9] FR-T20: a fork with no key asked by an observer while observers are woken is queued, then lands with its node under o:1.0:1', () => {
    const errors: any[] = []
    const r = rig('listener', { onError: (e: unknown) => { errors.push(e) } })
    holding(r, '1.0')
    let armed = false
    let id = ''
    r.c.subscribe(() => {
      if (!armed) return
      armed = false
      expect(r.c.fork(() => { id = addTodo(r, 'queued') }, { step: 0 })).toBeUndefined()
      expect(id).toBe('')
    })
    armed = true
    nameStep(r, 'wake')
    expect(errors).toEqual([])
    expect(id).toBe('o:1.0:1')
    expect(pair(r.c)).toEqual([1, 0])
    expect(live(r)).toContain('o:1.0:1')
  })
})
