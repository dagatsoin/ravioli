/**
 * Atoms (spec/API.md section 3, "Net change of the open transaction, and atoms", AT1 to AT9; choice 66, lot C66b).
 * An atom is a source with no value: one slot of the field notebook that no view publishes. Its hidden node (one layout
 * for every atom, never linked to the tree, never in the id index) holds one number; `reportObserved()` is a `track` of
 * that slot, `reportChanged()` an ordinary slot write of the next number. The notebook, the undo of a nested level, the
 * rollback, the stamp of the channel and `computeChanged` give AT3 to AT7 as they give them to a field; nothing of the
 * engine knows an atom but `hasNet`, which skips the node (`ATOM_RT`).
 */
import { CrafterError, RT } from './schema'
import { ModelNode } from './nodes'
import type { Core } from './core'

/** The one layout of every atom node: a number. Compared by identity in `hasNet`. */
export const ATOM_RT: RT = { kind: 'model', name: '$atom', props: { n: { kind: 'num' } }, keys: ['n'] }

export class AtomImpl {
  private readonly node: ModelNode
  constructor(private readonly core: Core, readonly name: string) {
    if (typeof name !== 'string' || name === '') throw new CrafterError('INVALID_VALUE', 'createAtom expects a non-empty name')
    const n = new ModelNode()
    n.$c = core
    n.$t = ATOM_RT
    n.$v = { n: 0 }
    this.node = n
  }

  reportObserved(): void {
    if (this.core.current !== null) this.core.track(this.node, 'n')
  }

  reportChanged(): void {
    const k = this.core
    if (k.depth === 0) throw new CrafterError('WRITE_OUTSIDE_STEP', `atom "${this.name}": reportChanged() is only allowed inside a transaction`)
    k.putSlot(this.node, 'n', (this.node.$v.n as number) + 1)
  }
}
