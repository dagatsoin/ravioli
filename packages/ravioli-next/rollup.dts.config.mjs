// The last step of `build:esm` (docs/design/R7-STEP-CHANGES.md §2): the declarations `tsc` emitted under dist/esm joined into
// the one file the ES module names. Crafter's go inside, as its code does: nothing stays external.
import { fileURLToPath } from 'node:url'
import dts from 'rollup-plugin-dts'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))

const inside = {
  '@warfog/crafter': 'dist/esm/crafter/index.d.ts',
  '@warfog/projections': 'dist/esm/projections/index.d.ts',
  '@warfog/projections/owner': 'dist/esm/projections/owner.d.ts',
}

export default {
  input: here('dist/esm/ravioli-next/standalone.d.ts'),
  output: { file: here('dist/ravioli-next.d.ts'), format: 'es' },
  plugins: [
    { name: 'packages-inside', resolveId: (id) => (inside[id] ? here(inside[id]) : null) },
    dts(),
  ],
}
