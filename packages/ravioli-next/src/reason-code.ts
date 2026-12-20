/**
 * The reason codes Ravioli gives (spec/RAVIOLI-NEXT.md N26; parity row 44). PROVISIONAL: the keys are the 1.9 camelCase
 * ones plus three new; D13 may rename them. The codes of the queue and of the reactions (STALE_PROPOSAL, STEP_LOCKED,
 * REACTION_THREW...) belong to lots R3 and R4.
 */
export const ReasonCode = Object.freeze({
  conditionFailed: 'CONDITION_FAILED',
  unknownAcceptor: 'UNKNOWN_ACCEPTOR',
  unauthorized: 'UNAUTHORIZED',
  mutatorRefused: 'MUTATOR_REFUSED',
  transactionRefused: 'TRANSACTION_REFUSED',
  malformedItem: 'MALFORMED_ITEM',
})
