/**
 * R5, a transformation bound to a control state (V18 to V20; T29 to T33). Red by construction. Tags as in representation.test.ts.
 * The board has the control states POSITIVE (count > 0) and BIG (count > 5).
 */
import { boardBase, boardInput, build, counting, is, kindOf, onRep, quiet, thrown } from './r5-rig'

beforeEach(quiet)
afterEach(() => { jest.restoreAllMocks() })

const tagged = (who: string) => counting(({ data }: any) => ({ who, count: data.count }))

describe('which transformation runs', () => {
  it('T29 [V18][V19] a transformation bound to a control state runs when it holds, the default when none holds; only the chosen one is called', async () => {
    const dflt = tagged('default')
    const positive = tagged('positive')
    const { f } = build(boardBase().setRepresentation(dflt.fn).setRepresentation('POSITIVE', positive.fn), boardInput())
    expect(f.representation.who).toBe('default') // none holds at creation
    expect([dflt.calls.n, positive.calls.n]).toEqual([1, 0])
    await f.actions.setCount(1)
    expect(f.representation.who).toBe('positive')
    expect([dflt.calls.n, positive.calls.n]).toEqual([1, 1])
    await f.actions.setCount(0)
    expect(f.representation.who).toBe('default')
    expect([dflt.calls.n, positive.calls.n]).toEqual([2, 1])
  })

  it('T30 [V18][V19] when two hold the one declared last runs; declaring again for a control state replaces the earlier one', async () => {
    const dflt = tagged('default')
    const positive = tagged('positive')
    const big = tagged('big')
    const first = build(boardBase().setRepresentation(dflt.fn).setRepresentation('POSITIVE', positive.fn).setRepresentation('BIG', big.fn), boardInput()).f
    await first.actions.setCount(7) // POSITIVE and BIG hold
    expect(first.representation.who).toBe('big')
    expect(positive.calls.n).toBe(0)
    const other = [tagged('default'), tagged('positive'), tagged('big')]
    const second = build(boardBase().setRepresentation(other[0].fn).setRepresentation('BIG', other[2].fn).setRepresentation('POSITIVE', other[1].fn), boardInput()).f
    await second.actions.setCount(7)
    expect(second.representation.who).toBe('positive') // declared last
    expect(other[2].calls.n).toBe(0)
    // declaring again for POSITIVE replaces the earlier one in the new factory, and takes the rank of the last call
    const again = tagged('positive again')
    const old = tagged('positive old')
    const bigOne = tagged('big')
    const third = build(
      boardBase().setRepresentation(dflt.fn).setRepresentation('POSITIVE', old.fn).setRepresentation('BIG', bigOne.fn).setRepresentation('POSITIVE', again.fn),
      boardInput(),
    ).f
    await third.actions.setCount(7)
    expect(third.representation.who).toBe('positive again')
    expect(old.calls.n).toBe(0)
    expect(bigOne.calls.n).toBe(0)
  })

  it('T31 [V20][V12][C68] when another transformation takes over the representation is the same object; a key of the result before reads undefined and its reader woke', async () => {
    const { f } = build(
      boardBase()
        .setRepresentation(() => ({ base: 'b' }))
        .setRepresentation('POSITIVE', () => ({ extra: 'x' })),
      boardInput(),
    )
    const rep = f.representation
    const base = onRep(f, () => kindOf(rep.base))
    const extra = onRep(f, () => kindOf(rep.extra))
    expect(rep.base).toBe('b')
    is(rep.extra, undefined)
    await f.actions.setCount(1)
    is(f.representation, rep)
    is(rep.base, undefined) // the key the result before had and this one lacks has disappeared
    expect(rep.extra).toBe('x')
    expect(base.runs()).toBe(2)
    expect(extra.runs()).toBe(2)
    await f.actions.setCount(0)
    is(f.representation, rep)
    expect(rep.base).toBe('b')
    is(rep.extra, undefined)
  })

  it('T32 [V18][V19] a bound transformation without a default, and one bound to a name that is not a control state, make create throw INVALID_DECLARATION', () => {
    const noDefault = boardBase().setRepresentation('POSITIVE', () => ({ a: 1 }))
    expect(thrown(() => noDefault.create(boardInput()))?.code).toBe('INVALID_DECLARATION')
    const unknown = boardBase().setRepresentation(() => ({ a: 0 })).setRepresentation('NOT_A_CONTROL_STATE', () => ({ a: 1 }))
    expect(thrown(() => unknown.create(boardInput()))?.code).toBe('INVALID_DECLARATION')
    // the call itself is accepted (the name is checked at create, the type refuses it earlier)
    expect(unknown).toBeDefined()
  })

  it('T33 [V19][V8] at creation the choice is made with the initial control states', () => {
    const dflt = tagged('default')
    const positive = tagged('positive')
    const { f } = build(
      boardBase().setRepresentation(dflt.fn).setRepresentation('POSITIVE', positive.fn),
      { ...boardInput(), count: 3 },
    )
    expect(f.representation.who).toBe('positive')
    expect([dflt.calls.n, positive.calls.n]).toEqual([0, 1])
    expect([...positive.calls.args[0].controlStates]).toEqual(['POSITIVE'])
  })
})
