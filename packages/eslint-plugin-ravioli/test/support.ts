// What the test files share. The one thing asked of the code here: `src/index.ts` gives the plugin
// (`rules`, `configs.recommended`), as `export =` or as the default export.

const loaded: any = require('../src')
export const plugin: any = loaded.default ?? loaded
export const parser: any = require('@typescript-eslint/parser')

export const PURE = '@warfog/ravioli/pure-view-function'
export const UNVERIFIED = '@warfog/ravioli/unverified-view-function'

export const IMPORT = "import { view } from '@warfog/ravioli-next/views'\n"

/** A file with one transformation: `list` is the chain, `inside` the statements above the `return`. */
export function rep(chain: string, opts: { head?: string; inside?: string; imports?: string } = {}): string {
  return (
    (opts.imports ?? IMPORT) +
    (opts.head ?? '') +
    '\nsetRepresentation(({ data, controlStates }) => {\n' +
    (opts.inside ?? '') +
    '\n  return {\n    list: ' +
    chain +
    ',\n  }\n})\n'
  )
}

/** The line and the column (from 1) where `needle` stands in `code`, the `nth` time (from 0). */
export function at(code: string, needle: string, nth = 0): { line: number; column: number } {
  let index = -1
  for (let i = 0; i <= nth; i++) {
    index = code.indexOf(needle, index + 1)
    if (index < 0) throw new Error(`test fault: ${needle} (${nth}) is not in the code`)
  }
  const before = code.slice(0, index).split('\n')
  return { line: before.length, column: before[before.length - 1].length + 1 }
}

export function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** A message that holds each of `parts` and ends with `end`. */
export function holds(parts: string[], end = ''): RegExp {
  return new RegExp('^' + parts.map(p => `(?=[\\s\\S]*${escape(p)})`).join('') + '[\\s\\S]*' + escape(end) + '$')
}

export function ruleTester(): any {
  // the flat `RuleTester` is the public one from ESLint 9 on
  const { Linter, RuleTester } = require('eslint')
  const Tester =
    Number(Linter.version.split('.')[0]) >= 9 ? RuleTester : require('eslint/use-at-your-own-risk').FlatRuleTester
  return new Tester({ languageOptions: { parser, ecmaVersion: 2022, sourceType: 'module' } })
}

/** The file linted by ESLint with the `recommended` configuration of the plugin, then `rules` over it. */
export function lint(code: string, rules: Record<string, unknown> = {}, filename = 'file.ts'): any[] {
  const { Linter } = require('eslint')
  const files = ['**/*.ts', '**/*.js']
  const config = [
    ...([] as any[]).concat(plugin.configs.recommended),
    { files, languageOptions: { parser, ecmaVersion: 2022, sourceType: 'module' } },
    { files, rules },
  ]
  const messages: any[] = new Linter({ configType: 'flat' }).verify(code, config, { filename })
  const fatal = messages.find(m => m.fatal || m.ruleId === null)
  if (fatal) throw new Error(fatal.message)
  return messages
}
