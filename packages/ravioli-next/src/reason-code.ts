/**
 * The reason codes Ravioli gives (spec/RAVIOLI-NEXT.md N26; parity row 44). PROVISIONAL: the keys are the 1.9 camelCase
 * ones plus three new; D13 may rename them. REACTION_THREW is not a code of 2.0 (S17): a reaction that throws is an error.
 */
export const ReasonCode = Object.freeze({
  conditionFailed: 'CONDITION_FAILED',
  unknownAcceptor: 'UNKNOWN_ACCEPTOR',
  unauthorized: 'UNAUTHORIZED',
  mutatorRefused: 'MUTATOR_REFUSED',
  transactionRefused: 'TRANSACTION_REFUSED',
  malformedItem: 'MALFORMED_ITEM',
  // lot R3 (the 1.9 codes; the keys are provisional, as the others)
  stepLocked: 'STEP_LOCKED',
  staleProposal: 'STALE_PROPOSAL',
  reactionsDidNotSettle: 'REACTIONS_DID_NOT_SETTLE',
  // lot R4 (U10, U12): the 1.9 codes
  precedingStepUndone: 'PRECEDING_STEP_UNDONE',
  stepNotUndone: 'STEP_NOT_UNDONE',
  // lot 2.0.0-alpha.2 (A2-P6): a mutation that is not plain data
  notSerialisable: 'NOT_SERIALISABLE',
  // the guards contract, G7, G15 c: in a composition, something that did not come through a registered action
  unregisteredPart: 'UNREGISTERED_PART',
})
