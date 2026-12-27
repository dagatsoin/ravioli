/**
 * `count` and `sum` (spec/VIEWS.md, section 7: OP-C1, OP-S1, OP-S2): one number over the members of the cut, handed out
 * by a `replace` at `''` when a flush changes it (OUT2).
 */
import { buildCut, cutAll, cutDirty, refused } from './cut'
import type { Count, Member, Pass, Visit } from './cut'
import type { Chain, Content, Delta, Key, Patch } from './index'
import type { Source } from './source'
import type { Changes, Held } from './state'
import { ExactSum } from './sum'

/** The number of a state: the members counted, or their contributions summed, which must be finite. */
function total(members: Map<Key, Member>, sum: ExactSum | null): number {
  if (sum === null) return members.size
  const value = sum.value()
  if (!Number.isFinite(value)) throw refused('not-finite', 'terminal', null, 'the total is not finite')
  return value
}

/** A sum follows its members; a `count` has no accumulator. */
const resum: Visit<ExactSum | null> = (sum, held, next, changed) => {
  if (sum === null || !changed) return
  // the old side from what the cut holds: no function runs on it (IN4)
  if (held !== undefined) sum.add(-(held.k as number))
  if (next !== null) sum.add(next.k as number)
}

export class ScalarState implements Held {
  private constructor(private readonly members: Map<Key, Member>, private readonly sum: ExactSum | null, private value: number) {}

  static build(source: Source, chain: Chain, context: unknown, count: Count): ScalarState {
    const members = buildCut(source, chain, context, count)
    let sum: ExactSum | null = null
    if (chain.terminal.kind === 'sum') {
      const made = new ExactSum()
      members.forEach(m => made.add(m.k as number))
      sum = made
    }
    return new ScalarState(members, sum, total(members, sum))
  }

  get size(): number {
    return this.members.size
  }

  content(): Content {
    return { kind: 'scalar', value: this.value }
  }

  delta(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    return this.change(cutDirty, source, chain, context, count)
  }

  fold(source: Source, chain: Chain, context: unknown, count: Count): Changes {
    return this.change(cutAll, source, chain, context, count)
  }

  private change(pass: Pass, source: Source, chain: Chain, context: unknown, count: Count): Changes {
    const cut: Delta<unknown>[] = []
    const patches: Patch[] = []
    pass(source, chain, context, this.members, count, cut, resum, this.sum)
    const value = total(this.members, this.sum)
    if (!Object.is(value, this.value)) {
      this.value = value
      patches.push({ op: 'replace', path: '', value })
    }
    return { cut, groups: [], patches }
  }
}
