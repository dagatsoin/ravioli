/**
 * VE-T13 (spec/VIEWS-ENTRY.md, VE2 and VE11): the main entry has no `view`, `rowId`, `rowKey` nor the five `View*` types; the
 * views entry has them. Checked by `tsc --noEmit -p test/types`, never run. `representation.ts` imports no view: it is the
 * case "compiles without them".
 */
// @ts-expect-error VE11 `view` is not in the main entry
import { view as mainView } from '../../src'
// @ts-expect-error VE2 `rowId` is not in the main entry
import { rowId as mainRowId } from '../../src'
// @ts-expect-error VE2 `rowKey` is not in the main entry
import { rowKey as mainRowKey } from '../../src'
// @ts-expect-error VE2 `ViewStart` is not in the main entry
import type { ViewStart as MainViewStart } from '../../src'
// the two types of `instance.representation` stay (VE2)
import type { ViewBelowTheRoot, ViewRowHoldsAReference } from '../../src'
import { rowId, rowKey, view } from '../../src/views'
import type { ViewCount, ViewJoinable, ViewList, ViewSorted, ViewStart } from '../../src/views'

export const fromTheMainEntry = [mainView, mainRowId, mainRowKey]
export type FromTheMainEntry = MainViewStart<unknown>
export type Kept = [ViewBelowTheRoot, ViewRowHoldsAReference]
export const fromTheViewsEntry = [view, rowId, rowKey]
export type FiveTypes = [
  ViewCount,
  ViewJoinable<unknown, undefined, undefined>,
  ViewList<unknown, undefined>,
  ViewSorted<unknown>,
  ViewStart<unknown>,
]
