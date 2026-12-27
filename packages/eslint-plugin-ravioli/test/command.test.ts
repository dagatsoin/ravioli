// `LN1` (S5): `npx ravioli-lint-views <files or globs>`. The package is built first (`yarn test` does it).
import { spawnSync } from 'child_process'
import { copyFileSync, mkdirSync, mkdtempSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const root = join(__dirname, '..')
const bin = join(root, require('../package.json').bin['ravioli-lint-views'])
const fixtures = join(__dirname, 'fixtures')

function run(args: string[], folder = '.'): { status: number | null; output: string } {
  const done = spawnSync(process.execPath, [bin, ...args], { cwd: join(fixtures, folder), encoding: 'utf8' })
  return { status: done.status, output: done.stdout + done.stderr }
}

describe('ravioli-lint-views', () => {
  it('LN1 a file with one fault: exit 1, and the message is printed', () => {
    const done = run(['fault.ts'])
    expect(done.output).toContain('`where[0]` reads `me`, a variable of the function around it.')
    expect(done.output).toContain('pure-view-function')
    expect(done.status).toBe(1)
  })

  it('LN1 a file with one request to look: exit 0, and the report is printed', () => {
    const done = run(['look.ts'])
    expect(done.output).toContain('Not verifiable: `map[0]` calls `nomDe`')
    expect(done.status).toBe(0)
  })

  it('LN1 the same file with --strict: exit 1', () => {
    const done = run(['look.ts', '--strict'])
    expect(done.output).toContain('unverified-view-function')
    expect(done.status).toBe(1)
  })

  it('LN1 a file with no report: exit 0, with --strict too', () => {
    expect(run(['clean.ts']).status).toBe(0)
    expect(run(['clean.ts', '--strict']).status).toBe(0)
  })

  it('LN1 a glob given as one argument is expanded by the command, a JavaScript file included', () => {
    const done = run(['*.js'])
    expect(done.output).toContain('fault-js.js')
    expect(done.status).toBe(1)
  })

  it('LN1 M3-1 a file of a kind that is not linted, given by its path: exit 2, and it is named', () => {
    const done = run(['screen.vue'])
    expect(done.output).toContain('screen.vue')
    expect(done.status).toBe(2)
  })

  it('LN1 M3-2 exit 2 wins over 1, and the reports of the other files are still printed', () => {
    const done = run(['fault.ts', 'screen.vue'])
    expect(done.output).toContain('`where[0]` reads `me`')
    expect(done.output).toContain('screen.vue')
    expect(done.status).toBe(2)
  })

  it('LN1 M3-3 a file outside the folder where the command runs: exit 2, and it is named', () => {
    const done = run(['../fault.ts'], 'with-config')
    expect(done.output).toContain('fault.ts')
    expect(done.status).toBe(2)
  })

  it('LN1 M3-4 a pattern that matches no file: exit 2', () => {
    expect(run(['nothing-*.ts']).status).toBe(2)
  })

  it('LN1 M3-5 an unknown flag: exit 2', () => {
    expect(run(['fault.ts', '--json']).status).toBe(2)
  })

  // git tracks no folder named `.git`: the fixture is made here, in a temporary folder that is left there.
  it('LN1 a file under .git/, given by its path: exit 2, and it is named', () => {
    const folder = mkdtempSync(join(tmpdir(), 'ravioli-lint-'))
    mkdirSync(join(folder, '.git'))
    copyFileSync(join(fixtures, 'fault.ts'), join(folder, '.git', 'hidden.ts'))
    const done = spawnSync(process.execPath, [bin, '.git/hidden.ts'], { cwd: folder, encoding: 'utf8' })
    expect(done.stdout + done.stderr).toContain('hidden.ts')
    expect(done.status).toBe(2)
  })

  it('LN1 the configuration of the folder is not read', () => {
    const done = run(['fault.ts'], 'with-config')
    expect(done.output).toContain('`where[0]` reads `me`')
    expect(done.output).not.toContain('the configuration of the fixture was read')
    expect(done.status).toBe(1)
  })
})
