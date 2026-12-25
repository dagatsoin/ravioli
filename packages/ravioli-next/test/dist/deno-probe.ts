/**
 * Test 22 of docs/design/R7-STEP-CHANGES.md: the ES module under Deno with no permission at all. After `yarn build:esm`, from
 * packages/ravioli-next: `deno run --check --no-prompt test/dist/deno-probe.ts`, exit 0.
 */
import { createContainer, crafter } from '../../dist/ravioli-next.mjs'

const instance = createContainer(crafter.model('M', { n: crafter.num }))
  .addAcceptor('inc', { mutator: (d) => { d.n += 1 } })
  .addActions({ inc: () => [{ type: 'inc' }] })
  .create({ n: 0 })

await instance.actions.inc()

if (instance.model.n !== 1) throw new Error(`one step was expected: n is ${instance.model.n}`)
