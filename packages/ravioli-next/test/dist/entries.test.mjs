// The review of R7 §2 (docs/design/R7-STEP-CHANGES.md): what `exports` means for a consumer of the package, by its name.
// Run with `node --test`, after `yarn build:esm`; jest does not pick this file up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

// spec/VIEWS-ENTRY.md, VE1, VE3. Stays the first case of the file: it reads what the process has loaded so far.
test('VE-T14: the main entry loads nothing of the projections, the views entry does and shows rows', () => {
  const ofProjections = () => Object.keys(require.cache).filter((key) => key.includes('/projections/dist/'));
  const main = require('@warfog/ravioli-next');
  assert.deepEqual(ofProjections(), []);

  const { view } = require('@warfog/ravioli-next/views');
  assert.notDeepEqual(ofProjections(), []);

  const { model, list, str } = main;
  const Todo = model('Todo', { text: str });
  const instance = main.createContainer(model('Game', { todos: list(Todo) }))
    .setRepresentation(({ data }) => ({ open: view(data.todos) }))
    .create({ todos: [{ text: 'a' }, { text: 'b' }] }, { onError: () => {} });
  assert.deepEqual(Array.from(instance.representation.open, (row) => row.text), ['a', 'b']);
});

// Design §2 M1: Crafter knows its nodes by class, and the ES module holds its own copy: take Crafter from `crafter` only.
test('M1, documented behaviour: mixing the "." and "./standalone" entries makes two copies of Crafter', async () => {
  const commonjs = require('@warfog/ravioli-next');
  const standalone = await import('@warfog/ravioli-next/standalone');
  const instance = commonjs.createContainer(commonjs.model('M', { n: commonjs.num }))
    .addAcceptor('inc', { mutator: (d) => { d.n += 1; } })
    .addActions({ inc: () => [{ type: 'inc', payload: {} }] })
    .create({ n: 0 }, { onError: () => {} });

  // the node is a real one, for the Crafter that made it
  assert.equal(require('@warfog/crafter').isNode(instance.model), true);
  assert.equal(standalone.crafter.isNode(instance.model), false);
});

test('M2: the subpaths that resolved before `exports` still resolve from a sibling package', () => {
  const sibling = createRequire(new URL('../../../crafter/package.json', import.meta.url));
  const failures = [];
  for (const subpath of ['package.json', 'dist/index.js', 'dist/factory.js']) {
    const id = `@warfog/ravioli-next/${subpath}`;
    try {
      sibling.resolve(id);
    } catch (error) {
      failures.push(`${id}: ${error.code}`);
    }
  }
  assert.deepEqual(failures, []);
});
