/** The reference type: refusal by default, `nullify`, moves of targets, patches (plan, "Reference type"). */
import { createContainer, idOf, isAlive, list, model, nullable, reference, str } from '../../src'
import { expectBatchReplays, expectCode, replicaOf, rigOf, wireOf } from './fixtures'

const Person = model('Person', { name: str })
const Mentor = model('Mentor', { who: reference(Person) })
const Team = model('Team', {
  people: list(Person),
  alumni: list(Person),
  mentors: list(Mentor),
  lead: reference(Person, { onDelete: 'nullify' }),
  backup: nullable(Person),
})

const rig = (): any => {
  const r = rigOf(Team, { people: [{ name: 'ann' }, { name: 'bob' }, { name: 'cy' }] } as any)
  return r
}

describe('plain reference (refusal by default)', () => {
  it('a reference is written with the id of the target; the target stays where it is', () => {
    const { c, root, batches } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    const m = root.mentors.at(0)
    expect(m.who).toBe(ann)
    expect(root.people.length).toBe(3)
    expect(c.getSnapshot().mentors).toEqual([{ who: { $ref: idOf(ann) } }])
    const mId = idOf(m)
    expect(batches[0].patches).toEqual([
      { op: 'add', path: `/mentors/${mId}`, value: { $id: mId, who: { $ref: idOf(ann) } }, after: null },
    ])
  })

  it('changing the reference emits one replace with {"$ref": id}; the new target is not moved', () => {
    const { c, root, batches } = rig()
    const [ann, bob] = root.people.toArray()
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    const mId = idOf(root.mentors.at(0))
    c.transaction(() => { root.mentors.at(0).who = bob })
    expect(batches[1].patches).toEqual([{ op: 'replace', path: `/mentors/${mId}/who`, value: { $ref: idOf(bob) } }])
    expect(root.mentors.at(0).who).toBe(bob)
    expect(root.people.at(1)).toBe(bob)
  })

  it('deleting a target that is still referenced is refused: DANGLING_REFERENCE, nothing changes, identities kept', () => {
    const { c, root, batches } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    batches.length = 0
    expectCode(() => c.transaction(() => { root.people.shift() }), 'DANGLING_REFERENCE')
    expect(batches).toHaveLength(0)
    expect(root.people.at(0)).toBe(ann)
    expect(isAlive(ann)).toBe(true)
    expect(root.mentors.at(0).who).toBe(ann)
    expect(c.batchId).toBe(1)
  })

  it('deleting the target and its referrer in the same step is accepted', () => {
    const { c, root } = rig()
    const ann = root.people.at(0)
    const mentor = (c.transaction(() => { const m = c.create(Mentor, { who: { $ref: idOf(ann) } }); root.mentors.push(m); return m }))
    c.transaction(() => { root.mentors.clear(); root.people.shift() })
    expect(isAlive(ann)).toBe(false)
    expect(isAlive(mentor)).toBe(false)
  })

  it('judged on the net result: removing the target and putting it in another list is a move, accepted', () => {
    const { c, root, batches } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    const before = wireOf(c)
    c.transaction(() => { root.alumni.push(root.people.shift()) })
    expect(root.alumni.at(0)).toBe(ann)
    expect(root.mentors.at(0).who).toBe(ann)
    const last = batches[batches.length - 1]
    expect(last.patches.some((p: any) => p.op === 'replace' && String(p.path).endsWith('/who'))).toBe(false)
    expectBatchReplays(before, wireOf(c), last.patches)
  })

  it('the same holds when the target is removed then re-inserted at another place of the same list', () => {
    const { c, root } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    c.transaction(() => { const a = root.people.shift(); root.people.push(a) })
    expect(root.people.at(2)).toBe(ann)
    expect(root.mentors.at(0).who).toBe(ann)
  })

  it('pointing at a target that is not in the tree at commit is refused', () => {
    const { c, root } = rig()
    expectCode(() => c.transaction(() => {
      const ghost = c.create(Person, { name: 'ghost' })
      root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ghost) } }))
    }), 'DANGLING_REFERENCE')
    expect(root.mentors.length).toBe(0)
  })

  it('a target born in the same step is fine: the add of the target comes before the reference', () => {
    const { c, root, batches } = rig()
    let mentor: any
    c.transaction(() => {
      const dan = c.create(Person, { name: 'dan' })
      root.people.push(dan)
      mentor = c.create(Mentor, { who: { $ref: idOf(dan) } })
      root.mentors.push(mentor)
    })
    const ops = batches[0].patches.map((p: any) => `${p.op}:${String(p.path).split('/')[1]}`)
    expect(ops).toEqual(['add:people', 'add:mentors'])
    expect(mentor.who.name).toBe('dan')
    const wire = wireOf(c)
    expect(wire.mentors.$list[0].value.who).toEqual({ $ref: idOf(root.people.at(3)) })
  })

  it('null is not a valid value of a plain reference', () => {
    const { c, root } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    expectCode(() => c.transaction(() => { root.mentors.at(0).who = null }), 'INVALID_VALUE')
  })
})

describe('reference with onDelete: nullify', () => {
  it('starts as null (omitted in the Input), snapshot null', () => {
    const { c, root } = rig()
    expect(root.lead).toBeNull()
    expect(c.getSnapshot().lead).toBeNull()
  })

  it('deleting the target sets the reference to null with `replace <path> null`, after the removal', () => {
    const { c, root, batches } = rig()
    const bob = root.people.at(1)
    c.transaction(() => { root.lead = bob })
    expect(batches[0].patches).toEqual([{ op: 'replace', path: '/lead', value: { $ref: idOf(bob) } }])
    const before = wireOf(c)
    const bobId = idOf(bob)
    c.transaction(() => { root.people.splice(1, 1) })
    expect(root.lead).toBeNull()
    expect(isAlive(bob)).toBe(false)
    expect(batches[1].patches).toEqual([
      { op: 'remove', path: `/people/${bobId}` },
      { op: 'replace', path: '/lead', value: null },
    ])
    expectBatchReplays(before, wireOf(c), batches[1].patches)
    expect(c.getSnapshot().lead).toBeNull()
  })

  it('the null is an ordinary write of the step: readers wake once and a refused step restores the reference', () => {
    const { c, root } = rig()
    const bob = root.people.at(1)
    c.transaction(() => { root.lead = bob })
    let runs = 0
    c.autorun(() => { runs++; void root.lead })
    expect(runs).toBe(1)
    expect(() => c.transaction(() => { root.people.splice(1, 1); throw new Error('x') })).toThrow()
    expect(root.lead).toBe(bob)
    expect(runs).toBe(1)
    c.transaction(() => { root.people.splice(1, 1) })
    expect(runs).toBe(2)
    expect(root.lead).toBeNull()
  })

  it('moving the target does not touch the reference and does not wake its readers', () => {
    const { c, root, batches } = rig()
    const bob = root.people.at(1)
    c.transaction(() => { root.lead = bob })
    let runs = 0
    c.autorun(() => { runs++; void root.lead })
    c.transaction(() => { root.alumni.push(root.people.splice(1, 1)[0]) })
    expect(root.lead).toBe(bob)
    expect(runs).toBe(1)
    expect(batches[1].patches.some((p: any) => p.path === '/lead')).toBe(false)
  })

  it('explicit null is written as replace <path> null, never as a remove', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.lead = root.people.at(0) })
    c.transaction(() => { root.lead = null })
    expect(batches[1].patches).toEqual([{ op: 'replace', path: '/lead', value: null }])
  })

  it('a reader of lead.name wakes when the target changes and when lead changes, not when the target moves', () => {
    const { c, root } = rig()
    const [ann, bob] = root.people.toArray()
    c.transaction(() => { root.lead = ann })
    const seen: any[] = []
    c.autorun(() => { seen.push(root.lead === null ? null : root.lead.name) })
    c.transaction(() => { ann.name = 'ANN' })
    c.transaction(() => { root.lead = bob })
    c.transaction(() => { root.alumni.push(root.people.splice(1, 1)[0]) })
    expect(seen).toEqual(['ann', 'ANN', 'bob'])
  })
})

describe('assigning an instance that sits elsewhere: a move (Q3)', () => {
  it('into an owning field: the old slot is vacated, same instance', () => {
    const { c, root, batches } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.backup = root.people.at(0) })
    expect(root.backup).toBe(ann)
    expect(root.people.length).toBe(2)
    expect(batches[0].patches.every((p: any) => p.op === 'move')).toBe(true)
  })

  it('a reference never moves its target: assigning to a reference field only writes the id', () => {
    const { c, root } = rig()
    const cy = root.people.at(2)
    c.transaction(() => { root.lead = cy })
    expect(root.people.at(2)).toBe(cy)
    expect(root.people.length).toBe(3)
  })

  it('the target must be alive', () => {
    const { c, root } = rig()
    const ann = root.people.at(0)
    c.transaction(() => { root.people.shift() })
    expectCode(() => c.transaction(() => { root.lead = ann }), 'DEAD_INSTANCE')
  })
})

describe('ids and hydration', () => {
  it('the hydration wire carries the ids a $ref points to; a hydrated container resolves them', () => {
    const { c, root } = rig()
    const bob = root.people.at(1)
    c.transaction(() => { root.lead = bob })
    const b: any = createContainer(Team, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'x' })
    expect(b.root.lead).toBe(b.root.people.at(1))
    expect(b.root.lead.name).toBe('bob')
    expect(idOf(b.root.lead)).toBe(idOf(bob))
  })

  it('a replica receiving the batch of a nullify deletion never sees a dangling reference', () => {
    const { c, root, batches } = rig()
    c.transaction(() => { root.lead = root.people.at(1) })
    const replica: any = createContainer(Team, { hydration: JSON.parse(JSON.stringify(c.getHydration())), origin: 'r' })
    c.transaction(() => { root.people.splice(1, 1) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[1])))
    expect(replica.root.lead).toBeNull()
    expect(replica.root.people.length).toBe(2)
  })
})

describe('applyBatch resolves references at the end of the batch (spec/API.md section 3)', () => {
  const replicaRig = (): any => {
    const r = rig()
    return { ...r, replica: replicaOf(Team, r.c) }
  }

  it('a reference may come before the add of its target in the same batch (the order of the fields does not matter)', () => {
    const { root, replica } = replicaRig()
    const last = idOf(root.people.at(2))
    replica.applyBatch({
      id: 1,
      origin: 'p',
      patches: [
        { op: 'add', path: '/mentors/m1', value: { $id: 'm1', who: { $ref: 'dan' } }, after: null },
        { op: 'add', path: '/people/dan', value: { $id: 'dan', name: 'dan' }, after: last },
      ],
    })
    expect(replica.root.mentors.at(0).who).toBe(replica.root.people.at(3))
    expect(replica.root.mentors.at(0).who.name).toBe('dan')
    expect(replica.getSnapshot().mentors).toEqual([{ who: { $ref: 'dan' } }])
  })

  it('a replace of a reference may come before the add of its target', () => {
    const { replica, root } = replicaRig()
    const last = idOf(root.people.at(2))
    replica.applyBatch({
      id: 1,
      origin: 'p',
      patches: [
        { op: 'replace', path: '/lead', value: { $ref: 'eve' } },
        { op: 'add', path: '/people/eve', value: { $id: 'eve', name: 'eve' }, after: last },
      ],
    })
    expect(replica.root.lead).toBe(replica.root.people.at(3))
  })

  it('a reference may name a target that sits in /$limbo at that moment', () => {
    const { replica, root } = replicaRig()
    const ann = root.people.at(0)
    const annId = idOf(ann)
    replica.applyBatch({
      id: 1,
      origin: 'p',
      patches: [
        { op: 'move', from: `/people/${annId}`, path: '/$limbo/0' },
        { op: 'add', path: '/mentors/m1', value: { $id: 'm1', who: { $ref: annId } }, after: null },
        { op: 'move', from: '/$limbo/0', path: `/alumni/${annId}`, after: null },
      ],
    })
    expect(replica.root.alumni.at(0)).toBe(replica.root.mentors.at(0).who)
    expect(idOf(replica.root.mentors.at(0).who)).toBe(annId)
  })

  it('a reference still dangling at the end of the batch makes the whole batch BAD_PATCH, nothing changes', () => {
    const { replica, root } = replicaRig()
    const wire = JSON.stringify(replica.getHydration())
    expectCode(() => replica.applyBatch({
      id: 1,
      origin: 'p',
      patches: [
        { op: 'replace', path: '/people/' + idOf(root.people.at(0)) + '/name', value: 'half-applied' },
        { op: 'add', path: '/mentors/m1', value: { $id: 'm1', who: { $ref: 'ghost' } }, after: null },
      ],
    }), 'BAD_PATCH')
    expect(JSON.stringify(replica.getHydration())).toBe(wire)
    expect(replica.batchId).toBe(0)
    expect(replica.root.people.at(0).name).toBe('ann')
  })

  it('removing the target of a plain reference without removing the reference is BAD_PATCH at the end of the batch', () => {
    const { c, root, batches, replica } = replicaRig()
    const ann = root.people.at(0)
    c.transaction(() => { root.mentors.push(c.create(Mentor, { who: { $ref: idOf(ann) } })) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    expectCode(() => replica.applyBatch({ id: 2, origin: 'p', patches: [{ op: 'remove', path: `/people/${idOf(ann)}` }] }), 'BAD_PATCH')
    expect(replica.root.people.length).toBe(3)
    expect(replica.batchId).toBe(1)
  })

  it('a nullify reaches the replica as a replace to null after the removal and leaves no dangling reference', () => {
    const { c, root, batches, replica } = replicaRig()
    c.transaction(() => { root.lead = root.people.at(1) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[0])))
    c.transaction(() => { root.people.splice(1, 1) })
    replica.applyBatch(JSON.parse(JSON.stringify(batches[1])))
    expect(replica.root.lead).toBeNull()
    expect(replica.getSnapshot()).toEqual(c.getSnapshot())
  })
})
