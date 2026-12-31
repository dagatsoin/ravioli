# @warfog/eslint-plugin-ravioli

```bash
npm install --save-dev @warfog/eslint-plugin-ravioli
```

The lint rules of the views of Ravioli 2.0 (`@warfog/ravioli-next/views`). A function given to a view (`where`,
`map`, `orderBy`, the `key` and `by` of `join`) must read its item and the value given by `with`, and nothing that
changes: no variable around it, no clock, no random number, no global that changes, no write. Nothing checks it at
run time; these rules check it in the text of the code. They need no type information.

Two rules, under the namespace `@warfog/ravioli`:

- `@warfog/ravioli/pure-view-function` (`error` in `recommended`): what the rule can judge and finds wrong.
  Option: `allowGlobals: string[]`, globals added to those a view function may read.
- `@warfog/ravioli/unverified-view-function` (`warn` in `recommended`): what a view function runs and the rule
  cannot read (a function of another module, for example), reported for a person to review. Option:
  `verified: { [module]: string[] }`, the functions of a module you declare checked.

## With ESLint

ESLint 8.57 or later, with the flat configuration (`eslint.config.js`):

```js
// eslint.config.js
const ravioli = require('@warfog/eslint-plugin-ravioli')
const tsParser = require('@typescript-eslint/parser')

module.exports = [
  {
    files: ['**/*.{js,mjs,cjs,ts,tsx}'],
    languageOptions: { parser: tsParser },
    ...ravioli.configs.recommended,
  },
]
```

`@typescript-eslint/parser` is installed with the plugin; it reads JavaScript files too.

Example of a report:

```js
import { view } from '@warfog/ravioli-next/views'

const transformation = ({ data, controlStates }) => ({
  // reported: `controlStates` is read from outside the view function; pass it with `.with({ ... })`
  open: view(data.todos).where(t => controlStates.includes('SHOW_ALL') || t.done === 0),
})
```

and its fix, which reads what changes through `with`:

```js
const transformation = ({ data, controlStates }) => ({
  open: view(data.todos)
    .with({ showAll: controlStates.includes('SHOW_ALL') })
    .where((t, { showAll }) => showAll || t.done === 0),
})
```

## Without ESLint: the command

```bash
npx ravioli-lint-views "src/**/*.ts"
npx ravioli-lint-views "src/**/*.ts" --strict   # also fail on unverified-view-function
```

It runs the `recommended` configuration only (the ESLint configuration of the app, if any, is not read) and takes
no rule option. Exit codes: 0 nothing to fix; 1 a report of `pure-view-function` (with `--strict`, of
`unverified-view-function` too); 2 the check could not be made (wrong arguments, a file that does not parse, a
pattern that matches no file, a file given by its path that is not linted). ESLint, the parser and TypeScript are
dependencies of the plugin, so the command runs in an app that has none of them.

## Links

- The contract of the rules, with every case and message:
  [`VIEWS-LINT.md`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/ravioli-next/spec/VIEWS-LINT.md)
- Views: [README of `@warfog/projections`](https://github.com/dagatsoin/ravioli/blob/2.0.1/packages/projections/README.md)
- Ravioli 2.0: [README of the repository](https://github.com/dagatsoin/ravioli/blob/2.0.1/README.md)

## License

MIT
