/**
 * An `add` that an edit refuses leaves nothing behind on the node, one that an earlier edit made included (spec/VIEWS.md,
 * SR4, IE2).
 */
import { addChild, replaceChild } from '../src/core/wire'

describe('SR4 IE2: an add that is refused', () => {
  it('SR4 IE2 on the node an edit made, a refused add with "keys" writes neither $keys nor a cell', () => {
    const node = Object.freeze({ $map: Object.freeze([Object.freeze({ $key: 'k1', value: 1 })]) })
    const opened = replaceChild(node, 'k1', 2)
    // an "after" that is not there, then a key that is there already
    expect(() => addChild(opened, 'k2', 3, 'nope', 'number')).toThrow()
    expect(() => addChild(opened, 'k1', 3, null, 'number')).toThrow()
    expect(opened.$keys).toBeUndefined()
    expect(opened.$map).toEqual([{ $key: 'k1', value: 2 }])
  })
})
