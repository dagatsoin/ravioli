import type { Batch, Core } from './core'
import type { Hold } from './hold'
import { isRefusal } from './refusal'
import { CrafterError } from './schema'

/**
 * A fork (spec/API.md, choice 71 as lot 2 reads it, EP4 to EP9): one root transaction that opens an epoch and lands on
 * (epoch + 1, step). No engine file imports this one: it drives the kernel through `begin`, `prepare`, `seal` and
 * `rollback`, as `hold.ts` does, so a container that never forks pays nothing for it.
 * @implements choice 71
 */

/** The options of `fork`: those of `transaction`, and the step number the container lands on. */
export type ForkOptions = { key?: string | number; step: number }

/** The judgement is in the order of `hold` (EP5). `hold` is the holder of the container, `null` if it never held. */
export function fork(core: Core, hold: Hold | null, fn: (root: any) => any, options: ForkOptions): any {
  if (core.computing > 0) throw new CrafterError('TRANSACTION_IN_COMPUTED', 'a transaction cannot be opened from the function of a computed value')
  const step = options?.step
  const key = options?.key
  if (core.depth === 0) {
    if (!(Number.isSafeInteger(step) && step >= 0)) throw new CrafterError('INVALID_VALUE', 'the step of a fork is a non-negative safe integer')
    if (key !== undefined && !(typeof key === 'string' || (typeof key === 'number' && Number.isFinite(key)))) {
      throw new CrafterError('INVALID_VALUE', 'a transaction key is a string or a finite number')
    }
  }
  if (core.waking) {
    core.queue.push(() => land(core, hold, fn, step, key))
    return undefined
  }
  if (core.depth > 0) throw new CrafterError('FORK_NOT_AT_REST', 'fork is a root transaction: a transaction of this container is open')
  return land(core, hold, fn, step, key)
}

function land(k: Core, hold: Hold | null, fn: (root: any) => any, step: number, key: string | number | undefined): any {
  if (hold !== null && hold.held !== undefined) throw new CrafterError('STEP_HELD', 'a step is held: release it first')
  const base = { epoch: k.epoch, id: k.batchId }
  const epoch = base.epoch + 1
  k.begin(key ?? `${epoch}.${step}`)
  let result: any
  let batch: Batch | null
  // a landing with no key mints under a default key (FREE-RANK.md, FR9): cleared before `prepare` and `seal`, so that a
  // root transaction queued by an observer never reads it set
  k.landing = key === undefined
  try {
    result = fn(k.root)
    k.landing = false
    if (isRefusal(result)) {
      k.rollback()
      return result
    }
    if (k.doomed || k.rootDoomed) throw new CrafterError('TRANSACTION_DOOMED', 'a write failed in this transaction (or an object could not be given its state back): it is refused')
    batch = k.prepare()
  } catch (e) {
    k.landing = false
    k.rollback()
    throw e
  }
  // the commit cannot fail any more: the fork batch and the pair, before `seal` calls the listeners and the observers
  if (batch !== null) {
    // a new literal, not fields added to the one of `prepare` (M-fork-3); the order of the keys is that of the wire
    const { origin, patches, inverse } = batch
    if (inverse === undefined) batch = { id: step, origin, patches, epoch, forkFrom: step, base }
    else if (base.epoch === 0) batch = { id: step, origin, patches, inverse, epoch, forkFrom: step, base }
    else batch = { id: step, origin, patches, epoch, inverse, forkFrom: step, base }
    if (k.alwaysEmit) k.lastBatch = batch
  } else if (k.subscribers.length > 0 || k.alwaysEmit) {
    // nothing of the model differs: the one batch with no patch (EP9)
    batch = k.inverse
      ? { id: step, epoch, origin: k.origin, patches: [], forkFrom: step, base, inverse: [] }
      : { id: step, epoch, origin: k.origin, patches: [], forkFrom: step, base }
    if (k.alwaysEmit) k.lastBatch = batch
  } else {
    // nobody receives a batch: the number lands all the same
    k.net = false
    k.batchId = step
  }
  k.epoch = epoch
  k.forkFrom = step
  k.seal(batch)
  return result
}
