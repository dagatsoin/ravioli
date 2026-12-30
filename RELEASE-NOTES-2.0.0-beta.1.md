# Release notes: 2.0.0-beta.1

The first beta of Ravioli 2.0 and Crafter (`@warfog/crafter`, `@warfog/projections`, `@warfog/ravioli-next` and
`@warfog/eslint-plugin-ravioli`, all `2.0.0-beta.1`), cut from `dev` on the branch `release-2.0`. Everything in the
notes of `2.0.0-alpha.0` to `2.0.0-alpha.6` still holds, except where this file says otherwise. Nothing is published
on npm: the packages stay `private: true`, and publishing is Daniel's call.

**The rule of the branch `release-2.0`**: fixes only, no addition. Every fix made there is also brought into `dev`.

## What 2.0 promises

Ravioli 2.0 is the rewrite for **observation by patches**: each step gives one numbered batch of patches and their
inverse (`subscribe`, `lastBatch`, `getHydration`), on Crafter's core without MobX, with the SAM cycle (actions,
acceptors, control states, guards, step reactions, `restore`, `reset`). 2.0 holds that, and what Jared needs.

**Experimental, not promised by 2.0**: the history and time travel (`history`, `rewindTo`, `fastForward`, `detached`,
`fork()`, the stamp, `localFork`, `history.trim`, `history.at`). They are in the code, off by default, and may change
or leave in a later version. Sync between machines and plugins come after 2.0.

## What changes since 2.0.0-alpha.6

- **Batches received by subscribers are read-only in the types** (`ReadonlyBatch`, `ReadonlyPatch`, exported by
  Crafter and Ravioli 2.0): `subscribe`, `lastBatch`, `applyBatch` and `applyPatches` take or give them. Nothing
  changes at run time. Code that wrote into a received batch no longer compiles. Writing into one past the types
  (a cast, plain JavaScript), or inside a patch value, which the types do not refuse, corrupts the history with no error.
  An application that keeps received batches in a `Batch[]` types it `ReadonlyBatch[]`.
- **Views** (`@warfog/ravioli-next/views`, built on `@warfog/projections`): `view(collection)` with `where`, `map`,
  `orderBy`, `count`, `with`, and joins by `$id` and by key (`join(name, collection, key, by)`). A view keeps its rows
  by deltas and hands them out as patches, one `replace` per changed row. The lint rules of the views are in
  `@warfog/eslint-plugin-ravioli`, with a command. When to use a view, and when not, is in `VIEWS.md`.
- **A call whose function restores, resets or has a step undone is judged again** before it is presented (RS14, S2,
  U13): it no longer passes on a state it did not see.
- **A guard is judged once per step**: the same guarded action twice in one `compose` passes twice. This is documented
  as an anti-pattern.
- **A `frozen` value is frozen all the way down.** This holds even when the caller froze its top level only. Before,
  a value whose top was already frozen was left as it was, and its children stayed writable. Now its arrays (by index)
  and plain objects (by their own enumerable keys) are frozen in place, down to the leaves. A caller that froze only
  the top and kept writing to a child now gets the same `TypeError` (strict mode) as on any other frozen value.
- A state saved with its ids, restored in a new session, no longer makes the next creations fail: under the default
  key, an id already held takes the next free rank. Under a key you give, it is still `DUPLICATE_ID`.
- Faster `frozen` writes: the read walk and the freeze walk no longer allocate a key array per object.
- Faster root field writes: the set of touched fields is cleared without a new allocation at each step.
