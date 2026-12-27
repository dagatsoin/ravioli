/**
 * Second entry of the package, for an owner (spec/VIEWS.md, choice 104): what an owner needs, and no key of the first
 * entry.
 */
export { attachContainer } from './adapters/container'
export type { ContainerFeed, ContainerSurface } from './adapters/container'
export { attachRepresentation } from './adapters/representation'
export type { Form, Output, OutputOptions, OwnerSurface, PlaceSink } from './adapters/representation'
export { isChain, viewError } from './names'
export type { ViewChain, ViewRefusal } from './names'
