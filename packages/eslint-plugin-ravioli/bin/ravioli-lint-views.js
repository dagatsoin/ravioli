#!/usr/bin/env node
// `npx ravioli-lint-views <files or globs> [--strict]` (`VIEWS-LINT.md`, `LN1`): the `recommended`
// configuration of the plugin and no other. The ESLint configuration of the app is not read.
//
// Exit codes: 0 nothing to fix; 1 a report of `pure-view-function` (with `--strict`, of
// `unverified-view-function` too); 2 the check could not be made (arguments, a file that does not parse, a pattern
// that matches no file, a file given by its path that is not linted). 2 wins over 1.
'use strict'

const fs = require('fs')
const path = require('path')

const LINTED = ['js', 'cjs', 'mjs', 'jsx', 'ts', 'cts', 'mts', 'tsx']
const USAGE = 'usage: ravioli-lint-views <files or globs> [--strict]'
const PURE = '@warfog/ravioli/pure-view-function'
const UNVERIFIED = '@warfog/ravioli/unverified-view-function'

/** Why ESLint would not lint a file given by its own path; `undefined` for a file it lints, and for a glob. */
function notLinted(given) {
  if (!fs.existsSync(given) || !fs.statSync(given).isFile()) return undefined
  const relative = path.relative(process.cwd(), path.resolve(given))
  const parts = relative.split(path.sep)
  if (parts[0] === '..' || path.isAbsolute(relative)) return 'outside the folder where the command runs'
  if (parts.includes('node_modules')) return 'under node_modules'
  if (!LINTED.includes(path.extname(given).slice(1))) return 'not a kind of file that is read'
  return undefined
}

async function main(args) {
  if (args.includes('--help')) {
    process.stdout.write(USAGE + '\n')
    return 0
  }
  const strict = args.includes('--strict')
  const patterns = args.filter(a => a !== '--strict')
  if (patterns.length === 0 || patterns.some(a => a.startsWith('-'))) {
    process.stderr.write(USAGE + '\n')
    return 2
  }

  const eslint = require('eslint')
  // the flat `ESLint` class is the public one from ESLint 9 on
  const FlatESLint =
    Number(eslint.Linter.version.split('.')[0]) >= 9
      ? eslint.ESLint
      : require('eslint/use-at-your-own-risk').FlatESLint
  const engine = new FlatESLint({
    overrideConfigFile: true,
    overrideConfig: [
      require('../dist/index.js').configs.recommended,
      {
        files: [`**/*.{${LINTED.join(',')}}`],
        languageOptions: { parser: require('@typescript-eslint/parser'), ecmaVersion: 'latest', sourceType: 'module' },
      },
    ],
  })

  let status = 0
  const fail = text => {
    process.stderr.write(`${text}\n`)
    status = 2
  }
  // one pattern at a time: one that fails does not hide the reports of the others
  const results = new Map()
  for (const pattern of patterns) {
    const reason = notLinted(pattern)
    if (reason) {
      fail(`${pattern}  not linted: ${reason}`)
      continue
    }
    try {
      for (const result of await engine.lintFiles([pattern])) results.set(result.filePath, result)
    } catch (error) {
      fail(`ravioli-lint-views: ${error.message}`)
    }
  }
  for (const result of results.values()) {
    const file = path.relative(process.cwd(), result.filePath)
    for (const message of result.messages) {
      const place = `${file}:${message.line || 0}:${message.column || 0}`
      if (message.fatal) {
        process.stderr.write(`${place}  ${message.message}\n`)
        status = 2
      } else if (message.ruleId === PURE || message.ruleId === UNVERIFIED) {
        const level = message.severity === 2 ? 'error' : 'warning'
        process.stdout.write(`${place}  ${level}  ${message.message}  ${message.ruleId}\n`)
        if (status === 0 && (message.ruleId === PURE || strict)) status = 1
      } else if (message.ruleId === null) {
        // ESLint's own "File ignored": a file given and not linted was not checked. A comment about a rule of the
        // app is reported under that rule's name, and is none of this command's business.
        fail(`${place}  ${message.message}`)
      }
    }
  }
  return status
}

main(process.argv.slice(2)).then(
  status => {
    process.exitCode = status
  },
  error => {
    process.stderr.write(`ravioli-lint-views: ${error.message}\n`)
    process.exitCode = 2
  },
)
