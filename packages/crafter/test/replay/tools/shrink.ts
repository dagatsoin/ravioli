/**
 * Reduction of a failing case to a short one (delta debugging, then operation by operation).
 * `fails(case)` must be deterministic and return true when the case still fails.
 */
import { Case, Op, Step } from './ops'

function withSteps(c: Case, steps: Step[]): Case {
  return { ...c, steps }
}

/** Removes chunks of a list while the predicate keeps holding (ddmin flavour: halves, then quarters, ... then singles). */
function reduceList<T>(items: T[], stillFails: (candidate: T[]) => boolean): T[] {
  let current = items.slice()
  let chunk = Math.max(1, Math.ceil(current.length / 2))
  for (;;) {
    let removed = false
    for (let start = 0; start < current.length; ) {
      const candidate = current.slice(0, start).concat(current.slice(start + chunk))
      if (stillFails(candidate)) {
        current = candidate
        removed = true
      } else {
        start += chunk
      }
    }
    if (chunk === 1) {
      if (!removed) break
    } else {
      chunk = Math.max(1, Math.floor(chunk / 2))
    }
  }
  return current
}

export function shrinkCase(original: Case, fails: (c: Case) => boolean): Case {
  let current = original
  if (!fails(current)) return current

  // 1. fewer steps
  const steps = reduceList(current.steps, s => fails(withSteps(current, s)))
  current = withSteps(current, steps)

  // 2. fewer operations inside each step, then no throw, no outside autorun, simplified nested steps
  for (let i = 0; i < current.steps.length; i++) {
    const at = (step: Step): Case => withSteps(current, current.steps.map((s, j) => (j === i ? step : s)))
    const ops = reduceList(current.steps[i].ops, o => fails(at({ ...current.steps[i], ops: o })))
    current = at({ ...current.steps[i], ops })
    if (current.steps[i].throwAfter !== null && fails(at({ ...current.steps[i], throwAfter: null }))) {
      current = at({ ...current.steps[i], throwAfter: null })
    }
    if (current.steps[i].autorunBefore !== null && fails(at({ ...current.steps[i], autorunBefore: null }))) {
      current = at({ ...current.steps[i], autorunBefore: null })
    }
    // nested operations
    for (let j = 0; j < current.steps[i].ops.length; j++) {
      const op = current.steps[i].ops[j]
      if ((op.k !== 'nested' && op.k !== 'nestedTx') || !op.ops) continue
      const replaceOp = (o: Op): Case => {
        const list = current.steps[i].ops.map((x, k) => (k === j ? o : x))
        return at({ ...current.steps[i], ops: list })
      }
      const inner = reduceList(op.ops, o => fails(replaceOp({ ...op, ops: o })))
      current = replaceOp({ ...op, ops: inner })
    }
  }

  // 3. a second pass over whole steps: removing operations may have made steps removable
  const again = reduceList(current.steps, s => fails(withSteps(current, s)))
  return withSteps(current, again)
}

/** Number of operations of a case (steps counted too), a size measure for tests and messages. */
export function caseSize(c: Case): number {
  const count = (ops: Op[]): number => ops.reduce((n, o) => n + 1 + (o.ops ? count(o.ops) : 0), 0)
  return c.steps.reduce((n, s) => n + 1 + count(s.ops), 0)
}
