// The last step of `build:esm` (docs/design/R7-STEP-CHANGES.md §2): the declarations `tsc` emitted under dist/esm joined into
// the one file the ES module names. Crafter's go inside, as its code does: nothing stays external.
import { fileURLToPath } from 'node:url'
import dts from 'rollup-plugin-dts'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))

export default {
  input: here('dist/esm/ravioli-next/standalone.d.ts'),
  output: { file: here('dist/ravioli-next.d.ts'), format: 'es' },
  plugins: [
    { name: 'crafter-inside', resolveId: (id) => (id === '@warfog/crafter' ? here('dist/esm/crafter/index.d.ts') : null) },
    dts(),
  ],
}
