# Release notes: 2.0.0-alpha.4

An alpha of Ravioli 2.0 and Crafter, on branch `dev` (local tag `2.0.0-alpha.4`). Everything in the notes of
`2.0.0-alpha.0` to `2.0.0-alpha.3` still holds, except where this file says otherwise. Nothing is published: no npm
release, no push, `main` and `master` untouched. Both packages stay `private: true`; publishing is Daniel's.

## What changes since 2.0.0-alpha.3

- `packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.4`.
- **Both packages have a build.** `yarn build` (or `build:declarations`) in `packages/crafter` and
  `packages/ravioli-next` runs `tsc -p tsconfig.build.json` on `src` only and emits `dist/index.js` and
  `dist/index.d.ts`; `ravioli-next`'s build builds `crafter` first. A type test (`test/types-dist`) compiles a
  consumer against the built declarations and the real instance API. In alpha.3 the declarations were not emitted.
- **The cascade limit of 50 steps holds for every chain (S13).** A chain started by creation, `reset` or `restore`
  stopped at 51 steps in alpha.3; it now stops at 50, across plain and awaited landings.
- **A batch of calls refused at the call is no step** (S1.3, S13): it does not count toward the cascade limit, so
  the S13 cut no longer fires on it. At the cut, a mixed batch keeps the refused call its `UNAUTHORIZED` record; the
  allowed call is discarded with `REACTIONS_DID_NOT_SETTLE`.
- **A landing's first batch is never parked** (T26). If a batch other than an owned chain's first were ever parked,
  Ravioli now raises an internal error instead of overrunning silently. A parked call keeps its limit of 50.
- **Pinned by tests, no behaviour change:** a failed awaited reaction leaves everything as it was (state, journal,
  control states, `container.batchId`); the journal line is written before the promise settles; a failed commit
  check writes no line; the discarded reaction call names its action (U4, undone-intact).

## Migration

| 2.0.0-alpha.3 | 2.0.0-alpha.4 |
|---|---|
| importing the packages from their sources | import from the built `dist/` after `yarn build`, or keep importing the sources |
| relying on a creation / reset / restore chain running a 51st step | the chain stops at 50; the step that would be the 51st is refused as for any other chain |

## What is not guaranteed

- **Writing a field the model does not declare** raises nothing and survives an undo. This is a known hole, to be
  closed with the change that lets a running model gain a field (an explicit step that declares it, migration of
  live objects, a correct undo); see the roadmap. No separate freeze of objects is planned in the meantime.

## Checks

Run on commit `bd99c5f` (the code of this alpha; this commit only changes versions and adds this file), on the Mac,
one Jest file at a time through the session dispatcher, 1-minute load under 6:

- Jest: 168 files (`packages/ravioli` 33, `packages/crafter` 95, `packages/ravioli-next` 40), all green, 0 failure
  (3 `todo`).
- Type tests: `packages/crafter/test/types`, `packages/ravioli-next/test/types`, green.
- Build: `packages/ravioli` `tsc`, `packages/ravioli-next` `build:declarations` (crafter then ravioli-next), then
  `packages/ravioli-next/test/types-dist` against the built declarations, green.
