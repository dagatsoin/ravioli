# Release notes: 2.0.0-alpha.6

An alpha of Ravioli 2.0 and Crafter, on branch `fix/guards-compose`. It holds the guards fix only. Everything in the
notes of `2.0.0-alpha.0` to `2.0.0-alpha.5` still holds, except where this file says otherwise. Nothing is published:
no npm release, no push, `main` and `master` untouched. Both packages stay `private: true`; publishing is Daniel's.

## The rule

**No action bypasses the guards.** Calling `actions.x()` or composing `x` behaves the same: a disabled action produces
nothing wherever it is called. A composition gets this when it is made of the actions Ravioli hands to it (see below;
a raw function composed by hand is listed under the limits).

## What changes since 2.0.0-alpha.5

- `packages/crafter` and `packages/ravioli-next` read `2.0.0-alpha.6`.
- **The declaration form `addActions(({ actions }) => …)`**: an action composes the registered actions of the earlier
  `addActions` calls. What such an action proposes is made of those parts only. `isAsync` actions are not handed,
  here and in `instance.compose`: the name is absent, so using it does not compile and calling it is a `TypeError`;
  the promise of such an action in a composition is refused `UNREGISTERED_PART`. It is called, never composed.
- **`instance.compose(fn)`**: one proposal, in one step, from outside the container. Reactions are handed `compose`
  beside `actions`; what they compose is part of the next step.
- **A disabled part is refused** (`rejected`, `UNAUTHORIZED`, the action name in `reason.meta.action`). The other
  parts are judged on their own; inside `all(...)` the whole group is undone.
- **The observable tag `instance.actions.x.enabled`**, also given to transformations as `enabled.x`.
- **The guarded shortcut** `{ isAllowed, mutation: 'open' }`: a guarded action with no function to compose by hand.

## Rewriting a composition

In a declaration, before (the guard of `open` is not asked):

```ts
factory.addActions({
  open: { isAllowed, action: open },
  markAndOpen: () => compose(mark(), open()),
})
```

After:

```ts
factory
  .addActions({
    mark,
    open: { isAllowed, action: open },
  })
  .addActions(({ actions }) => ({
    markAndOpen: () => compose(actions.mark(), actions.open()),
  }))
```

At run time:

```ts
Player.compose(({ hit, heal }) => [hit(), heal()])
```

Not this:

```ts
Player.compose(Player.actions.hit(), Player.actions.heal()) // refused
```

Each `Player.actions.x()` call presents at once and returns a promise, so this would be a silent double step. It does
not compile. In plain JavaScript `compose` throws `INVALID_VALUE`, **after** `hit` and `heal` have each been presented
as a step of their own; the error undoes nothing.

A reaction uses the `compose` it is given: `({ compose }) => compose(({ hit, heal }) => [hit(), heal()])`.

## Greying a button

```ts
Player.container.autorun(() => {
  button.disabled = !Player.actions.hit.enabled
})
```

`enabled` is `true` when the guard says yes on the control states of the current step, and always `true` without a
guard. A reader is told when the value changes, and only then. It says nothing of the parts of a composition: a
composing action that must be greyed has a guard of its own.

## Refusal codes, new or changed

| Code | When |
|---|---|
| `UNREGISTERED_PART` (new, a `rejected` reason) | in the function form and in `instance.compose`: anything that is not a handed part (a raw function's output, a literal, a copy, a trip through JSON, a part of another factory, a part whose `type` was rewritten) |
| `UNAUTHORIZED` | also the `rejected` reason of a disabled part |
| `INVALID_DECLARATION` | at `addActions`: a declaration with neither `action` nor `mutation`, an `action` that is not a function, a `mutation` that is not a string |
| `DUPLICATE_DECLARATION` | at `addActions`: an action name declared again |
| `INVALID_VALUE` | `compose` given anything but one function, or a function that returns a promise; `restore` given an undeclared control state |
| `TRANSACTION_IN_COMPUTED` | a guard that calls an action |

## Breaking changes for alpha.5 users

- An action name declared again in a later `addActions` throws `DUPLICATE_DECLARATION`; it replaced the earlier one.
- A declaration object with neither `action` nor `mutation` (`{ isAllowed }` alone, a misspelt key) threw a
  `TypeError` when called; now `addActions` throws `INVALID_DECLARATION`, before any instance exists. Typed code does
  not compile either way.
- Only `true` is a yes from a guard. A truthy value or a promise was a yes; it is now a no.
- The call reads the tag; it does not run the guard. The guard runs when the control states have changed, and only for
  a tag that is read. A guard that is not pure keeps its answer until the control states change.
- A guard that calls an action throws `TRANSACTION_IN_COMPUTED`.
- `restore`: an undeclared name in `controlStates` or `previousControlStates` throws `INVALID_VALUE`; both lists were
  taken as given. A snapshot that names a control state removed since it was taken no longer restores.

## The 1.x package

`@warfog/ravioli` (`packages/ravioli`, `1.9.0-beta.0`) carries the matching patch in this branch, but **this alpha
does not release it** and its version is unchanged. The change is in `src/lib/parts.ts` (new), `container.ts` and
`instance.ts`. A 1.x user will see:

- `instance.compose(fn)`, `attempt(fn)` and the `compose` of a reaction keep the guards: a guarded action called in
  the function has its mutations refused (`UNAUTHORIZED`, with the action name) when its guard says no, with a console
  warning. The guard is asked when the proposal is presented.
- Those calls now give **copies** of its mutations, not the objects its function returned. Code that compares them by
  identity, or changes the returned object afterwards, sees the difference. Unguarded actions, and a factory without a
  guard, are as before.
- An instance keeps the action tables of its creation.
- A synchronous guard is asked again when the step moved while the action function ran.
- A guard is handed a copy of the control states.
- A console warning when a guarded name is declared again without a guard (the guard is still dropped).

Nothing is removed. 1.x still asks the guard at the call, has no tag, and a list written by hand or a spread of a raw
function is presented as before.

A guarded `isAsync` action keeps its guard in a composition too (contract C42). What its function returns at once is
refused as above when its guard says no. A promise is no mutation: it is refused `UNKNOWN_ACCEPTOR`, as before,
whatever the guard says; a composition cannot wait, so such an action is called. A mutation that carries a `then`
function is a mutation, and keeps its guard (`43ae6f2`, `eb0d66d`).

## Limits stated in the contract (not bugs)

- **A raw function composed by hand in a record-form action** is that action's own change: the guard of the raw
  function's action is not asked. Use the declaration form, the guarded shortcut, or a condition on the acceptor.
- A second action without a guard on the same mutation type (`forceOpen`, a shortcut, a `replay`) is an action of its
  own, always enabled.
- **A `type` made an accessor on a part after it was handed**, which changes its answer between the judgement and the
  step, is not checked (C40). The getter of a mutation an action returns does not reach the part: a handed part is a
  plain `{ type, payload }`, made from one read of each (C44).
- **The payload of a part is not checked** (C41). It stays under the guard of its action; judge it in the acceptor's
  condition.
- Twice in one step: two calls of a guarded action by the reactions of one step, or a part composed twice, are both
  applied; so are two actions of one step that undo each other's guard. The acceptor's condition covers it.
- A plain `isAsync` action without a guard that returns late is accepted, as in 1.x.
- `restore` with declared but false control states is accepted.
- The first `compose` form above in plain JavaScript: the two calls step before the error is thrown.
- The kind of `isAllowed` is not checked by `addActions`. In 2.0 one that is not a function throws at the first read
  of the tag or at the first call. In 1.x a falsy one (`false`, `0`, `null`) is no guard at all, as before.
- An item that is not a mutation, returned by a handed action, is refused `UNREGISTERED_PART` in a composition, where
  the same action called directly gives `MALFORMED_ITEM` (C43).

## Checks

Whole suites at `e34166d`, on a separate machine, every step exiting 0:

- 1.x (`@warfog/ravioli`): 34 / 34 suites, 945 / 945 tests, and the same in production mode;
- 2.0 (`ravioli-next`): 42 / 42 suites, 896 passed, 3 todo, none failed; dist tests 7 / 7; deterministic build 1 / 1;
  `tsc -p test/types` clean;
- `tsc --noEmit` clean for both packages; `build:esm`, `types-dist` and `types-standalone` exit 0.

The guards test files were also run one by one on the Mac after each fix, as recorded in the commits of this branch
(2.0 at `e34166d`: `guards-contract` 49, `guards-compose` 22, `proposal-data` 14, `r3-arbitration` 95,
`cascade-landing-parked` 21, `attempt` 20, all green).

**Not run on this code: the speed bench** (its machine is down).
