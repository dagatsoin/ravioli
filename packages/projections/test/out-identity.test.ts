/**
 * Identity and wakes (spec/VIEWS.md, part "Output", lot L3b: SK4, SK18). The readers are `autorun` of the container,
 * counted.
 */
import { idOf } from '@warfog/crafter'
import { add, mv, nodeAt, order, rep, rid, rm, rowNode, setup, st, thrownBy, watch } from './out-rig'

const L = '/open'
const id = (key: string): string => rid(L, key)

const three = () => {
  const r = setup()
  const sink = r.output.sink(L)
  sink.assign(st(['t1', { a: 1, b: 1 }], ['t2', { a: 2, b: 2 }], ['t3', { a: 3, b: 3 }]))
  r.output.commit()
  const land = (...patches: any[]): void => {
    sink.patch(patches)
    r.output.commit()
  }
  const row = (key: string): any => rowNode(r, L, key)
  return { r, sink, land, row }
}

describe('SK18: what a reader gains', () => {
  it('SK18 a reader of one key of a row is not woken by another key of that row', () => {
    const { r, land, row } = three()
    const node = row('t1')
    const reader = watch(r, () => node.a)
    land(rep('t1', { a: 1, b: 9 }))
    expect(reader.runs).toBe(1)
    land(rep('t1', { a: 5, b: 9 }))
    expect([reader.runs, reader.last]).toEqual([2, 5])
  })

  it('SK18 a reader of a row is not woken by another row', () => {
    const { r, land, row } = three()
    const node = row('t1')
    const reader = watch(r, () => [node.a, node.b])
    land(rep('t2', { a: 20, b: 20 }), rm('t3'))
    land(add('t4', { a: 4, b: 4 }, null))
    expect(reader.runs).toBe(1)
  })

  const orderOf = (list: any): string => {
    const out: string[] = []
    for (let i = 0; i < list.length; i++) out.push(idOf(list.at(i)))
    return out.join()
  }

  it('SK18 a reader of the order and of the length is not woken by a replace', () => {
    const { r, land } = three()
    const list = nodeAt(r, L)
    const reader = watch(r, () => orderOf(list))
    land(rep('t2', { a: 20, b: 2 }))
    expect(reader.runs).toBe(1)
  })

  it('SK18 a row that moves wakes the readers of the order, not those of its keys', () => {
    const { r, land, row } = three()
    const list = nodeAt(r, L)
    const node = row('t3')
    const ofOrder = watch(r, () => orderOf(list))
    const ofKeys = watch(r, () => [node.a, node.b])
    land(mv('t3', null))
    expect([ofOrder.runs, ofOrder.last]).toEqual([2, [id('t3'), id('t1'), id('t2')].join()])
    expect(ofKeys.runs).toBe(1)
  })

  it('SK18 a reader of getById wakes when its id arrives and when it leaves, and at nothing else', () => {
    const { r, land } = three()
    const list = nodeAt(r, L)
    const reader = watch(r, () => list.getById(id('t4')) !== undefined)
    land(add('t4', { a: 4, b: 4 }, null))
    expect([reader.runs, reader.last]).toEqual([2, true])
    land(rep('t4', { a: 40, b: 4 }))
    land(mv('t4', 't2'))
    land(order(...['t4', 't3', 't2', 't1']))
    land(add('t5', { a: 5, b: 5 }, null), rm('t1'))
    expect(reader.runs).toBe(2)
    land(rm('t4'))
    expect([reader.runs, reader.last]).toEqual([3, false])
  })
})

describe('SK4: identity is kept', () => {
  it('SK4 the node of a row is the same object after a replace, a move and a reorder', () => {
    const { land, row } = three()
    const node = row('t1')
    land(rep('t1', { a: 10, c: true }))
    expect(row('t1')).toBe(node)
    land(mv('t1', 't3'))
    expect(row('t1')).toBe(node)
    land(order('t1', 't2', 't3'))
    expect(row('t1')).toBe(node)
    expect([idOf(node), node.a]).toEqual([id('t1'), 10])
  })

  it('SK4 SK13 the node of a row is the same object after an assign that still holds its key', () => {
    const { r, sink, row } = three()
    const list = nodeAt(r, L)
    const nodes = [row('t1'), row('t3')]
    sink.assign(st(['t3', { a: 30, b: 3 }], ['t4', { a: 4, b: 4 }], ['t1', { a: 1, b: 1 }]))
    r.output.commit()
    expect(row('t1')).toBe(nodes[0])
    expect(row('t3')).toBe(nodes[1])
    expect(nodeAt(r, L)).toBe(list)
  })

  it('SK4 SK31 and after output.reset(), by the assign that follows', () => {
    const { r, sink, row } = three()
    const list = nodeAt(r, L)
    const node = row('t2')
    r.output.reset()
    sink.assign(st(['t2', { a: 20, b: 2 }]))
    r.output.commit()
    expect(row('t2')).toBe(node)
    expect(nodeAt(r, L)).toBe(list)
  })

  it('SK4 a row that leaves is dead', () => {
    const { land, row } = three()
    const node = row('t2')
    land(rm('t2'))
    expect(thrownBy(() => node.a)?.code).toBe('DEAD_INSTANCE')
  })

  it('SK4 the same key back in a later flush is another object with the same id', () => {
    const { land, row } = three()
    const node = row('t2')
    land(rm('t2'))
    land(add('t2', { a: 2, b: 2 }, 't1'))
    expect(row('t2')).not.toBe(node)
    expect(idOf(row('t2'))).toBe(id('t2'))
  })

  it('SK4 the List is the same object through an empty projection, by patch and by assign', () => {
    const { r, sink, land } = three()
    const list = nodeAt(r, L)
    land(rm('t1'), rm('t2'), rm('t3'))
    expect(nodeAt(r, L)).toBe(list)
    expect(list.length).toBe(0)
    land(add('t4', { a: 4, b: 4 }, null))
    expect(nodeAt(r, L)).toBe(list)
    sink.assign(st())
    r.output.commit()
    sink.assign(st(['t5', { a: 5, b: 5 }]))
    r.output.commit()
    expect(nodeAt(r, L)).toBe(list)
    expect(list.length).toBe(1)
  })
})

describe('SK4: below a row', () => {
  const one = () => {
    const r = setup()
    const sink = r.output.sink(L)
    sink.assign(st(['t1', { o: { x: 1 }, l: [1, 2] }]))
    r.output.commit()
    const land = (value: unknown): void => {
      sink.patch([rep('t1', value)])
      r.output.commit()
    }
    return { land, row: () => rowNode(r, L, 't1') }
  }

  it('SK4 an object at a key is the same object while the key holds an object', () => {
    const { land, row } = one()
    const o = row().o
    land({ o: { x: 2, y: 3 }, l: [1, 2] })
    expect(row().o).toBe(o)
    expect([o.x, o.y]).toEqual([2, 3])
  })

  it('SK4 SK17 a list is one node while it holds items of one kind; emptied it stays, filled again it is another', () => {
    const { land, row } = one()
    const l = row().l
    land({ o: { x: 1 }, l: [2] })
    expect(row().l).toBe(l)
    land({ o: { x: 1 }, l: [] })
    expect(row().l).toBe(l)
    land({ o: { x: 1 }, l: [3] })
    expect(row().l).not.toBe(l)
    expect(row().l.at(0)).toBe(3)
  })
})
