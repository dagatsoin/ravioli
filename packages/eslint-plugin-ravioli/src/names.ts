// The public names the rules read in a source text (`VIEWS-LINT.md`, `LN1`). The plugin imports neither
// Ravioli nor the projections: this table is its own, and `test/names.test.ts` compares it with `names.ts`
// of the projections (`NM1`). Every text exported here is the entry, a module of the entry, or a word of a chain.

/** The entry function. */
export const ENTRY = 'view'

/** The modules whose export `view` is the entry (`LN2`). */
export const MODULES: readonly string[] = ['@warfog/ravioli-next/views', '@warfog/projections']

/** The words of a chain. */
export const WORDS = {
  with: 'with',
  where: 'where',
  map: 'map',
  orderBy: 'orderBy',
  count: 'count',
  sum: 'sum',
  groupBy: 'groupBy',
  join: 'join',
} as const
