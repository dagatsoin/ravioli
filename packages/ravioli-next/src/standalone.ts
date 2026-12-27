/**
 * The entry of the ES module for Deno (`dist/ravioli-next.mjs`, docs/design/R7-STEP-CHANGES.md §2): ravioli-next, and the one
 * copy of Crafter it was bundled with, as `crafter`. A caller takes Crafter from there only: another copy would not know
 * these nodes.
 */
export * from './index'
export * from './views'
export * as crafter from '@warfog/crafter'
