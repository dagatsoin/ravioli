/**
 * The ONE file of the package that names Crafter's replay tools by a relative path (spec/VIEWS.md section 19;
 * test/boundary.test.ts allows these paths and nothing else): the generator and the runner of the cases, and the
 * reference applier (`applyPatches`, `toUserSnapshot`), which RC6 needs.
 */
export { genCase, genOp, genStep } from '../../crafter/test/replay/tools/ops'
export type { Case, GenOptions, Op, Step } from '../../crafter/test/replay/tools/ops'
export { Rng } from '../../crafter/test/replay/tools/rng'
export { runCase, collect, newStats } from '../../crafter/test/replay/tools/exec'
export type { Collected, ReplayStats } from '../../crafter/test/replay/tools/exec'
export type { SchemaSpec } from '../../crafter/test/replay/tools/schema'
export { applyPatches, toUserSnapshot } from '../../crafter/test/replay/tools/applier'
export type { Patch as ApplierPatch, Wire } from '../../crafter/test/replay/tools/applier'
