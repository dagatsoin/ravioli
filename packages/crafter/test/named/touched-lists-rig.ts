/**
 * Shared rig of touched-lists-retention.test.ts and touched-lists.test.ts (lever 1 of the gap arbitration: `clearTouched`
 * keeps each store of the "touched" lists and counts its entries, instead of `length = 0`). Not a test file.
 */
import { createContainer, list, map, model, nullable, num, reference, set, str } from '../../src'

export const Leaf = model('Leaf', { title: str })
export const Item = model('Item', { title: str, tags: list(str), to: nullable(reference(Leaf)) })
export const Shelf = model('Shelf', {
  name: str,
  items: list(Item),
  leaves: list(Leaf),
  fav: nullable(reference(Leaf, { onDelete: 'nullify' })),
  scores: map(num),
  labels: set(str),
})

export function shelf(extra: any = {}): { c: any; root: any } {
  const c: any = createContainer(Shelf, {
    input: {
      name: 's', items: [{ title: 'a', tags: ['x'], to: null }], leaves: [{ title: 'l0' }, { title: 'l1' }, { title: 'l2' }],
      fav: null, scores: { k: 1 }, labels: ['red'],
    } as any,
    origin: 'o',
    ...extra,
  } as any)
  return { c, root: c.root }
}
