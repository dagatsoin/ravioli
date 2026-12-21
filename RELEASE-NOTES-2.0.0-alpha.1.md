# Release notes: 2.0.0-alpha.1

A corrective alpha of Ravioli 2.0 and Crafter, on branch `dev` (local tag `2.0.0-alpha.1`). Everything in
`RELEASE-NOTES-2.0.0-alpha.0.md` still holds; this file lists what changed since `2.0.0-alpha.0` (tag on the merge
commit `a4c72a9`). Nothing is published: no npm release, no push, `main` and `master` untouched. Both packages stay
`private: true`; publishing is Daniel's.

## What changes since 2.0.0-alpha.0

- `packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.1`.
- **No per-step allocation in the end-of-transaction cleanup** (`ed28567`, decided by Daniel). The cleanup now
  empties the arrays of touched cells in place instead of allocating new ones at each step; a held step keeps its own
  copies, so `undo()` and `release()` see exactly the cells of that step. Nothing a developer sees changes. Measured
  before / after in one series on "set member (rotating)": the time of a step does not change, and a step allocates
  32 bytes less (664 → 632 B). Tests `393f031`, `d8df49a` (rollback after many steps, abandoned nested levels, held
  steps undone and released, removed nodes, 10 000 set rotations against a plain `Set`).

  Note: this commit was already on `feature/crafter-coeur` before the merge, so it is also in `a4c72a9`;
  `2.0.0-alpha.1` is the first tag whose version number says so.

## Known, and moved after the alpha

- **"set member (rotating)" stays close to 2× MobX** at 50 000 nodes: 1.91× with no reader and 1.99× with 1 000
  readers after the fix (the first record read 2.10× and 2.51×). The cost of a step does not grow with the model;
  most of the excess comes from the bench protocol, which forces a full garbage collection before each window (a
  warm-up after it is on the roadmap).
- **A fixed cost of about 19 to 29 µs per step in the walker, cause not attributed yet.** Measured by a separate
  session ("Dépassement du cas C à 100 lecteurs Crafter", 8d377ac9) on case C "one leaf" with 100 readers, `d9c6d2a` (the code of
  `da74aee`, before `ed28567`) against the parent of the walker's commit: 128 vs 99 µs at 1 000 leaves (ratio 1.29, range 1.27–1.31) and 971 vs
  952 µs at 10 000 leaves (1.02). The cost per leaf is the same on both sides (~0.095 µs), so the excess is a fixed
  cost per step; a warm-up after the forced garbage collection does not change it. The machine was loaded during the
  measure, with cells stable within 1–5 %. A profile is still to do; the cost may depend on the number of holders.

## Checks

The test figures of this alpha are those of the commit that carries this file, run on a clean copy: see the
progress log of the session (`CRAFTER-PLAN.md`) for the exact counts.
