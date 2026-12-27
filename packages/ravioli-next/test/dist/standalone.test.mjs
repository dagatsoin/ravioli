// Tests 18 to 20 of docs/design/R7-STEP-CHANGES.md: the ES module for Deno, `dist/ravioli-next.mjs` (`yarn build:esm`).
// Run with `node --test`, after the build; jest does not pick this file up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const MODULE = new URL('../../dist/ravioli-next.mjs', import.meta.url);
const COMMONJS = new URL('../../dist/index.js', import.meta.url);
const VIEWS = new URL('../../dist/views.js', import.meta.url);

/** Every test asks first: an absent build is a failed assertion, not a crash of the runner. */
function built() {
  assert.ok(existsSync(MODULE), 'dist/ravioli-next.mjs is missing: run yarn build:esm');
}
const load = async () => { built(); return import(MODULE.href); };

function parse() {
  built();
  const source = ts.createSourceFile('ravioli-next.mjs', readFileSync(fileURLToPath(MODULE), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  assert.deepEqual(source.parseDiagnostics.map((d) => d.messageText), [], 'the module parses');
  return source;
}

function walk(node, visit) {
  visit(node);
  ts.forEachChild(node, (child) => walk(child, visit));
}

test('18: the module imports nothing and never says require', () => {
  const source = parse();
  const found = [];
  // and nothing of a host: the module runs in Deno with no permission
  const banned = new Set(['require', '__require', 'createRequire', 'process', 'Deno', 'fs']);
  const isGlobalRequire = (node) =>
    (ts.isPropertyAccessExpression(node) && node.name.text === 'require' && node.expression.getText(source) === 'globalThis') ||
    (ts.isElementAccessExpression(node) && ts.isStringLiteralLike(node.argumentExpression) &&
      node.argumentExpression.text === 'require' && node.expression.getText(source) === 'globalThis');
  walk(source, (node) => {
    const at = () => `line ${source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1}`;
    if (isGlobalRequire(node)) found.push(`globalThis require, ${at()}`);
    else if (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword) found.push(`import.meta, ${at()}`);
    else if (ts.isImportDeclaration(node) || ts.isImportEqualsDeclaration(node)) found.push(`import declaration, ${at()}`);
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier) found.push(`export from a specifier, ${at()}`);
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) found.push(`import(), ${at()}`);
    else if (ts.isIdentifier(node) && banned.has(node.text)) found.push(`identifier ${node.text}, ${at()}`);
  });
  assert.deepEqual(found, []);
});

test('19: refuse, isRefusal and model are the ones of the crafter export', async () => {
  const N = await load();
  for (const name of ['refuse', 'isRefusal', 'model']) {
    assert.equal(typeof N[name], 'function', name);
    assert.equal(N[name], N.crafter[name], name);
  }
});

test('19: the module declares ModelNode once', () => {
  const declared = [];
  walk(parse(), (node) => {
    // esbuild renames the class of a second copy to ModelNode2
    if ((ts.isClassDeclaration(node) || ts.isVariableDeclaration(node) || ts.isFunctionDeclaration(node)) &&
      node.name && ts.isIdentifier(node.name) && /^ModelNode\d*$/.test(node.name.text)) declared.push(node.name.text);
  });
  assert.deepEqual(declared, ['ModelNode']);
});

// The scenario of Jared's spec-validate/test/engine2-ravioli-t0.test.mjs:17-25, copied: C is `crafter`, N the module.
test('19: Crafter and ravioli-next share one crafter instance (a snapshot read through one is read by the other)', async () => {
  const N = await load();
  const C = N.crafter;
  const instance = N.createContainer(C.model('M', { n: C.num }))
    .addAcceptor('inc', { mutator: (d) => { d.n += 1; } })
    .addActions({ inc: () => [{ type: 'inc', payload: {} }] })
    .create({ n: 0 }, { onError: () => {} });
  instance.actions.inc();
  assert.equal(instance.model.n, 1);
  assert.equal(C.isNode(instance.model), true);
});

test('VE-T15 20: the exports are those of the CommonJS dist/index.js and dist/views.js, plus crafter', async () => {
  const N = await load();
  assert.ok(existsSync(COMMONJS), 'dist/index.js is missing: run yarn build');
  assert.ok(existsSync(VIEWS), 'dist/views.js is missing: run yarn build');
  const require = createRequire(import.meta.url);
  const commonjs = require(fileURLToPath(COMMONJS));
  const views = require(fileURLToPath(VIEWS));
  assert.deepEqual(Object.keys(N).sort(), [...Object.keys(commonjs), ...Object.keys(views), 'crafter'].sort());
});

// spec/VIEWS-ENTRY.md, VE14: the slot of the bundle is filled at load.
test('VE-T15: an instance with a view made from the bundle shows its rows', async () => {
  const N = await load();
  const C = N.crafter;
  const Todo = C.model('Todo', { text: C.str });
  const instance = N.createContainer(C.model('Game', { todos: C.list(Todo) }))
    .setRepresentation(({ data }) => ({ open: N.view(data.todos) }))
    .create({ todos: [{ text: 'a' }, { text: 'b' }] }, { onError: () => {} });
  assert.deepEqual(Array.from(instance.representation.open, (row) => row.text), ['a', 'b']);
});
