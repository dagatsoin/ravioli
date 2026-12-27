/**
 * The views entry `@warfog/ravioli-next/views` (spec/VIEWS-ENTRY.md, VE1, VE4): `view` and its ids, the projections' own
 * functions, never wrapped. Loading it fills the slot of the main entry with the engine of the views.
 */
import { viewEngine } from './view-engine'
import { fill } from './view-slot'

export { view, rowId, rowKey } from '@warfog/projections'
export type { ViewCount, ViewJoinable, ViewList, ViewSorted, ViewStart } from '@warfog/projections'

fill(viewEngine)
