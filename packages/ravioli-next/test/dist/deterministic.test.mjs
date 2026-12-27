// The review of R7 §2 (M3): `yarn build:esm` gives the same bytes from the same sources, wherever they are.
// It builds three times in copies of the workspace under os.tmpdir(): heavy, so it runs on a PC, with R7_BUILD_TESTS=1.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
const PACKAGE = join('packages', 'ravioli-next');
const OUTPUTS = [join('dist', 'ravioli-next.mjs'), join('dist', 'ravioli-next.d.ts')];

const skip = process.env.R7_BUILD_TESTS === '1' ? false : 'builds the package three times: set R7_BUILD_TESTS=1, on a PC';

/** The packages `build:esm` reads: crafter, projections (since the views lot) and this one. */
const SOURCES = [join('packages', 'crafter'), join('packages', 'projections'), PACKAGE];

/** The sources of the packages `build:esm` reads, with no build output; the installed tools are linked, not copied. */
function cleanCopy(target) {
  mkdirSync(target, { recursive: true });
  for (const file of ['package.json', 'yarn.lock']) cpSync(join(ROOT, file), join(target, file));
  for (const dir of SOURCES) {
    cpSync(join(ROOT, dir), join(target, dir), {
      recursive: true,
      filter: (source) => !['node_modules', 'dist'].includes(basename(source)),
    });
  }
  for (const dir of ['node_modules', ...SOURCES.map((source) => join(source, 'node_modules'))]) {
    if (existsSync(join(ROOT, dir))) symlinkSync(join(ROOT, dir), join(target, dir), 'junction');
  }
  return join(target, PACKAGE);
}

/** One `yarn build:esm`, from no earlier ES output: the sha256 of each of the two files. */
function build(pkg) {
  for (const path of [join('dist', 'esm'), ...OUTPUTS]) rmSync(join(pkg, path), { recursive: true, force: true });
  const windows = process.platform === 'win32';
  execFileSync(windows ? 'yarn.cmd' : 'yarn', ['build:esm'], { cwd: pkg, stdio: 'pipe', shell: windows });
  return Object.fromEntries(OUTPUTS.map((path) => [path, createHash('sha256').update(readFileSync(join(pkg, path))).digest('hex')]));
}

test('M3: build:esm gives the same ravioli-next.mjs and ravioli-next.d.ts, built twice and from another path', { skip }, (t) => {
  const temporary = realpathSync(mkdtempSync(join(tmpdir(), 'r7-deterministic-')));
  // removes the copies; the linked node_modules are removed as links, never followed
  t.after(() => rmSync(temporary, { recursive: true, force: true }));

  const first = cleanCopy(join(temporary, 'a'));
  const once = build(first);
  const twice = build(first);
  const elsewhere = build(cleanCopy(join(temporary, 'another', 'deeper', 'path')));

  assert.deepEqual(twice, once, 'built twice in the same place');
  assert.deepEqual(elsewhere, once, 'built from another path');
});
