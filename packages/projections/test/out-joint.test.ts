/**
 * The joint write (spec/VIEWS.md, part "Output", SK40). Written with the tests of lot L3b and red until L3d, on its own
 * assertion once the surface of the output exists. It is never skipped, marked todo, deleted, nor rewritten to expect two
 * runs or two transactions (SK40); no version ships while it is red.
 */
import { createFreeContainer } from '@warfog/crafter'
import { attachRepresentation } from '../src/adapters/representation'

it('SK40: a reader of a projected row and of a field written by the transformation function wakes once per step', () => {
  const owner: any = createFreeContainer<any>({ input: { title: 'before' }, origin: 'repr' })
  const c = owner.container
  const output = attachRepresentation(owner)
  const sink = output.sink('/open')
  sink.assign({ $list: [{ $id: 't1', value: { label: 'old' } }] })
  output.commit()

  const seen: unknown[] = []
  c.autorun(() => { seen.push([c.root.title, c.root.open.getById('/open/t1').label]) })
  const batches: unknown[] = []
  c.subscribe((b: unknown) => { batches.push(b) })
  const number = c.batchId

  sink.patch([{ op: 'replace', path: '/t1', value: { label: 'new' } }])
  output.commitWith(() => ({ title: 'after', open: sink.carried() }))

  expect(seen).toEqual([['before', 'old'], ['after', 'new']])
  expect(c.batchId).toBe(number + 1)
  expect(batches.length).toBe(1)
})
