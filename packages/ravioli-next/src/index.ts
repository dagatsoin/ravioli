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
export { ReasonCode } from './reason-code'
export { RavioliCode } from './errors'
export type { PredicateArgs, PredicateTree } from './control-state'
export { view, rowId, rowKey } from '@warfog/projections'
export type { ViewCount, ViewJoinable, ViewList, ViewSorted, ViewStart } from '@warfog/projections'
export type { ViewBelowTheRoot, ViewRowHoldsAReference } from './shown'
export { isRefusal, refuse, list, model, num, str } from '@warfog/crafter'
export type { Free, FreeContainer, List, Refusal } from '@warfog/crafter'
