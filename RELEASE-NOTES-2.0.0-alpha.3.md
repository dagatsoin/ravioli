# Release notes: 2.0.0-alpha.3

An alpha of Ravioli 2.0 and Crafter, on branch `dev` (local tag `2.0.0-alpha.3`). Everything in the notes of
`2.0.0-alpha.0` to `2.0.0-alpha.2` still holds, except where this file says otherwise. Nothing is published: no npm
release, no push, `main` and `master` untouched. Both packages stay `private: true`; publishing is Daniel's.

## What changes since 2.0.0-alpha.2

- `packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.3`.
- **Breaking in behaviour: a `custom` object can no longer change an instance's state outside an action**
  (Crafter choice 74, `owned`; Ravioli CO1 to CO9). In alpha.2 a method of a `custom` object called outside an
  action changed the state while `instance.stepId` did not move and no journal line was written (reproduced by a
  test). Ravioli now creates its model container with Crafter's new option `owned: true`: a signal of a `custom`
  object outside a transaction is refused with `WRITE_OUTSIDE_STEP`, the object is put back to its known state by
  its `hydrate`, and nothing moves (state, batch, step, journal, observers). A signal that gives back the known
  state is nothing. On an autorun's first run the refusal is thrown to the caller of `autorun()`, like any
  first-run error. Crafter used alone, without `owned`, is unchanged.
- **The plain-data check of proposals is an option, off by default:** `create(input, { checkProposals: true })`
  turns it on; `instance.checksProposals` reads it. On, it is the check of alpha.2 unchanged (`NOT_SERIALISABLE`).
  Off (the default), nothing is checked and nothing is paid on the step path.

## Migration

| 2.0.0-alpha.2 | 2.0.0-alpha.3 |
|---|---|
| a method of a `custom` object called outside an action to change the model | the object tells the application (an event, a callback); the application calls an action with the new state as payload; the acceptor calls the object's method |
| a `custom` class that signals its own changes (a timer, a socket, an editor) | same: each such signal is now refused (`WRITE_OUTSIDE_STEP`) and the object is put back; route its changes through an action |
| a `hydrate` that does work when given the state it already has | make it do nothing when the state is the same: Crafter calls it to put the object back |
| relying on `NOT_SERIALISABLE` being always on | pass `checkProposals: true` at `create` (in development, in tests, or where proposals are kept or sent) |

## What is not guaranteed

- **With `checkProposals` off (the default), a proposal is not checked:** a payload that is not plain data (a
  `Date`, a `Map`, a class instance, a function, a cycle) is examined as any other, its acceptor runs, and a
  record's mutation is not promised to come back equal through JSON. The rule stays: a proposal is plain data
  (A2-P5, A2-D1 to A2-D5); the option only decides whether Ravioli checks it. History and the link package, when
  they come, may require it on.
- **A `custom` object that cannot be put back** (its `hydrate` throws, does nothing, or the object changes by
  itself again) stays ahead of the model: the instance's state never diverges, and every later signal is refused
  with an error. There is no "diverged" mark.

## Checks

The test figures of this alpha are those of the commit that carries this file, run on a clean copy: see the
progress log of the session (`CRAFTER-PLAN.md`). Each merged branch passed its own blocking review and its cost
guard against `2.0.0-alpha.2` (owner fix: no LOSS on Crafter's judge nor Ravioli's gate; `checkProposals` off: no
LOSS against `2.0.0-alpha.1`).
