/**
 * Ravioli's own errors (spec/RAVIOLI-NEXT.md, "General form": Ravioli throws `CrafterError` too, with its own codes).
 * PROVISIONAL: the contract does not list the codes yet; they are all named here, so a later decision changes this file only.
 */
import { CrafterError } from '@warfog/crafter'

export const RavioliCode = Object.freeze({
  /** a second acceptor, or a second control state, on one name */
  duplicateDeclaration: 'DUPLICATE_DECLARATION',
  /** a control state or an exclusion that can not be evaluated or can never hold (checked at `create`) */
  invalidDeclaration: 'INVALID_DECLARATION',
  /** a control state predicate that threw, or did not return a boolean */
  controlStateFailed: 'CONTROL_STATE_FAILED',
  /** an exclusion broken at creation or by a step */
  exclusionViolated: 'EXCLUSION_VIOLATED',
  /** a phantom property read at run time */
  typingOnly: 'TYPING_ONLY',
  /** the reactions kept proposing steps: the chain was cut (row 49); same string as the reason code */
  reactionsDidNotSettle: 'REACTIONS_DID_NOT_SETTLE',
  /** an awaited reaction failed while something else had written the container: the step stands (U12); `cause` is its error */
  stepNotUndone: 'STEP_NOT_UNDONE',
  /** `restore` or `reset` called while the instance is busy (RS3) */
  instanceBusy: 'INSTANCE_BUSY',
  /** an action called from the function of a computed (S1.1), judged up front from `container.activity`; Crafter's own code, same string */
  transactionInComputed: 'TRANSACTION_IN_COMPUTED',
  /** a value a jump refuses and Crafter did not see: an `outcome.step` that is not a non-negative safe integer (RS5, RS7) */
  invalidValue: 'INVALID_VALUE',
  /** `transaction`, `hold`, `applyBatch`, `reconcile` called on `instance.container`, or `held` read on it (A2-F4) */
  containerReadOnly: 'CONTAINER_READ_ONLY',
  /** `rewindTo` or `fastForward` on an instance created without `history` (TL2) */
  historyDisabled: 'HISTORY_DISABLED',
  /** an action, `restore` or `reset` on an instance that stands on a step of the past (TL10b) */
  detachedReadonly: 'DETACHED_READONLY',
  /** `rewindTo` or `fastForward` to a step the path does not hold (TL11) */
  outOfBuffer: 'OUT_OF_BUFFER',
  /** `localFork` with a batch that does not follow the step given (K1 b) */
  batchGap: 'BATCH_GAP',
})

/** `cause`, when given, is the value that made this error (a predicate's thrown value: the same object, not a copy). */
export function ravioliError(code: string, message: string, ...cause: [] | [unknown]): CrafterError {
  // `CrafterError` types its codes as Crafter's own; Ravioli's are other strings (spec: "its own codes")
  const error = new CrafterError(code as never, `[RAVIOLI] ${message}`)
  if (cause.length > 0) Object.defineProperty(error, 'cause', { value: cause[0], writable: true, configurable: true })
  return error
}
