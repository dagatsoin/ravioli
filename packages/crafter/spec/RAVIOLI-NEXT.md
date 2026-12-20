# Ravioli 2.0 (`packages/ravioli-next`): API decisions

Status: decisions of Daniel, 2026-12-20. The nesting rule is validated; its spec and tests come first, its code after
the open shape of `observable()`.
This file moves to `packages/ravioli-next/spec/` when that package is created (decision A1). Crafter's side of the
same decisions is in `API.md`, section 4.

## General form

The API of the 2026 Ravioli (1.9) is kept; only renamings may be considered. Ravioli respects the principles of SAM
(an action proposes, the model accepts and writes, the representation is derived, the next action is decided after
the step); it does not copy an API published for SAM.

## Actions

- The declaration of actions and their simple composition are kept as in 1.9.
- An action is pure: from its input it computes a proposal and returns it. It does not read the model to decide a
  refusal and it does not write.
- Nesting (decided by Daniel, 2026-12-20): the proposal of an action is a tree. `transaction([...])` marks an atomic
  group in it: a refusal at any depth inside the group undoes the whole group. A plain list keeps partial acceptance
  (decision D3): each of its items is accepted or refused on its own. The detailed contract is written before the
  tests; the code comes after the open shape of `observable()`.
- To revisit later: composing the proposals of other actions inside an action by spreading them
  (`[...payTax(0.1), ...buy()]`) is to be replaced by a `compose` as in 1.9, possibly under another name (proposal:
  keep `compose`, the partial-acceptance counterpart of `transaction`).

## Acceptors

- The 1.9 formalism is kept: an acceptor is `{ condition, mutator }`.
- The condition is typed. It returns `true` to accept, or `refuse(reason)` to refuse with a reason.
- `refuse(reason)` may also be called inside the mutator; the writes of that acceptor are then undone (its nested
  transaction rolls back to its savepoint) and the other acceptors go on. (This consequence follows from D3 and the
  atomic zones arbitration; it is to be confirmed with the nesting rule.)
- A refusal is never returned to the action: its reason is published in the representation and journaled (D10).

## Transactions

- One function name, `transaction`. The root transaction (the step) and nested transactions differ only by a comment
  at the call site.
- `step` is the name of the clock unit: the step number, one logical clock that never goes back (D5).

## Representation

- No full recomputation at each step. Ravioli keeps two graphs, the model and its representation, linked by a
  declared transformation (as the transformation of the 2026 Ravioli). The representation is updated by small
  incremental transformations driven by what the step changed.
- Name of the declaration: to propose (`transformation`, `view`, `represent`, ...).
- Incremental update and its cost: under study, no code.

## Next-action predicate (NAP)

The 1.9 API is taken back: step reactions and their options. It is more formal than a free function, so less prone
to errors.

## Set aside

View and render: no main use case for now.
