/**
 * Transactions and nesting (spec/API.md section 4, "Transactions and nesting", rules T1 to T29; choice 58).
 * `container.transaction(fn, options?)` is the one atomic unit; a nested transaction is a savepoint, undone alone when it
 * is refused (its function returns `refuse(reason)`) or fails (its function throws, or it is doomed); one step, checked at
 * the root. Public API only. Written before the code (lot of the nesting rule): red until `transaction`, `refuse`,
 * `isRefusal` and the new error codes exist. The numbers are those of the list of choice 58.
 *
 * Rigs: `boardRig()` of fixtures.ts (`name` is 'b', `todos` holds t0, t1, t2, `tags` is ['x', 'y']), `Pair` for the
 * required fields.
 */
import { createContainer, CrafterError, idOf, isAlive, isRefusal, list, model, reference, refuse, str } from '../../src'
import { Board, boardRig, byPath, copyOf, expectCode, idsOf, Pair, rigOf, Todo, todo, wireOf } from './fixtures'

const boom = new Error('boom')

/** Runs `fn` and returns what it threw (fails when nothing was thrown). */
function thrownBy(fn: () => unknown): any {
  try {
    fn()
  } catch (e) {
    return e
  }
  throw new Error('nothing was thrown')
}

describe('the call: one name, one value', () => {
  // 1
  it('1. transaction returns what the function returns, root and nested; step no longer exists', () => {
    const { c } = boardRig()
    expect(c.transaction((r: any) => r.todos.length)).toBe(3)
    const value = { the: 'very object' }
    let inner: any
    c.transaction(() => { inner = c.transaction(() => value) })
    expect(inner).toBe(value)
    expect(c.step).toBeUndefined()
  })

  // 2
  it('2. a root transaction whose function returns refuse(reason) is undone, returns that refusal and throws nothing', () => {
    const { c, root, batches } = boardRig()
    let runs = 0
    c.autorun(() => { runs++; void root.name })
    const ids = idsOf(root.todos)
    const first = root.todos.at(0)
    let made: any
    const result = c.transaction(() => {
      root.name = 'x'
      root.tags.push('t')
      root.todos.shift()
      made = refuse('no')
      return made
    })
    expect(result).toBe(made)
    expect(isRefusal(result)).toBe(true)
    expect(result.reason).toBe('no')
    expect(root.name).toBe('b')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expect(idsOf(root.todos)).toEqual(ids)
    expect(root.todos.at(0)).toBe(first)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    expect(runs).toBe(1)
    c.transaction(() => { root.name = 'next' })
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
  })

  // 3
  it('3. refuse is a value: not returned, or returned inside an array, it refuses nothing', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => { root.name = 'x'; refuse('ignored') })
    expect(batches).toHaveLength(1)
    expect(root.name).toBe('x')
    const wrapped = c.transaction(() => { root.name = 'y'; return [refuse('a')] })
    expect(Array.isArray(wrapped)).toBe(true)
    expect(isRefusal(wrapped[0])).toBe(true)
    expect(batches).toHaveLength(2)
    expect(root.name).toBe('y')
    expect(refuse().reason).toBeUndefined()
    expect(isRefusal({ reason: 'x' })).toBe(false)
    expect(isRefusal(null)).toBe(false)
    expect(isRefusal(undefined)).toBe(false)
    expect(isRefusal(true)).toBe(false)
    expect(refuse('a')).not.toBe(refuse('a')) // a new object at each call (T3)
    expect(() => refuse('a')).not.toThrow()
  })
})

describe('a nested transaction: kept, refused, depth', () => {
  // 4
  it('4. a refused nested transaction is undone alone; the enclosing work goes on and commits', () => {
    const { c, root, batches } = boardRig()
    const todos = root.todos.toArray()
    let refusal: any
    c.transaction(() => {
      root.name = 'a'
      refusal = c.transaction(() => {
        root.tags.push('t')
        root.todos.pop()
        return refuse({ code: 'FULL' })
      })
      expect(root.tags.toArray()).toEqual(['x', 'y'])
      expect(root.todos.length).toBe(3)
      root.todos.toArray().forEach((t: any, i: number) => expect(t).toBe(todos[i]))
      root.tags.push('n')
    })
    expect(isRefusal(refusal)).toBe(true)
    expect(refusal.reason).toEqual({ code: 'FULL' })
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
    const patches = byPath(batches[0].patches)
    expect(patches).toHaveLength(2)
    expect(patches.find((p: any) => p.path === '/name')).toEqual({ op: 'replace', path: '/name', value: 'a' })
    expect(patches.find((p: any) => p.path !== '/name')).toEqual(expect.objectContaining({ op: 'add', value: 'n' }))
    expect(root.tags.toArray()).toEqual(['x', 'y', 'n'])
  })

  // 5
  it('5. the oracle: same batch, inverse, hydration and ids as the same root transaction without the refused one', () => {
    const run = (withNested: boolean): { batches: any[]; hydration: any; lastId: string } => {
      const { c, root, batches } = boardRig({ inverse: true, origin: 'p' })
      c.transaction(() => {
        root.name = 'w'
        root.tags.push('u')
        if (withNested) {
          c.transaction(() => {
            root.todos.push(c.create(Todo, todo('n1')))
            root.todos.push(c.create(Todo, todo('n2')))
            root.archive.push(root.todos.shift())
            root.todos.swap(0, 1)
            root.scores.set('k', 1)
            return refuse('no')
          })
        }
        root.todos.push(c.create(Todo, todo('last')))
      }, { key: 'k' })
      return { batches, hydration: wireOf(c), lastId: idOf(root.todos.at(root.todos.length - 1)) }
    }
    const a = run(true)
    const b = run(false)
    expect(a.batches).toEqual(b.batches)
    expect(a.batches).toHaveLength(1)
    expect(a.batches[0].inverse.length).toBeGreaterThan(0)
    expect(a.hydration).toEqual(b.hydration)
    expect(a.lastId).toBe(b.lastId)
  })

  // 6
  it('6. a kept nested transaction is undone with the enclosing one when that one is refused', () => {
    const { c, root, batches } = boardRig()
    let outerResult: any
    c.transaction(() => {
      outerResult = c.transaction(() => {
        c.transaction(() => { root.name = 'in' })
        expect(root.name).toBe('in')
        return refuse('outer')
      })
      expect(root.name).toBe('b')
    })
    expect(isRefusal(outerResult)).toBe(true)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  // 7
  it('7. returning the refusal of an inner transaction refuses the outer one too', () => {
    const { c, root, batches } = boardRig()
    let inner: any
    const result = c.transaction(() => {
      root.name = 'a'
      return c.transaction(() => { inner = refuse('deep'); return inner })
    })
    expect(result).toBe(inner)
    expect(root.name).toBe('b')
    expect(batches).toHaveLength(0)
  })

  // 8
  it('8. depth: a refusal three levels down undoes its own level only', () => {
    const { c, root, batches } = boardRig()
    c.transaction(() => {
      root.name = 'l1'
      c.transaction(() => {
        root.tags.push('l2')
        c.transaction(() => {
          root.todos.at(0).title = 'l3'
          return refuse('deepest')
        })
        expect(root.todos.at(0).title).toBe('t0')
      })
    })
    expect(batches).toHaveLength(1)
    expect(root.name).toBe('l1')
    expect(root.tags.toArray()).toEqual(['x', 'y', 'l2'])
    expect(root.todos.at(0).title).toBe('t0')
    expect(batches[0].patches).toHaveLength(2)
  })
})

describe('errors', () => {
  // 9
  it('9. an error thrown in a nested transaction undoes it and is rethrown as it is; caught, the root commits the rest', () => {
    const { c, root, batches } = boardRig()
    let caught: any
    c.transaction(() => {
      root.name = 'a'
      try {
        c.transaction(() => { root.tags.push('t'); throw boom })
      } catch (e) {
        caught = e
      }
    })
    expect(caught).toBe(boom)
    expect(batches).toHaveLength(1)
    expect(root.name).toBe('a')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
  })

  // 10
  it('10. uncaught, the error undoes every level and the root transaction rethrows it', () => {
    const { c, root, batches } = boardRig()
    expect(() => c.transaction(() => {
      root.name = 'a'
      c.transaction(() => {
        root.tags.push('t')
        c.transaction(() => { root.todos.pop(); throw boom })
      })
    })).toThrow(boom)
    expect(root.name).toBe('b')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expect(root.todos.length).toBe(3)
    expect(c.batchId).toBe(0)
    expect(batches).toHaveLength(0)
    c.transaction(() => { root.name = 'next' })
    expect(batches).toHaveLength(1)
    expect(batches[0].id).toBe(1)
  })

  // 11
  it('11. an invalid write left uncaught in a nested transaction and caught by the enclosing one: the enclosing one goes on', () => {
    const { c, root, batches } = boardRig()
    let caught: any
    c.transaction(() => {
      root.name = 'a'
      try {
        c.transaction(() => { root.tags.push('t'); root.name = 5 })
      } catch (e) {
        caught = e
      }
    })
    expect(caught).toBeInstanceOf(CrafterError)
    expect(caught.code).toBe('INVALID_VALUE')
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/name', value: 'a' }])
    expect(root.tags.toArray()).toEqual(['x', 'y'])
  })

  // 12
  it('12. an invalid write caught inside the root transaction dooms it: TRANSACTION_DOOMED, nothing kept', () => {
    const { c, root, batches } = boardRig()
    expectCode(() => c.transaction(() => {
      try { root.name = 5 } catch (e) { /* caught */ }
      root.tags.push('t')
    }), 'TRANSACTION_DOOMED')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expect(root.name).toBe('b')
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  // 13
  it('13. an invalid write caught inside a nested transaction dooms that one only', () => {
    const { c, root, batches } = boardRig()
    let code: string | undefined
    c.transaction(() => {
      root.name = 'a'
      try {
        c.transaction(() => {
          root.tags.push('t')
          try { root.name = 5 } catch (e) { /* caught */ }
          root.tags.push('u')
        })
      } catch (e: any) {
        code = e.code
      }
      root.tags.push('n')
    })
    expect(code).toBe('TRANSACTION_DOOMED')
    expect(batches).toHaveLength(1)
    expect(root.name).toBe('a')
    expect(root.tags.toArray()).toEqual(['x', 'y', 'n'])
  })

  // 14
  it('14. TRANSACTION_DOOMED left uncaught by the enclosing function refuses the root with that code', () => {
    const { c, root, batches } = boardRig()
    expectCode(() => c.transaction(() => {
      root.name = 'a'
      c.transaction(() => {
        root.tags.push('t')
        try { root.name = 5 } catch (e) { /* caught */ }
      })
    }), 'TRANSACTION_DOOMED')
    expect(root.name).toBe('b')
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
  })

  // 15
  it('15. a doomed transaction whose function returns a refusal is refused as any other', () => {
    const { c, root, batches } = boardRig()
    let nested: any
    const rootResult = c.transaction(() => {
      root.name = 'a'
      nested = c.transaction(() => {
        try { root.name = 5 } catch (e) { /* caught */ }
        return refuse('bad')
      })
      expect(root.name).toBe('a')
    })
    expect(rootResult).toBeUndefined()
    expect(isRefusal(nested)).toBe(true)
    expect(nested.reason).toBe('bad')
    expect(batches).toHaveLength(1)
    const doomedRoot = c.transaction(() => {
      try { root.name = 5 } catch (e) { /* caught */ }
      return refuse('bad')
    })
    expect(isRefusal(doomedRoot)).toBe(true)
    expect(root.name).toBe('a')
    expect(batches).toHaveLength(1)
  })

  // 16
  it('16. a doomed transaction whose function throws rethrows that error, not TRANSACTION_DOOMED', () => {
    const { c, root } = boardRig()
    expect(() => c.transaction(() => {
      try { root.name = 5 } catch (e) { /* caught */ }
      throw boom
    })).toThrow(boom)
    let caught: any
    c.transaction(() => {
      try {
        c.transaction(() => {
          try { root.name = 5 } catch (e) { /* caught */ }
          throw boom
        })
      } catch (e) {
        caught = e
      }
    })
    expect(caught).toBe(boom)
  })

  // 17
  it('17. create() of what is not a shape, caught in a nested transaction, dooms that one only', () => {
    const { c, root, batches } = boardRig()
    let inside: any
    let outside: any
    c.transaction(() => {
      root.name = 'a'
      try {
        c.transaction(() => {
          try { c.create(str as any, {}) } catch (e) { inside = e }
        })
      } catch (e) {
        outside = e
      }
    })
    expect(inside).toBeInstanceOf(CrafterError)
    expect(inside.code).toBe('SCHEMA_ERROR')
    expect(outside.code).toBe('TRANSACTION_DOOMED')
    expect(batches).toHaveLength(1)
    expect(root.name).toBe('a')
  })
})

describe('commit checks: once, at the end of the root', () => {
  const pairRig = (): any => rigOf(Pair, { a: todo('a'), b: todo('b') } as any)

  // 18
  it('18. a nested transaction may leave a required field empty: the check is made once, at the end of the root', () => {
    const { c, root, batches } = pairRig()
    c.transaction(() => {
      expect(() => c.transaction(() => { root.a = root.b })).not.toThrow()
      expect(root.b).toBeNull()
      root.b = c.create(Todo, todo('filled'))
    })
    expect(batches).toHaveLength(1)
    expect(root.a.title).toBe('b')
    expect(root.b.title).toBe('filled')
  })

  // 19
  it('19. left empty until the end: REQUIRED_SLOT_VACATED, thrown by the root call, not by the nested one', () => {
    const { c, root, batches } = pairRig()
    let nestedThrew = false
    expectCode(() => c.transaction(() => {
      try { c.transaction(() => { root.a = root.b }) } catch (e) { nestedThrew = true }
    }), 'REQUIRED_SLOT_VACATED')
    expect(nestedThrew).toBe(false)
    expect(batches).toHaveLength(0)
    expect(root.a.title).toBe('a')
    expect(root.b.title).toBe('b')
  })

  // 20
  it('20. a vacancy made in a refused nested transaction is undone: the root commits, and b is the same instance', () => {
    const { c, root, batches } = pairRig()
    const b = root.b
    c.transaction(() => {
      root.a.title = 'edited'
      c.transaction(() => { root.a = root.b; return refuse('no') })
      expect(root.b).toBe(b)
    })
    expect(batches).toHaveLength(1)
    expect(root.b).toBe(b)
    expect(root.a.title).toBe('edited')
  })

  // 21
  it('21. a reference whose target a nested transaction removed is judged at the end of the root', () => {
    const Person = model('Person', { name: str })
    const Mentor = model('Mentor', { who: reference(Person) })
    const Team = model('Team', { people: list(Person), mentors: list(Mentor) })
    const make = (): any => {
      const r = rigOf(Team, { people: [{ name: 'ann' }, { name: 'bob' }] } as any)
      const ann = r.root.people.at(0)
      r.c.transaction(() => { r.root.mentors.push(r.c.create(Mentor, { who: { $ref: idOf(ann) } })) })
      r.batches.length = 0
      return { ...r, ann }
    }
    const refused = make()
    let nestedThrew = false
    expectCode(() => refused.c.transaction(() => {
      try { refused.c.transaction(() => { refused.root.people.shift() }) } catch (e) { nestedThrew = true }
    }), 'DANGLING_REFERENCE')
    expect(nestedThrew).toBe(false)
    expect(refused.root.people.length).toBe(2)
    const fine = make()
    fine.c.transaction(() => {
      fine.c.transaction(() => { fine.root.people.shift() })
      fine.root.people.unshift(fine.ann) // the target is back before the end: a move, not a deletion
    })
    expect(fine.root.mentors.at(0).who).toBe(fine.ann)
    expect(fine.root.people.at(0)).toBe(fine.ann)
  })
})

describe('instances and ids', () => {
  // 22
  it('22. an instance created in an abandoned transaction is dead at once, inside the root', () => {
    const { c, root } = boardRig()
    c.transaction(() => {
      let created: any
      c.transaction(() => {
        created = c.create(Todo, todo('z'))
        root.todos.push(created)
        return refuse('no')
      })
      expect(isAlive(created)).toBe(false)
      expectCode(() => created.title, 'DEAD_INSTANCE')
      expect(root.todos.length).toBe(3)
      expect(root.todos.indexOf(created)).toBe(-1)
    })
    expect(root.todos.length).toBe(3)
  })

  // 23
  it('23. an instance removed in an abandoned transaction is alive and in place, the same object', () => {
    const { c, root } = boardRig()
    const [t0, t1] = root.todos.toArray()
    const id = idOf(t0)
    c.transaction(() => {
      c.transaction(() => { root.todos.shift(); root.archive.push(t1); return refuse('no') })
      expect(isAlive(t0)).toBe(true)
      expect(root.todos.at(0)).toBe(t0)
      expect(root.todos.at(1)).toBe(t1)
      expect(idOf(t0)).toBe(id)
      expect(root.archive.length).toBe(1)
    })
    expect(root.todos.at(0)).toBe(t0)
    expect(isAlive(t0)).toBe(true)
  })

  // 24
  it('24. the ranks of an abandoned transaction are given back', () => {
    const { c, root } = boardRig({ origin: 'p' })
    let dead: any[] = []
    c.transaction(() => {
      root.todos.push(c.create(Todo, todo('r0')))
      c.transaction(() => {
        dead = [c.create(Todo, todo('d1')), c.create(Todo, todo('d2'))]
        dead.forEach(d => root.todos.push(d))
        return refuse('no')
      })
      root.todos.push(c.create(Todo, todo('r1')))
    }, { key: 'k' })
    expect(idOf(root.todos.at(3))).toBe('p:k:0')
    expect(idOf(root.todos.at(4))).toBe('p:k:1')
    expect(root.todos.length).toBe(5)
    for (const d of dead) {
      expect(isAlive(d)).toBe(false)
      expectCode(() => idOf(d), 'DEAD_INSTANCE')
    }
  })

  // 25
  it('25. the same ranks come back after a throw that is caught and after a doom', () => {
    const idsAfter = (how: 'throw' | 'doom'): string[] => {
      const { c, root } = boardRig({ origin: 'p' })
      c.transaction(() => {
        root.todos.push(c.create(Todo, todo('r0')))
        try {
          c.transaction(() => {
            root.todos.push(c.create(Todo, todo('d1')))
            root.todos.push(c.create(Todo, todo('d2')))
            if (how === 'throw') throw boom
            try { root.name = 5 } catch (e) { /* caught */ }
          })
        } catch (e) { /* caught */ }
        root.todos.push(c.create(Todo, todo('r1')))
      }, { key: 'k' })
      return [idOf(root.todos.at(3)), idOf(root.todos.at(4))]
    }
    expect(idsAfter('throw')).toEqual(['p:k:0', 'p:k:1'])
    expect(idsAfter('doom')).toEqual(['p:k:0', 'p:k:1'])
  })

  // 26
  it('26. a move, a swap and a move across lists made in an abandoned transaction: every node is back at its place with its id and its descendants', () => {
    const { c, root } = boardRig()
    const before = idsOf(root.todos)
    const archived = idsOf(root.archive)
    c.transaction(() => {
      const hydration = wireOf(c)
      const nodes = root.todos.toArray()
      c.transaction(() => {
        root.todos.swap(0, 2)
        root.archive.push(root.todos.shift())
        root.todos.push(root.archive.at(0))
        root.todos.move(0, 1)
        return refuse('no')
      })
      expect(wireOf(c)).toEqual(hydration)
      expect(idsOf(root.todos)).toEqual(before)
      expect(idsOf(root.archive)).toEqual(archived)
      root.todos.toArray().forEach((t: any, i: number) => expect(t).toBe(nodes[i]))
    })
  })

  // 27
  it('27. map and set keys set and deleted in an abandoned transaction are back, in their order', () => {
    const { c, root } = boardRig()
    c.transaction(() => { root.scores.set('a', 1); root.scores.set('b', 2); root.labels.add('red'); root.labels.add('blue') })
    c.transaction(() => {
      c.transaction(() => {
        root.scores.delete('a')
        root.scores.set('c', 3)
        root.scores.set('b', 9)
        root.labels.delete('red')
        root.labels.add('green')
        return refuse('no')
      })
      expect(Array.from(root.scores.keys())).toEqual(['a', 'b'])
      expect(root.scores.get('b')).toBe(2)
      expect(Array.from(root.labels.values())).toEqual(['red', 'blue'])
    })
  })

  // 28
  it('28. an entry assigned in an abandoned transaction (choice 55) leaves the nodes in place as they were', () => {
    const { c, root, batches } = boardRig()
    const [t0, t1, t2] = root.todos.toArray()
    batches.length = 0
    let created: any
    c.transaction(() => {
      c.transaction(() => {
        // t0 kept (edited), t1 dropped, t2 kept, one node created
        root.todos = [{ $id: idOf(t0), title: 'edited', done: false }, { $id: idOf(t2), title: 't2', done: false }, todo('new')]
        created = root.todos.at(2)
        return refuse('no')
      })
      expect(root.todos.length).toBe(3)
      expect(root.todos.at(0)).toBe(t0)
      expect(root.todos.at(1)).toBe(t1)
      expect(root.todos.at(2)).toBe(t2)
      expect(t0.title).toBe('t0')
      expect(isAlive(t1)).toBe(true)
      expect(isAlive(created)).toBe(false)
    })
    expect(batches).toHaveLength(0)
  })
})

describe('other callers', () => {
  const board = (errors: unknown[]): any => {
    const container: any = createContainer(Board, {
      input: { name: 'b', todos: [todo('t0')], archive: [], tags: ['x', 'y'] } as any,
      onError: (e: unknown) => { errors.push(e) },
    })
    const batches: any[] = []
    container.subscribe((b: any) => batches.push(b))
    return { c: container, root: container.root, batches }
  }

  // 29
  it('29. a queued transaction that returns a refusal is undone and silent; one that throws goes to onError', () => {
    const errors: unknown[] = []
    const { c, root, batches } = board(errors)
    let armed = false
    let queued: any = 'unset'
    let mode: 'refuse' | 'throw' = 'refuse'
    c.autorun(() => {
      void root.name
      if (!armed) return
      queued = c.transaction(() => {
        root.tags.push('q')
        if (mode === 'throw') throw boom
        return refuse('no')
      })
    })
    armed = true
    c.transaction(() => { root.name = 'a' })
    expect(queued).toBeUndefined()
    expect(errors).toHaveLength(0)
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expect(batches).toHaveLength(1)
    expect(c.batchId).toBe(1)
    mode = 'throw'
    c.transaction(() => { root.name = 'b2' })
    expect(errors).toEqual([boom])
    expect(root.tags.toArray()).toEqual(['x', 'y'])
    expect(batches).toHaveLength(2)
  })

  // 30
  it('30. transaction called from the function of a computed read inside a transaction: TRANSACTION_IN_COMPUTED', () => {
    const { c, root, batches } = boardRig()
    const comp = c.computed(() => c.transaction(() => root.name))
    c.transaction(() => {
      root.name = 'x'
      const e = thrownBy(() => comp.get())
      expect(e).toBeInstanceOf(CrafterError)
      expect(e.code).toBe('TRANSACTION_IN_COMPUTED')
      root.tags.push('t') // the enclosing transaction is not doomed
    })
    expect(batches).toHaveLength(1)
    expect(root.name).toBe('x')
    expect(root.tags.toArray()).toEqual(['x', 'y', 't'])
  })
})

// ---- choice 61 (arbitration of the review of 1ce82c9): tests 60 to 65 and the guard tests of TRANSACTION-REVIEW-FABLE.md ----

const Person = model('Person', { name: str })
const Mentor = model('Mentor', {
  lo: reference(Person, { onDelete: 'nullify' }),
  hi: reference(Person, { onDelete: 'nullify' }),
})
const Team = model('Team', { people: list(Person), mentors: list(Mentor) })
const PEOPLE = { people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cy' }] }

/** Three mentors (`lo` set, ids p:k:0 to p:k:2), created in one transaction, all pointing at `bob`; no batch kept. */
function mentorRig(): any {
  const r: any = rigOf(Team, copyOf(PEOPLE), { origin: 'p', inverse: true })
  const target = r.root.people.at(1)
  r.c.transaction(() => {
    for (let i = 0; i < 3; i++) r.root.mentors.push(r.c.create(Mentor, { lo: { $ref: idOf(target) } }))
  }, { key: 'k' })
  r.batches.length = 0
  return { ...r, target, other: r.root.people.at(0) }
}

/** The paths of the `replace <path> null` patches of a batch, in the order of the batch. */
const nulledPaths = (batch: any): string[] =>
  batch.patches.filter((p: any) => p.op === 'replace' && p.value === null).map((p: any) => p.path)

const loPaths = (ids: string[]): string[] => ids.slice().sort().map(id => `/mentors/${id}/lo`)

describe('choice 61, point 1: the order of the nullify writes is fixed by the ids', () => {
  // 60
  it('60. nullify sets the referrers of a removed target to null in the order of their ids, then of their fields, whatever the order in which the references were written', () => {
    const { c, root, batches } = rigOf(Team, copyOf(PEOPLE), { origin: 'p' }) as any
    c.transaction(() => { root.mentors.push(c.create(Mentor, {})) }, { key: 'b' })
    c.transaction(() => { root.mentors.push(c.create(Mentor, {})) }, { key: 'a' })
    c.transaction(() => { for (let i = 0; i < 11; i++) root.mentors.push(c.create(Mentor, {})) }, { key: 'k' })
    const ids: string[] = root.mentors.toArray().map((m: any) => idOf(m))
    expect(ids).toEqual(['p:b:0', 'p:a:0', ...Array.from({ length: 11 }, (_, i) => `p:k:${i}`)])
    const target = root.people.at(1)
    const reversed = root.mentors.toArray().sort((x: any, y: any) => (idOf(x) < idOf(y) ? 1 : -1)) // the reverse of the id order
    c.transaction(() => { for (const m of reversed) { m.hi = target; m.lo = target } }) // the field `hi` before `lo`
    batches.length = 0
    c.transaction(() => { root.people.splice(1, 1) })
    const sorted = ids.slice().sort()
    expect(sorted.slice(0, 2)).toEqual(['p:a:0', 'p:b:0'])
    expect(sorted.indexOf('p:k:10')).toBeLessThan(sorted.indexOf('p:k:9')) // strings, by code units
    expect(nulledPaths(batches[0])).toEqual(sorted.flatMap(id => [`/mentors/${id}/hi`, `/mentors/${id}/lo`]))
    expect(root.mentors.toArray().every((m: any) => m.lo === null && m.hi === null)).toBe(true)
  })

  // 61
  it('61. a refused root transaction that removes and writes back a reference leaves no trace in the order of a later nullify', () => {
    for (const how of ['refuse', 'throw'] as const) {
      const a = mentorRig()
      const b = mentorRig()
      const act = (): unknown => a.c.transaction(() => {
        const m = a.root.mentors.at(0)
        m.lo = a.other // retargeted away
        m.lo = a.target // and back: its place in the index of the target was the first
        if (how === 'throw') throw boom
        return refuse('no')
      })
      if (how === 'throw') expect(act).toThrow(boom)
      else expect(isRefusal(act())).toBe(true)
      expect(a.batches).toHaveLength(0)
      a.c.transaction(() => { a.root.people.splice(1, 1) })
      b.c.transaction(() => { b.root.people.splice(1, 1) })
      const ids = a.root.mentors.toArray().map((m: any) => idOf(m))
      expect(nulledPaths(a.batches[0])).toEqual(loPaths(ids))
      expect(a.batches).toEqual(b.batches)
    }
  })

  // 62
  it('62. the oracle with references: an abandoned transaction that removes and writes back references gives the same batch as the root without it', () => {
    const run = (withNested: boolean): { batches: any[]; hydration: any } => {
      const r = mentorRig()
      r.c.transaction(() => {
        if (withNested) {
          r.c.transaction(() => {
            r.root.mentors.at(0).lo = r.other
            r.root.mentors.at(0).lo = r.target
            r.root.mentors.at(1).lo = null
            r.root.mentors.at(1).lo = r.target
            return refuse('no')
          })
        }
        r.root.people.splice(1, 1) // the target is removed by the root, after the nested call
      })
      return { batches: r.batches, hydration: wireOf(r.c) }
    }
    const a = run(true)
    const b = run(false)
    expect(a.batches).toHaveLength(1)
    expect(a.batches).toEqual(b.batches)
    expect(a.hydration).toEqual(b.hydration)
    expect(nulledPaths(a.batches[0])).toEqual(loPaths(['p:k:0', 'p:k:1', 'p:k:2']))
  })

  // 63
  it('63. a container built from the hydration of another gives the same batch for the removal of a target', () => {
    const a = mentorRig()
    // a committed history that puts the first referrer last in the order of the writes
    a.c.transaction(() => { a.root.mentors.at(0).lo = a.other })
    a.c.transaction(() => { a.root.mentors.at(0).lo = a.target })
    const replica: any = createContainer(Team, { hydration: copyOf(a.c.getHydration()), origin: 'p', inverse: true })
    const got: any[] = []
    replica.subscribe((x: any) => got.push(x))
    a.batches.length = 0
    a.c.transaction(() => { a.root.people.splice(1, 1) })
    replica.transaction((root: any) => { root.people.splice(1, 1) })
    expect(nulledPaths(a.batches[0])).toEqual(loPaths(['p:k:0', 'p:k:1', 'p:k:2']))
    expect(got[0].patches).toEqual(a.batches[0].patches)
  })
})

describe('choice 61, point 2: the mark of a refusal is Symbol.for(\'crafter.refusal\'), isRefusal never throws', () => {
  /** a copy of the package of its own: its `refuse` and its `isRefusal` are not those of the test file */
  const loadCopy = (): any => {
    let copy: any
    jest.isolateModules(() => { copy = require('../../src') })
    return copy
  }

  // 64
  it('64. a refusal made by another copy of the package refuses the transaction', () => {
    const A = loadCopy()
    const B = loadCopy()
    expect(A.refuse).not.toBe(B.refuse) // two copies
    const Box = B.model('Box', { n: B.num, tags: B.list(B.str) })
    const c: any = B.createContainer(Box, { input: { n: 1, tags: [] } })
    const batches: any[] = []
    c.subscribe((b: any) => batches.push(b))
    const alien = A.refuse('from A')
    // a root transaction
    const rootResult = c.transaction((r: any) => { r.n = 2; r.tags.push('t'); return alien })
    expect(rootResult === alien).toBe(true)
    expect(c.root.n).toBe(1)
    expect(c.root.tags.length).toBe(0)
    expect(batches).toHaveLength(0)
    expect(c.batchId).toBe(0)
    // a nested transaction: undone alone, the refusal is returned
    let inner: any
    c.transaction((r: any) => {
      r.n = 5
      inner = c.transaction(() => { r.tags.push('u'); return A.refuse('inner') })
      expect(r.tags.length).toBe(0)
      expect(r.n).toBe(5)
    })
    expect(inner.reason).toBe('inner')
    expect(c.root.n).toBe(5)
    expect(batches).toHaveLength(1)
    // each copy recognises the refusal of the other, and the refusal shows one key
    expect(A.isRefusal(B.refuse('x'))).toBe(true)
    expect(B.isRefusal(A.refuse('y'))).toBe(true)
    expect(B.isRefusal(alien)).toBe(true)
    expect(Object.keys(A.refuse('z'))).toEqual(['reason'])
    expect(Object.keys(B.refuse('z'))).toEqual(['reason'])
    expect(A.isRefusal({ reason: 'x' })).toBe(false)
  })

  const hostile = (): any => new Proxy({}, {
    get() { throw new Error('get trap') },
    getPrototypeOf() { throw new Error('getPrototypeOf trap') },
    has() { throw new Error('has trap') },
  })
  const revoked = (): any => {
    const { proxy, revoke } = Proxy.revocable({}, {})
    revoke()
    return proxy
  }

  // 65
  it('65. isRefusal never throws: a transaction that returns a revoked proxy, or a proxy whose get trap throws, is kept and returns that value', () => {
    for (const make of [revoked, hostile]) {
      expect(() => isRefusal(make())).not.toThrow()
      expect(isRefusal(make())).toBe(false)
      const { c, root, batches } = boardRig()
      const v = make()
      // root
      const out = c.transaction(() => { root.name = 'x'; return v })
      expect(out === v).toBe(true)
      expect(root.name).toBe('x')
      expect(batches).toHaveLength(1)
      // nested, kept; then a nested refusal in the same root, undone alone (the level of the first was closed)
      let inner: any
      let refused: any
      c.transaction(() => {
        root.name = 'y'
        inner = c.transaction(() => { root.tags.push('t'); return v })
        refused = c.transaction(() => { root.tags.push('u'); return refuse('no') })
        expect(root.tags.toArray()).toEqual(['x', 'y', 't'])
      })
      expect(inner === v).toBe(true)
      expect(isRefusal(refused)).toBe(true)
      expect(root.name).toBe('y')
      expect(root.tags.toArray()).toEqual(['x', 'y', 't'])
      expect(batches).toHaveLength(2)
      expect(c.batchId).toBe(2)
    }
  })
})

describe('choice 61, point 4: the field log of a nested transaction is bounded', () => {
  // guard 4 of the review (the one test allowed to read an internal: core.fTop and core.fLimit)
  it('the field log of a nested transaction is bounded by its slots, not by its writes (two fields in turn, 200 000 times)', () => {
    for (const end of ['refuse', 'keep'] as const) {
      const { c, root } = boardRig()
      const core = c.core
      const t0 = root.todos.at(0)
      const title0 = t0.title
      const done0 = t0.done
      c.transaction(() => {
        const result = c.transaction(() => {
          for (let i = 0; i < 200000; i++) {
            t0.title = `v${i}`
            t0.done = !t0.done
          }
          expect(core.fTop).toBeLessThan(40000) // 4 entries of 4 words per slot at most, not 800 000
          expect(typeof core.fLimit).toBe('number')
          expect(core.fTop).toBeLessThanOrEqual(4 * (core.fLimit + 1))
          return end === 'refuse' ? refuse('no') : undefined
        })
        if (end === 'refuse') {
          expect(isRefusal(result)).toBe(true)
          expect(t0.title).toBe(title0) // both fields have their values of before
          expect(t0.done).toBe(done0)
        } else {
          expect(t0.title).toBe('v199999')
          expect(t0.done).toBe(done0) // an even number of toggles
        }
      })
      expect(t0.title).toBe(end === 'refuse' ? title0 : 'v199999')
    }
  })

  it('10 000 kept nested transactions of two writes inside one nested transaction: the same bound; the outer one refused gives the state of before', () => {
    const { c, root, batches } = boardRig()
    const core = c.core
    const t0 = root.todos.at(0)
    c.transaction(() => {
      const result = c.transaction(() => {
        for (let i = 0; i < 10000; i++) {
          c.transaction(() => { t0.title = `w${i}`; t0.done = !t0.done })
        }
        expect(core.fTop).toBeLessThan(40000)
        expect(typeof core.fLimit).toBe('number')
        expect(core.fTop).toBeLessThanOrEqual(4 * (core.fLimit + 1))
        expect(t0.title).toBe('w9999')
        return refuse('no')
      })
      expect(isRefusal(result)).toBe(true)
      expect(t0.title).toBe('t0')
      expect(t0.done).toBe(false)
    })
    expect(batches).toHaveLength(0) // the root changed nothing
  })

  it('a long loop in a nested level then kept: the result is exact in the batch', () => {
    const { c, root, batches } = boardRig({ inverse: true })
    const t0 = root.todos.at(0)
    c.transaction(() => {
      c.transaction(() => {
        for (let i = 0; i < 20000; i++) { t0.title = `v${i}`; root.name = `n${i}` }
      })
    })
    expect(batches).toHaveLength(1)
    expect(batches[0].patches).toHaveLength(2)
    expect(batches[0].inverse).toHaveLength(2)
    expect(t0.title).toBe('v19999')
    expect(root.name).toBe('n19999')
  })
})

describe('guard tests of the review of the transaction lot (no change of contract)', () => {
  const stepsOf = (ranks: boolean): string[] => {
    const { c, root } = boardRig({ origin: 'p' })
    c.transaction(() => {
      root.todos.push(c.create(Todo, todo('r0')))
      c.transaction(() => {
        c.transaction(() => { root.todos.push(c.create(Todo, todo('kept inside'))) }) // kept, inside the one that is refused
        root.todos.push(c.create(Todo, todo('d2')))
        return refuse('no')
      })
      root.todos.push(c.create(Todo, todo('r1')))
    }, { key: 'k' })
    return ranks ? [idOf(root.todos.at(3)), idOf(root.todos.at(4))] : []
  }

  // 7 of section 5
  it('ranks with a kept inner transaction inside an abandoned outer one: the next id takes the rank the outer one started at', () => {
    expect(stepsOf(true)).toEqual(['p:k:0', 'p:k:1'])
  })

  // 6 of section 5
  it('64 insertions at one place, reverse() and sort() in an abandoned transaction: order, ids and the same batch as the twin without it', () => {
    const run = (withNested: boolean): { batches: any[]; ids: string[]; hydration: any } => {
      const { c, root, batches } = boardRig({ inverse: true, origin: 'p' })
      c.transaction(() => {
        root.tags.push('z')
        if (withNested) {
          c.transaction(() => {
            for (let i = 0; i < 64; i++) root.todos.insert(1, c.create(Todo, todo(`n${i}`)))
            root.todos.reverse()
            root.todos.sort((x: any, y: any) => (x.title < y.title ? -1 : x.title > y.title ? 1 : 0))
            root.archive.reverse()
            return refuse('no')
          })
        }
        root.todos.push(c.create(Todo, todo('last')))
      }, { key: 'k' })
      return { batches, ids: idsOf(root.todos), hydration: wireOf(c) }
    }
    const a = run(true)
    const b = run(false)
    expect(a.ids).toEqual(b.ids)
    expect(a.batches).toEqual(b.batches)
    expect(a.hydration).toEqual(b.hydration)
  })

  // 8 of section 5
  it('lastBatch under alwaysEmit with abandons equals the batch the twin with a subscriber received', () => {
    const input = (): any => ({ name: 'b', todos: [todo('t0'), todo('t1'), todo('t2')], archive: [], tags: ['x', 'y'] })
    const a: any = createContainer(Board, { input: input(), origin: 'o', inverse: true, alwaysEmit: true } as any)
    const b: any = createContainer(Board, { input: input(), origin: 'o', inverse: true } as any)
    const got: any[] = []
    b.subscribe((x: any) => got.push(x))
    const step = (c: any): void => {
      c.transaction((root: any) => {
        root.name = 'w'
        c.transaction(() => { root.tags.push('gone'); root.todos.shift(); return refuse('no') })
        try { c.transaction(() => { root.tags.push('gone2'); throw boom }) } catch (e) { /* caught */ }
        root.todos.push(c.create(Todo, todo('new')))
      }, { key: 'k' })
    }
    step(a)
    step(b)
    expect(got).toHaveLength(1)
    expect(a.lastBatch).toEqual(got[0])
    const refusedRoot = (c: any): unknown => c.transaction((root: any) => { root.name = 'zz'; return refuse('no') })
    refusedRoot(a)
    refusedRoot(b)
    expect(a.lastBatch).toEqual(got[0]) // a refused root leaves lastBatch alone
    expect(got).toHaveLength(1)
  })

  // 5 of section 5
  it('a slot set to null, replaced or deleted in an abandoned inner transaction: the objects are alive at their place, the same instances', () => {
    const { c, root } = rigOf(Board, {
      name: 'b', todos: [todo('t0')], archive: [], tags: [], pinned: todo('pin'), byKey: { first: todo('f'), second: todo('s') },
    })
    const pinned = root.pinned
    const first = root.byKey.get('first')
    const second = root.byKey.get('second')
    const t0 = root.todos.at(0)
    const hydration = wireOf(c)
    c.transaction(() => {
      c.transaction(() => {
        root.pinned = null
        root.pinned = c.create(Todo, todo('other pin'))
        root.byKey.set('first', c.create(Todo, todo('replaced')))
        root.byKey.delete('second')
        return refuse('no')
      })
      expect(isAlive(pinned)).toBe(true)
      expect(root.pinned).toBe(pinned)
      expect(root.byKey.get('first')).toBe(first)
      expect(root.byKey.get('second')).toBe(second)
      expect(root.todos.at(0)).toBe(t0)
      expect(wireOf(c)).toEqual(hydration)
    })
  })
})

describe('choice 61, point 5: a commit that writes no patch may set the nullify referrers in any order', () => {
  /** Three mentors with no reference, created in one transaction; the references to `bob` are written in `order`; no subscriber. */
  const silentRig = (order: number[]): any => {
    const c: any = createContainer(Team, { input: copyOf(PEOPLE), origin: 'p', inverse: true })
    const root = c.root
    c.transaction(() => { for (let i = 0; i < 3; i++) root.mentors.push(c.create(Mentor, {})) }, { key: 'k' })
    const target = root.people.at(1)
    for (const i of order) c.transaction(() => { root.mentors.at(i).lo = target })
    return { c, root }
  }

  it('the state does not depend on the order of the writes: two rigs with no subscriber, then a subscriber and a next step, give equal batches and hydrations', () => {
    const a = silentRig([0, 1, 2])
    const b = silentRig([2, 0, 1])
    a.c.transaction(() => { a.root.people.splice(1, 1) }) // the target dies, nobody listens
    b.c.transaction(() => { b.root.people.splice(1, 1) })
    expect(a.root.mentors.toArray().every((m: any) => m.lo === null)).toBe(true)
    expect(b.root.mentors.toArray().every((m: any) => m.lo === null)).toBe(true)
    const batchesA: any[] = []
    const batchesB: any[] = []
    a.c.subscribe((x: any) => batchesA.push(x))
    b.c.subscribe((x: any) => batchesB.push(x))
    for (const r of [a, b]) r.c.transaction(() => { r.root.people.at(0).name = 'anne' })
    expect(batchesA).toHaveLength(1)
    expect(batchesA).toEqual(batchesB)
    expect(wireOf(a.c)).toEqual(wireOf(b.c))
  })
})
