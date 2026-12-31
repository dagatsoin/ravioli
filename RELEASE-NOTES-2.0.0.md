# Release notes: 2.0.0

Ravioli 2.0 and Crafter, final (`@warfog/crafter`, `@warfog/projections`, `@warfog/ravioli-next` and
`@warfog/eslint-plugin-ravioli`, all `2.0.0`), on the branch `release-2.0`. Nothing is published on npm: the packages
stay `private: true`. (The npm release is 2.0.1, the same code: `RELEASE-NOTES-2.0.1.md`.)

**The same code as 2.0.0-beta.1** (`50de082`). Only the version numbers, the package descriptions ("(beta)" dropped),
the internal dependency `@warfog/projections` `2.0.0` and these notes change. The built JavaScript and declarations of
`@warfog/crafter`, `@warfog/projections` and `@warfog/ravioli-next` are byte for byte those of the beta. The one file
of the beta that reads its version at run time is the eslint plugin's `meta.version`, which now says `2.0.0`.

Everything in `RELEASE-NOTES-2.0.0-beta.1.md` holds: what 2.0 promises, what is experimental (the history and time
travel, off by default), and what changed since 2.0.0-alpha.6. The notes of 2.0.0-alpha.0 to 2.0.0-alpha.6 hold too,
except where a later file says otherwise.

**The rule of the branch `release-2.0`**: fixes only, no addition. Every fix made there is also brought into `dev`.

## For code written against the first `stepChanges()`

`container.stepChanges()` came in 2.0.0-alpha.5. Its first form, on the branch `feature/r7-step-changes`
(`cd21511`), was changed before that version by `22dd423`; no tagged version holds the first form, but code written
from that branch (or from its design note, `docs/design/R7-STEP-CHANGES.md`) meets these two changes:

- **`stepChanges().transactionId` is now `transaction`**: a frozen object with no key that names the root
  transaction, the same at every depth of it, never given by another one. It was a number. Compare it with `===`;
  the step's number is still `batchId` / `stepId`.
- **`kind` of a written field is a word** (`StepKind`: `'str'`, `'num'`, `'bool'`, `'frozen'`, `'opaque'`,
  `'custom'`, `'reference'`, `'model'`, `'date'`, `'list'`, `'map'`, `'set'`), the word of the field's typed
  constructor. `nullable` and `lazy` are not kinds.
