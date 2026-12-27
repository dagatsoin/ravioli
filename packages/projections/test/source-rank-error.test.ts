/**
 * The position asked of a slot that is not there (spec/VIEWS.md SR6, IE2): an internal error of kind `unknown-key`,
 * whether or not positions were already computed. The public surface never asks it, so `Source` is read directly.
 */
import { ProjectionInternalError } from '../src/core'
import { readCollection, Source } from '../src/core/source'
import { thrown } from './rig'

/** A source holding the list `a b c`. */
function abc(): Source {
  const source = new Source('/units')
  const wire = { $list: ['a', 'b', 'c'].map($id => ({ $id, value: { $id } })) }
  source.install(readCollection(wire)!, wire)
  return source
}

const expectUnknownKey = (source: Source): void => {
  const error = thrown(() => source.rank('nope'))
  expect(error).toBeInstanceOf(ProjectionInternalError)
  expect(error.kind).toBe('unknown-key')
}

describe('the rank of a slot that is not there (SR6, IE2)', () => {
  it('IE2 throws unknown-key before any rank is asked, and after; the ranks of the held slots stay', () => {
    const source = abc()
    expectUnknownKey(source)
    expect(source.rank('a')).toBe(0)
    expectUnknownKey(source)
    expect(source.rank('a')).toBe(0)
    expect(source.rank('c')).toBe(2)
  })
})
