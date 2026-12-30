/**
 * Ravioli 2.0 (packages/ravioli-next), lot R2: the SAM step. Crafter is imported by its public entry only
 * ('@warfog/crafter'; test/boundary.test.ts).
 */
export const RAVIOLI_NEXT = 'skeleton' as const

export { all, compose } from './proposal'
export type { Acceptor, Group, Mutation, Proposal, ProposalId, ProposalOutcome, Reason, UndoneOutcome } from './proposal'
export { createContainer } from './factory'
export type {
  ActionDecl, Compose, Factory, RavioliInstance, CreateOptions, TransformationArgs, Transformation, StaticTransformation,
} from './factory'
export type { Handed, PartMakers } from './parts'
export type { ReadContainer } from './read-container'
export type { History, HistoryOptions, HistoryStep, StepCall } from './history'
export type { Stamp } from './stamp'
export { ReasonCode } from './reason-code'
export { RavioliCode } from './errors'
export type { PredicateArgs, PredicateTree } from './control-state'
export type { ViewBelowTheRoot, ViewRowHoldsAReference } from './shown'
export { isRefusal, refuse, list, model, num, str } from '@warfog/crafter'
export type { Free, FreeContainer, List, ReadonlyBatch, ReadonlyPatch, Refusal } from '@warfog/crafter'
