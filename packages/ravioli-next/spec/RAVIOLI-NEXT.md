# Ravioli 2.0 (`packages/ravioli-next`): API decisions and the contract of the nesting rule

> **In 2.0.1.** This is the contract of `@warfog/ravioli-next`, published on npm (`npm install
> @warfog/ravioli-next`), and the design record of each of its rules: the status lines, lots, questions and "after
> the alpha" notes below are kept as they were written. A section that says "a contract, no code yet" was a contract
> when it was written; read the release notes for what each version shipped. The
> history and time travel are experimental, off by default, and outside what 2.0 promises (`TIME-TRAVEL.md`). The
> user documentation is the package README, the README of the repository and `MIGRATING-1.x-TO-2.0.md`; where this
> file and the published code differ, the code decides.

Status: decisions of Daniel, 2026-12-20; contract of the nesting rule by the design arbiter (Fable), same day. The
tests of the contract come first, by a distinct author; the code comes after the open shape of `observable()`.
A point marked **(arbiter's choice)** was decided by the arbiter, not by Daniel; the ones a user sees are asked to
Daniel at the end of this file.
This file moved to `packages/ravioli-next/spec/` when that package was created (lot P0, decision A1), with the tests
listed below (`packages/ravioli-next/test/`). Crafter's side of the same decisions is in `API.md`, section 4, "Transactions and nesting" (rules T1 to T29,
choice 58).

**Acceptance for the alpha 2.0 (Daniel, 2026-12-21).** The rule is at the head of `API.md` and holds for the lots
of this file: a lot is accepted once its tests pass and its blocking review is done. Speed blocks nothing: the
bounds of the gates of this file (Gate 5 of lot R5 included) stay written as the targets of after the alpha, their
gaps go to the list "After the alpha" of `API.md`, and the final check against MobX is a record. The one blocking
condition of memory is AM1 of `API.md` (the free container, which carries the representation, no longer copies
its entry at each step). Every "Questions for Daniel" list of this file reads as answered yes, as recommended, except R3 question 11 (an instance fed by another's batches), not applied in the alpha.
Order of the work: the free container, then lot R5, then the final check and the delivery.

## General form

**Errors (decided by Daniel, 2026-12-20, functional question 13): Ravioli throws `CrafterError` too, with its own
codes** (for example `TRANSACTION_IN_COMPUTED` is Crafter's, `UNKNOWN_ACCEPTOR` or `MALFORMED_ITEM` are Ravioli's).
A caller has one error type to recognise; the code says which layer and which case. Ravioli's codes are listed in
its own error table, beside Crafter's (`API.md` section 7), and never reuse a Crafter code for another meaning.

The form of the 2026 Ravioli (1.9) is kept; only renamings may be considered. Ravioli respects the principles of SAM
(an action proposes, the model accepts and writes, the representation is derived, the next action is decided after
the step); it does not copy an API published for SAM.

Two additions come back from the 2020 Ravioli (Daniel, 2026-12-20):

- **The model is declared by a Crafter schema, and its type is inferred from it.** Where 1.9 takes a type parameter
  and a plain object (`createContainer<Model>()`, `create(data)`), 2.0 takes a model type of `API.md` section 2; the
  types of the model seen by the conditions, the mutators and the control state predicates are the ones Crafter
  infers.
- **Transformations bound to a control state.** A transformation of the representation may be declared for a control
  state. Its contract is written with the representation (below, "Representation").

The action shortcut by mutation name (an action declared by the name of a mutation, 1.9's
`addActions({ setHp: 'setHp' })`) may be taken back in 2.0.

## Declaration: the builder

The chained declaration by dots is kept (Daniel, 2026-12-20): it lets a declaration be split into pieces that are
exported from several files, and it builds the types layer by layer. Its condition is that a piece can be extended
without being modified.

Fact checked on 1.9: it does **not** hold there. `packages/ravioli/src/lib/container.ts` returns `this` from
`addAcceptor`, `addControlState`, `addExclusion`, `addActions`, `addTransformation`, `addStaticTransformation` and
`addStepReaction` (lines 119 to 228): extending an exported piece changes it for every other file that imports it.
2.0 copies at each call.

The entry and the methods keep their 1.9 names until a renaming is decided: `createContainer(schema)` returns a
factory; `addAcceptor`, `addControlState`, `addExclusion`, `addActions`, `setRepresentation`,
`setStaticRepresentation`, `addStepReaction` are the builder calls; `create(input, options?)` makes an instance.
(This list read `addTransformation` and `addStaticTransformation` until lot R5: those are the names of before 1.8,
which D12 removes. Rule V1.)

- **F1. Each builder call returns a new factory**: for every builder call `m`, `base.m(...) !== base`.
- **F2. The factory it was called on is unchanged.** An instance created from `base` after `base.addAcceptor('b', B)`
  was called behaves as one created before: a mutation `b` presented to it is rejected `UNKNOWN_ACCEPTOR`, and an
  action added by `base.addActions(...)` is not a member of its `actions`. The same holds for a control state, an
  exclusion, a transformation and a step reaction: none added to the new factory exists on an instance of `base`.
- **F3. Two extensions of one piece do not see each other.** With `x = base.addAcceptor('b', B)` and
  `y = base.addAcceptor('c', C)`, an instance of `x` knows the acceptors of `base` and `b` and not `c`; an instance of
  `y` knows those of `base` and `c` and not `b`.
- **F4. A factory is immutable**: `Object.isFrozen(factory)` is `true`, and what was given to a builder call is read
  at the call: adding a member to the record given to `addActions`, or replacing the `mutator` of the object given to
  `addAcceptor`, after the call, changes no factory and no instance. **(arbiter's choice)**
- **F5. An instance does not follow a factory**: an instance created before an extension is untouched by it, `create`
  changes nothing in the factory, and two instances of one factory share no state.
- **F6. The types are built by layers.** Each call returns a factory type that knows one declaration more; a name a
  piece does not declare does not compile on its instances (`base.create(input).actions.b` when `b` was added to `x`
  only).
- **F7. The cost is at declaration time only.** A builder call copies the tables of the factory, in a time
  proportional to the size of the declaration; `create` and the steps of an instance pay nothing for it. (Acceptance
  of the code, by reading; not a test.)
- Not specified here: declaring one name twice (as 1.9).

## Actions

- The declaration of actions and their simple composition are kept as in 1.9.
- An action is pure: from its input it computes a proposal and returns it. It does not read the model to decide a
  refusal and it does not write.
- Nesting (decided by Daniel, 2026-12-20): the proposal of an action is a tree. `all(...)` marks an atomic group in
  it: a refusal at any depth inside the group undoes the whole group. A plain list keeps partial acceptance
  (decision D3): each of its items is accepted or refused on its own. The contract is the section "The nesting rule"
  below.
- **Composition vocabulary (decided by Daniel, 2026-12-20): `compose` and `all`.** `compose(...)` assembles
  independent parts: the result is a plain list, with partial acceptance. `all(...)` makes an atomic group: all or
  nothing, as `Promise.all`. They replace the spread of other actions' proposals (`[...payTax(0.1), ...buy()]` becomes
  `compose(payTax(0.1), buy())`). `transaction` stays the name of the primitive on the model's side and in Crafter
  (`container.transaction(fn)`); it is not the builder of a group in a proposal.

## Acceptors

- The 1.9 formalism is kept: an acceptor is `{ condition, mutator }`.
- The condition is typed. It returns `true` to accept, or `refuse(reason)` to refuse with a reason.
- `refuse(reason)` may also be used inside the mutator; the writes of that acceptor are then undone (its nested
  transaction rolls back to its savepoint) and the other acceptors go on.
- A refusal is never returned to the action: its reason is published in the representation and journaled (D10).
- **An acceptor is deterministic** (normative for application code; lot 2.0.0-alpha.2, A2-D1 to A2-D5): it reads
  the model and the payload, and nothing else: no clock, no random number, no call outside. What varies travels in
  the payload, as plain data (A2-P5); side effects live in step reactions.

## Transactions

- One function name, `transaction`. The root transaction (the step) and nested transactions differ only by a comment
  at the call site.
- `step` is the name of the clock unit: the step number. The clock that never goes back is the pair (epoch, step)
  (D5 as Daniel amended it on 2026-12-20): the step number alone comes back after a `restore` or a `reset` (RS5).
- A proposal does not use the word: its atomic group is built by `all(...)` (Daniel, 2026-12-20). Ravioli runs each
  group as one nested transaction of Crafter. The transactions of Crafter (`container.transaction(fn)`, `API.md` section 4) are opened by Ravioli, never by an
  action, a condition or a mutator. **(arbiter's choice)**
- **Starting an action from a computed value is an error** (decided by Daniel, 2026-12-20, at least in the first
  version): calling a function of `instance.actions` while the function of a computed is running (a computed of the
  model, of the representation or of a transformation) throws `TRANSACTION_IN_COMPUTED` (`API.md` T27); nothing is
  proposed, queued or written. Test in `acceptance.test.ts` (test 16b).

## The nesting rule (normative)

### Types

```ts
type Mutation<T extends string = string, P = unknown> = { type: T; payload?: P }     // as 1.9
interface Group<M> { readonly all: ReadonlyArray<M> }                                 // made by all(...)
type Item<M> = M | Group<M>
type Proposal<M> = ReadonlyArray<Item<M>>                                             // a plain list
type Part<M> = M | Group<M> | ReadonlyArray<Part<M>>

all<M>(...parts: ReadonlyArray<Part<M>>): Group<M>         // atomic group: all or nothing
compose<M>(...parts: ReadonlyArray<Part<M>>): Proposal<M>  // independent parts: partial acceptance
// an action returns Proposal<M> | Group<M>

refuse, isRefusal, Refusal                       // those of Crafter (API.md section 4, T3), exported again
type Reason = { code: string; message?: string; meta?: unknown }                      // as 1.9

type Acceptor<Model, P> = {
  condition?: (model: Model, payload: P) => true | Refusal<string | Reason>
  mutator: (model: Model, payload: P) => void | Refusal<string | Reason>
}

interface ProposalOutcome<M> {
  seq: number                                    // 1, 2, 3, ...: one per proposal the model examined
  step: number                                   // the step number once the proposal was examined
  status: 'stepped' | 'unchanged' | 'rejected'   // and 'discarded' (S17), 'undone' (U8), with their own members
  accepted: ReadonlyArray<{ path: number[]; mutation: M }>
  rejected: ReadonlyArray<{ path: number[]; mutation: M; reason: Reason }>
  failed: ReadonlyArray<{ path: number[]; mutation: M; error: unknown; message: string }>  // N21: errors, not refusals
}
```

### The proposal is a tree

- **N1. `all(...parts)` returns a group**: a frozen plain object `{ all: [...] }` whose array holds the mutations of
  `parts` in order, every list and every group found inside `parts` being replaced, depth first, by its mutations.
  `all([a, b], all(c), d)` is deeply equal to `all(a, b, c, d)`, and the mutation objects are those given, not copies.
  The parts are given as arguments (variadic), as `compose`; a part may be a list (what another action returns).
  **(arbiter's choice:** variadic, so that `all(payTax(0.1), buy())` reads like `compose(...)`.**)** It is pure: it needs no instance, reads no model and calls no
  acceptor. **(arbiter's choice:** the group is kept flat, since N11 leaves no meaning to a depth inside a group.**)**
- **N2. A proposal is plain data, read by its shape.** A mutation is an object whose `type` is a string; a group is
  an object without a string `type` whose `all` is an array. A group that went through
  `JSON.parse(JSON.stringify(...))` is still a group, and a group written by hand with lists or groups inside is read
  as N1 would have built it. **(arbiter's choice)**
- **N3. An action returns a plain list or a group.** A group alone is read as the list of that one group.
  **(arbiter's choice)**
- **N4. Paths.** A mutation of a proposal is named by its path: `[i]` for the item at index `i` of the plain list,
  `[i, j]` for the mutation of rank `j` (in the order of N1) of the group at index `i`.
- **N5. What is neither a mutation nor a group** is refused with the code `MALFORMED_ITEM`: on its own in a plain
  list, with its group inside a group. A list placed directly in a plain list is such an item: the proposals of
  several actions are joined by `compose` (N5b). **(arbiter's choice)**
- **N5b. `compose(...parts)` returns a plain list**: a frozen array of the items of `parts` in order, every list found
  among the parts (or inside a list part, depth first) being replaced by its items; a group stays one item, a mutation
  stays one item. `compose([a, b], all(c, d), e)` is deeply equal to `[a, b, all(c, d), e]`, and is accepted exactly as
  that plain list (N7–N9). It is pure, as `all`. **(arbiter's choice:** flattening lists, not groups, since a group is
  the unit of atomicity.**)**

### Acceptance

- **N6. One proposal is one root transaction of Crafter**: at most one step, one batch, and one wake-up of the
  observers of the model, after every item was examined, on the net change (`API.md` T18, T24).
- **N7. The items of the list are examined in order**, one after the other; a group counts as one item.
- **N8. A mutation of the plain list** is examined in three stages. (a) No acceptor has its `type`: it is rejected
  with `UNKNOWN_ACCEPTOR`. (b) The condition is called with the model as the items accepted before it left it, and
  with the payload; if it does not accept (N15), the mutation is rejected and the mutator is not called. (c) The
  mutator runs in a nested transaction; if it returns a refusal its writes are undone and the mutation is rejected
  (N17); otherwise the mutation is accepted and its writes stay.
- **N9. Partial acceptance (D3).** A rejected item of the plain list changes nothing for the others: the items
  accepted before it keep their writes, and the items after it are examined, on a model that holds none of its writes.
- **N10. A group is one nested transaction.** Its mutations are examined in order by the stages of N8, each condition
  reading the writes of the mutations of the group examined before it. When every one is accepted the group is kept
  and all its mutations are accepted.
- **N11. A refusal at any depth inside a group undoes the whole group.** At the first mutation of the group that is
  refused (unknown acceptor, condition, mutator, malformed item), every write of the group is undone, none of its
  mutations is accepted, and the next item of the list is examined on the model as it was before the group.
- **N12. A refused group stops at its first refusal**: the mutations of the group that come after it are not
  examined, neither their condition nor their mutator is called. **(arbiter's choice)**
- **N13. There is no partial acceptance inside a group**, at any depth: a list or a group placed inside a group is
  part of that group (N1).
- **N14. What the step emits is what the accepted mutations did.** The batch of the step, its inverse and the ids of
  the nodes it created are those of the same proposal reduced to its accepted mutations (`API.md` T10, T19): a
  refused mutation and a refused group leave no patch and use no id.

### A refusal in the condition, a refusal in the mutator

- **N15. The condition accepts by returning `true`, and only `true`.** A refusal made by `refuse(reason)` refuses
  with that reason. Any other value (`false`, nothing, a number) refuses with the code `CONDITION_FAILED`. The type
  says `true | Refusal`: a condition that returns a `boolean` does not compile, and is written
  `model.gold >= amount || refuse('GOLD_SHORT')`. An acceptor without condition accepts. **(arbiter's choice** for the
  other values: what is not an acceptance is a refusal.**)**
- **N16. The condition reads.** It is called before any write of its mutation, so its refusal has nothing to undo.
  Writing from a condition is not specified.
- **N17. The mutator refuses by returning `refuse(reason)`**: every write it made is undone, the mutation is rejected
  with that reason, and the rest follows N9 in a plain list, N11 in a group. Any other returned value is ignored.
- **N18. `refuse(reason)` called and not returned refuses nothing**: the mutation is accepted and its writes stay
  (`API.md` T4). A function called by the mutator hands its refusal up by returning it.
- **N19. The reason.** A string `s` is published as `{ code: s }`. An object with a string `code` is published with
  the same content. Anything else, `refuse()` without reason included, is published as `{ code: 'CONDITION_FAILED' }`
  from a condition and `{ code: 'MUTATOR_REFUSED' }` from a mutator, with the value given as `meta` when there is
  one. **(arbiter's choice)**
- **N20. A refusal is never returned to the action** (decided by Daniel, 2026-12-20, functional question 11). A
  function of `instance.actions` (an action bound to the instance: `shop.actions.buy()`) returns a `Promise<void>`
  that resolves, with `undefined`, once the proposal has been processed — its step, or its refusal, and the reactions
  of that step, awaited ones included (D1) — whatever became of it: it never carries the outcome, so
  `await shop.actions.buy()` waits and nothing more. The outcome is read in the representation (`lastProposal`) and the
  journal, the normal way (N23 to N27). There is no `settled(seq)`, and the 1.9 `attempt` is removed. The pure
  action functions given to `addActions` keep returning their proposal; only the bound functions return the promise.
- **N20b. Errors and the promise (arbiter's choice, to confirm with Daniel).** An error thrown at the call itself
  (`TRANSACTION_IN_COMPUTED`) is thrown synchronously, no promise is made. An error that undoes the whole proposal
  (N21b) rejects the promise with that error; it is never swallowed (a caller that does not await sees an unhandled
  rejection). A refusal or an acceptor error (N21) resolves the promise normally. The action function that throws,
  the errors of the rest of the chain (observers, journal, reactions, the steps the reactions propose) and the
  errors at creation are ruled by S1 and S14 to S16 ("The step lock, the queue and the reactions").

### Faults

- **N21. An exception in an acceptor undoes its sub-transaction only (decided by Daniel, 2026-12-20).** Each
  acceptor runs in its own nested transaction of Crafter. An error thrown by its condition or its mutator, and a
  mutator that caught a refused write and returned normally (`TRANSACTION_DOOMED`, `API.md` T14), are caught by
  Ravioli at that nested transaction: only its writes are undone, and the rest of the step goes on — the other items
  of a plain list are examined as after a refusal (N9). Inside an `all(...)` group the group is atomic, so the whole
  group is undone (N11), and the items after the group go on. The error is not rethrown to the caller of the action,
  and it is **never swallowed** (Daniel's precision, 2026-12-20): the outcome says explicitly that the step went
  through but that a part could not complete because of an error — which part, and the error itself:
  - the mutation goes in `failed`, not in `rejected`: `{ path, mutation, error, message }`, where `error` is the
    thrown value itself (the same object) and `message` its message (`String(error)` when it has none). An error and a
    refusal with a reason are never mixed: `rejected` holds refusals only (`refuse(reason)`, a condition, an unknown
    acceptor, a group sibling), `failed` errors only;
  - inside a group undone by an error, the other mutations of the group go in `rejected` with `TRANSACTION_REFUSED`
    and the path of the failed mutation as cause, as for a refusal (N25);
  - `status` stays `stepped` when something else was accepted and the model changed (`unchanged` or `rejected`
    otherwise, N24); a reader tells "stepped with a failure" by `failed.length > 0`;
  - the outcome goes to the representation (`lastProposal`) and to the journal like every outcome (D9, D10, N27);
    with no journal sink given, the development default writes a failure to `console.error` with the path and the
    error.
  **(arbiter's choice:** the member `failed`, its fields, the `status` rule and the development default.**)** This
  replaces the 1.9 rule "an acceptor which throws undoes the whole proposal".
- **N21b. A commit check that fails at the end of the root transaction** (`REQUIRED_SLOT_VACATED`,
  `DANGLING_REFERENCE`) has no sub-transaction to stop at: it undoes the **whole** proposal, the items already accepted
  included: the model is as before the proposal, the step number does not move, no observer wakes, and the promise
  returned by the bound action rejects with the error (N20b). The proposal has no line in the journal and takes no
  `seq` (S19): `lastProposal` stays the record before it, and the next call takes the number. No commit of an
  awaited reaction is asked for it. **(arbiter's choice)**
- **N22. A mutator turns a refused write into a refusal itself**: it catches the error and returns `refuse(reason)`;
  the mutation is then rejected as by N17 (`API.md` T14, third case).
- What the journal keeps of a fault, and where the error goes when the proposal waited in the queue (D2), belong to
  the contract of the representation.

### The outcome record

- **N23. Every mutation of the proposal is in the record once**, in `accepted`, `rejected` or `failed` (N21), with its
  path and the mutation object of the proposal; the three arrays are in the order of the proposal.
- **N24. `status`.** `rejected` when `accepted` is empty (a proposal without any mutation included); `unchanged`
  when a mutation was accepted and the model has no net change; `stepped` when the model changed. `step` is the step
  number after the proposal: it is one more than before for `stepped`, and unchanged otherwise. `seq` grows by one
  for every proposal examined. **Validated by Daniel (2026-12-20):** a proposal entirely refused, or without net
  change, creates no step: the clock does not move and no batch leaves; its outcome (with the reason) is published in
  the representation and the journal with its proposal number `seq` (consistent with D5 and the 1.9 `unchanged`).
- **N25. A refused group is reported mutation by mutation.** The mutation that refused is in `rejected` with its own
  reason. Every other mutation of the group, examined before it or not examined after it, is in `rejected` with
  `{ code: 'TRANSACTION_REFUSED', meta: { cause: <path of the mutation that refused> } }`. None is in `accepted`.
  **(arbiter's choice)**
- **N26. The codes Ravioli gives**: `UNKNOWN_ACCEPTOR` and `CONDITION_FAILED` (as 1.9), `MUTATOR_REFUSED`,
  `TRANSACTION_REFUSED`, `MALFORMED_ITEM`. Every other code is the one an acceptor gave.
- **N27. Published and journaled (D9, D10).** The record is frozen. It is written once per proposal, after the root
  transaction, as `lastProposal` of the representation, and appended to the journal. The exact place of both belongs
  to the contract of the representation; until then the tests read them through their rig only, under the provisional
  names `instance.lastProposal` and the option `journal: (outcome) => void` of `create`. **(arbiter's choice)** Lot
  R5 keeps both names and both places (V5).
- **N27b. A call that never became a proposal the model examined** (not allowed, made under the step lock, stale)
  has a record too, with the status `discarded`, in the same numbering `seq`: S17 to S19. **(arbiter's choice, to
  confirm with Daniel: lot R3, question 1)**

### Worked example: buying with a tax

```ts
const Player = model('Player', { gold: num, capacity: num, inventory: list(str) })

const payTax = (rate: number) => [{ type: 'payTax', payload: { rate } }]
const buy = (item: string, price: number) => [
  { type: 'pay', payload: { amount: price } },
  { type: 'store', payload: { item } },
]

const shop = createContainer(Player)
  .addAcceptor('payTax', {
    mutator: (m, { rate }: { rate: number }) => { m.gold -= Math.round(m.gold * rate) },
  })
  .addAcceptor('pay', {
    condition: (m, { amount }: { amount: number }) => m.gold >= amount || refuse('GOLD_SHORT'),
    mutator: (m, { amount }) => { m.gold -= amount },
  })
  .addAcceptor('store', {
    condition: m => m.inventory.length < m.capacity || refuse('INVENTORY_FULL'),
    mutator: (m, { item }: { item: string }) => { m.inventory.push(item) },
  })
  .addActions({
    buyTaxedLoose: (item: string, price: number) => compose(payTax(0.1), buy(item, price)),    // a plain list
    buyTaxedAtomic: (item: string, price: number) => all(payTax(0.1), buy(item, price)),       // all or nothing
    buyAfterTax: (item: string, price: number) => compose(payTax(0.1), all(buy(item, price))), // the tax, then all or nothing
  })
```

The actions read nothing: they only say what they propose. The player has 100 gold and an inventory that is full
(`capacity: 1`, `inventory: ['shield']`); the sword costs 50.

| action | what happens | gold | inventory | `status` | `accepted` | `rejected` |
|---|---|---|---|---|---|---|
| `buyTaxedLoose('sword', 50)` | tax 100 → 90; pay 90 → 40; store refused | 40 | `['shield']` | `stepped` | `payTax` `[0]`, `pay` `[1]` | `store` `[2]` `INVENTORY_FULL` |
| `buyTaxedAtomic('sword', 50)` | tax → 90; pay → 40; store refused: the group is undone | 100 | `['shield']` | `rejected` | none | `payTax` `[0, 0]` and `pay` `[0, 1]` `TRANSACTION_REFUSED` (cause `[0, 2]`); `store` `[0, 2]` `INVENTORY_FULL` |
| `buyAfterTax('sword', 50)` | tax → 90, kept; pay → 40; store refused: the group is undone, gold is 90 again | 90 | `['shield']` | `stepped` | `payTax` `[0]` | `pay` `[1, 0]` `TRANSACTION_REFUSED` (cause `[1, 1]`); `store` `[1, 1]` `INVENTORY_FULL` |

With room in the inventory (`capacity: 2`) the three actions give the same result: gold 40, `['shield', 'sword']`,
`stepped`, three mutations accepted, none rejected. With 30 gold and room, `buyTaxedAtomic` is refused by the
condition of `pay` (tax 30 → 27, `GOLD_SHORT`): gold is 30 again, `store` is not examined (N12) and is reported
`TRANSACTION_REFUSED` like `payTax`.

A refusal in the mutator gives the same lines. With `store` written without condition,
`mutator: (m, { item }) => { m.inventory.push(item); if (m.inventory.length > m.capacity) return refuse('INVENTORY_FULL') }`,
the push is undone in the three actions and the table above is unchanged.

In each line the model changed once at most: one step, one batch that holds the net change only (`replace /gold 40`,
nothing, `replace /gold 90`), and one wake-up of an observer of `gold`.

## Tests: where they live, and the list

**Place: `packages/ravioli-next/test/`** (and `test/types/` under it), moved there by lot P0 from
`packages/crafter/spec/ravioli-next/test/`; the paragraph below is the reasoning that held before the move.
**(arbiter's choice)** Reasons:

- there is no `packages/ravioli-next` yet, and the root `package.json` declares the workspaces as `packages/*`: a
  directory under `packages/` without a `package.json` matches that pattern without being a package, which yarn may
  refuse or warn about depending on its version (not tried here), so nothing is created there before the package
  itself;
- `packages/ravioli` is the 1.9, which stays intact (A1) and whose jest would run them;
- under `packages/crafter/spec/` nothing runs them by accident: Crafter's jest only looks in `<rootDir>/test`
  (`jest.config.js`, `roots`) and its two `tsconfig` files only include `src`, `test` and `test/types`, so the suites
  of Crafter stay as they are while these tests are red;
- they are red by construction: `rig.ts` is the only file that imports the package, by `'../src'`, which does not
  exist. When `packages/ravioli-next` is created, `spec/` and `test/` move there together and that import is right
  without a change (`packages/ravioli-next/test/rig.ts` reads `packages/ravioli-next/src`).

`rig.ts` holds the `Player` model and the `shop` factory of the worked example, an instance maker
(`player({ gold, capacity, inventory })`), and the three accesses that are provisional: the last outcome, the journal,
and the batches of the model. A test never reaches them otherwise.

- `proposal-tree.test.ts`:
  1. "all(...) returns a frozen group that holds its mutations in order" (N1).
  2. "lists and groups inside are replaced by their mutations, depth first; the mutation objects are those given"
     (N1): `all([a, b], all(c), d)` equals `all(a, b, c, d)`, and its first element is `a` itself.
  3. "all and compose are pure: no instance, no acceptor called" (N1, N5b).
  4. "a group that went through JSON, and a group written by hand with a group inside, are accepted as the group
     all() builds" (N2): same model and same outcome for the three.
  4b. "compose(...) returns a frozen plain list: lists are flattened, groups and mutations stay one item each, and it
     is accepted as that plain list" (N5b): `compose([a, b], all(c, d), e)` equals `[a, b, all(c, d), e]`.
  5. "an action that returns a group alone is read as the list of that group" (N3).
  6. "an item that is neither a mutation nor a group is refused MALFORMED_ITEM: alone in a plain list, with its group
     in a group; a list placed in a plain list is such an item" (N5).
  7. "a proposal without any mutation is rejected, with nothing accepted and nothing rejected" (N24): `[]` and
     `all()`.
- `acceptance.test.ts`:
  8. "the items are examined in order, and a condition reads the writes of the items accepted before it" (N7, N8):
     100 gold, `[pay 60, pay 60]`: the first accepted, the second `GOLD_SHORT`, gold 40.
  9. "partial acceptance: a refused item changes nothing for the others" (N9): the first line of the table.
  10. "a refused condition: the mutator is not called" (N8).
  11. "an acceptor without condition accepts; a condition that returns false or nothing refuses with
      CONDITION_FAILED" (N15).
  12. "a mutation without acceptor is rejected UNKNOWN_ACCEPTOR, and the others go on" (N8).
  13. "a mutator that returns refuse(reason): its writes are undone, the mutation is rejected with the reason, the
      others go on" (N17): the `store` without condition of the example, in a plain list.
  14. "refuse called and not returned in a mutator refuses nothing" (N18).
  15. "the reason: a string becomes { code }, an object with a code is published as it is, anything else takes the
      default code of its place and goes to meta" (N19): from a condition and from a mutator.
  16. "the bound action returns a promise that resolves with undefined once the proposal is processed, whatever
      became of it" (N20): accepted, refused, refused group, acceptor error; it resolves after the step's reactions,
      awaited ones included; no `attempt`, no `settled` on the instance.
  16c. "a failed commit check rejects the promise with the error; TRANSACTION_IN_COMPUTED is thrown at the call"
      (N20b).
  16b. "an action called from the function of a computed throws TRANSACTION_IN_COMPUTED; nothing is proposed, queued
      or written" (Transactions).
  17. "one proposal is one step at most" (N6, N24): an observer of `gold` runs once for the first line of the table;
      the step number grows by one; a proposal refused whole moves neither; `pay 0` is `unchanged`.
  18. "an error thrown by a mutator undoes that acceptor's writes only; the other items go on; the mutation is in
      `failed` with its path, the thrown object itself and its message, never in `rejected`; nothing is rethrown; the
      outcome is in the representation and the journal" (N21): `compose(payTax(0.1), boom)`: gold 90, `stepped`,
      `failed` = `boom` at `[1]`, `rejected` empty.
  19. "an error thrown by a condition does the same" (N21); and inside `all(payTax(0.1), boom)` the whole group is
      undone (gold 100) while an item after the group is still examined: `boom` in `failed`, `payTax` in `rejected`
      `TRANSACTION_REFUSED` with the path of `boom` as cause (N21, N11, N25).
  19b. "an error is never swallowed: with no journal sink, a failure is written to console.error with its path and
      the error" (N21).
  20. "a refused write caught by a mutator that returns normally (TRANSACTION_DOOMED) is an acceptor error: that
      acceptor only is undone; caught and returned as refuse(reason), it is a refusal of that mutation" (N21, N22).
  21. "a commit check that fails at the end undoes the whole proposal and is rethrown" (N21b): a model with a required
      node field that a mutator moves away.
- `all-group.test.ts`:
  22. "a group whose mutations are all accepted gives what the plain list gives" (N10): room in the inventory.
  23. "a refusal in the condition of its last mutation undoes the whole group" (N11): the second line of the table.
  24. "a refusal in a mutator undoes the whole group" (N11, N17): the same with the `store` without condition.
  25. "a refused group stops at its first refusal: the conditions and the mutators after it are not called" (N12):
      30 gold, spies on `store`.
  26. "a condition inside a group reads the writes of the mutations of the group before it" (N10):
      `all(pay 60, pay 60)` with 100 gold: `GOLD_SHORT`, gold 100.
  27. "after a refused group the next item is examined on the model of before the group" (N11):
      `compose(all(pay 60, store), pay 60)`, inventory full: gold 40, the last `pay` accepted.
  28. "a group among the items of a plain list: the tax is kept, the purchase is undone" (N9, N11): the third line of
      the table.
  29. "depth: a refusal three levels down undoes the outermost group" (N13):
      `all(payTax(0.1), all(pay, [store]))`: gold 100.
  30. "a mutation without acceptor inside a group refuses the group" (N11).
  31. "the batch and the ids are those of the proposal reduced to its accepted mutations" (N14): an acceptor that
      creates a node, on two instances of the same origin; `compose(all(create, refuseAlways), create)` against
      `[create]`: the same patches and the same id.
  32. "an observer of the model wakes once, on the net change; a proposal whose only group is refused wakes nobody"
      (N6).
- `outcome.test.ts`:
  33. "every mutation is in accepted, rejected or failed, once, in the order of the proposal, with its path and the
      mutation object given" (N23, N4): the three lines of the table.
  34. "a refused group: the mutation that refused carries its reason, the others TRANSACTION_REFUSED with the path of
      the cause, before it and after it" (N25): 30 gold, `buyTaxedAtomic`.
  35. "status and numbers: rejected, unchanged, stepped; step moves for stepped only; seq counts every proposal"
      (N24).
  36. "the last outcome is published frozen, and every outcome goes to the journal, in order" (N27).
- `builder.test.ts`:
  37. "each builder call returns a new factory" (F1): one assertion for each of the seven calls.
  38. "the factory it was called on is unchanged: its instances do not know what was added" (F2): an acceptor, an
      action, a control state, a step reaction.
  39. "two extensions of one piece do not see each other" (F3).
  40. "a factory is frozen, and what was given to a call is read at the call" (F4).
  41. "an instance created before an extension is untouched; two instances of one factory share no state" (F5).
  42. "the model is declared by a Crafter schema: create builds it from an input, and the mutators write a Crafter
      instance" (General form): an input the schema refuses makes `create` throw the error of `API.md`.
- `types/proposal.ts`: `all(a, [b], all(c))` is a `Group` of the mutations; `compose(a, [b], all(c))` is a
  `Proposal`; an action may return
  a plain list or a group; a condition returning `true | Refusal` compiles, one returning `boolean` or `false` does
  not; a mutator may return `void` or a refusal; `refuse('X')` and `refuse({ code: 'X' })` are accepted where a
  reason goes, `refuse(5)` is not; the function of `instance.actions` returns `Promise<void>`; `ProposalOutcome` has the six
  members above (`failed` included).
- `types/builder.ts`: the model type seen by a mutator is the one inferred from the schema (`m.gold` is `number`,
  `m.inventory` a `List<string>`); each call adds its name to the type of the factory; negative: an action of `x`
  read on an instance of `base` (F6), a mutation type that no acceptor declares in a typed action.

That is 46 named tests (8, 17, 11, 4 and 6 by file) and two files of type tests.

## Arbiter's choices, and questions for Daniel

Decided by the arbiter (internal, or written with the recommended answer): N1 to N3, N5, N12, N15 for the values that
are not `true`, N19, the details of N21 (code, `meta`, not rethrown), N21b, N25, N27, F4, the place of the tests, and "the transactions of Crafter are opened by
Ravioli only".

Questions for Daniel (functional):

- **A refused group stops at its first refusal.** The mutations after it are not examined, so the record gives one
  reason, the one that refused; the others are marked `TRANSACTION_REFUSED`. Recommended: yes (the alternative
  examines every condition to list every reason, on a state that is about to be undone).
- **The record of a refused group**: every mutation of the group is listed as rejected, the cause with its reason and
  the others with `TRANSACTION_REFUSED` and the path of the cause. Recommended: yes (every mutation of a proposal is
  then in the record once).
- **A condition is `true` or `refuse(reason)`, and nothing else is an acceptance**: `false` and a forgotten `return`
  refuse with `CONDITION_FAILED`, and a condition typed `boolean` does not compile. Recommended: yes.
- **`refuse(reason)` must be returned by the mutator** (`return refuse(reason)`); called and not returned it does
  nothing. Recommended: accept it (the same question as in `API.md`, choice 58).
- ~~An error is not a refusal~~ — **answered by Daniel (2026-12-20)**: an exception thrown by an acceptor and caught
  in a sub-transaction undoes that sub-transaction only, and the rest of the step goes on (N21).
- **An action may return `all(...)` alone**, without wrapping it in a list. Recommended: yes.

## Representation

- Ravioli keeps two graphs, the model and its representation, linked by a declared transformation (as the
  transformation of the 2026 Ravioli).
- **2.0: representation by reconciliation (decided by Daniel, 2026-12-20).** The transformation is one function that
  returns a plain object; Crafter reconciles it, by id, into an observable representation container (the mechanism
  of D7, choice 55); only the readers of what really differs wake. The function runs in full at each step that
  changes the model; only the second graph changes by small differences. Measured (`REPRESENTATION-STUDY.md`): about
  3 ms per step at 2 000 items for a representation of another shape, holding under 5 ms to ~3 000–4 000 items;
  85 ms at 50 000 (not its range). Incremental operators (`each`, `count`, `sum`…) and a module of incremental views
  come after 2.0 (`ROADMAP.md`).
- **When (decided by Daniel, 2026-12-20):** the representation shows a step once it is finished, its step reactions
  included (awaited ones too), as in 1.9: a view never shows a step that could still be undone (D1).
- **Item ids (decided by Daniel, 2026-12-20):** an item of a list in the representation is identified by `$id`, the
  name Crafter uses everywhere; without `$id`, items are followed by position (plain objects) or by value (scalars,
  Myers, choice 60). `id` stays an ordinary field of the application.
- A transformation may be bound to a control state (General form).
- Names: `transformation` for the declaration and `representation` for the result, as in 1.9 (Daniel's rule: the
  2026 API is kept, renamings only; decided by the session).
- The contract of these decisions, with `restore` and `reset`, is the section "The representation, restore and
  reset (lot R5)" below (rules V1 to V23 and RS1 to RS16).

## Next-action predicate (NAP)

The 1.9 API is taken back: step reactions and their options. It is more formal than a free function, so less prone
to errors. What a reaction is given, when it runs and how what it proposes becomes the next step are rules S10 to S13
of "The step lock, the queue and the reactions" below.

**An awaited reaction that fails (D1; validated by Daniel, 2026-12-20, functional question 10).** The batch of a step
is held until its awaited reactions end (D1). If one fails (e.g. the save of the step), the step is undone entirely:
at step 90, when the awaited save of the next step fails, the model is as at step 90 and the instance stays at step 90;
the next accepted step is 91. No number is skipped and none is published for the undone step: its batch never left,
and no subscriber, replica or journal line names it as a step. Its outcome, as for every proposal, is published with
its proposal number `seq`. The contract of awaited reactions, of the held step and of its undo is the section "Awaited
reactions and the undo of a held step (lot R4)" below (rules U1 to U16); where S10 said that a `stepped` outcome is
journaled before the reactions run, U5 amends it for a held step, so that the sentence above holds.

## The step lock, the queue and the reactions (lot R3)

Status: **arbiter's choices**, 2026-12-20 (arbitration of the review of lot R3; reasons, fix list and tests in
`_perf-ravioli/R3-ARBITRATION.md`), on D2 (Daniel, 2026-12-19: Ravioli keeps its own queue for every proposal,
processes them one at a time and in order, and is the only writer) and on parity rows 33 to 35 and 45 to 59. The
points a developer sees are asked to Daniel at the end of this section; until he answers, the recommendation applies.
Amended the same day after the review of the fix `fe09b75` (S2, S4, S5c, S8, S12b, questions 10 and 11; reasons,
fix list and tests in section 12 of `R3-ARBITRATION.md`).
Amended again after the review of lot R2c (the step state on atoms of Crafter): a call that is discarded while
Crafter wakes observers waits its turn as a proposal does, and a call made from a computed makes no record (S1, S8,
S15, S19, question 3; reasons, fix list and tests in section 13 of `R3-ARBITRATION.md`).
Amended on 2026-12-21 after the review of the Ravioli side of lot C67c (S5c: where the call is discarded and where
it waits, whose chain its record is; reasons, tests and fix in S5c itself).
Not in this lot: awaited reactions and the undo of a step (R4: the section that follows this one, which amends S2,
S10, S12, S17 and S18 where they say so), jumps, `restore` and `reset` (R5), and what a write
made outside a step (a batch applied to a replica, a transaction opened directly on `instance.container`) does to the
step number, the control states and `lastProposal`.

### What a call does

- **S1. A function of `instance.actions`, when it is called, does this, in this order**, whatever is running:
  1. from the function of a computed, it throws `TRANSACTION_IN_COMPUTED` ("Transactions"): while a step is built
     and while observers wake too, before anything else. The call makes no record, whatever its gate would have
     said: no number is taken, nothing is journaled, `lastProposal` does not move (S19);
  2. while a step is being built (S4), the call is discarded with `STEP_LOCKED` (S5);
  3. `isAllowed`, when declared, is asked with the control states of the last step. When it says no, the call is
     discarded with `UNAUTHORIZED` and the action function is not run;
  4. **the action function runs, at the call.** What it throws is thrown by the call (for an `isAsync` action: its
     promise rejects, N20b), and nothing is queued;
  5. the proposal takes its turn (S6 to S8). For an `isAsync` action, when its promise resolves.
- **S2. Asked again at its turn.** A proposal that had to wait (behind the step in progress, in the queue, or for
  the promise of an `isAsync` action), or that a step overtook between its call and its turn (its action function
  called an action that stepped), is checked when its turn comes: `isAllowed` is asked again, and a no discards it
  with `UNAUTHORIZED`. An `isCancelable` action, asynchronous or not, keeps the step number of its call, **read
  before its action function runs** (as 1.9): if a step was taken since, whoever proposed it, it is discarded with
  `STALE_PROPOSAL` and `meta: { proposalStepId }`. A proposal refused or without net change is no step, so it makes
  nothing stale; neither does the wait itself. **A step that was taken and then undone (U7) is a step taken since**:
  the step number is the same as at the call, and the proposal is stale all the same (U13).
  **So a cancelable action whose function calls an action that steps is discarded by that step**, the same whether
  the inner call comes before or after an `await`, and whether the action was called when nothing ran or by an
  observer. Ravioli can not tell, after an `await`, that a call comes from the action itself: "any step since the
  call" is the one rule that does not depend on the moment of the inner call (question 10). An inner call that takes
  no step (refused, not allowed, without net change) discards nothing.
- **S3.** An action declared by the name of an acceptor has no gate; the rest applies.

### The lock

- **S4. The step is locked while the root function of its transaction runs, and only then**: while the conditions,
  the mutators and the control state predicates of the proposal run, with what they call. The lock is lifted when
  that function returns: the commit, and the observers it wakes, come after it. Nothing else is under the lock: not
  the action function, not `isAllowed`, not the journal, not the observers and the batch subscribers (they run after
  the commit: S7), not the reactions (S10).
- **S5. A call made under the lock is discarded**: it is not presented, not queued, it opens no transaction; its
  promise resolves with `undefined` and nothing is thrown. The step in progress is whole.
- **S5b. An action called from an action function, or from `isAllowed`, is an ordinary call**: S1 applies to it at
  that moment. When nothing runs it is presented at once, its chain included, before the proposal of the action that
  called it exists. So an asynchronous action may call `actions.setLoading(true)` before its first `await` as after
  it. (Ravioli does not check that an action is pure.)
- **S5c. A step is never a nested transaction of another's.** An action called while a transaction that Ravioli did
  not open is open on the container of the instance (inside the function of a transaction opened directly on
  `instance.container`; from a factory or a `hydrate` that `applyBatch` runs) is never presented inside that
  transaction, in any phase. **While nothing of Ravioli runs it is a call made under the lock: discarded with
  `STEP_LOCKED` (S5). While a chain of Ravioli is in progress, or a step is parked (S8), it waits its turn (S7, S8)**
  (rule of the alpha, below). (Until lot C67c Crafter gave no read that tells a transaction is open, and the
  proposal was examined as a nested transaction of that one, its outcome and its reactions coming before a commit
  that might not happen: the known red `[C67]`, closed.)
  **The read is in Crafter's contract: `container.activity`** (`API.md`, section 3, "Where the container is",
  AC1 to AC5; choice 70; lot C67c, 2026-12-21). **Ravioli reads it once at the head of every call of an action (S1)
  and of a jump (RS3), before its own lock, and opens no probe transaction:**
  - `'computed'`: the call throws `TRANSACTION_IN_COMPUTED` itself, in every phase, under the lock too, and makes
    no record (S1.1, S19); a jump throws the same (RS3);
  - under Ravioli's own lock (S4, RS9: the root function of its step or of a landing runs; the answer is
    `'transaction'` there, and the transaction is Ravioli's): as S5 and RS9 say;
  - `'transaction'` while nothing of Ravioli runs (no chain in progress, no step parked: the call would be
    presented at once, S6): the transaction is not Ravioli's, and the call is discarded with `STEP_LOCKED` as S5
    says: not presented, not queued, no transaction opened, no reaction. Its record is journaled only, at the call
    (S19: no outcome of a step being built follows it; without a journal sink, `console.warn`); `stepId`, the
    control states and `lastProposal` do not move, so nothing of Ravioli is kept or undone with that transaction.
    Its promise resolves with `undefined`. **That record is the chain of that call (S15), and of no other** (ruled
    2026-12-21, review of lot C67c, point M1): a journal that throws on it goes to `onError` when the option is
    given, and the promise resolves; otherwise it rejects the promise of that call, and nothing goes to
    `console.error`; what `onError` itself throws rejects that promise. (Under Ravioli's own lock the record is
    journaled with the step being built, S19: its errors are of the chain of that step, and the promise of the
    discarded call resolves.) A jump throws `INSTANCE_BUSY` **(arbiter's choice:** the landing is a root
    transaction, RS4, and inside another's it could not be one**)**;
  - `'transaction'` while a chain of Ravioli is in progress or a step is parked **(arbiter's choice, rule of the
    alpha, 2026-12-21; review of lot C67c, point B1)**: **the call waits its turn (S7, S8; made by a reaction, it is
    part of the next step: S10).** Ravioli does not tell whose transaction it is there. It may be Ravioli's own,
    between the return of the root function and the wake (the commit: a `hydrate`, the release of a `custom`
    object; AC5 leaves the answer open there, and S4 lifted the lock: the call waits, S7). It may be one that
    Ravioli did not open: a root transaction opened while a step is held and its awaited reaction is waited for
    (`API.md` HS8); one that a reaction, the journal or `onError` opens; one that an observer asked for in a wake
    and that Crafter runs when that wake is over (T26), before the call of the step returns, or before the function
    of a parked step. What the developer sees, the same in all of them: nothing is thrown and no `STEP_LOCKED`
    record is made; the gate is asked and the action function runs at the call (S1.3, S1.4), so inside that
    transaction, where it reads what the transaction has written so far; the proposal is presented once the chain
    in progress is over (once the parked step has had its turn), **after that transaction has returned**, as a
    step of its own with its own outcome, and the promise of the call resolves then (S9). A transaction that is
    refused or that throws after the call takes back its own writes and not the call: the proposal is presented all
    the same, and examined against the state that is (S2 asks the gate again). A jump throws `INSTANCE_BUSY` (RS3).
    **The first sentence of S5c holds in every phase**: Ravioli has its turn again only once the function of the
    developer that opened the transaction has returned, the continuation of a chain after an awaited reaction is
    always a microtask (U2), and the function of a parked step is a root transaction of its own (T26); so the
    transaction is closed when the proposal is presented.
  - `'waking'`: the call waits its turn (S7, S8; the queued transaction of T26 stays the signal of the end of
    the wake); a jump throws `INSTANCE_BUSY` (RS3), whoever woke the observers;
  - `'rest'`: as written above (S1.3 to S1.5).

  **Known gap of the alpha rule** (on the list "After the alpha" of `API.md`; no state is lost or mixed by it): the
  same call, inside a transaction that Ravioli did not open, is discarded when nothing of Ravioli runs and waits
  otherwise. With a parked step it depends on the order in which Crafter runs the queued transactions: the call
  waits in a transaction run before the function of the parked step, and is discarded in one run after it. The one
  rule (discarded in every phase) needs Ravioli to tell its own transaction from another's, and no flag of Ravioli
  does it:
  - "not locked" instead of "nothing runs" is refused: in the commit of Ravioli's own step (AC5) the lock is lifted
    and the answer may be `'transaction'`; a call made there (a `hydrate`) would be discarded or would wait by a
    point Crafter does not specify;
  - a flag set around Ravioli's own calls of `container.transaction` and `container.hold` is refused: Crafter runs
    the queued transactions of a wake before the call that started the wake returns (T26, S8), so the flag is still
    set inside a transaction that is not Ravioli's;
  - a flag set in the root function and lifted at its return is the lock (S4): it reads the commit as not Ravioli's.

  It needs a read of Crafter: AC5 specified (one answer for the commit, that is not `'transaction'`), or a member
  that tells who opened the root transaction. Asked of the Crafter lane after the alpha; nothing waits for it.

  The four tests tagged `[C67]` in `test/r3-arbitration.test.ts` (A16 twice: S1.1; A21 twice: S5c) are no longer
  known reds: `container.activity` is coded in Crafter (`7029c82`, lot C67c) and they pass with this reading in
  Ravioli (read on the reviewed diff of the lot, 2026-12-21).
  **Tests to add** (`test/r3-arbitration.test.ts`; a test author who is not the core author; committed alone,
  before the fix of A25):
  - A24 a. "[S5c] a root transaction opened on instance.container while a step is held and its awaited reaction is
    waited for, calling an action: nothing is thrown, inside the transaction the model, `stepId`, `lastProposal`
    and the journal are those of before the call, no STEP_LOCKED record is ever made; once the thenable is
    fulfilled the held step is journaled, then the call is a step of its own, and its promise resolves". Green on
    the reviewed diff.
  - A24 b. "the same transaction throws after the call: its own write is undone, the call is a step all the
    same". Green.
  - A24 c. "[S8] two observers woken by a transaction opened on instance.container (A7 i): the first asks for a
    transaction that calls `rename`, the second calls `hit`, each once: nothing is thrown, no STEP_LOCKED record,
    the journal is [hit stepped, rename stepped]; with the two observers in the other order: [hit stepped, rename
    discarded STEP_LOCKED]". Green; it pins the known gap, and changes with the rule of after the alpha.
  - A25 a. "[S5c][S15] nothing of Ravioli runs, an action called inside a transaction opened on
    instance.container, a journal that throws boom on the STEP_LOCKED record, without onError: the promise of the
    call rejects with boom, console.error does not receive it, the transaction keeps its own write". Red.
  - A25 b. "the same with an onError spy: the spy receives boom once, the promise resolves". Green.
  - A25 c. "the same with an onError that throws: the promise rejects with what onError threw". Red.

  **Fix** (the core author, after A25 is committed red; `call`, the branch of S5c only): the errors that
  `flushDeferred` returns there are told as `finish` tells the soft errors of a chain, and not by `report`: none,
  the promise resolves; without `onError`, the promise rejects with the error (one record, so one error); with
  `onError`, it is given to `tell`, and the promise rejects with what `onError` threw if it threw, else resolves.
  The test of the branch (`phase === 'idle' && !parked`) stands as reviewed: it is the rule above.

### The queue (D2)

- **S6. One proposal at a time.** When nothing runs, a proposal is presented at once: its step, the reactions of
  that step and the steps they propose (S10) are done when the call returns.
- **S7. While something runs, a call never throws and is never presented inside it.** While the observers of a step
  wake, while the journal or a reaction runs: a call made by a reaction is part of the next step (S10); every other
  call waits. The waiting proposals are presented in the order they arrived, each as a step of its own with its own
  outcome, once the chain in progress is over: what the reactions of a step propose goes first (row 50).
- **S8. Whatever woke the observers.** The same holds when the observers were not woken by a step of Ravioli: the
  first run of an autorun, a batch applied with `applyBatch`, a transaction opened directly on `instance.container`.
  The call waits in Ravioli's queue and is presented when that wake phase ends, before the call that started it
  returns. Crafter's own deferral (`API.md` T26) tells Ravioli when the wake phase is over, and nothing more: no step
  of Ravioli runs as a transaction queued by Crafter (it would leave the order of S7 and its errors would miss the
  promise). There is no `ACTION_WHILE_WAKING` error.
  **A call that is discarded waits its turn too.** A call whose gate says no in such a wake (S1.3) is not recorded at
  the call: until that wake phase ends it has no number, no line in the journal and no record in `lastProposal`, and
  the observer that made it reads `lastProposal` and the journal as they were before the call. When the wake phase
  ends its record is made (S19), at its place among the calls that waited in the same wake, in the order of the
  calls, before the call that started the wake returns. The no of the call stands: the gate is not asked again.
  It is what the same call does while the observers of a step of Ravioli wake (S7): one rule, whoever woke the
  observer. (Crafter queues the transaction that publishes a record as it queues the one of a step, `API.md` T26:
  that queued transaction is the signal, never the publication.)
  **S8 says when the call has its turn, not what the instance may do.** On an instance fed by the batches of another
  (`applyBatch`), a call made in that wake does what the same call does on that instance when nothing runs. Until
  question 11 is answered that is a local step, as any container may take (`API.md`, section 3, "Replica"): it moves
  the batch number of the container, so `applyBatch` refuses the next batch of the source with `BATCH_GAP` and
  changes nothing, a later batch may be accepted on a state that has diverged, and the instance no longer follows
  its source. Ravioli 2.0 has no way to take a local step back yet (R4, R5). A rule for the wake alone (an error, a
  discard) is refused: the same call made from a timer would still step. Sending the call to the source is
  transport, and not in 2.0.
- **S9. The queue never stalls.** The promise of a waiting call resolves once its own chain is done. Nothing that a
  function of the developer throws (a journal, an `onError`, a reaction) stops the queue or leaves a promise
  unsettled.

### Reactions and the next step

- **S10. After a `stepped` outcome is published and journaled, the reactions run**, in the order of their
  declaration, not awaited unless declared `awaited` (U1). **A held step (U4) is published, then its reactions run,
  then it is journaled: once, when it is released or undone (U5, U8).** What they call while they run, through the
  `actions` they are given or through `instance.actions`, is joined by `compose` (N5b) into **one next step**,
  presented as soon as they are done, ahead of the queue; the promise of each of these calls resolves once that step is done. A call a reaction makes later
  (from a timer) is an ordinary call, with a chain of its own.
- **S11. What a reaction is given**: one frozen object per step, the same for `when` and `do` of every reaction:
  `{ data, controlStates, previousControlStates, outcome, actions }`. `data` is the model itself
  (`instance.model`), not a copy: a reaction that keeps it reads later steps through it. `controlStates` and
  `previousControlStates` are frozen lists, `outcome` is the record of the step (what 1.9 called `delta`), `actions`
  is `instance.actions`. Nothing a reaction reads is tracked. The object is built once per step, and not at all when
  no reaction is declared. At creation (`runOnInit`), `outcome` is `undefined` and `previousControlStates` is empty.
  Lot R5 adds a member, `representation` (V9), and says what a reaction is given after a `restore` or a `reset`
  (RS10).
- **S12. Options, as 1.9**: `when`, `do`, `runOnInit` (true by default), `once`, `debugName`, and `awaited` (U1). A
  `once` reaction is spent when its `when` says yes, before `do` runs: nothing it starts runs it again; the undo of
  the step it ran in gives its run back (U7).
- **S12b. The model a reaction receives is read-only for it** (Daniel, 2026-12-20; SAM: a reaction proposes, through
  actions, and never writes). A direct write made in `when` or in `do` (a field, a collection, a key, `remove`,
  `destroy`, `create`) throws Crafter's `WRITE_OUTSIDE_STEP` (`API.md`, section 4: "Writes outside a step throw").
  Nothing is written and no batch leaves; the step, its number, the control states, `lastProposal` and the journal
  are as they were. Ravioli adds no check and no code of its own: a reaction runs with no transaction open on the
  container, after the commit of its step (S10) however that step got its turn (at once, from the queue, as the
  continuation of an `isAsync` action, after a wake phase of Crafter: S8), and at creation. The error is an error of
  the reaction (S15, S16) unless the reaction catches it. An action function and `isAllowed` run at the call (S1),
  so the same holds for them, also when a reaction calls them: the write throws, the call throws it (S1.4) and
  nothing is queued. What a reaction proposes through `actions` goes on as S10 says.
  Not covered, and not closed in this lot:
  - a reaction of a step examined inside a transaction that Ravioli did not open: the write was accepted there. It
    was the known red of S5c and went with it (lot C67c): no step is examined inside such a transaction any more;
  - a transaction that a reaction opens itself on `instance.container`, and the change signal of a `custom` object
    (a method of the object, called by the reaction: outside a transaction Crafter opens a root transaction for it).
    Both write the model outside a step: they are the writes "made outside a step" that this lot does not rule (head
    of this section; D2: Ravioli is the only writer). Refusing them needs a member of Crafter (a container whose
    root transactions are opened by its owner only), asked of the Crafter lane with R5.
    **Both are closed** (the contracts; the second is not coded yet): the transaction by the read facade (A2-F4),
    the signal by "The owner of the model" (CO2): it is refused with `WRITE_OUTSIDE_STEP`, as a direct write;
  - what lies inside an `opaque` value: Crafter does not follow it.
- **S13. Cascade limit.** After the step of a call, the reactions may propose 50 steps in a row. The 51st is not
  presented: each allowed call it was made of is discarded with `REACTIONS_DID_NOT_SETTLE` (a call refused at the call
  keeps its own `UNAUTHORIZED` record, see below), and the chain has an error of the same code, told once (S15). The steps taken stand. The proposals that wait in the queue are not counted.
  **A call refused at the call is no step** (S2: a proposal refused is no step): a batch at the cut made only of such
  calls is not cut, it is discarded as at any step, each call with its own record (`UNAUTHORIZED`), and the chain
  settles. A stale proposal is likewise no step; it cannot reach a reaction batch, since it is always a waited entry.
  A batch at the cut that holds at least one allowed call is cut: the allowed calls are discarded with
  `REACTIONS_DID_NOT_SETTLE`, a refused call keeps its own `UNAUTHORIZED` record, and the chain error is told once.
  **An allowed call at the cut that would change
  nothing is still cut**, as in 1.x, which counts every buffered proposal.

### The errors of a chain

- **S14.** An error that undoes the proposal of a call rejects the promise of that call (N20b), in the queue as
  elsewhere.
- **S15. Every other error of the chain is told once, and the steps taken stand**: an observer, a journal or a
  reaction that throws, a step proposed by reactions that is undone whole (N21b), the cut of S13. A call that is
  discarded has a chain too, its record: an observer of `lastProposal` woken by that record, or the journal, that
  throws is told the same way, in whatever phase the call was made (S19). It goes to
  `onError` when the option is given, and the promise resolves; otherwise it rejects the promise of the call that
  started the chain (an `AggregateError` for several). The promises of the calls made by the reactions resolve. If
  `onError` itself throws, what it threw rejects that promise.
- **S16. At creation there is no promise**: the errors of the reactions that run at creation, and of the steps they
  propose, go to `onError` when given, otherwise to `console.error`, and `create` returns the instance. `create`
  throws only when the instance can not be made (an input the schema refuses, an invalid declaration, an exclusion
  broken in the initial state, a transformation that fails on the initial state: V22).

### Discarded calls

- **S17. A call that is discarded makes a record**, frozen:
  `{ seq, step, status: 'discarded', action, reason, accepted: [], rejected: [], failed: [] }`, where `action` is the
  declared name of the action and `reason` is `{ code, message, meta? }` with the 1.9 codes: `UNAUTHORIZED`
  (`meta: { controlStates }`), `STEP_LOCKED`, `STALE_PROPOSAL` (`meta: { proposalStepId }`),
  `REACTIONS_DID_NOT_SETTLE`, and `PRECEDING_STEP_UNDONE` (`meta: { stepId }`, U10). The action is never written as
  a mutation. `REACTION_THREW` is not a code of 2.0: a reaction that throws is an error (S15), and the journal has no
  line for it (an awaited reaction that fails undoes its step, and that step has its line: U8).
- **S18. One numbering.** `seq` numbers every record, outcomes of proposals and discarded calls together, in the
  order they are made, without gap (N24 said "for every proposal examined"). The journal receives every record, in
  that order, and `step` never decreases along it. The record of a held step takes its number at its commit and is
  journaled when the step is released or undone; no record is numbered in between (U5), so the order holds.
- **S19. Published.** A discarded call is recorded at its turn (at once when nothing runs) and its record becomes
  `lastProposal`, as an outcome does. One exception: a call discarded under the lock (S5) is journaled only, just
  before the outcome of the step that was being built, which is `lastProposal`; with no journal sink given, it is
  written to `console.warn`.
  **The number, `lastProposal` and the journal line of a record are one act, at the turn of the call.** Outside the
  lock a record never has one without the others: it is numbered and published, the observers of `lastProposal`
  wake, then it is journaled, as an outcome is, with nothing of the developer running in between but those
  observers. So the journal never holds a record that `lastProposal` has not shown, the records made under the lock
  apart. While observers wake, whoever woke them (a step, or a write that was not a step: S7, S8), the turn of a
  call comes after that wake: the call is not numbered and not journaled while `lastProposal` still shows the
  record before. The observers of `lastProposal` that the record wakes, and the journal, are the chain of that
  call: what they throw is told by S15 (S16 at creation), the same in every phase; it is never sent elsewhere
  because the call was made in a wake. A call that makes no record takes no number: one made from the function of
  a computed (S1.1), and a record whose publication is undone.
  **The journal line comes before the promise settles**: when the promise of a call resolves or rejects, the line of
  that call is already in the journal, whatever the record is (a step that stands, an undone step, resolved with
  `onError` and rejected without it, a discarded call).

### Questions for Daniel (lot R3)

1. **A discarded call (not allowed, locked, stale) is told by a fourth status, `discarded`, of the same record**,
   journaled and published as `lastProposal` (S17 to S19). Recommended: yes, because N20 sends the developer to
   `lastProposal` to learn what became of a call: otherwise, after a call that was not allowed, he reads there the
   outcome of the proposal before.
2. **The lock covers the conditions, the mutators and the control state predicates only**; an action called from
   an action function is an ordinary call (S4, S5b). Recommended: yes, as 1.9: otherwise `actions.setLoading(true)`
   is dropped before the first `await` of an asynchronous action and presented after it.
3. **An action called by an observer always waits its turn, whatever woke the observer** (a step, the first run of
   an autorun, `applyBatch`, a direct transaction); `ACTION_WHILE_WAKING` disappears (S8). Recommended: yes: it is D2,
   one rule for every proposal. A call that is not allowed waits the same way: inside the observer `lastProposal`
   and the journal have not moved yet; its `discarded` record is there when the wake is over (S8, S19).
4. **A reaction receives the model itself, not a copy, and `{ data, controlStates, previousControlStates, outcome,
   actions }`** (S11; `outcome` replaces `delta`, `previousControlStates` comes back from 1.9). Recommended: yes: a
   copy costs the size of the model at every step and for every reaction, and without the previous control states a
   reaction can not tell that a state was just entered.
5. **The gate is asked when the action is called and again at its turn; the action function runs at the call, and
   what it throws is thrown by the call** (S1, S2). Recommended: yes: it is the 1.9 order, the same for a synchronous
   and an asynchronous action, and the same whether the call has to wait or not.
6. **An error at creation does not lose the instance** (S16): the error of a reaction that runs at creation goes to
   `onError`, otherwise to `console.error`, and `create` returns. Recommended: yes: the steps taken at creation
   stand, so the instance must be reachable.
7. **A step proposed by reactions that is undone whole is told once, to the chain** (S15), as a reaction that
   throws; the promises of the reactions' own calls resolve. Recommended: yes: nobody awaits those promises, so
   rejecting them would only add an unhandled rejection to the same error.
8. **The cut of a runaway cascade is an error** (`REACTIONS_DID_NOT_SETTLE`, S13, S15), not only a line of the
   journal. Recommended: yes: it is a fault of the program, and an error is never swallowed.
9. **`addStepReaction(fn)`**, the short form the R2 code accepts beside the 1.9 object, runs at the steps and not
   at creation, while the object form runs at creation by default. Recommended: remove the short form (one form, one
   default); kept as it is until the answer.
10. **An `isCancelable` action is discarded by any step taken since its call, a step of an action it called itself
    included** (S2): a cancelable `save` that calls `actions.setSaving(true)` is always discarded `STALE_PROPOSAL`;
    the flag is set by the caller, or by a plain action that then calls `save`. Recommended: yes, as 1.9: after an
    `await` Ravioli can not know that a call comes from the action itself, so any rule that spares its own calls
    holds before the first `await` and not after it. (Later, if wanted: a way for the action to mark its own calls.)
11. **An instance fed by the batches of another (a replica): what does an action called on it do?** Today it takes a
    local step, as Crafter allows (prediction, decision of 2026-12-17), and the instance then stops following its
    source (`BATCH_GAP` at the next batch: S8), since 2.0 can not take a local step back yet. Recommended: in 2.0 an
    instance declared as a follower takes no local step: the call is discarded with a reason, a `discarded` record
    as for a call that is not allowed, whoever calls it; prediction comes back as an option once a local step can be
    taken back (R4, R5). Because a follower that stops following at its first action is never what is wanted, and
    the developer reads why in `lastProposal`. **Not applied until the answer** (how an instance is declared a
    follower is a public name, with R5): the local step is taken, and S8 says what follows.

## Awaited reactions and the undo of a held step (lot R4)

Status: **arbiter's choices**, 2026-12-21 (design arbiter, Fable; reasons, lots and test changes in
`_perf-ravioli/R4-ARBITRATION.md`), on D1 (Daniel, 2026-12-19, validated 2026-12-20, functional question 10: the
paragraph of "Next-action predicate (NAP)" above), on D12 (no deprecated name) and on parity rows 56, 57, 54, 35 and
44. Tests first, by a distinct author (`cfb309f`: `test/awaited-reactions.test.ts`, `test/undo-step.test.ts`), amended
as section 6 of the arbitration says. The points a developer sees are asked to Daniel at the end of this section;
until he answers, the recommendation applies. Crafter's side is `API.md`, section 3, "A held step" (rules HS1 to
HS17, choice 67): Ravioli adds no mechanism of its own to hold a batch or to undo a step.

**The contradiction settled.** S10 said that a `stepped` outcome is journaled before its reactions run; D1, as Daniel
validated it, says that no journal line names an undone step as a step. D1 holds, and S10 is amended for the held
steps only (U5): the journal is something that leaves the instance, and nothing leaves before the save has finished.

### Awaited reactions

- **U1. `awaited: true`** is an option of a step reaction (S12). When the `do` of an awaited reaction returns a
  thenable (an object or a function whose `then` is a function), the reactions wait for it; any other value is not
  waited for. What a reaction that is not awaited returns is ignored, a promise included. `awaitAsync`, the name the
  option had before 1.8, is not an option of 2.0 (D12: the deprecated names are removed, with no compatibility
  layer): it is read as any unknown member, that is not read.
- **U2. The reactions of a step run one after the other** (S10): while one is waited for, the ones declared after
  it have not run, and the instance is busy (S7): a call waits in the queue, a call made by a reaction through
  `actions` is part of the next step. When the thenable is fulfilled the next reaction runs; when every reaction
  has run, the next step (S10), then the queue (S7). The promise of the call that started the chain settles when
  the chain is over, awaited reactions included (N20). **Nothing is waited for when no thenable is returned**: the
  chain is then done when the call returns, as S6 says.
- **U3. At creation** the reactions that run at creation are waited for the same way; `create` returns at the first
  wait, with the instance busy (S16: no promise; the errors go to `onError`, else to `console.error`).
- **U15. No time limit** (as 1.9): an awaited reaction whose thenable never settles keeps the instance busy and its
  step held.
- **U16. Not used, not paid.** An instance none of whose reactions is awaited takes its steps as lot R3 says, by
  `container.transaction`: it never holds a step, its chain is synchronous, and a call allocates nothing more than
  before this lot (the speed gate of R3 is the judge, against the parent commit).

### The held step

- **U4. A step is held when an awaited reaction can still run for it**: the instance declares one that is not
  spent. The proposal is then committed by `container.hold` (`API.md` HS1) in place of `container.transaction`;
  nothing else differs in the step (N6 to N27, S4). A proposal refused or without net change is no step and holds
  nothing (HS4). **While it is held the step is a step for whoever reads the instance**: the model, `stepId`, the
  control states and `lastProposal` (its record, `status: 'stepped'`) show it from its commit, in one wake phase
  (the observers of the model and of the step state run once), and the reactions receive that record as `outcome`
  (S11). **Nothing leaves**: no subscriber of `instance.container` receives its batch, the journal has no line for
  it, and `instance.container.getHydration()` throws `STEP_HELD` (HS6). `instance.container.batchId` already
  counts the held batch from its commit: it keeps that number if the step stands, and goes back to the one before
  if the step is undone (U7).
- **U5. Released.** When every reaction of the step has run and no awaited one failed, the step is released
  (`held.release()`, HS9): its batch leaves, then its record is handed to the journal, once, as it was published.
  Then the step the reactions proposed is presented, held on its own if an awaited reaction can run for it. So
  batches leave in the order of the steps, each after its own awaited reactions. **The journal line of the call
  that started the chain is there before its promise settles** (S19). No record is numbered between the
  commit of a held step and its journal line: a call made meanwhile waits (S7), and takes its number at its turn
  (S19). The records made under the lock of that step (S19) are journaled at its commit, before it, as today.
  **(arbiter's choice:** released when the pass is over rather than when the last awaited reaction ended: one place,
  and a reaction declared after the save never runs on a step that its subscribers already have while its journal
  has not.**)**

### The undo

- **U6. What undoes a step**: the `do` of an awaited reaction that throws, or whose thenable is rejected, while its
  step is held. Nothing else: the `when` of an awaited reaction that throws, and a reaction that is not awaited and
  fails, are errors of the chain (S15) and the step stands. An awaited reaction that fails at creation has no step
  to undo: its error is told by S16, and the steps taken at creation before it stand.
- **U7. The step is undone whole, in one act** (`held.undo()`, HS13):
  - the model is as before the step: the same instances with the same ids (HS13, HS14);
  - the step number is the one of before, and it is **given back**: the next accepted step takes the number the
    undone step had, and so does its batch (HS13 e, HS16);
  - the control states are those of before the step, as they were, not computed again from the model; so the
    `previousControlStates` that the next step's reactions and control states see are those same states of before
    (the past a control state depends on is kept), not ones computed again from the model;
  - a `once` reaction that was spent in the reactions of this step is not spent any more: it runs, once, at a later
    step; the reactions keep the order of their declaration;
  - `lastProposal` is the record of U8;
  - the observers of the model and of the step state wake once, in one phase, on the whole return (HS13 f).
  What the reactions of the step did outside the model stays done.
- **U8. The record of an undone step** replaces, as `lastProposal`, the record published at the commit, and is the
  only line the journal receives for that proposal: frozen,
  `{ seq, step, status: 'undone', accepted, rejected, failed, error, message }`, where `seq` is the number the
  proposal took, `step` the step number after the undo (the one of before the step), `accepted`, `rejected` and
  `failed` what the record of the step said, `error` the value the awaited reaction threw or was rejected with
  (the same object) and `message` its message, as for `failed` (N21). No record with that `seq` and
  `status: 'stepped'` is ever journaled.
- **U9. The chain of an undone step is over.** The reactions declared after the one that failed do not run for it,
  and what its reactions had proposed through `actions` is not presented (U10): they were consequences of a step
  that did not happen.
- **U10. What waited behind the undone step is discarded with `PRECEDING_STEP_UNDONE`**: first the calls its
  reactions made through `actions` (S10), then the calls that waited in the queue at the moment of the undo, in the
  order of the calls. Each has a `discarded` record (S17) made at once after the record of U8, numbered, published
  and journaled as S19 says, with `reason: { code: 'PRECEDING_STEP_UNDONE', message, meta: { stepId } }`, `stepId`
  being the number the undone step had taken. The record of a call made by a reaction through `actions` carries the
  name of that action in `action`, as the record of a call that waited does. Their promises resolve, as for every discarded call. **A call that
  arrives once the model is back is an ordinary call**: one made by an observer that the undo wakes is presented
  after these records, against the state it saw (S8); so is the continuation of an `isAsync` action whose promise
  resolves later (S2, U13).
- **U11. The error is told once, as an error of the chain** (S15; S16 at creation): to `onError` when given, and
  the promise of the call that started the chain resolves; otherwise it rejects that promise, with the very value.
  The promises of the calls made by the reactions resolve.
- **U12. All or nothing: `STEP_NOT_UNDONE`.** A step can be undone only if nothing else wrote the container since
  its commit (`held.undoable`, HS12): a transaction opened directly on `instance.container`, a batch applied to
  it, the signal of a `custom` object, on whatever field. When something did, nothing is taken back: the step
  stands as the step it is, the error told (U11) is a `CrafterError` of code `STEP_NOT_UNDONE` whose `cause` is
  the value the awaited reaction failed with, and the chain goes on as after a reaction that threw (S15): the
  next reactions run, the step is released and journaled `stepped` (U5), what waited has its turn. (D2: Ravioli
  is the only writer; such a write is the "write made outside a step" that lot R3 left unruled, and it is not
  ruled here beyond this.) **Since "The owner of the model" (CO1, CO7; a contract, not coded yet) none of the
  three reaches the container of an instance**: the first two since the facade (A2-F4), the signal because it is
  refused before it writes. Nothing a developer does on the documented surface closes the undo of a held step
  any more; this rule stays as the defence of Ravioli's code.
- **U13. Stale after an undo** (S2, parity row 35). An `isCancelable` action is discarded `STALE_PROPOSAL` when a
  step was taken since its call, undone or not: the instance counts the steps taken and the undos in a counter of
  its own that never goes back, and that counter is what is compared. `meta.proposalStepId` stays the step number
  at the call. An action called after the undo is not stale.
- **U14. The cascade limit** (S13) counts a held step as it counts any step.
- Not in this lot: the representation (it shows a step once its chain is over, awaited reactions included:
  "Representation", lot R5), `restore` and `reset` (R5), several held steps and the optimistic layer. Lot R5 is the
  section that follows: V6 and V7 for a held step and its undo, RS3 and RS12 for a jump and a held step.

### Questions for Daniel (lot R4)

1. **The outcome of an undone step is a record of a fifth status, `undone`**, with the same `seq`, what the step
   had accepted, and the error (U8); it replaces `lastProposal` and is the only line of the journal for that
   proposal, written when the save has ended. Recommended: yes, because N20 sends the developer to `lastProposal`
   to learn what became of a call, and the journal then never names a step that did not happen.
2. **While the save runs, the instance shows the step**: the model, `stepId`, the control states and
   `lastProposal` (`stepped`), and the observers run; if the save fails they run once more, on the whole return
   (U4, U7). Recommended: yes, as 1.9 and as D1 says ("observers having already seen the step"); the
   representation shows the step only once it is saved.
3. **What waited behind an undone step is discarded `PRECEDING_STEP_UNDONE`**, with the number the step had taken,
   each call with its record: the calls made during the save and what the reactions of the step had proposed; a
   call made once the model is back is presented (U10). Recommended: yes, as 1.9: they were meant for a state
   that is gone.
4. **The error of the save is told as any error of a reaction**: to `onError` when given (the promise of the call
   resolves), else it rejects the promise of the call that started the chain (U11). Recommended: yes: one rule
   for every error of a chain (S15).
5. **A step is not undone when anything else wrote the model during the save** (a direct transaction, a batch
   applied, on any field): it stands whole, and the error is `STEP_NOT_UNDONE` (U12). Recommended: yes: all or
   nothing must be certain, and Ravioli is the only writer (D2), so this is a misuse that must be told.

Applied without a question: `awaitAsync` is removed (D12, U1). Crafter's side has three questions of its own
(`API.md`, choice 67: the names `hold`, `held`, `release`, `undo`; `getHydration()` refused during a save; an
instance the step removed is dead during the save and alive again after an undo).

## The representation, restore and reset (lot R5)

Status: **arbiter's choices**, 2026-12-21 (design arbiter, Fable), on the decisions of Daniel of 2026-12-20
("Representation" above: reconciliation only in 2.0, a step is shown once finished with its reactions, `$id`, the
words `transformation` and `representation`), on D4 (`restore` by comparison, element by element by id, one ordinary
batch; `reset` is a `restore` to a creation state), D5 as Daniel amended it on 2026-12-20 (functional question 12:
branches are placed by a pair (epoch, step); after a return to the state of step 90 the instance is at step 90, in a
new epoch, and its next step is 91), D9, D12 (no deprecated name), N27 (the place of `lastProposal` and of the
journal belonged to this contract) and on parity rows 68 to 71, 73 to 76, 35, 45, 52 and 54. The reference is
Ravioli 1.9, read on the branch `release` at `c0cf9a4` (no tag is named `1.9.0`: the commit
"chore(release): 1.9.0" is `4853e31`) (`packages/ravioli/src/lib/instance.ts`: `refresh`,
`endChain`, `restore`, `reset`, `jump`; `lib/derivate.ts`; `rollback.spec.ts`, `representation.spec.ts`,
`intentQueue.spec.ts` 999 to 1108 and 1563 to 2121, `stepReactionFailure.spec.ts` 263, `stepUndo.spec.ts` 629 and
916 to 971; the README, "What an observer sees meanwhile" and "Who presents a proposal"). Tests first, by a distinct
author: the list is at the end of this section. The points a developer sees and that 1.9 does not settle are asked
to Daniel at the end; until he answers, the recommendation applies. **Crafter's side is not written**: what this lot
needs from Crafter is listed under "What this lot asks of Crafter", and the tests that wait for it are tagged
`[C68]`.

**Amended on 2026-12-21, the step number after a jump** (RS5 and the new RS5b, with RS1, RS4, RS6 to RS8, RS12,
RS14, RS16, G5.11, tests T43, T45, T53, T56, T62 and the new T63 to T65, and question 7). The first writing of RS5
let the step number go on after a jump (at step 100, back to the state of step 90: step 101), as D5 read on
2026-12-19. Daniel had changed that numbering on 2026-12-20 (functional question 12), and confirmed his reading on
2026-12-21: after a return to the state of step 90 the instance is at step 90, in a new epoch, and its next step is
91.

Rules V1 to V23 are the representation, RS1 to RS16 (with RS5b) are `restore` and `reset`.

### Names and declaration

- **V1. The names are those of 1.9.** `setRepresentation(transformation)` declares a transformation,
  `setStaticRepresentation(transformation)` the static one, `instance.representation` reads the result; the types
  are `Transformation` and `StaticTransformation`. `addTransformation`, `addStaticTransformation` and
  `representationRef` are the names these had before 1.8: they are not names of 2.0 (D12). Both calls are builder
  calls: F1 to F7 hold for them, and the list of the seven builder calls reads with these two names.
- **V2. A transformation is a function `({ data, controlStates }) => result`.** `data` is the model itself
  (`instance.model`), not a copy; `controlStates` is a frozen list, the control states the instance has when the
  function runs. Nothing it reads is tracked: the instance calls it at the moments of V6 to V8 and RS11, and at no
  other. It reads the model and returns copies of what it shows (V10). It writes nothing: a direct write to the model
  throws Crafter's `WRITE_OUTSIDE_STEP` (as for a reaction: S12b) and is a failure of the transformation (V21).
- **V3. With no declaration the representation is the model** (as 1.9): `instance.representation` is
  `instance.model` and `instance.representationContainer` is `instance.container`. Nothing is built and nothing
  runs. A reader then sees a step at its commit, a held step included, and sees it go away if it is undone (U4, U7).
- **V4. The static representation** (as 1.9). `setStaticRepresentation(({ data, actions }) => any)` is called once,
  at creation, after the control states are computed and before the reactions that run at creation. What it returns
  is `instance.representation`, as it is: the same reference, not copied, not made observable; it may hold
  functions. It is never called again: not after a step, a `restore` or a `reset`. `data` is the model, `actions` is
  `instance.actions`; `instance.representationContainer` is `instance.container`. When a factory declares one, the
  transformations of `setRepresentation` are not used. **(arbiter's choice:** 1.9 used the static one at creation
  and then failed at each step.**)**
- **V5. With a transformation, the representation has a container of its own**: `instance.representation` is the
  root object of a Crafter container that Ravioli owns, `instance.representationContainer`, distinct from the
  model's. It is **the same object for the life of the instance**: no step, no `restore`, no `reset` and no change of
  transformation (V20) replaces it. Nothing of it is in the batches, the snapshot or the hydration of the model
  (D9), and the model holds no reference to it. It is observed with the functions of its container (`autorun`,
  `computed`, `tracker`, `untracked`, `API.md` section 5) and followed from elsewhere by its own batches
  (`subscribe`, `getHydration`, `applyBatch` on a replica: neither the model nor the transformation is needed
  there). Nobody but Ravioli writes it: a write throws `WRITE_OUTSIDE_STEP`; a transaction that a developer opens on
  it is not specified, as on `instance.container` (S12b).
  **An observer follows one container** (`API.md`, "Observable objects without schema"): an observer made with
  `instance.representationContainer` is woken by the representation, and not by the model, `stepId`,
  `controlStates` or `lastProposal`, which are observed with `instance.container`. What a view needs of the control
  states is put in the representation by the transformation, which receives them (question 1).
  **`stepId`, `controlStates`, `lastProposal` and the option `journal` are members of the instance, under those
  names** (N27 called them provisional): they are not fields of `instance.representation`, and they move at the
  commit of a step (U4), as in 1.9.

### When the transformation runs

- **V6. Once per chain, when the chain is over** (Daniel, 2026-12-20; 1.9 `endChain`). A chain is the step of a
  call, its reactions, the awaited ones included, and the steps they proposed, with theirs (S10, U2, U5). When it
  is over, every batch of the chain has left and every record of it is journaled. The transformation then runs,
  once, on the model and the control states as the chain left them, and its result is reconciled into the
  representation in **one transaction** of the representation container: the readers of what differs wake once per
  chain, in one phase, on everything the chain did. Then the errors of the chain are told and the promise of the
  call settles (N20, S15), then the queue has its turn (S7). So when `await shop.actions.buy()` returns the
  representation shows the step, and a call that waited is presented on a model that the representation already
  shows. Each call that waited is a chain of its own (S7): the transformation runs after each.
- **V7. It does not run for a chain in which no step stands**: a proposal `rejected` or `unchanged`, a discarded
  call, a step that is undone (U7) when no other step of its chain stands. **While a step is held (U4) the
  representation shows the state of before the chain**, whatever the model, `stepId` and the control states show;
  if the step is undone, the representation never showed it and none of its readers wakes (D1). When a step stands
  and a later step of the same chain is undone, the transformation runs once and shows the first. A step that
  stands by `STEP_NOT_UNDONE` (U12) is a step that stands.
- **V8. At creation** the transformation runs once in `create`, after the control states are computed and before
  the reactions that run at creation: `instance.representation` exists when they run and when `create` returns. It
  runs again when the chain of the creation is over (those reactions, the awaited ones, the steps they proposed),
  if a step stands. `create` returns at the first wait (U3), with the representation of the initial state.
- **V9. A reaction receives the representation.** The object given to `when` and `do` (S11) has one more member,
  `representation`: `instance.representation` itself. With a transformation it shows the state of before the chain,
  not the step the reaction follows (as 1.9): a reaction reads its step in `data` and `outcome`.

### What the readers see

- **V10. The result is plain data, read once and copied.** A plain object, whose values are those `observable()`
  accepts (`API.md`, "What `observable()` accepts"): strings, finite numbers, booleans, `null`, valid dates, plain
  objects, arrays of primitives of one kind or of plain objects, `Map`, `Set`; a key given as `undefined` is
  absent. Neither Ravioli nor Crafter keeps the object returned or freezes anything in it: changing it afterwards
  changes nothing. Anything else is an invalid result (V21): a result that is not a plain object, a function, a
  class instance, `NaN`, an array inside an array, and **an instance of the model** (a node, a list, a map or a set
  of `data`): the transformation gives a copy (`getSnapshot(node)`, or the object it builds from the fields). 1.9
  showed such a node as it was, at once, and its refresh could write into the model (`ROADMAP.md`, "A custom
  representation which hands over a list made from the model writes in the model"); 2.0 refuses it (question 3).
- **V11. Only what differs is written, and only its readers wake** (choice 55, D7). The representation takes the
  content of the result: a leaf is written where its value differs, an item is added, removed or moved where the
  list differs, and nothing else. A reader of a field whose value is the same, of an item that did not change, of
  a list whose items and order are the same, is not woken. A result equal to the representation wakes nobody and
  makes no batch of the representation container.
- **V12. Keys come and go.** Every object of the representation is open: a key may be absent from one result and
  present in the next (a reader of an absent key reads `undefined`, and wakes when the key appears or disappears);
  a key may be `null` in any result, whatever it held before. A key that comes back with a value of another kind
  (a number then a string, an object then a list) is replaced: what stood there leaves, as a key that disappeared,
  and the new value arrives, as a key that appeared (1.9: "should replace a field whose shape changed").
  **(arbiter's choice;** `[C68]`: `observable()` today fixes the kind of a field at its first value.**)**
- **V13. Read as any Crafter tree.** An array of the result is a `List` (`at`, `length`, iteration, `getById`), a
  `Map` and a `Set` are Crafter's; `representation.todos[0]` of 1.9 is `representation.todos.at(0)`. The type of
  `instance.representation` is inferred from the return type of the transformation by the mapping of
  `observable()`; with bound transformations (V18) it is the union of theirs. A name that no result has does not
  compile.
- **V13b. A view at a key of the root** (added 2026-12-27, on Daniel's decision relayed that day; the contract is
  `VIEWS.md`, part "Declaration", `VW1` to `VW15`; not built). The value of a key of the root of a result may be
  a view chain, `view(collection).where(…)…`: it is not a value of V10. Ravioli takes it out of the result
  before the result is reconciled, keeps its rows from run to run with the views engine, and writes them at that
  key in the same transaction as the rest of the result (V6, V11): one batch, one wake phase. What stands at the
  key is a `List` of rows, or a number. Plain values and views live side by side in one result, and V1 to V23
  hold for everything else; a result with no chain is what it is today. A chain anywhere else in a result is an
  invalid result (V21). **A function of a view that throws is a failure of the transformation** (V21, V22 at
  creation; `VW11`): nothing of the step is shown, as when the function itself throws.

### `$id` and the items of a list

- **V14. `$id` is the identity of an object of the representation** (Daniel, 2026-12-20). A plain object of the
  result may carry `$id`, a non-empty string. It is not a field of the application: what `item.$id` reads is not
  specified (Crafter choice 68, RC18 as amended in `812176e`; a question to Daniel, the recommendation applies);
  `idOf(item)` gives it and `list.getById($id)` finds the item. `id` stays an ordinary field of the application.
- **V15. A list whose items carry `$id` is followed by identity.** An item that the result still names is the same
  object, wherever it stands in the list: a reader that holds it keeps reading it, and is woken only if a value it
  reads differs. An item whose `$id` the result no longer gives is removed: it is dead, and its readers are
  released. A `$id` the list did not hold is a new item. An item that only changes place wakes the readers of the
  places and of the order, not the readers of its fields.
- **V16. Without `$id`** the items are followed by position when they are plain objects (the item at position `i`
  takes the content given at position `i`; the list grows and shrinks at its end) and by value when they are
  scalars (Myers, choice 60: `[1, 2, 3]` then `[0, 1, 2, 3]` is one insertion). In a list where some items carry
  `$id` and others do not, an item without `$id` is a new item at every run (`API.md`, "A list of models"): a list
  gives it to every item or to none.
- **V17. One `$id` names one object in the whole representation** (Crafter's rule: an id is unique in a
  container). The same `$id` twice in one result, in one list or in two, is an invalid result (V21) whose message
  names the two places; what is shown at two places takes two ids (`'open:' + id`). An object that carries its
  `$id` from one list to another, or from a list to a field, is the same object, moved (question 2).

### A transformation bound to a control state

- **V18. `setRepresentation(controlState, transformation)`** declares a transformation bound to a control state
  (the 2020 addition, "General form"); `setRepresentation(transformation)` declares the default one.
  `controlState` is the name of a declared control state: another name does not compile, and makes `create` throw
  `INVALID_DECLARATION`. Declaring again for the same control state, or the default again, replaces the earlier one
  in the new factory (F1) and takes the rank of the last call.
- **V19. Which one runs.** Each time the transformation runs (V6, V8, RS11) one is chosen, with the control states
  of that moment: among the bound ones whose control state holds, the one declared last (2020: the last one
  wins); when none holds, the default. No other one is called. A factory that declares a bound transformation and
  no default makes `create` throw `INVALID_DECLARATION`. **(arbiter's choice:** the representation is one object
  for the life of the instance (V5), so it can not fall back on the model.**)**
- **V20. One object for all of them.** The result of the chosen transformation is reconciled into the same
  representation (V5, V12): the keys that the result before had and that this one lacks disappear, and their
  readers wake; an item that both results give with the same `$id` is the same object.

### Errors

- **V21. A transformation that fails**: it throws, or it returns an invalid result (V10, V17). Nothing of the
  failed run is shown: the representation is whole as it was (the reconciliation is one transaction, undone
  whole). **The steps of the chain stand** (1.9: "reported as a reaction is, the step stands"): the model,
  `stepId`, the control states, `lastProposal` (`stepped`), the batches and the journal are as they are, and
  nothing is undone. The error is an error of the chain (S15): told once, to `onError` when given, and the promise
  of the call resolves; otherwise it rejects the promise of the call that started the chain. It is the value
  thrown, as it is; for an invalid result, the `CrafterError` that Crafter threw (`INVALID_VALUE`;
  `CROSS_CONTAINER_MOVE` for a node of the model; `INVALID_VALUE` for a list, a map or a set of it, Crafter RC14 —
  amended by the session 2026-12-21 after the review of the representation, Ravioli never rewrites Crafter's code).
  A transformation that returns `undefined` (a forgotten `return`) is an invalid result, `INVALID_VALUE`, at
  creation too (V22). The queue goes on (S9). The run is not tried again for that
  chain: the transformation runs at the end of the next chain in which a step stands, and the representation then
  shows the model as it is (1.9: "the representation is the last one which could be made").
- **V22. At creation.** The first run (V8) that fails makes `create` throw that error: there is no representation
  to show, the instance can not be made (S16 gains this case). The run at the end of the chain of the creation that
  fails is told by S16 (`onError`, else `console.error`), and `create` has returned.
- **V23. The readers.** A reader of the representation that throws when it is woken is an error of the chain
  (S15; S16 at creation, RS13 after a jump): the representation stands as written and the other readers run. A
  call made by a reader of the representation while it wakes, or from the function of a transformation, is a call
  made while the instance is busy: it waits its turn (S7), behind the calls that already wait, and is never
  presented inside the update of the representation (the 1.9 limit "the refresh of a custom representation is not
  locked" is closed).

### `restore` and `reset`

`restore` and `reset` are the two jumps of 1.9, and 1.9 has no other: there is no jump to a step by its number. The
buffer of recent steps of D4 (going back inside it by the inverse batches) is not in this lot. The pair
(epoch, step) of D5 has no contract in Crafter yet: the numbering Daniel decided is applied by Ravioli alone, by
the provisional mechanism of RS5b.

- **RS1. Names and forms.** `instance.restore(step)` and `instance.reset(data)`, as 1.9; `rollback` is not a name
  of 2.0 (D12). Both return nothing.
  `step` is `{ data, controlStates, previousControlStates?, outcome? }`: what a step reaction was given (S11), with
  `data` copied (`getSnapshot(data)`, or `instance.container.getHydration().state`, which carries the ids). It is
  the 1.9 `{ data, delta }` under the names S11 gave to what a reaction receives (question 6). The step number of
  the given state is read in `outcome.step` (RS5): `step` has no other member for it. `data`, for both,
  is an entry of the model (`API.md`, "Assigning an entry: reconciliation"): an Input, a user snapshot, or a wire
  form. Nothing given is kept: changing `step` or `data` afterwards changes nothing.
- **RS2. A jump is not a proposal** (as 1.9: "the given data is taken as it is"). No action function, no
  `isAllowed`, no acceptor and no condition runs; the control states given to `restore` are checked against no
  predicate and no exclusion; there is no outcome (RS8).
- **RS3. Only when nothing runs.** A jump is synchronous and is never queued. Called while the instance is busy —
  while a step is built (S4), while a chain runs (its reactions, an awaited one, a held step), while the queue is
  emptied, while observers wake, whoever woke them (S8), or inside another jump — it throws a `CrafterError` of
  code `INSTANCE_BUSY` and changes nothing (1.9 refused it the same, and said so with a console warning: question
  8). From the function of a computed it throws `TRANSACTION_IN_COMPUTED`. So no jump happens while a step is
  held, none inside a jump, and a reaction never jumps (1.9: `rollback.spec.ts` 299, 347). (In a wake phase that
  no step of Ravioli started, and inside a transaction that Ravioli did not open, telling it is the read of
  `[C67]`: `container.activity`, as S5c says.)
- **RS4. The landing is one root transaction of the model's container**, in which:
  - the model is reconciled with `data` (D4; choice 55, on the root): the root is the same object; an instance that
    the state still names is kept, with its id, its readers and its referrers, by id when `data` carries ids, by
    position otherwise (V16 says the same of the representation); what the state no longer names is removed, dead
    at the commit; a write is made only where a value differs;
  - the control states are, for `restore`, those given (copied, frozen), not computed: one that depends on the
    past could not be (1.9). For `reset` they are computed as at creation, on the reconciled model and with no
    past (no previous control state, no accepted mutation), and the exclusions are checked as at creation;
  - `lastProposal` is `undefined` (RS8); the step number and the epoch are those of RS5.
  The observers of the model and of the step state wake once, in one phase, on the whole jump (1.9: "notified once
  for the whole rollback").
- **RS5. A jump lands on the number of the given state, in a new epoch** (Daniel, 2026-12-20, functional question
  12, his reading confirmed on 2026-12-21: branches are placed by a pair (epoch, step), as in Raft; "(0, 100), then
  a return to the state of step 90, then (1, 91)"). After a `restore` to the state of step k, `stepId` is k, and the
  next step that is accepted is k + 1: at step 100, back to the state of step 90, the instance is at step 90 and
  its next step is 91, as in 1.9, and as after the undo of a held step (U7). The jump takes no number of its own:
  there is no step 101.
  - **k is `step.outcome.step`**, the number the record of the given step carries (`ProposalOutcome`: "the step
    number once the proposal was examined"): a `step` that a reaction recorded lands on its own number. Nothing
    compares k with the number the instance has (RS2), and it may be above it (1.9: `rollback.spec.ts` 390). A
    `step` given without `outcome` is what a reaction is given at creation (S11): its number is 0 (question 7; 1.9
    refused such a step and sent to `reset`). An `outcome` whose `step` is not a non-negative safe integer is
    refused (RS7).
  - **`reset` lands on 0**, the number of the creation (1.9: `rollback.spec.ts` 126; 2.0 has no `initialStepId`:
    every instance is created at step 0) (question 7).
  - **Every jump that lands opens a new epoch.** `instance.epoch` is 0 at creation and one more after each
    `restore` or `reset` that landed, whatever the model, the number and the control states were before it (as the
    counter of RS14). Nothing else moves it: not a step, not a proposal refused or without net change, not a jump
    that throws (RS3, RS7), and not the undo of a held step, which gives the number back inside the same epoch
    (U7: nothing of that step had left the instance). The epoch never comes back, and the pair
    (`epoch`, `stepId`) is the clock that never goes back: pairs compare by epoch, then by step.
  - **`stepId` is the step number alone**: a number, as in 1.9 and as everywhere it is copied (`outcome.step`,
    `meta.stepId`, `meta.proposalStepId`). The same number may come twice in the life of an instance, in two
    epochs. `instance.epoch` is a read-only number, a member of the instance beside `stepId` (V5) and observed as
    it is, with `instance.container`: a reader of `epoch` wakes at each jump that landed and at no step; a reader
    of `stepId` wakes when the number differs, in the one wake phase of the landing (RS4) (question 7).
- **RS5b. Until Crafter has the pair (provisional).** Crafter's container has one batch number, which grows by one
  at each batch and which `applyBatch` checks (`BATCH_GAP`, `API.md` section 3); no contract of Crafter has an
  epoch yet (the lot is queued: `API.md` RC30). Until that lot Ravioli applies RS5 alone, and Crafter's numbering
  is left as it is:
  - **Ravioli holds the pair itself.** The step number and the epoch are values of the instance, as the control
    states and `lastProposal` are (V5), written in the transaction of the landing. They are in no batch, no
    snapshot and no hydration.
  - **The batch number goes on.** The batch of a jump is an ordinary batch, which takes the next batch number of
    `instance.container` (`batchId + 1`), and so do the batches of the steps that follow. At step 100, after a
    return to the state of step 90: the batch of the jump is batch 101 and the batch of step 91 is batch 102. So
    the step number and the batch number of the model's container are one number until the first jump (row 36),
    and two numbers after it: `batch.id`, `container.batchId` and `getHydration().batch` are not the step number
    any more, and the step number is read in `instance.stepId` only.
  - **A replica follows with no `BATCH_GAP`.** A subscriber receives the batch of the jump as any batch; a replica
    applies it, then the batches of the steps that follow, each being the next one. Nothing a subscriber or a
    replica receives carries the pair or says that a jump happened (RS6): until the lot, the pair is known on the
    instance that jumped and nowhere else.
  - **Ids stay unique.** The default keys of Crafter follow the batch number (`API.md`, section 3: "its next
    default step key is `batchId + 1`"), which does not come back: what step 91 of the new epoch creates never
    takes an id that the abandoned step 91 gave.
  - The representation container (V5) has its own batch numbering, which a jump does not touch.
  - **What the epoch lot of Crafter must deliver**, for this rule to go:
    1. the pair on the container (an epoch beside the batch number), pairs compared by epoch then by step, and
       `BATCH_GAP` judged on the pair;
    2. a landing for the owner: in the root transaction that reconciles the root (K5), the container is put on
       (epoch + 1, k), k being given, also when nothing of the model differs, and when k is the number it has or a
       number above;
    3. what a replica receives for a jump, so that it lands on the same pair and the same state, and accepts the
       first step of the new epoch, (epoch + 1, k + 1), with no gap; it learns the new pair even when the jump
       changed nothing in the model;
    4. the pair in the hydration, and a container made from it that goes on from that pair;
    5. ids and default keys that stay unique across epochs: (0, 91), abandoned, and (1, 91) never give the same
       id;
    6. the undo of a held step as it is: the number given back, in the same epoch (HS13, HS16).

    Then `stepId` and `epoch` read the pair of the container, the batch number is the step number again, and RS5b
    goes; RS5 stays. Ravioli then says, with that lot: whether a record (`lastProposal`, the journal) carries the
    epoch, and what an instance fed by the batches of another shows (question 11 of lot R3).
- **RS6. What leaves.** The subscribers of `instance.container` receive one ordinary batch, the differences
  between the two states by the emission rule (`API.md` section 6), which takes the next batch number of the
  container (RS5b: it is not the step number); none when nothing differs. A replica applies it as any batch and
  keeps the instances that the state still names. Nothing in the batch says that it was a jump. `getHydration()`
  then gives the given state under that batch number.
- **RS7. A landing that fails changes nothing.** `data` that the schema refuses (`INVALID_VALUE`, `SCHEMA_ERROR`),
  a commit check (`DANGLING_REFERENCE`, `REQUIRED_SLOT_VACATED`), an `outcome` whose `step` is not a non-negative
  safe integer (a `CrafterError` of code `INVALID_VALUE`, RS5), and for a `reset` a predicate that throws
  (`CONTROL_STATE_FAILED`) or a broken exclusion (`EXCLUSION_VIOLATED`): the call throws that error; the model, the
  step number, the epoch, the control states, `lastProposal` and the representation are as before; no batch leaves,
  nothing is replayed (1.9: "should not have its arrival replayed"), and the instance is not busy. (1.9 could leave
  the model half written there; the transaction of Crafter can not.)
- **RS8. No record.** A jump is told by no outcome: after it `lastProposal` is `undefined`, until the next record
  (1.9 `lastAttempt`: "it belongs to the abandoned timeline"), and the journal receives no line for it. `seq` is
  not reset: the next record takes the next number (S18), and its `step` is counted from the number of the landing
  (k + 1 when it is a step, k when it is not). So in the journal `seq` goes on while `step` comes back, with no
  line between the two; a record carries no epoch (RS5b) (question 9).
- **RS9. Locked while it lands.** While the transaction of the landing runs the instance is locked as while a step
  is built (S4, S5): an action called there (by a control state predicate of a `reset`, by the factory or the
  `hydrate` of a `custom` object) is discarded with `STEP_LOCKED`. Its record is journaled at the commit of the
  landing (S19; with no journal, `console.warn`) and is not `lastProposal`. The lock is lifted when the function of
  the transaction returns: the commit and the observers come after it.
- **RS10. The arrival is replayed** (as 1.9). After the landing the reactions run as after a step (S10 to S13, U1,
  U2). After a `restore`: every reaction whose `when` says yes, `runOnInit: false` or not, given
  `{ data, controlStates, previousControlStates, outcome, actions, representation }` where `controlStates` are
  those given, and `previousControlStates` and `outcome` those of `step` (an empty list and `undefined` when
  absent). After a `reset`: the reactions that run at creation, given what the creation gives (S11). A `once`
  reaction that is spent is not given back by a jump (only an undo gives a run back: U7). What the reactions
  propose is one next step, ahead of everything (S10); an awaited reaction is waited for with the instance busy,
  and the call returns at the first wait, as `create` does (U3). A call made by an observer that the landing wakes
  waits its turn: it is presented after the chain of the arrival (1.9: "the arrival, what a reaction proposes on
  it, then what the view sent"). The cascade limit (S13) counts from the arrival.
- **RS11. The representation after a jump.** With a transformation: it runs when the chain of the arrival is over
  (V6), after every jump that landed, also when only the control states differ; the transformation is chosen with
  the control states of the arrival (V19); the representation is the same object and an item that both states
  give with the same `$id` is the same object. Until then it shows the state of before the jump. With no
  declaration the representation is the model, reconciled by the landing itself. A static representation is not
  called again.
- **RS12. A jump is not undone** (as 1.9: "a restore or a reset is not a step: it is not taken back when the save
  which follows it fails"). Its transaction is never held (U4): its batch leaves at its commit, before the
  reactions that replay the arrival. An awaited reaction that fails while it replays the arrival has no step to
  undo, as at creation (U6): the given state stands, with its number and its epoch (RS5), the reactions declared
  after it run, and what waited has its turn (it is not discarded: there is no `PRECEDING_STEP_UNDONE`) (question
  10). The step that the reactions propose on the arrival is step k + 1 of the new epoch; when it is held and
  undone (U7) the instance is back at step k, in that same epoch.
- **RS13. The errors after the landing** (an observer, a reaction, a step the reactions propose, the
  transformation) have no promise to go to: they are told as at creation (S16), to `onError` when given, otherwise
  to `console.error`, and the jump stands. `restore` and `reset` throw only when the landing did not happen (RS3,
  RS7). **(arbiter's choice)**
- **RS14. A jump makes a cancelable action stale** (row 35). The counter of U13 moves at every jump that landed,
  whether or not the model changed: an `isCancelable` action called before it is discarded `STALE_PROPOSAL` at its
  turn, `meta.proposalStepId` being the step number at its call. It is stale also when the jump lands on the very
  number the instance had at the call (called at step 90, ten steps, then a return to the state of step 90): the
  counter is compared, never the step number (U13; 1.9 said of such a proposal that the container "is at the step
  90 again, after a rollback, a reset or a step which was taken back"). An
  `isAsync` action that is not cancelable, called before the jump and resolved after it, is presented on the state
  the jump gave, `isAllowed` asked again (S2).
- **RS15. Nothing waits behind a jump.** By RS3, when a jump lands the queue is empty and no step is held: a jump
  discards no call and releases or undoes no step.
- **RS16. `reset(data)`** puts the instance on a creation state: RS2 to RS15, with the control states computed,
  the step number 0 in a new epoch (RS5) and the creation replayed. `data` is given by the caller: the instance
  keeps no copy of the input it was created with (as 1.9).

### What this lot asks of Crafter

Nothing below exists in `API.md` today. The requests go to the Crafter lane with this contract; a test that can not
pass without one of them is tagged `[C68]`.

- **K4. The representation container**: a container without schema whose root object takes a plain result by the
  reconciliation of choice 55, with `$id` accepted on its objects (`observable()` refuses a key that starts with
  `$`), objects whose keys come and go, a key that may be `null` whatever it held, and a kind that may change
  (V12). `REPRESENTATION-STUDY.md` measured candidate (e) on declared models only (its section 11).
- **K5. The root reconciled with an entry**, in one root transaction (`API.md`, "`restore` (D4, to come)"): what
  RS4 and RS6 use.
- **K3** (asked with lot R3): a container whose root transactions are opened by its owner only. It makes V5 ("nobody
  but Ravioli writes it") and S12b complete.
- **The pair (epoch, step)** of Daniel's decision of 2026-12-20 (lot queued, `API.md` RC30): what that lot must
  deliver for Ravioli is listed in RS5b. No test of this lot waits for it: RS5 and RS5b need nothing of Crafter
  that `API.md` does not have.

### Gate 5: the speed and memory gate of lot R5

Written on 2026-12-21, **before any measure of the product**. (The name comes from `porte5.mjs`, the exploration
gate of spec-validate run on Ravioli, which lots R2 to R4 could not run: G5.15.) The figures of
`REPRESENTATION-STUDY.md` are those of a throwaway prototype on declared models: they are known, and no threshold
below is taken from them, one excepted, which says so (G5.9).

**Protocol**: the one of `R4-GATE.md`. One machine for a whole session, every process under the machine's lock, one
at a time; 10 passes with the versions rotating, one process per version and per pass; median and [min – max] of the
passes; **LOSS = a median ratio above 1.05 with ranges that do not overlap**; every LOSS is run again alone over 14
passes before it counts; a figure is never compared with a figure of another day. Versions: the lot; its parent
commit; Ravioli 1.9.0 (`4853e31`) and 1.8.0 (tag `v1.8.0`) on the same cases, with the same model, the same
transformation, the same readers and the same given states. Sizes: 2 000 and 50 000 items.

**Cases.**

- **A, steps without a transformation**: the cases of the R4 gate (`bench/gate.js`: the seven step cases, the small
  models, the awaited cases), on an instance that declares none.
- **B, steps with a transformation**: the two shapes of the study, "a list mirrored with two aggregates" (its 6.2,
  51 readers) and "another shape: groups, filter, sort, aggregates" (its 6.4, 71 readers), every item with `$id`.
  Steps: `noop` (no net change), `refused` (a condition refuses), `note` (a field the representation does not
  show), `one` (one field of one item), `toggle` (an item enters or leaves a filtered list), `few` (10 items),
  `all`, `pushpop`, `reverse`, `chain3` (a step whose reactions propose two more), `awaited` (an awaited reaction
  that resolves), `undone` (an awaited reaction that rejects). Each also on the same instance without the
  transformation, and "by hand": the same function called by the bench and its result assigned to a second
  container of the same Crafter build.
- **C, jumps**: on the model of A at 2 000 and 50 000 nodes, and on the small models (22 and 200 nodes): `restore`
  to the same state, with one leaf that differs, with one item removed and one added, with every leaf that
  differs, with a list reversed; `reset` after 100 steps. Each with `data` that carries ids (a wire form) and
  without (a snapshot), with and without a batch subscriber, with and without the transformation of B.
- **D, `porte5.mjs`** on the specs of its earlier runs (kanban, m30).

**Criteria.** One criterion missed fails the gate.

| # | criterion | reason, independent of any result |
|---|---|---|
| G5.1 | A against the parent: no LOSS; bytes per step and per instance inside the A/A spread | not used, not paid (V3): an instance without a transformation runs the code it ran |
| G5.2 | A against 1.8.0: at most 1.2 times above 20 µs, at most +2 µs below | the Ravioli gate of `SPLIT-LOTS.md` 4.6, unchanged since lot R2 |
| G5.3 | B against 1.9.0 and against 1.8.0, same declaration: no LOSS on any case, at both sizes; the build at creation: no LOSS | 2.0 replaces 1.9 as it is declared: who migrates must not lose |
| G5.4 | `noop`, `refused` and a discarded call, with the transformation against without: +2 µs at most (1.05 above 20 µs) | V7: the function does not run, so there is nothing to pay |
| G5.5 | (B with − B without) against the same difference by hand: no LOSS, on every case | Daniel's decision is one function and Crafter's reconciliation: Ravioli adds a call and a transaction, and nothing proportional to the size |
| G5.6 | `chain3`: the function is counted once; (with − without) is no LOSS against that of `one` | V6: once per chain |
| G5.7 | counted reader runs: 0 for `note` and for `undone`; for the others, the count of the by-hand variant | V11, V7: only the readers of what differs |
| G5.8 | cost per item of `one` at 50 000: at most twice the cost per item at 2 000 (judgement) | the mechanism is one walk; beyond a memory effect, a larger ratio is a path that is no longer linear |
| G5.9 | `one`, other shape, 2 000 items, on GLaDOS: the whole step at most 5 ms | the premise of the decision of 2026-12-20 ("under 5 ms up to 3 000 to 4 000 items"): the product must hold it, or the decision goes back to Daniel. No absolute bound at 50 000: not its range |
| G5.10 | C against 1.9.0 and against 1.8.0, same given state: no LOSS on any case | as G5.3 |
| G5.11 | counted: `restore` to the same state, given with the number the instance has: no batch, the step number and the batch number as they were, no run of a reader of the model, of `stepId` or of the control states; one leaf: one patch; one removed and one added: two patches; the same at both sizes | RS5, RS6, D4: the batch is the differences |
| G5.12 | `restore` with every leaf that differs, and `reset`: no LOSS against `create` from the same data; `restore` to the same state: not above the former | a jump keeps the nodes a creation builds: it can not need more work |
| G5.13 | after a jump and a collection: the heap of the instance at most 1.05 times that of an instance created from the same data (judgement); an instance removed by a jump is collectable | RS1: nothing of the state before, and nothing of `data`, is kept; D4's buffer is not in this lot |
| G5.14 | B, memory: the heap after 10 000 steps against after 1 000: inside the A/A spread; bytes per represented item: at most those of 1.9, and at most 1.1 times a model node of the same leaves (judgement) | V10: a result is garbage once reconciled; a represented item is a Crafter node and nothing more |
| G5.15 | D: at most 1.2 times 1.8.0 on each spec, the same fingerprint and the same count of steps | `SPLIT-LOTS.md` 4.6; a faster run that finds something else is wrong |

- The three thresholds marked "judgement" (G5.8, G5.13, G5.14) have no measure behind them: if one is missed, the
  figure comes back to the arbiter before anything is changed.
- D needs the harness of spec-validate ported to the 2.0 names, in a copy outside the repository (`attempt` and
  `lastAttempt` become `await actions.x()` and `lastProposal`, `rollback` becomes `restore`, `representationRef`
  becomes `representation`). Where the port is not a renaming, the point comes back to the arbiter: it is a parity
  gap, not a bench detail.
- Reported without verdict: the absolute figures of B at 50 000, the cost of one woken reader, the cost of a step
  with a transformation against the same step without (the table of G5.5).

### Tests (lot R5)

Each is a sentence of behaviour, the rules it checks, and what it gives today (nothing of this lot is coded). Files
of `packages/ravioli-next/test/`.

- `representation.test.ts`:
  - T1. "with no declaration the representation is the model, and its container is the model's" (V3). Red.
  - T2. "setRepresentation and setStaticRepresentation return a new factory and leave the one they were called on;
    addTransformation and addStaticTransformation are not members of a factory" (V1, F1, F2). Red.
  - T3. "at creation the transformation runs once, before the reactions that run at creation, which receive the
    representation" (V8, V9). Red.
  - T4. "the transformation receives the model itself and a frozen list of the control states" (V2). Red.
  - T5. "when the call returns the representation shows the step; a reader of the field that changed ran once, a
    reader of a field that did not change did not run" (V6, V11). Red.
  - T6. "the representation is the same object after a step" (V5). Red.
  - T7. "a proposal rejected, a proposal without net change and a discarded call: the transformation is not called
    and no reader of the representation runs" (V7). Red.
  - T8. "a step whose reaction proposes another step: the transformation runs once, its readers run once and see
    both steps" (V6). Red.
  - T9. "while an awaited reaction is waited for, the model and stepId show the step and the representation shows
    the state before; when it resolves the representation shows the step, after the batch has left" (V6, V7). Red.
  - T10. "a step that is undone: the transformation is not called, no reader of the representation ran, the
    representation is as before" (V7; 1.9 `stepUndo.spec.ts` 629). Red.
  - T11. "a step stands and the step its reactions proposed is undone: the transformation runs once and shows the
    first" (V7). Red.
  - T12. "a step that stands by STEP_NOT_UNDONE is shown" (V7, U12). Red.
  - T13. "a call that waited during a save is presented once the representation shows the step before it; the
    transformation runs after each of the two chains" (V6). Red.
  - T14. "a static representation is called once, with the model and the actions; what it returns is the
    representation itself, a function in it included; it is not called after a step" (V4). Red.
  - T15. "a factory with a static representation never calls its transformations" (V4). Red.
  - T16. "the representation a reaction receives shows the state before the chain" (V9). Red.
  - T17. "nothing of the representation is in the batches, the snapshot or the hydration of the model; a write to
    the representation throws WRITE_OUTSIDE_STEP" (V5). Red.
  - T18. "an observer of the representation container is not woken by a refused proposal nor by the control
    states; an observer of the model's container is not woken by the representation" (V5). Red.
  - T19. "a replica made from the hydration of the representation container and fed by its batches has the
    snapshot of the representation after each chain" (V5). Red.
  - T20. "the object the transformation returned is not kept: changing it afterwards changes nothing" (V10). Red.
  - T21. "a key appears, disappears and comes back; a key is null then an object then null; a reader of an absent
    key wakes when it appears; a key that changes kind is replaced" (V12). Red, `[C68]`.
- `representation-ids.test.ts`:
  - T22. "items with $id, the first one removed: the others are the same objects; a reader that holds one is not
    woken, a reader of the length is" (V15). Red, `[C68]`.
  - T23. "items with $id in another order: the same objects in the new order; a reader of a field of an item is
    not woken, a reader of position 0 is" (V15). Red, `[C68]`.
  - T24. "an item whose $id is gone is dead; a new $id is a new object; idOf and getById answer by $id, and
    item.$id is undefined" (V14, V15). Red, `[C68]`.
  - T25. "objects without $id are followed by position: the first one removed, the object at position 0 is the
    same object with the content of the next" (V16). Red.
  - T26. "scalars are followed by value: [1, 2, 3] then [0, 1, 2, 3] is one add in the batch of the representation
    container" (V16). Red.
  - T27. "the same $id twice in one result, in one list or in two, is an invalid result" (V17, V21). Red, `[C68]`.
  - T28. "an item that carries its $id from one list to another is the same object" (V17). Red, `[C68]`.
- `representation-bound.test.ts`:
  - T29. "a transformation bound to a control state runs when it holds, the default when none holds; only the
    chosen one is called" (V18, V19). Red.
  - T30. "when two hold the one declared last runs; declaring again for a control state replaces the earlier one"
    (V18, V19). Red.
  - T31. "when another transformation takes over the representation is the same object; a key of the result before
    reads undefined and its reader woke" (V20, V12). Red, `[C68]`.
  - T32. "a bound transformation without a default, and one bound to a name that is not a control state, make
    create throw INVALID_DECLARATION" (V18, V19). Red.
  - T33. "at creation the choice is made with the initial control states" (V19, V8). Red.
- `representation-errors.test.ts`:
  - T34. "a transformation that throws after a step: the step stands (model, stepId, lastProposal stepped, its
    journal line, its batch), the representation is whole as before, the error goes to onError and the promise
    resolves; with no onError the promise rejects with the very value" (V21). Red.
  - T35. "at the next step the transformation runs again and the representation shows the model as it is" (V21).
    Red.
  - T36. "a result that holds a function, and a result that holds a list of the model, fail as a throw does, with
    a CrafterError, and nothing of them is shown" (V10, V21). Red.
  - T37. "a transformation that throws on the initial state makes create throw that error" (V22). Red.
  - T38. "a transformation that fails at the end of the chain of the creation: create has returned, the error goes
    to onError, else to console.error" (V22). Red.
  - T39. "a reader of the representation that throws is told once, the other readers run, the representation is
    written" (V23). Red.
  - T40. "an action called by a reader of the representation, and one called from the function of a
    transformation, are presented after the chain, behind the calls that already wait; a direct write from the
    function throws WRITE_OUTSIDE_STEP and fails the transformation" (V23, V2). Red.
- `restore.test.ts`:
  - T41. "restore puts the model on the given state: the root is the same object; with ids, an instance the state
    still names is the same object and a reader of a leaf that did not change is not woken; an instance it no
    longer names is dead" (RS4). Red, `[C68]`.
  - T42. "the control states are those given, a control state that depends on the past included" (RS4; 1.9
    `rollback.spec.ts` 63). Red.
  - T43. "after a restore the step number is the one the given step carries (outcome.step), not one more than
    before; the next step takes that number plus one; a restore to the state and the number the instance has
    leaves the number; the batch number of the container goes on by one per batch" (RS5, RS5b; 1.9
    `rollback.spec.ts` 96). Red.
  - T44. "an observer of the model, stepId, the control states and lastProposal runs once for the whole restore"
    (RS4). Red.
  - T45. "a subscriber receives one batch, which takes the next batch number of the container and holds the
    differences only; a replica that applies it has the given state; no batch when nothing differs" (RS6, RS5b).
    Red, `[C68]`.
  - T46. "after a restore lastProposal is undefined and the journal has no line for it; the next record takes the
    next seq" (RS8). Red.
  - T47. "the arrival is replayed: a reaction with runOnInit false runs, with the control states, the previous
    control states and the outcome of the given step; a once reaction that is spent does not" (RS10). Red.
  - T48. "what a reaction proposes on the arrival is the next step, before what an observer sent when it saw the
    landing" (RS10; 1.9 `intentQueue.spec.ts` 1960). Red.
  - T49. "an awaited reaction replays the arrival: restore returns at the first wait and a call waits; it fails:
    the given state stands, the reaction declared after it runs, the call that waited is presented, the error goes
    to onError, else to console.error" (RS10, RS12, RS13). Red.
  - T50. "with a transformation, the representation shows the given state when the chain of the arrival is over,
    is the same object, keeps an item of the same $id, and the transformation also runs when only the control
    states differ" (RS11). Red, `[C68]`.
  - T51. "a restore called by a reaction, by a mutator, by an observer that a step woke, during a save and from a
    call that waited throws INSTANCE_BUSY and changes nothing; from a computed it throws TRANSACTION_IN_COMPUTED"
    (RS3). Red.
  - T52. "a state the schema refuses: restore throws, the model, the step number, the control states and
    lastProposal are as before, nothing is replayed, and the next action is presented" (RS7). Red.
  - T53. "a cancelable action called before a restore and resolved after it is discarded STALE_PROPOSAL, also when
    the restore changed nothing and lands on the number of the call; one that is not cancelable is presented on
    the given state" (RS14; it replaces the `it.todo` of `undo-step.test.ts`, row 35). Red.
  - T54. "rollback and representationRef are not members of an instance" (RS1, V1; D12). Green.
  - T55. "the step and the data given are not kept: changing them afterwards changes nothing" (RS1). Red.
  - T63. "the epoch is 0 at creation and one more after each restore and each reset that landed, a restore to
    the same state and the same number included; a step, a refused proposal, a restore that throws and the undo of
    a held step leave it, and that undo gives back the number of the landing; a reader of the epoch runs once per
    jump and at no step" (RS5, RS12). Red.
  - T64. "a replica fed by the batches follows a restore and the steps after it with no BATCH_GAP: at step 3,
    back to the state of step 1, the batch of the jump is batch 4 and the batch of step 2 is batch 5, while stepId
    reads 1 then 2" (RS5b, RS6). Red.
  - T65. "a step given without outcome lands on step 0; an outcome whose step is above the number the instance has
    is taken as it is; one whose step is not a non-negative integer makes restore throw INVALID_VALUE and changes
    nothing; the next record after a restore carries the number of the landing plus one, and the next seq" (RS5,
    RS7, RS8). Red.
- `reset.test.ts`:
  - T56. "reset puts the model on the given data, computes the control states as at creation, with no past, and
    the step number is 0, in a new epoch; the next step is step 1" (RS4, RS5, RS16; 1.9 `rollback.spec.ts` 126,
    145). Red.
  - T57. "the creation is replayed: the reactions that run at creation run, with no outcome; one with runOnInit
    false does not" (RS10). Red.
  - T58. "a predicate that throws, and data that breaks an exclusion: reset throws, the model included is as
    before, nothing is replayed" (RS7). Red.
  - T59. "an action called by a control state predicate during a reset is discarded STEP_LOCKED, journaled, and is
    not lastProposal; a reset called by an observer that a restore woke throws INSTANCE_BUSY" (RS9, RS3). Red.
  - T60. "a static representation is not called again by a reset; with no declaration the representation is the
    model after it" (RS11). Red.
- `types/representation.ts`:
  - T61. "the type of the representation follows what the transformation returns (a field has its type, an array
    is a List); a name no result has does not compile; a transformation bound to an undeclared control state does
    not compile; addTransformation does not compile; what a reaction receives has `representation`" (V1, V9, V13,
    V18). Red.
- `types/restore.ts`:
  - T62. "restore takes { data, controlStates, previousControlStates?, outcome? }, reset takes an input of the
    model, both return void; epoch is a number that can not be assigned; rollback does not compile" (RS1, RS5).
    Red.

That is 65 tests: 64 red and 1 green today, 10 of them tagged `[C68]` (they need `$id` or open keys in the
representation container, K4, or the root reconciled by id, K5). Existing tests that change with V1: the two
rows `addTransformation` and `addStaticTransformation` of `builder.test.ts` (test 37) and the member list of
`declaration.test.ts` take the names `setRepresentation` and `setStaticRepresentation`.

### Questions for Daniel (lot R5)

Batch 1, the representation:

1. **Where a view observes.** A representation made by a transformation lives in a container of its own
   (`instance.representationContainer`), and a view observes it there; `stepId`, `controlStates` and
   `lastProposal` stay observed on the model's container, so one observer does not follow both (V5). Recommended:
   yes for 2.0, because following both from one observer costs one more write per proposal on every instance that
   has a transformation, and the transformation already receives the control states.
2. **A `$id` is unique in the whole representation**: the same `$id` at two places of one result is an error, and
   what is shown in two lists takes two ids (V17). Recommended: yes, because it is the rule of `$id` everywhere in
   Crafter, it costs nothing per step, and an item that moves from one list to another keeps its readers. (The
   other way: unique per list, Ravioli rewriting every id with its place at every step.)
3. **A transformation returns copies, never a part of the model itself**: `({ data }) => ({ todos: data.todos })`
   is an error (V10). Recommended: yes, because the representation would otherwise show a step before it is saved,
   which is what Daniel's decision forbids; 1.9 allowed it and wrote into the model through it.
4. **A transformation bound to a control state** is written `setRepresentation('IS_DEAD', fn)`; when several
   hold, the one declared last runs; when none holds, the default one, which must be declared (V18, V19).
   Recommended: yes, because it is the 2020 rule under the 1.9 name, and a piece that extends another then
   overrides it.
5. **A transformation that fails** (it throws, or returns what the representation can not hold) leaves the
   representation as it was and the step stands; the error is told as the error of a reaction; at creation,
   `create` throws (V21, V22). Recommended: yes, as 1.9, with the 2.0 way of telling an error.

Batch 2, `restore` and `reset`:

6. **What `restore` is given**: `{ data, controlStates, previousControlStates?, outcome? }`, that is what a step
   reaction received, with `data` copied; `reset(data)` as 1.9 (RS1). Recommended: yes, because it is the 1.9
   `{ data, delta }` under the names a reaction already reads in 2.0.
7. **The step number after a jump is decided** (Daniel, 2026-12-20, confirmed on 2026-12-21): after a return to
   the state of step 90 the instance is at step 90, in a new epoch, and its next step is 91 (RS5). It is not a
   question any more. Three points that the decision does not say stay open; the recommendation applies to each
   until the answer:
   - a. **`reset` puts the instance at step 0**, in a new epoch; its next step is step 1. Recommended: yes, because
     it is the number of the creation, as in 1.9, and a `reset` is a return to a creation state.
   - b. **A state given to `restore` without its `outcome` lands on step 0.** The number of a state is read in the
     record a reaction received with it (`outcome.step`); the state of the creation has no record. Recommended:
     yes, because every state that a reaction recorded then comes back on its own number, the creation included.
     (The other ways: refuse such a state, as 1.9 did; or keep the number the instance has.)
   - c. **The epoch is read at `instance.epoch`, and `stepId` stays the step number alone**: after the return,
     `stepId` reads 90 and `epoch` reads 1; the records and the batches carry no epoch in 2.0 (RS5, RS5b).
     Recommended: yes, because the pair is what tells step 90 of the first line from step 90 after a return,
     `stepId` keeps the meaning it has in 1.9, and the rest waits for the contract of the epochs in Crafter. (The
     other ways: `stepId` is the pair; or no epoch is shown until Crafter's lot.)
8. **A jump asked while the instance is busy throws `INSTANCE_BUSY`** (RS3); 1.9 wrote a warning on the console
   and did nothing. Recommended: yes, because a jump that silently did not happen leaves the caller on a state it
   believes restored.
9. **After a jump `lastProposal` is empty and the journal has no line for it**; the subscribers receive its batch
   (RS8). Recommended: yes, as `lastAttempt` in 1.9, because nothing was proposed, accepted or refused. (The other
   way: a record of a sixth status.)
10. **A jump is not undone when the save that follows it fails, and its batch leaves before that save** (RS12).
    Recommended: yes for 2.0, as 1.9 ("a restore is not a step"), because undoing a jump means holding a whole
    model; it stays the roadmap item "a restore which is taken back".

Applied without a question: the names `setRepresentation` and `setStaticRepresentation` in place of
`addTransformation` and `addStaticTransformation` (D12; the builder section and the R2 code still had the names of
before 1.8).

Not in this lot, and not settled by it:

- **The pair (epoch, step) in Crafter**: in the batches, in `BATCH_GAP`, in the hydration and in the ids. The lot
  is queued; RS5b says what Ravioli does meanwhile and what that lot must deliver. Until it, a batch number is not
  a step number after a jump, and a replica does not learn the pair.
- **The buffer of recent steps of D4** (256 steps, going back by the inverse batches) and a jump to a step by its
  number: 1.9 has none, and Crafter has no contract for it.
- **A write made outside a step** (a batch applied to an instance, a transaction opened on `instance.container`):
  what it does to the representation is not specified, with what it does to the step number, the control states
  and `lastProposal` (left open by lot R3), and with the follower of question 11 of lot R3, which stays unnamed.
  (Lot 2.0.0-alpha.2, A2-F: neither can be done on an instance any more.)

## 2.0.0-alpha.2: the read facade, the format, identified proposals, deterministic acceptors

Status: **a contract, no code yet**, by the design arbiter (Fable), 2026-12-22, on Daniel's four points for the
alpha.2 (`ROADMAP.md`, "2.0.0-alpha.2"). The tests come first, by a distinct author; then the code, with its
blocking review. No question is put to Daniel (his standing rule): each point is closed here with its reason in
one line, and the ones a developer sees are listed in "Choices made, open to challenge" at the end. Crafter's side
is `API.md`, choice 73 (rules A2-B1 to A2-B10, guards A2-G1 to A2-G3).

**Scope: four points and nothing else.** (1) `instance.container` is a read facade; (2) the step and its epoch in
batches and in the hydration; (3) proposals are plain data with an id; (4) the documented rule of deterministic
acceptors. **Not in this lot**: history, going back in time, `rewindTo`, a fork, prediction and provisional steps,
the stamp in the state, the link layer, a sequence number of transport, a hash, and any public "version" counter.
They are the separate track of the branch `feature/crafter-epoques` (`ROADMAP.md`). From that track this lot
takes the facade of its TL10b (without the detached part), the id of its TL4 (without `on` and without the key of
the root transaction) and the rule of its TL5 (without the replay); where this text differs from that draft, the
draft is re-read on this text.

### The read facade (A2-F)

```ts
interface ReadContainer<M extends AnyType> {            // exported by Ravioli; what `instance.container` is
  readonly root: Instance<M>                            // the model: `instance.model`
  readonly batchId: number
  readonly epoch: number                                // API.md, A2-B1
  readonly lastBatch: ReadonlyBatch | undefined
  readonly activity: 'rest' | 'computed' | 'waking' | 'transaction'
  getSnapshot(): SnapshotOf<M>
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  autorun(fn: () => void): () => void
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>
  untracked<R>(fn: () => R): R
  tracker(onInvalidate: () => void): { track<R>(fn: () => R): R; dispose(): void }
  hasNetChange(): boolean
  stepChanges(): StepChanges | undefined               // the open step so far
  createAtom(name: string): Atom
  create<T extends AnyType>(type: T, input: InputOf<T>): Instance<T>
}
interface RavioliInstance<M, ...> { readonly container: ReadContainer<M> }
// representationContainer: ReadContainer<M> without a transformation (V3, V4);
//                          ReadContainer<M> | FreeContainer<any> with one (V5)
```

A received batch (`lastBatch`, the listener of `subscribe`, the listeners of a mirror fed with it,
`history.at(step).batch`) is read-only by the types alone
(K1-OPEN-HISTORY.md, g). Writing into a received batch past the types (a cast, plain JavaScript) corrupts the history,
with no error. A write inside a patch value is not refused by the types, and corrupts the history the same way.

- **A2-F1. `instance.container` is a read facade; Ravioli keeps the Crafter container for itself.** The facade is
  one frozen object, the same for the life of the instance. Without a transformation
  `instance.representationContainer` is that same object (V3, V4); with one it is the `FreeContainer` of V5, as
  today. Ravioli's own code (the step, the hold, the landing, the step state) uses the container it kept, by the
  calls it makes today. *Why: D2, "Ravioli is the only writer", was a rule a developer could break in one line;
  it is now what the surface says. Approved by Daniel as a breaking change.*
- **A2-F2. What the facade gives: the reads and the observers of the Crafter container, unchanged.** `root`,
  `batchId`, `epoch`, `lastBatch`, `activity`, `getSnapshot`, `getHydration` (which throws `STEP_HELD` while a
  step is held, HS6), `subscribe`, `autorun`, `computed`, `untracked`, `tracker`: each answers what the same
  member of the Crafter container answers, at the same moment. `stepChanges` is one of them, a read of the open
  step defined in `docs/design/R7-STEP-CHANGES.md` §1. *Why `subscribe` stays: receiving the batches is
  a read; a mirror, a store and a log need it (A2-F7).*
- **A2-F3. Three members stay that are not reads of the model, and write nothing by themselves.** `create(type,
  input)` builds a node for the step that is open: placing it is the acceptor's write, and outside a step it
  throws Crafter's `WRITE_OUTSIDE_STEP`, as today. `hasNetChange()` is a read (`false` outside a transaction).
  `createAtom(name)` makes a source outside the tree and the batches (AT1); its `reportChanged()` is a write only
  inside a transaction, so only inside an acceptor. *Why: a mutator needs `create`, and none of the three opens a
  transaction.*
- **A2-F4. The members that write are not in the type, and throw at run time.** `transaction`, `hold`,
  `applyBatch` and `reconcile` are functions of the facade that throw; `held` is a getter that throws. Each
  throws a `CrafterError` of the new Ravioli code **`CONTAINER_READ_ONLY`**, at the head of the call, whatever is
  running (at rest, in a mutator, in an observer that wakes, in a computed, in a reaction): nothing is opened,
  nothing is queued, nothing is doomed, nothing changes. Thrown inside an acceptor it is that acceptor's error
  (N21). The message names the member and its replacement (the table below). They are not enumerable own
  members: printing or comparing the facade calls none. *Why a new code and not `WRITE_OUTSIDE_STEP`: one code,
  one meaning ("General form"). `WRITE_OUTSIDE_STEP` stays Crafter's "a write with no transaction open", which
  still happens on an instance (a field assigned outside an acceptor); the new code says "this door is closed"
  and where the other door is. Why `held` throws: `undefined` would answer "no step is held", which may be
  false, and a `HeldStep` is a handle that writes (`release`, `undo`).*
- **A2-F5. The guarantee is on the documented surface.** No documented member of the instance or of the facade
  writes the model or gives something that does. The fields of the engine that TypeScript marks private (the
  Crafter container among them, as the owner of the representation container already is) are not part of the
  contract: JavaScript reaches them, and code that does is outside the contract. *Why no wall at run time: at the
  ES2019 target a `#private` field is a `WeakMap` read on every step, against the cost guard, and the other
  private fields of the engine would stay open anyway.*
- **A2-F6. What is left of "a write that Ravioli did not make".** With the facade, a transaction opened by a
  developer on the container and a batch applied to an instance no longer exist. Two writes remain, as in the
  alpha: (a) a write straight on a node outside a step, which Crafter refuses with `WRITE_OUTSIDE_STEP` before
  anything is written (S12b); (b) **the change signal of a `custom` object** called outside an acceptor, for
  which Crafter opens a root transaction by itself. (b) is not closed by this lot (refusing it needs a member of
  Crafter: S12b, request K3). **Normative for application code: an object of a `custom` field of the model is
  changed inside acceptors only.** The rules that speak of "a transaction that Ravioli did not open" or of "a
  write made outside a step" (S5c, S8, S12b, U12, RS3) stay as written, read on (b): they are now the defence
  of Ravioli's code, not a use a developer has. The last paragraph of S8 and question 11 of lot R3 (an instance
  fed by the batches of another) leave with `applyBatch`: an instance does not follow another (A2-F7).
  **(b) is closed by "The owner of the model"** (CO1, CO2; `API.md`, choice 74; a contract, not coded yet):
  the container of an instance opens no root transaction by itself, and the signal is refused with
  `WRITE_OUTSIDE_STEP`, the object given its state back. No write is left that Ravioli did not make.
- **A2-F7. A mirror is a Crafter container, never an instance.** Whoever wants a copy that follows an instance
  creates a Crafter container from the schema he gave to Ravioli and from the hydration of the instance, and
  feeds it the batches the facade gives:

  ```ts
  // createContainer is Crafter's
  const mirror = createContainer(schema, { hydration: instance.container.getHydration() })
  const stop = instance.container.subscribe(batch => mirror.applyBatch(batch))
  ```

  Taken in the same turn, at rest, the hydration and the subscription miss no batch (while a step is held
  `getHydration()` throws `STEP_HELD`; its batch comes at the release, U5). A `restore` and a `reset` send an
  ordinary batch (RS6): the mirror follows with no `BATCH_GAP` (RS5b). The mirror has no control state, no
  `lastProposal` and no step number of Ravioli: it is the model, and it can be read, observed and snapshot as
  any container. Across a wire the batch and the hydration are the JSON of `API.md` section 6. **Neither
  `factory.historySchema` nor `create(input, { hydration })` is added**: the schema of the model is the
  developer's own, and an instance is put on a received state by `restore`. *Why: a mirror needs nothing of
  Ravioli, so Ravioli adds nothing for it.*

**Migration (for the release notes of 2.0.0-alpha.2).** Jared is on Ravioli 1.x and is not concerned; the
package has no example and no README to change.

| 2.0.0-alpha.1 | 2.0.0-alpha.2 |
|---|---|
| `instance.container.transaction(fn)` to write the model | declare an acceptor and an action: `await instance.actions.x(payload)`; several writes that hold together: `all(...)` in the proposal |
| the same, from a step reaction | `actions.x(payload)` in the reaction: it is the next step (S10) |
| the same, in a test, to put the model in a state | `factory.create(input)` with that state, or `instance.restore({ data, controlStates })` |
| `instance.container.hold(fn)` | an `awaited` step reaction (U1 to U4): Ravioli holds the step itself |
| `instance.container.held`, `held.release()`, `held.undo()` | none: the held step is Ravioli's, released when its awaited reactions resolve and undone when one fails (U5 to U8); "is a step held": `getHydration()` throws `STEP_HELD` |
| `instance.container.reconcile(entry)` | `instance.restore({ data: entry, controlStates })`, or `instance.reset(entry)` |
| `instance.container.applyBatch(batch)`, an instance that follows another | a mirror (A2-F7): a Crafter container made from `getHydration()` and fed by `subscribe`; to put an instance on a received state: `restore` |
| `instance.container.create(type, input)` in a mutator | unchanged |
| `root`, `batchId`, `lastBatch`, `activity`, `getSnapshot`, `getHydration`, `subscribe`, `autorun`, `computed`, `untracked`, `tracker`, `hasNetChange`, `createAtom`, `stepChanges` | unchanged; `epoch` is new (A2-B), `stepChanges` is new (R7) |
| the type `Container<M>` for `instance.container` and `instance.representationContainer` | `ReadContainer<M>`, exported by Ravioli; a function that only reads takes it (a Crafter `Container<M>` is one too) |
| a payload that is not plain data (a `Date`, a `Map`, a class instance, a node of the model, a function) | plain data: a number for a date, `idOf(node)` or `getSnapshot(node)` for a node (A2-P5) |
| a `refuse(...)` value in a payload | pass the reason as data; the acceptor calls `refuse(reason)` itself (A2-P5) |

### The format: the step and its epoch (A2-B, Ravioli's side)

- **A2-B11. The container of an instance is in epoch 0, always, in this lot.** Ravioli creates it from an input
  and nothing of this lot changes the epoch of a container (`API.md`, A2-B2). So the batches a subscriber of
  `instance.container` receives and the hydration it gives are those of 2.0.0-alpha.1, to the character: no
  `epoch` key. A batch or a snapshot stored with the alpha.1 is read as it is.
- **A2-B12. RS5 and RS5b stand, provisional as they were.** `instance.epoch` is Ravioli's count of the jumps that
  landed, and `instance.stepId` its step number; `instance.container.epoch` and `batchId` are the pair of the
  batches. They are one pair until the first `restore` or `reset`, and two after it: `instance.epoch` is 1 where
  `container.epoch` stays 0, as `stepId` is 90 where `batchId` is 101. A record carries no epoch (RS8).
  **Making them one pair again is the fork of Crafter, and it is planned: lot 2 of the time-travel contract
  (`TIME-TRAVEL.md`, TL16, "The pair of the batches"; `API.md` choice 71, RV1 to RV3). Note of 2026-12-26.**
  From that lot a `restore`, a `reset` and a `fork()` open their epoch on the container, which lands on the
  step: the pair of the batches is (`instance.epoch`, `instance.stepId`) again. One case then parts the step
  from the batch number, on an instance whose history is on: a navigation step is a batch and takes a number,
  so `batchId` runs ahead of `stepId` until the next fork (`TIME-TRAVEL.md`, ENTORSE 1). And on such an
  instance `stepId` goes back while the instance looks at a step of the past: the sentence of RS5 "the clock
  that never goes back" holds between two steps that stand, not during a navigation. *Why left so until
  then: the only thing that can open an epoch on a container is a fork, and the fork is not in this lot.*

### Identified proposals (A2-P)

```ts
interface ProposalId { readonly origin: string; readonly n: number }
interface ExaminedOutcome<M> { proposalId: ProposalId; seq: number; step: number; /* ...as today */ }
interface UndoneOutcome<M>   { proposalId: ProposalId; seq: number; step: number; /* ...as today */ }
// DiscardedOutcome: no proposalId
```

- **A2-P1. Every proposal the model examines has an id: `{ origin, n }`**, a frozen plain object, carried by its
  record as `proposalId`: in `lastProposal`, in the line of the journal, in the `outcome` a reaction is given.
  Two ids are equal when both members are. *Why an object and not a text `origin#n`: nothing to parse and
  nothing to escape (an origin may hold any character). Why on the record: it is the one object Ravioli builds
  for a proposal; the model, the state and the batches carry nothing of it (A2-P4).*
- **A2-P2. `origin` is the option `origin` of `create`, the one Crafter's container already takes** (default
  `'o'`). One option, one meaning: who writes here. It is in the ids of the nodes (`API.md` section 6) and in
  the ids of the proposals. **Ids are unique in the life of one instance; between instances they are unique
  only if the origins differ, which is the caller's to give** (one origin to one writer, as for the ids of
  nodes; an instance created again after a restart starts at 1 again under its origin). *Why no default that
  would be unique by itself: it would need a clock or a draw, which the rule forbids.*
- **A2-P3. `n` counts the proposals of this instance that the model examined: 1, 2, 3, without gap.** It is taken
  when the proposal is presented (its turn, S6 to S8), in the order of examination, by a counter of the
  instance: no clock, no randomness. Every examined proposal takes one, whatever its status (`stepped`,
  `unchanged`, `rejected`), the one the reactions of a step compose included (S10). A proposal undone whole by
  a commit check or by a predicate that throws (N21b: no record) takes none: the next takes the number it
  would have had. The `undone` record of a held step (U8) carries the id of the record it replaces. A
  discarded call (S17) was never a proposal: its record has no `proposalId` and takes no `n`. `restore` and
  `reset` do not reset it (as `seq`, RS8).
- **A2-P4. What does not change.** `seq` numbers every record as before (S18), discarded calls included: it
  orders the journal, where `proposalId` names a proposal. `step`, `status`, the three lists, `meta.stepId` and
  `meta.proposalStepId` are as they were. **Nothing is added to the model, to the state, to a batch nor to the
  key of a root transaction**: the model and Crafter do not know what an action is, nor which proposal made a
  step. The stamp of a step in the state is history, the other track. *Why not now: nothing of the four points
  reads it.*
- **A2-P5. A proposal is plain data that goes through JSON unchanged.** A mutation is its `type` (a string, N2)
  and its `payload`, and nothing else of the object that carries them (A2-P9, which withdraws "the whole object,
  any other member included"). The payload of every mutation of a proposal is made of: `null`, a boolean, a
  finite number, a string, an array without hole of such values, an object whose prototype is `Object.prototype` or `null` and whose own
  enumerable string keys hold such values. A member whose value is `undefined` is read as absent (a mutation
  without payload). The same object met twice is two copies. Refused: `undefined` in an array, a hole, a
  function, a symbol, a `bigint`, `NaN` and the infinities, a `Date`, a `Map`, a `Set`, an instance of a class,
  a node of the model, a cycle. **Not looked at, as JSON does not write them**: symbol keys, own keys that are
  not enumerable, and the own keys of an array besides its indices (the `index` and `input` of a
  `String.prototype.match` result; A2-P8). An acceptor reads none of them: normative for application code and
  not checked, as A2-D4. This completes N2 ("plain data, read by its shape"). *Why JSON and not the structured
  clone: the journal and a wire carry JSON, and a `Date` or a `Map` that a clone keeps would be lost there.*
- **A2-P6. Enforced when the mutation is examined: refused with `NOT_SERIALISABLE`.** A mutation that A2-P5
  refuses is rejected with the reason `{ code: 'NOT_SERIALISABLE', message, meta: { at, found } }`: `at` is the
  list of keys from the mutation to the value (`['payload', 'when']`), `found` says what it is (`'Date'`,
  `'function'`, `'undefined'`, `'hole'`, `'cycle'`, the name of the class...). Its acceptor is not called. As for
  `MALFORMED_ITEM` (N5): alone in a plain list, the other items go on; in a group, the group is refused whole
  (N25): a group is refused before any member runs, and the first member that is not plain data is the cause,
  even when an earlier member would have failed otherwise (review of 2026-12-22). The object that carries the
  mutation is not examined (A2-P9: the rule "the mutation itself must be a plain object, or it is refused with
  `at: []` and `found` its class name" is withdrawn; `at` always starts with `'payload'`). In the payload, an
  array must be a plain `Array` (its prototype `Array.prototype`: an instance of a
  subclass is refused, `found` its class name) and is walked by its indices, 0 to `length - 1`; its other own
  keys are not looked at (A2-P5; the rule "no own key besides its indices", added by the review, is withdrawn
  by A2-P8). The order for one item: `MALFORMED_ITEM`, then `NOT_SERIALISABLE`, then `UNKNOWN_ACCEPTOR`. What is
  neither a mutation nor a group stays `MALFORMED_ITEM` and is not walked. The check writes and freezes nothing:
  the mutations of the record are those given (N23). *Why a refusal and not a throw: it is how Ravioli tells
  every fault of a proposal (N5, `UNKNOWN_ACCEPTOR`), with the partial acceptance of D3. Why always on: a
  payload that cannot be written is found at its first proposal, not on the day a journal is stored (A2-P8).*
- **A2-P7. What "serialisable" promises (amended by A2-P9: the promise is on `type` and `payload`).** The
  proposal part of a record (`proposalId`, and the `type` and the `payload` of each `mutation` of
  `accepted`, `rejected` under any code but `MALFORMED_ITEM` and `NOT_SERIALISABLE`, and `failed`) equals itself
  after `JSON.parse(JSON.stringify(...))`, read as JSON reads it: what A2-P5 does not look at (a symbol key, a
  key that is not enumerable, a named key of an array) is not written, and is not in the promise; `-0` is
  accepted and comes back as `0`, as JSON writes it (review of 2026-12-22). **A mutation written as its type
  says, a plain object with those two members, is then JSON as it stands**, and so is a list of them:
  `JSON.stringify` of the mutations of a record needs nothing more. Of another member of the object that
  carries a mutation nothing is promised: JSON would write it with the rest, and it may be lost, come back
  changed or make `JSON.stringify` throw (a `bigint`, a cycle); who stores mutations that carry more writes
  `type` and `payload`. The check keeps no state from one
  proposal to the next, also when a getter of the payload throws during the walk. The proposal
  can be built again from its record, each mutation as `{ type, payload }`: the path `[i]` is the item i of the
  list, `[i, j]` the mutation j of the group at i (N4). Examined again on the same state, the proposal built so
  gives the same step (A2-D1: an acceptor is given the payload and nothing else of the mutation). A record as a
  whole is not promised to be JSON: it may carry an error (`failed`, `undone`) or the `meta` an acceptor gave.
- **A2-P8. One check, always on, the same in every build; its cost is one pass over what the mutation holds
  (arbitration of 2026-12-22, on the measures of A2-G6).** The walk of A2-P6 runs at every examined mutation,
  with no option and no build mode. It visits each value once and does a bounded work per value. **It never
  lists the keys of an array** (no `Object.getOwnPropertyNames`, no `Object.keys`, no `for...in` on one): an
  array costs one read of its prototype, then one read per index. That is why the named keys of an array left
  the rule (A2-P5): the arbiter knows no test of them that is cheaper than listing every index as a string (not
  measured: reasoned on the engine), and that list was 111 µs of the 205 of the second case of A2-G6. The cost
  is bounded by A2-G6: checking a mutation costs no more than writing it once with `JSON.stringify`.
  *Why not "in development builds only" (the fallback A2-G6 named): Ravioli has no build mode, and knowing one
  takes an environment variable or the flag of a bundler, which the package reads nowhere; and the verdict of a
  proposal would then depend on the build, where A2-D1 makes it a function of the state and the proposal (a
  mutation accepted in production and refused on the developer's machine). Why no option of `create` that
  switches it off (`checkProposals: false`): it is the same second verdict, chosen by hand, and A2-P7 would
  hold on some instances only. Adding the option later breaks nothing, and withdrawing it would: it is the door
  kept if A2-G6 cannot be held or if an application shows the need, and it is not opened now. Why this is
  "near-zero cost of what is not used": a mutation without payload, or with a primitive, costs one test (one
  `typeof` written in the engine, no call: A2-P9 and A2-G4. The "measured: no `LOSS`" first written here was
  wrong on `c47928f`: A2-G9); beyond that the cost follows the data the application chose to put in the
  proposal, and stays under the cost of writing that data once.*
- **A2-P9. A mutation is its `type` and its `payload`; the object that carries them is not examined
  (arbitration of 2026-12-22 on the cost of the step; the measures are in A2-G9).** Of a mutation object Ravioli
  reads two members: `type`, to recognise it (N2) and to find its acceptor, and `payload`, which it checks
  (A2-P5, A2-P6) and gives to the acceptor. It reads nothing else of that object, at any moment of a step: its
  keys are never listed (no `for...in`, no `Object.keys`), its other members are never read, its prototype is
  not read. So:
  (a) **another member is not part of the proposal**: it is neither checked nor refused, whatever it holds (a
  `Date`, a function, a cycle; a getter, which is never called);
  (b) **the object may be anything N2 calls a mutation** (an object, not an array, whose `type` is a string): an
  instance of a class, an object without prototype, a frozen object. The refusal "the mutation itself is not a
  plain object, `at: []`" is withdrawn, and `meta.at` always starts with `'payload'`;
  (c) the record holds the object given, as it is (N23), and A2-P7 promises its `type` and its `payload`.
  **Normative for application code, and not checked (as A2-D4)**: a mutation is written `{ type, payload }`,
  both as plain members (not accessors); what must travel is in the payload; the other member names of a
  mutation are Ravioli's, which may give one a meaning later. A control state predicate, a reaction and the
  `journal` sink are given the objects of the record: what they would read there besides `type` and `payload`
  is not the proposal, is not in a proposal built again from a journal (A2-P7), and a predicate that decides on
  it breaks A2-D1.
  *Why: the walk of `c47928f` listed the keys of every mutation, to check its other members, and read its
  prototype; that is the regression of A2-G9 (1.13 to 1.33 times the step of the alpha.1 on small steps), on a
  path where the payload is a number and there is nothing to walk.
  Why "not looked at" and not "refused": telling that a mutation has another member takes listing its keys, and
  the list is the cost (variant `fa`, which keeps it and drops the rest: 1.28 on the step with a number, 1.03 to
  1.10 on the small cases). JavaScript gives neither the count of the keys of an object nor a test of its shape
  that does not list them (reasoned on the engine, as for the arrays of A2-P8), and a count kept per object
  would be a `WeakMap` read per mutation, dearer than the list.
  Why not a mutation that Ravioli builds, so that its shape is known: an action is the developer's function and
  returns objects he wrote (`addActions({ bump: n => [{ type: 'set', payload: n }] })`; "Actions": kept as
  1.9). Building them is another form of action, outside the four points, or a copy per mutation: an allocation
  at every step, and the end of "the objects given" (N23).
  Why not the option of A2-P8 (`checkProposals`), the door A2-G6 named first: off by default it gives A2-P6 up;
  on by default it leaves the regression where every application starts.
  Why it keeps the vision: an acceptor was never given anything but the payload, so a step was already a
  function of the state, the `type` and the `payload`, and that is what is checked, promised and replayed; the
  alpha.1 read nothing else of a mutation, so nothing breaks for it; what a developer does not put in a
  mutation costs him nothing; and a name that nobody reads today can be given a meaning later without breaking
  a contract.*

### Deterministic acceptors, effects in reactions (A2-D; normative for application code)

- **A2-D1. An acceptor is deterministic.** A `condition` and a `mutator` read the model and the payload they are
  given, and nothing else: no clock (`Date.now()`, `new Date()`), no random number, no call outside (network,
  file, storage), no variable outside them that changes, no other instance. The same model and the same
  proposal give the same verdict and the same writes, on every machine and at every time. The same holds for a
  control state predicate, which is evaluated inside the step and can refuse it (an exclusion). *Why: a step
  is then a function of (state, proposal); a journal can be read again, a mirror and a test give what the
  first run gave.*
- **A2-D2. What varies travels in the proposal.** A time, a draw, a new identifier, the answer of a server: the
  action computes it, or is given it, and puts it in the payload, as plain data (A2-P5). The acceptor reads it
  there. (An id that Crafter mints for a node created in a mutator is deterministic already: `API.md` section 6.)
- **A2-D3. Side effects live in reactions.** Saving, sending, logging, starting a timer, calling another
  action: in a step reaction (`addStepReaction`; what it calls through `actions` is the next step, S10), or in
  the `journal` sink. Never in a condition, a mutator, a control state predicate or a transformation. An object
  of a `custom` field is changed inside acceptors only (A2-F6).
- **A2-D4. Ravioli does not check it.** Nothing at run time tells a clock from a field. An acceptor that breaks
  the rule works on one machine and gives another state when its proposals are examined again: the fault is the
  application's.
- **A2-D5. Where the rule is written for the user.** (a) Here, and in one line under "Acceptors". (b) In the doc
  comments of the public types, written with the code of the lot: `Acceptor` (`src/proposal.ts`), `addAcceptor`,
  `addControlState` and `addStepReaction` (`src/factory.ts`). (c) In `RELEASE-NOTES-2.0.0-alpha.2.md`, section
  "Rules for application code", with the migration table above. The user documentation of 2.0 is those release
  notes and the doc comments: `packages/ravioli-next` has no README, and the `README.md` and `doc/` at the root
  describe Ravioli 1.x. The text for (b) and (c):
  > An acceptor (its condition and its mutator) must be deterministic: it reads the model and the payload, and
  > nothing else. No clock, no random number, no call outside. What varies (a time, a draw, a new id, a server's
  > answer) is computed by the action and travels in the payload, as plain data. Side effects (saving, sending,
  > logging, timers) belong in step reactions.

### Errors and codes

| code | kind | raised when |
|---|---|---|
| `CONTAINER_READ_ONLY` | new, an error of Ravioli (`RavioliCode.containerReadOnly`) | `transaction`, `hold`, `applyBatch`, `reconcile` called on `instance.container`, or `held` read on it (A2-F4) |
| `NOT_SERIALISABLE` | new, a reason code (`ReasonCode.notSerialisable`) | a mutation that is not plain data (A2-P6) |
| `WRITE_OUTSIDE_STEP` | Crafter's, unchanged | a write on a node, or `create`, outside a step |

### What changes in the rules above

- **Types and V3 to V5**: `instance.container` is `ReadContainer<M>`; `RepContainerOf` reads `ReadContainer<M>`
  where it read `Container<M>`.
- **"Transactions"**: Crafter's transactions are opened by Ravioli, never by an action, a condition or a mutator,
  **and no longer by anybody through the instance** (A2-F4).
- **S5c, S8, S12b, U12, RS3, and "Not in this lot" of lot R5**: read as A2-F6 says. No behaviour of Ravioli's
  code changes there: the branches stay, and so do their tests (below).
- **N2, N26, S17**: completed by A2-P5 and A2-P6 (the code `NOT_SERIALISABLE`), and by A2-P3 (a discarded record
  has no `proposalId`). **N24, S18**: `seq` unchanged (A2-P4).
- **N2, N23**: unchanged, and read with A2-P9: what N2 calls a mutation is one, whatever object carries it; the
  record holds that object (N23), of which `type` and `payload` are the proposal.

### Cost guard (what must not regress)

- **A2-G4. The step path (amended by A2-P9).** On the diff, the step of an instance differs from its parent's
  by: one counter, the member `proposalId` in the outcome that is frozen, and, for each examined mutation, **one
  test of its payload written in `examine` itself**: a `typeof`, its comparisons, and one subtraction for a
  number (`NaN` and the infinities). A payload that is absent, `null`, a boolean, a string or a finite number is
  accepted by that test: for it no function is called that the alpha.1 did not call, there is no loop and no
  `try`, no variable outside the function is written, nothing is allocated. Only a payload that is an object, or
  a scalar the test does not accept, goes to the walk: `plainFault(mutation)`, which keeps its name and its
  argument (`bench/payload.js` calls it, A2-G6). In the walk: the prototype of the mutation is not read and its
  keys are not listed (A2-P9); it reads `payload`; the two shared lists are emptied, and the `try`/`finally`
  stands, around the walk of an object only (the lazy reset of the variant `fa`); no list of the keys of an
  array (A2-P8). On the path of an item of a plain list `isMutation` is called once, as in the alpha.1 (on
  `c47928f` `examineData` called it a second time); in a group, the pass of A2-P6 that comes before the group
  makes the same test per member and calls it once more. Ravioli's own calls go to the
  container it kept: no call of a step goes through the facade. The facade is one object made in `create`.
- **A2-G5. No regression against 2.0.0-alpha.1.** The gate of lot R4 (`packages/ravioli-next/bench/gate.js`,
  aggregated by `bench/gate-agg.js`; protocol of "Gate 5": 10 passes, versions rotating, one process per version
  and per pass, under the machine's lock), the lot against its parent `b7332de`: cases A (steps without a
  transformation), B (with one) and C (jumps), at 2 000 and 50 000 items: **no `LOSS`** (a median ratio above
  1.05 with ranges that do not overlap; run again alone over 14 passes before it counts). Bytes per step: the
  parent's plus one object of two fields per examined proposal (the id), stated here before any measure; bytes
  per instance: the parent's plus the facade.
- **A2-G6. A payload that is large: the walk against `JSON.stringify` (arbitration of 2026-12-22; the threshold
  is written before the next measure).** What came back with the lot (`d0e05ea` against `b7332de`, the Mac under
  load, 10 passes, µs per proposal): a number as payload 3.8 → 4.1 (1.08×, ranges that overlap: no `LOSS`);
  1 000 flat objects 3.2 → 94 (29.7×); 1 000 objects with a one-element array each 1.3 → 205 (162×). The walk
  alone is 89.7 and 204.6, so 95 to 100 % of the difference; in the second case `Object.getOwnPropertyNames` on
  the arrays is 111 of them (32 for the outer array, 78 for the 1 000 inner ones). **For a large payload the
  ratio against the parent is reported and is not the criterion**: the parent does not look at the payload, so
  that ratio measures the size of the payload and not the walk. The criterion, in four cases:
  1. a mutation whose payload is 1 000 objects `{ id, name, x }`;
  2. a mutation whose payload is 1 000 objects `{ id, name, tags: ['a'] }`;
  3. a mutation whose payload is an array of 10 000 numbers (where a list of keys per index costs the most);
  4. a step whose payload is a number.

  For 1 to 3: the time of the walk of the mutation (`plainFault`) over the time of `JSON.stringify` of the same
  mutation, both in one process, in windows that alternate; 10 passes, one process per pass, protocol of "Gate
  5". **The median of the 10 ratios is at or under 1.00, in each of the three cases.** For 4: no `LOSS` against
  the parent (the rule of A2-G5). The reference is the `JSON.stringify` of the Node that runs the gate (22.21
  on 2026-12-22); another Node is another reference, and is said with the figures. Expected, and not measured:
  without the lists of keys the walk is near 58 and 94 µs (by subtraction), and `JSON.stringify` of the two
  mutations is thought to be near 100 and 130 µs on that machine: ratios of 0.6 to 0.7. A ratio above 1.00, or
  a `LOSS` on case 4 or on A2-G5 that the walk explains, blocks the lot and comes back to the arbiter with the
  figures; the door studied first is then the option of A2-P8. (It came back on `c47928f`, for case 4 and for
  A2-G5: A2-G9. The door taken is A2-P9, which says why it is not the option. Cases 1 to 3 and their threshold
  are unchanged.)
- **A2-G7. Against MobX**: Crafter's guard, `API.md` A2-G3 (every row at or under 2× stays there; measured with
  the lot: 1.61× at worst). Ravioli adds no criterion against MobX.
- **A2-G8. The bench files are part of the guard and live in the package (arbitration of 2026-12-22).**
  (a) `bench/gate.js` gave a function as the payload of its action `live`. Since A2-P6 that proposal is refused:
  the gate of A2-G5 no longer measures a step on this lot (its figures came from a copy,
  `_perf-ravioli/alpha2-bench/gate-p.js`). It is changed as that copy is, in the adapter of 2.0 only: the
  adventure is kept in a variable of the rig, which `run` sets before the call; the action proposes `{ type:
  'live', payload: 0 }`; the acceptor calls the adventure that is kept. It is one step and one acceptor per
  call, as before, and the same file runs on the parent: both sides of A2-G5 are measured with it. Its acceptor
  reads a variable outside it, against A2-D1, on purpose: the bench measures a step, it is not an application.
  Each case also reads, once after its warm-up and outside the timed loop, that the last proposal was not
  rejected, and fails with the name of the case when it was: a gate that measures refusals says so. The adapter
  of 1.8.0 is unchanged.
  (b) `bench/payload.js` is new, from `_perf-ravioli/alpha2-bench/g6.js`: the four cases of A2-G6, the time of
  `JSON.stringify` beside the time of the walk, their ratio per case, and the step of each case for the report
  against the parent (on a build without the walk it gives the steps only). It reads `plainFault` in the build
  folder: the one place of the benches that knows an internal file; no export is added for it.
  Both are test-side changes: by a test author who is not the author of the code, in one commit that holds
  nothing else, before the code of the walk.
  (c) (arbitration of 2026-12-22 on the cost of the step) The case "element field" of `bench/gate.js` writes
  `data.list[i].name`. A Crafter list gives its element by `.at(i)`: on 2.0 `data.list[i]` is `undefined`, the
  mutator throws, and the case times a mutation that fails (N21), on the lot and on the parent alike, where its
  name says a write to a field of an element (reported with the diagnosis of A2-G9; the test author confirms it
  first, by reading `lastProposal.failed` after one call). Two changes. Each adapter gives the element,
  `item(list, i)`: `list[i]` in the adapter of 1.8.0, which measures what it measured; `list.at(i)` in the
  adapter of 2.0; the case calls it. And the guard of (a) also fails a case whose last proposal holds a
  `failed` mutation, with the name of the case and the message of the error: a gate that measures failures says
  so. Another case that this guard then stops comes back to the arbiter with its name, and is not repaired in
  passing. Test-side: by a test author who is not the author of the code, in one commit that holds nothing
  else, before the measures of A2-G9. The figures of "element field" taken before that commit are those of a
  failed step: they are not compared with the ones taken after it, on either side.
- **A2-G9. The regression of `c47928f`, and what accepts A2-P9 (arbitration of 2026-12-22 on the cost of the
  step; no threshold changes).** What came back (the Mac, `_perf-ravioli/alpha2-bench/diag/`, 24 passes with the
  builds rotating, one process per build and per pass; the model of 22 nodes, 1 000 steps after 5 of warm-up;
  the step with a number is case 4 of `bench/payload.js`, 300 steps after 300), as the median ratio to the
  alpha.1, in two runs:

  | case | `c47928f` | walk skipped (`plain`) | lazy reset, keys listed (`fa`) | `payload` only (`fb`) |
  |---|---|---|---|---|
  | one field | 1.13, 1.15 | 1.04, 1.04 | 1.08 | 1.06 |
  | one field, 3 control states | 1.15, 1.17 | 1.05, 1.10 | 1.10 | 1.08 to 1.10 |
  | action call, queue idle | 1.14, 1.12 | 1.02, 1.03 | 1.03 | 1.03 |
  | action called from an action | 1.27, 1.25 | 1.05, 1.04 | 1.09 | 1.06 |
  | a step whose payload is a number | 1.33, 1.40 | 1.01, 1.03 | 1.28 | 1.13 to 1.17 |

  In a loop that is warm (1.5 million steps with a number, µs per step, one or two runs each): the alpha.1 0.61
  and 0.64, `plain` 0.64, `fb` 0.64 and 0.65, `fa` 0.65 and 0.71, `c47928f` 0.77 (0.80 in the diagnosis). The
  profile gives `plainFault` 25 % of the time of that step: the two lists emptied at its head and in its
  `finally`, the `try`, and the `for...in` on the mutation, for a payload that is a number. The frozen id, the
  facade and the format cost nothing that is seen (`plain` with and without the freeze: the same). The steps of
  these benches include the warm-up of V8 (code that is not compiled yet, where a call and a list of keys cost
  many times what they cost warm), which widens the gap: it is part of what the gate measures, and it is not
  changed.

  **To accept the lot** (a background agent; the lot with A2-P9 against the alpha.1, `b7332de`; 10 passes at
  least, the two versions alternating and their order rotating with the pass, one process per version and per
  pass, under the machine's lock; the steps and the warm-up of each bench as they are today):
  1. A2-G5 on the cases A of `bench/gate.js` (after A2-G8 (c)), at 2 000 and at 50 000 items;
  2. A2-G5 on its small cases, the first four rows above;
  3. A2-G5 on the step of case 4 of `bench/payload.js` (a payload that is a number);
  4. A2-G6, cases 1 to 3, unchanged: the median of the ratios at or under 1.00.

  The verdict is the rule of A2-G5, unchanged: **no `LOSS`** (a median ratio above 1.05 with ranges that do not
  overlap; run again alone over 14 passes before it counts). Reported beside it and not a criterion: the warm
  loop above (`diag/prof.js`), expected within 0.02 µs of the alpha.1.
  Expected, and said before the measure: the column `plain`, 1.01 to 1.05, since the path of a primitive is
  then a `typeof` and no call. **No built variant is the design decided**: `fb` is the nearest, and on that
  path it still reads the prototype of the mutation and makes four calls the design does not make
  (`examineData`, a second `isMutation`, `plainFault`, `scalarFault`); `plain` is its floor. That floor is
  itself at 1.02 to 1.05, once 1.10 with ranges that overlap: what is left there is not the check, and no
  design of the check goes under it.
  **If a `LOSS` remains**, the lot is blocked and comes back to the arbiter with the figures, and with a build
  that skips the check measured in the same passes, to tell the check from the rest. The threshold of A2-G5,
  the number of steps and the warm-up of the benches are not the arbiter's to move: a revision that turns a
  miss into a pass is Daniel's.
- A2-G4 is a condition of the lot, checked on the diff. A2-G5 and A2-G6 are run by a background agent and
  reported with the lot; a `LOSS`, or a ratio of A2-G6 above 1.00, blocks the lot until the arbiter has seen it.

### Tests (a test author who is not the author of the code; before the code, committed alone)

Rig: `build` of `test/queue-rig.ts`; the "Fraktar" hero of lot R3. **One helper is added to `test/rig.ts`:
`rawContainer(instance)`**, which returns the Crafter container the engine kept. It is the one place of the tests
that knows a private name of the engine; no member is added to the code for it.

- `test/container-facade.test.ts` (A2-F):
  1. "instance.container is the same frozen object at every read; without a transformation
     representationContainer is that object".
  2. "its members are exactly the list of A2-F2 to A2-F4, and the five that write are not enumerable".
  3. "transaction, hold, applyBatch and reconcile throw CONTAINER_READ_ONLY at rest: the model, stepId, batchId,
     lastProposal and the journal are as before, no batch leaves; the message names the member and its
     replacement".
  4. "held throws CONTAINER_READ_ONLY, at rest and while a step is held".
  5. "the same four throw CONTAINER_READ_ONLY in a mutator (the mutation is in failed, N21; the other items go
     on), in an observer that wakes, in a computed and in a reaction; nothing is queued".
  6. "the reads: root is instance.model; batchId and lastBatch follow the steps; activity is 'rest', then
     'transaction' in a mutator and 'waking' in an observer; getSnapshot; getHydration throws STEP_HELD while a
     step is held".
  7. "the observers: subscribe receives one batch per step and none for a refused proposal; autorun, computed,
     tracker and untracked run as often as on a Crafter container given the same writes".
  8. "create builds a node inside a mutator; outside a step it throws WRITE_OUTSIDE_STEP".
  9. "hasNetChange is false at rest and true in a mutator after a write; an atom of createAtom, observed by an
     autorun and reported changed in a mutator, wakes it once at the commit".
  10. "a mirror made from getHydration() and fed by subscribe follows ten steps, a restore and a reset with no
      BATCH_GAP: equal snapshots after each" (A2-F7).
  11. "what remains: a field assigned outside a step throws WRITE_OUTSIDE_STEP; the signal of a custom object
      outside an acceptor writes one batch and leaves stepId as it was" (A2-F6).
  12. "epoch on the facade is 0 for the life of the instance; after a restore instance.epoch is 1 and
      container.epoch is 0" (A2-B12).
- `test/types/container-facade.ts`: `transaction`, `hold`, `held`, `applyBatch` and `reconcile` do not compile on
  `instance.container`; `ReadContainer` is exported; a Crafter `Container<M>` is a `ReadContainer<M>` and not
  the reverse; `representationContainer` is `ReadContainer<M>` without a transformation.
- `test/batch-format.test.ts` (A2-B11): 13. "the batches and the hydration of an instance carry no epoch key,
  before and after a restore and a reset; a batch and a snapshot written by the alpha.1 (two literals kept in
  the test) are applied to a mirror and given to restore".
- `test/proposal-id.test.ts` (A2-P1 to A2-P4):
  14. "the first examined proposal has proposalId { origin: 'o', n: 1 }, frozen; with create(input, { origin:
      'a' }) the origin is 'a', in the ids of the nodes too".
  15. "n goes up by one for a stepped, an unchanged and a rejected proposal; a call discarded UNAUTHORIZED,
      STEP_LOCKED or STALE_PROPOSAL has no proposalId and takes no n; seq numbers them all, as before".
  16. "the proposal that the reactions of a step compose takes the next n; proposals that waited take theirs in
      the order they are examined".
  17. "a proposal undone whole by a broken exclusion or by a predicate that throws takes no n".
  18. "a held step that is undone: the 'undone' record carries the proposalId and the seq of the published one;
      the next proposal takes the next n".
  19. "restore and reset do not reset n".
  20. "two instances of one factory and one origin, given the same calls, make equal proposalIds; Date.now and
      Math.random, spied, are never called by Ravioli in create, a step, a discard and a jump".
  21. "lastProposal, the line of the journal and the outcome a reaction is given are one record, with the id".
  22. "the proposal part of a record goes through JSON unchanged, and the proposal is built again from the
      paths of the record: a plain list, a group, both" (A2-P7).
- `test/proposal-data.test.ts` (A2-P5, A2-P6):
  23. "refused NOT_SERIALISABLE, with meta.at and meta.found, the mutator not called: a function, a symbol, a
      bigint, NaN, Infinity, a Date, a Map, a Set, an instance of a class, a node of the model, undefined in an
      array, a hole, a cycle; each at the top of the payload and two levels down".
  24. "accepted: null, booleans, finite numbers, strings, nested arrays and objects, an object without
      prototype, a member whose value is undefined, the same object twice, no payload".
  25. "another member of the mutation object is checked as the payload is".
  26. "in a plain list the other items are examined; in a group the group is refused whole: the culprit
      NOT_SERIALISABLE, the others TRANSACTION_REFUSED with its path as cause".
  27. "the order for one item: a non-plain payload under an unknown type is NOT_SERIALISABLE; an item that is
      not a mutation stays MALFORMED_ITEM".
  28. "the mutations of the record are the objects given, and nothing of a payload is frozen or changed".
- `test/proposal-data.test.ts`, after the arbitration of 2026-12-22 (A2-P8); a test author who is not the author
  of the walk, in one commit, before the code:
  - changed: the test the review added under the number 25, "an array subclass instance in the payload is
    refused NOT_SERIALISABLE, found = the class name; so is an array with an extra own non-index key", loses its
    second half, in its title and in its body. The subclass stays refused.
  30. "what JSON does not write is not looked at: accepted, and the mutator is given the very object: an array
      with a named own key, an array with a named key that holds a function, the result of
      String.prototype.match, an object with a symbol key that holds a function, an object with a
      non-enumerable key that holds a Date" (A2-P5).
  31. "an array is walked by its indices: a function, an undefined and a hole at the last index of an array of
      10 000 are refused with that index in meta.at; an array of length 1e9 that holds two elements is refused
      'hole' at its first hole" (A2-P6).
  32. "the walk lists the keys of no array: Object.getOwnPropertyNames, Object.keys, Object.values,
      Object.entries and Reflect.ownKeys, spied, are never given an array of the payload while a proposal with
      nested arrays is examined, accepted or refused; JSON.stringify is never given the mutation nor a part of
      it" (A2-P8).

  Red before the code: 30 (its three arrays) and 32. 31 is green on `d0e05ea`: it guards the rewrite.
  (The file also holds two tests under the number 33, for the sentence of A2-P7 on the state the check keeps: a
  walk that threw, and a walk that found a fault, leave nothing behind. They are unchanged.)
- `test/proposal-data.test.ts` and `test/proposal-id.test.ts`, after the arbitration on the cost of the step
  (A2-P9); a test author who is not the author of the walk, in one commit, before the code:
  - withdrawn: two of the three tests under the number 25, "another member of the mutation object is checked as
    the payload is" (34 replaces it) and "a mutation that is a class instance whose `type` is a prototype
    getter ... is refused NOT_SERIALISABLE at []" (35 replaces it). The third, the array subclass in the
    payload, stays.
  - unchanged, and they guard the rewrite: 23 (every bad scalar at the top of the payload is refused at
    `['payload']`: the test of A2-G4 written in the engine), 24 (every good scalar, no payload, and `extra:
    undefined`), 26 to 28, 30 to 33.
  34. "another member of a mutation is not looked at: beside a plain payload, a member that holds a Date, one
      that holds a function two levels down, a bigint, a cycle, and an enumerable getter that throws: each
      mutation is accepted, its mutator is called once with the payload, the getter is never called, and the
      record holds the object given" (A2-P9 (a)).
  35. "the object that carries a mutation is not examined: an instance of a class with its own `type` and
      `payload`, one whose `type` is a getter of its prototype, an object without prototype and a frozen object
      are accepted with a plain payload, and refused NOT_SERIALISABLE with meta.at ['payload', 'when'], found
      'Date', with a Date in the payload; the same four inside a group" (A2-P9 (b)).
  36. "the keys of a mutation are never listed and its prototype is never read: a Proxy around a mutation,
      examined alone and inside a group, with a number as payload, with an object as payload and with a payload
      that is refused, sees no `ownKeys`, no `getPrototypeOf`, no `has` and no `getOwnPropertyDescriptor`, and
      its `get` sees `type` and `payload` only; `Object.keys`, `Object.getOwnPropertyNames`, `Object.entries`,
      `Object.values` and `Reflect.ownKeys`, spied, are never given a mutation" (A2-P9, A2-G4). The traps are
      read before any assertion that prints or compares the record. If the engine reads another key of the
      Proxy, the author reports the key and its place to the arbiter and does not widen the list.
  37. In `test/proposal-id.test.ts`, beside 22 (unchanged): "a proposal whose mutations carry another member (a
      Date, a function), in a plain list and in a group, is built again from the paths of its record with the
      `type` and the `payload` of each mutation, through JSON; given to a second instance of the same factory,
      it gives the same snapshot and, path for path, the same three lists" (A2-P7 as amended).

  Red before the code: 34, 35 (the two class instances, refused at `[]` today), 36 (`ownKeys` and
  `getPrototypeOf` are seen today) and 37 (the Date is refused today). No test times anything: the cost is
  A2-G4, read on the diff, and A2-G9, measured.
- `test/reason-codes.test.ts`, extended: 29. "ReasonCode.notSerialisable is 'NOT_SERIALISABLE' and
  RavioliCode.containerReadOnly is 'CONTAINER_READ_ONLY'".
- `test/types/proposal.ts`, extended: `proposalId` is `{ readonly origin: string; readonly n: number }` on an
  examined and on an undone outcome, and is not a member of a discarded one (read after narrowing by `status`).

That is 34 tests: 32 run, 2 of types (and the two that the review of 2026-12-22 added under the number 25, one
of which changes above). With A2-P9: four more that run (34 to 37), and two of the three under the number 25
withdrawn. The two bench files of A2-G8 come with them, in a commit of their own; the change of A2-G8 (c) is
one more commit of its own. A2-D has no
test: it is checked by the reviewer, on the doc comments and on the release notes (A2-D5).

**Existing tests that change, and how.** They write through `instance.container`, or read `held` on it: 35 lines
in 5 files. **Each line is rewritten mechanically, `f.container.x` becoming `rawContainer(f).x`; no assertion
changes**, and a title that says "opened on instance.container" says "that Ravioli did not open (rig: the raw
container)". *Why kept and not dropped: the code of S5c, S8, U12 and RS3 stays, since the signal of a `custom`
object still reaches it (A2-F6); only the door these tests used moved to the rig.*

| file | lines (at `b7332de`) | what |
|---|---|---|
| `test/r3-arbitration.test.ts` | 172, 211, 567, 584, 606, 921, 1098, 1125, 1170, 1326, 1354, 1376, 1379, 1406 | `transaction` (14) |
| `test/r3-arbitration.test.ts` | 185, 628, 638, 927, 1177 | `applyBatch` (5) |
| `test/plain-awaited-parity.test.ts` | 186, 203, 253 | `transaction` (3) |
| `test/undo-step.test.ts` | 590, 612, 630 | `transaction` (3) |
| `test/undo-step.test.ts` | 832, 862, 878, 885, 892, 901 | `held` read, and `held.undo` replaced (6) |
| `test/reset.test.ts` | 119, 120, 164 | `applyBatch` (1), `transaction` (2) |
| `test/representation.test.ts` | 195 | `transaction` (1) |

Unchanged: `container.create` in a mutator (`test/rig.ts` 153, `test/step-outcome.test.ts` 133, 298, 302) and
every read and observer. `test/types/representation.ts` 47 is re-read on the type `ReadContainer`. A test that
compares a whole examined record with a literal gains `proposalId` (none was found by reading; the author runs
the suite on the new types to be sure), and a test whose payload is not plain data comes back to the arbiter
with its line. (Correction after the review of 2026-12-22: reading had missed four — `acceptance.test.ts` tests
10 and 15 and `reason-codes.test.ts` row 44 carried a `refuse(...)` value, `step-outcome.test.ts` row 26 a node;
their payloads now carry `{ refuse: true, reason? }` and `{ id: idOf(node) }`, no assertion changed.)

### Trial: the check of plain data as an option (`checkProposals`; branch `feature/check-proposals`, Daniel 2026-12-23)

Daniel's request: the check of A2-P5 / A2-P6 can be turned on when needed instead of being permanent. This
section amends A2-P6, A2-P8 and A2-G4 on the trial branch only; nothing here is merged until Daniel decides.

- **CP1. `create(input, { checkProposals })`, a boolean, `false` by default.** Read once, at `create`, and kept
  for the life of the instance (a `restore` or `reset` does not change it). Any value other than `true`, `false`
  or absent throws `INVALID_VALUE` at `create`. *Why a boolean of the instance: the rule is the application's,
  the check is a tool to find who breaks it; one name, one place, as `origin`.*
- **CP2. Off (the default): no check, no cost.** The step path of an instance created without it has no test of
  the payload and no call to the walk: what the alpha.1 did, plus the proposal id (A2-P1). A mutation that is not
  plain data is examined as any other: its acceptor runs, and A2-P7's JSON promise no longer holds for it (the
  journal and a record may carry what JSON drops). `NOT_SERIALISABLE` is never given. The setting is read once
  per examined proposal at most, as a field of the engine, never through the options object.
- **CP3. On: A2-P5, A2-P6, A2-P8, A2-P9 and A2-G4 exactly as written above** (inline test for an absent, `null`,
  boolean, string or finite-number payload; the walk for an object payload; `NOT_SERIALISABLE` with `meta.at`,
  `meta.found`; a group refused before it runs).
- **CP4. The rule stays written.** A2-D1 to A2-D5 and A2-P5 stay normative for application code: a proposal is
  plain data whatever the setting; the setting only decides whether Ravioli checks it.
- **CP5. Later layers may require it (not coded).** The history and the link package, when they come, may refuse
  an instance whose `checkProposals` is not `true` (a proposal they keep or send must be JSON);
  `instance.checksProposals` (read-only) is exposed now so that they can read it. Nothing else reads it here.
- **CP6. What stays.** `proposalId: { origin, n }` (A2-P1 to A2-P4) on both settings.
- **CP7. Tests** (a test author who is not the author of the code, before the code): the existing tests of
  `test/proposal-data.test.ts` run with `checkProposals: true` (their rig passes it); new tests in
  `test/check-proposals.test.ts`: 1. default is off: a `Date`, a function, a class instance and a cycle in the
  payload are accepted and their acceptor runs, `instance.checksProposals === false`; 2. `true`: the same four
  are refused `NOT_SERIALISABLE` with their `meta`; 3. `false` explicit = default; 4. a bad value (`'yes'`, `1`)
  throws `INVALID_VALUE` at `create`; 5. the setting survives `restore` and `reset`; 6. off: the walk is never
  called (spy on the module's export) and no `typeof` test of the payload adds a call; 7. the proposal id is the
  same on both settings for the same sequence of proposals; 8. in a group, off: a non-plain member does not
  refuse the group; on: it does; 9. types: `checkProposals?: boolean` in the options, `checksProposals: boolean`
  read-only on the instance.
- **CP8. Measure** (a background agent, same machine, alternating series with ranges, ≥ 10 passes): alpha.1
  (`b7332de`), alpha.2 (`53ba18a`), trial off, trial on; cases: a small action with a number payload, with a small
  object payload (3 keys), a proposal of 1 000 objects, and Ravioli's gate (`bench/gate.js` case A at 2 000 and
  50 000). If the trial off is still slower than the alpha.1 under A2-G5, attribute the rest by variants (the
  proposal id not allocated, not frozen; the facade bypassed; the epoch format), one measure per variant.

### Choices made, open to challenge

1. **A new code, `CONTAINER_READ_ONLY`**, against Crafter's `WRITE_OUTSIDE_STEP` raised by Ravioli (the draft of
   the other track). A2-F4 says why.
2. **`held` throws**, against "absent, so `undefined`".
3. **`create`, `hasNetChange` and `createAtom` stay on the facade**, against a facade of reads and observers
   only: a mutator needs the first, and none opens a transaction.
4. **`epoch` is on the facade**, although it reads 0 for the life of an instance and is not `instance.epoch`
   after a jump: it is the epoch of the batches, as `batchId` is their number (A2-B12).
5. **The guarantee is on the documented surface** (A2-F5), against a wall at run time.
6. **The existing tests keep their cases through the rig** (above), against rewriting each on a `custom` signal
   or dropping it.
7. **The id is `{ origin, n }` on the record, named `proposalId`**, against a text, and against an envelope
   `{ id, items }` around the proposal.
8. **`n` counts examined proposals and is not `seq`**: a discarded call is not a proposal.
9. **One option `origin`, default `'o'`**, against a second option for the proposals: uniqueness between
   instances is the caller's.
10. **Plain data is checked at every proposal and a fault is a refusal, `NOT_SERIALISABLE`**, against a throw at
    the call, and against a rule that is only written. A2-G6 is its guard. **Always on, in every build, with no
    option** (A2-P8), against a check in development builds only and against an option of `create`.
11. **No stamp in the state and no key `<origin>.<n>` on the root transaction** (A2-P4): history.
12. **The named keys of an array are not looked at** (A2-P5, A2-P8), against the review's "no own key besides
    its indices": finding one costs a list of every index, more than the rest of the walk.
13. **The cost of the check is judged against `JSON.stringify` of the same mutation, at or under 1.00**
    (A2-G6), against a ratio to the parent, which does not look at the payload, and against a bound in
    microseconds, which is one machine's.
14. **A mutation is its `type` and its `payload`: another member of the object is not looked at, and its
    prototype is not read** (A2-P9), against checking the whole object (the first text of A2-P5, and the
    review's "a class instance is refused at `[]`"), against refusing a mutation that carries more, and against
    mutations that Ravioli would build. Listing the keys of each mutation was the regression of A2-G9; the
    alpha.1 read nothing else either.
15. **The promise of A2-P7 is on `type` and `payload`**, against "the mutation object equals itself through
    JSON": true as it stands for a mutation written `{ type, payload }`, and not promised for what a developer
    adds beside them.
16. **The threshold of A2-G5 and the steps of the benches are left as they are** (A2-G9), against timing the
    gate warm only: the design changed, not the measure.

## The owner of the model: a `custom` object changed outside an action

Status: **a contract, no code yet**, by the design arbiter (Fable), 2026-12-23, on the order of Daniel: **every
write goes through Ravioli; a `custom` object changed outside an action must no longer change the state of an
instance without the step moving and without a line in the journal.** The defect is reproduced by execution on
2.0.0-alpha.2 (`test/custom-outside-step.test.ts`, `dd046d9`, red: from application code, from a step reaction
and from an autorun the snapshot changes, `stepId` stays, the journal receives nothing, and the container gives
a batch that belongs to no step). The tests come first, by a distinct author; then the code, with its blocking
review. No question is put to Daniel (his standing rule): each point is closed here with its reason. Crafter's
side is `API.md`, choice 74 (rules OW1 to OW13, guards OW-G1 to OW-G3). The lot is the branch
`feature/custom-owner` (from `dev` at `53ba18a`, 2.0.0-alpha.2); its version number is the session's.

**Scope: the door (b) of A2-F6, and nothing else.** Not in this lot: an action that Ravioli would call by itself
when an object signals, a `destroy` of an instance, the removal of the branches of S5c, S8, U12 and RS3 that no
documented call reaches any more, and anything of the track `feature/crafter-epoques`.

### The rule

- **CO1. Ravioli owns the container of the model.** It creates it with `owned: true` (`API.md`, OW1), for every
  instance: `owned` is not a member of `CreateOptions`, and one given through `any` is not passed on. With the
  facade (A2-F1) Ravioli alone holds that container, so every transaction of it is Ravioli's (the step of a
  proposal, the landing of a jump, the creation), and from this lot on the container opens none by itself.
  **D2, "Ravioli is the only writer", is now what the container does, and not only what the surface says.** The
  container of a representation is a free container: it holds no `custom` object and had its owner already (V5).
- **CO2. A `custom` object changed outside an acceptor changes nothing.** When a method of the object signals
  while no step is being built, Crafter refuses the signal (OW3, OW4): the call throws Crafter's
  `WRITE_OUTSIDE_STEP`. The model, its snapshot and its hydration, `stepId`, `batchId`, the control states,
  `lastProposal`, `seq`, the journal and the representation are as they were; no batch leaves, no observer
  wakes, nothing is queued; and the object has been given the state of the model back (`hydrate`, with a copy).
  A method that leaves the object on the state the model has is nothing: no error (OW5). Ravioli adds no check
  and no code of its own: it is S12b ("a direct write throws"), now true of an object as of a field. *Why
  refused and not turned into a step: a step is the answer to a proposal, examined by acceptors; a write that no
  acceptor examined has no line to give the journal.*
- **CO3. Where the error goes: where it goes for a field assigned at the same place.**

  | who calls the method of the object | what happens |
  |---|---|
  | a condition or a mutator | a write of the step, as today: in its batch, undone with a proposal that is undone (CO4) |
  | a control state predicate | it runs inside the step: a write of the step, as today. Against A2-D1; not checked (A2-D4) |
  | application code, when nothing runs | thrown to the caller |
  | an action function, `isAllowed` | thrown by the call (S1.4; an `isAsync` action: its promise rejects); no record, nothing queued |
  | a step reaction, `when` or `do` | an error of the reaction (S15; S16 at creation); the step stands |
  | the `do` of an awaited reaction, while its step is held | a `do` that throws: the step is undone (U6), whole (U7), and the error told is that `WRITE_OUTSIDE_STEP` |
  | application code, while a step is held | thrown to the caller; the undo of the held step stays open (CO7) |
  | an observer of `instance.container`: a batch listener, an autorun, a tracker | an error of that observer, told as today (of the chain when a step woke it: S15); nothing is queued behind the wake |
  | the first run of an autorun of `instance.container` (the function given to `autorun`, run at once) | thrown to the caller of `autorun`, as a field assigned there is; `onError` receives nothing (`API.md`, OW11 and choice 9 of choice 74) |
  | the function of a computed | `get()` throws |
  | a transformation of the representation; a reader of the representation | a failure of the transformation (V21); an error of the reader (V23) |
  | the `journal` sink, `onError` | an error thrown there, as today (S15, S9) |
  | the object itself: a timer, a socket, what a user types | thrown inside that callback: an uncaught error of the host. Its path is CO5 |
- **CO4. In an acceptor nothing changes.** A mutator that calls a method of the object writes the model: the
  signal is a write of the step, in its batch and under its journal line; when the proposal is refused or undone
  the object is given its state back (N21; `API.md` T21). A proposal that leaves the object on the state it had
  is `unchanged`, as for any field.

### The normal path of an object that changes by itself

- **CO5. The object tells the application, the application calls an action, the acceptor writes.** An object
  that changes on its own (an editor in which the user types, a socket that receives, a timer) has two channels,
  and never mixes them:
  1. **its own channel towards the application** (a callback given at its creation or set afterwards, an
     event): "I changed, here is my state". It does not call the listener of `subscribe` for such a change;
  2. **the listener of `subscribe`**, which is the model's: called only from the methods that acceptors call.

  The application answers the first by an action that carries the state as its payload (plain data: A2-P5); the
  acceptor gives that state to the object by a method that sets it and signals; the signal is the write of the
  step.

  ```ts
  class Editor {                                              // a `custom` class
    doc = ''
    onInput: ((state: { doc: string }) => void) | undefined   // towards the application
    private listeners = new Set<(state: { doc: string }) => void>()
    hydrate(state: { doc: string }): void {                   // the model's: no signal; the same state, nothing
      if (state.doc !== this.doc) { this.doc = state.doc; this.render() }
    }
    subscribe(listener: (state: { doc: string }) => void): () => void {
      this.listeners.add(listener)
      return () => { this.listeners.delete(listener) }
    }
    write(state: { doc: string }): void {                     // for acceptors: sets the state, then signals
      this.hydrate(state)
      for (const l of [...this.listeners]) l({ doc: this.doc })
    }
    private typed(doc: string): void {                        // the user typed: the object is ahead of the model
      this.doc = doc
      this.onInput?.({ doc })                                 // never the listeners of `subscribe`
    }
  }

  const page = createContainer(Page)
    .addAcceptor('edit', { mutator: (m, state: { doc: string }) => { m.editor.write(state) } })
    .addActions({ edit: (state: { doc: string }) => [{ type: 'edit', payload: state }] })
    .create(input)
  page.model.editor.onInput = state => { void page.actions.edit(state) }
  ```

  - **Between its own change and the step, the object is ahead of the model**: a proposal on its way, as the
    text typed in a field that is not sent yet. Nothing of the instance has moved. When nothing runs the action
    is presented at once (S6) and the gap closes inside the call; otherwise it waits its turn (S7).
  - **When the proposal is not accepted** (its record says so: `rejected`, or the call discarded), the
    application puts the object back: `editor.hydrate(structuredClone(page.container.getSnapshot().editor.state))`.
    A signal the object may emit then is the state of the model: nothing (OW5).
  - **The state travels in the payload** (A2-D2), and the mutator gives the object that payload and nothing
    else. A method that would signal "what I hold now" makes the step depend on the object and not on the
    proposal, against A2-D1: the journal read again would give another state.
  - **`hydrate` given the state the object is at leaves it as it is**: the object receives it after an
    acceptor's write that is undone and after CO2, and must not lose a caret or redraw for it.
  - **A clock does not tick inside the object.** The tick is an event of the application
    (`setInterval(() => page.actions.tick(Date.now()))`): the time travels in the payload (A2-D2).
- **CO6. An object that signals its own changes all the same** (a class written for Crafter alone, where the
  signal opened a step). Each signal is refused as CO2 says (`API.md`, OW8): the instance never moves, the
  object is put back at each refusal, and each refusal is an error thrown in the object's own callback. No loop
  and nothing queued: the rhythm is the object's. **What is guaranteed is the state of the instance** (snapshot,
  hydration, batches, `stepId`, journal). **What is not is that an object obeys `hydrate`** (OW9): one whose
  `hydrate` throws (the error goes to `onError`, else to `console.error`; inside a chain it is an error of the
  chain, S15), does nothing, or cannot give back what happened to it, stays ahead of the model: reading
  `instance.model.field` gives that object, the snapshot gives the state of the model, and every later signal of
  another state is refused and thrown again. The next write of an acceptor puts both in agreement.
- **CO7. A held step keeps its undo.** A refused signal opens no transaction (OW4), so it does not close the undo
  of a held step: an awaited reaction that fails afterwards undoes the step whole (U7), and `STEP_NOT_UNDONE`
  (U12) is not reached by it.
- **CO8. An object that leaves the model.** An instance has no `destroy` in 2.0: an object stays attached as long
  as its field holds it, and an instance that the application drops keeps refusing the signals of its objects.
  To let an object live by itself, an acceptor takes it out of the model (a nullable field set to `null`, its
  node removed): from that commit on its signals are ignored, with no error and no `hydrate` (OW3).

### What changes in the rules above

- **A2-F6**: door (b) is closed. Both remaining writes are refused with `WRITE_OUTSIDE_STEP` before anything is
  written. Its normative sentence ("an object of a `custom` field of the model is changed inside acceptors
  only") stands, and is now enforced; so is the last sentence of A2-D3.
- **S12b**: the second "not covered" case is closed (the transaction by A2-F4, the signal by CO2). The third
  (what lies inside an `opaque` value) stays.
- **U12**: read with CO7.
- **S5c, S8, RS3**: on the documented surface there is no "transaction that Ravioli did not open" and no wake
  phase started by a write that was not a step; of S8 there remains the first run of an autorun. The branches
  stay, and their tests, which reach them through `rawContainer` (the rig of the alpha.2). Removing them is a
  lot of its own.
- **"Errors and codes" of the alpha.2**: the row of `WRITE_OUTSIDE_STEP` reads "a write on a node, `create`, or
  the signal of a `custom` object, outside a step". No new code.

### Breaking change and migration

- **CO9. It breaks a use that the alpha.2 already forbade in words.** A2-F6 and the release notes of the alpha.2
  say "changed inside acceptors only", and the code let it pass: the state moved with no step. From this lot on
  the same call throws and the object is put back. No type changes. Two kinds of code are concerned; Jared is on
  Ravioli 1.x and is not. A user of Crafter alone sees nothing: the option is off by default (OW2).

  | 2.0.0-alpha.2 | this lot |
  |---|---|
  | `instance.model.gauge.set(x)` from application code, a reaction, an observer, a transformation | declare an acceptor whose mutator calls `m.gauge.set(payload)`, and an action: `await instance.actions.setGauge(x)`; from a reaction, `actions.setGauge(x)` is the next step (S10) |
  | a `custom` class that calls the listener of `subscribe` when it changes by itself | two channels (CO5): its own callback towards the application, which calls an action; the listener only from the methods that acceptors call |
  | a `hydrate` that redraws or resets whatever it is given | `hydrate` given the state the object is at does nothing (CO5) |
  | a test that puts the object in a state by calling its method | an action, `factory.create(input)` with that state, or `instance.restore({ data, controlStates })` |
  | a method of the object called in a mutator | unchanged |
  | a Crafter container used without Ravioli | unchanged (without `owned`) |

### Cost guard (what must not regress)

- **CO-G1. Nothing on the path of a step.** The diff of Ravioli is one member, `owned: true`, in the options
  object given to Crafter at `create` (built once per instance), placed after the options of the caller. No line
  changes in `call`, `step`, `examine`, `present`, the landing or the reactions. Crafter's part is OW-G1: one
  boolean per container, and one test of it where a signal comes with no transaction open. Checked by the
  reviewer on the diff.
- **CO-G2. No regression against 2.0.0-alpha.2.** The gate of A2-G5 (`bench/gate.js`, `bench/gate-agg.js`, the
  protocol of "Gate 5"), the lot against its parent `53ba18a`: cases A, B and C, at 2 000 and 50 000 items: **no
  `LOSS`**. Bytes per step and per instance: the parent's. Read once, by a background agent, with OW-G3 of
  Crafter; a `LOSS` blocks the lot until the arbiter has seen it.
- **What a refused call costs** (off every step): Crafter's OW-G2, one `hydrate` and one error; Ravioli runs no
  line for it.

### Tests (a test author who is not the author of the code; before the code, committed alone)

`test/custom-outside-step.test.ts` is rewritten: the three cases of the reproduction keep their place (1 to 3)
with the expectations of this contract, and its helper `expectNoSilentChange` is asserted at the end of every
test of the file. Rig: `createContainer` of `test/queue-rig.ts`, the `Panel` and the `Gauge` of the reproduction
(`set(n)` sets and signals; `hydrate` records its calls), a journal sink and a batch listener.

1. "application code calls gauge.set(42) when nothing runs: the call throws WRITE_OUTSIDE_STEP; the snapshot,
   stepId, batchId, lastProposal, the journal and the batches received are those of before; gauge.n is 1 again"
   (CO2; reproduction, case 1).
2. "from the do of a step reaction: the step of the call stands (hits + 1, stepId + 1, one more journal line,
   one more batch); the gauge is unchanged in the snapshot and on the object; the error is the reaction's:
   with onError it receives WRITE_OUTSIDE_STEP once and the promise resolves, without it the promise of the
   call rejects with it" (CO3; reproduction, case 2).
3. "from an autorun of instance.container woken by a step: stepId + 1, one more journal line, one more batch;
   the error told once, as in 2; no batch arrives later" (CO3; reproduction, case 3).
4. "in a mutator gauge.set(7) is a write of the step: its batch carries the replace of the gauge, stepId + 1,
   one journal line; in a group whose second member is refused the gauge is given its state back and no step
   is taken" (CO4).
5. "from an action function and from isAllowed: the call throws WRITE_OUTSIDE_STEP (an isAsync action: its
   promise rejects); no record, no journal line, nothing queued" (CO3).
6. "from the when of a reaction, and from a runOnInit reaction at creation: an error of the reaction; create
   returns the instance, stepId is 0, no batch" (CO3; S16).
7. "from the do of an awaited reaction while its step is held: the step is undone whole: the record is
   'undone', the model and stepId are those of before the call, and the error told is the WRITE_OUTSIDE_STEP,
   never STEP_NOT_UNDONE" (CO3; U6, U7).
8. "application code calls gauge.set while a step is held (the thenable of its awaited reaction pending): the
   call throws; in one run the thenable is then rejected and the step is undone whole, with no STEP_NOT_UNDONE;
   in another it is fulfilled and the step is journaled stepped, with one batch" (CO7).
9. "from a batch listener and from a tracker of instance.container, and from a computed read when nothing runs
   (get() throws): the state is as the step left it" (CO3).
10. "from a transformation of the representation: it fails with WRITE_OUTSIDE_STEP, the step stands and the
    representation is as it was (V21); from a reader of the representation: an error of the reader (V23)"
    (CO3).
11. "from the journal sink and from onError: told as an error thrown there; the queue does not stall: the next
    action steps" (CO3; S9).
12. "an object that ticks (fake timers; 50 ticks, each a new state signalled, the object catching what its
    listener throws): 50 refusals; the snapshot, stepId, batchId and the journal never move and gauge.n is the
    model's after each tick; an action called afterwards steps, and its batch carries its own patch only"
    (CO6).
13. "the normal path: the object changes by itself and calls onInput; the application calls an action with
    that state; the mutator calls write: nothing is thrown, one step, one journal line whose proposal carries
    the state, one batch with one replace; a mirror (A2-F7) fed by subscribe has the same snapshot" (CO5).
14. "the normal path, not accepted: the condition of the acceptor says no: the record is rejected and
    journaled, the model is unchanged; the application calls hydrate with a copy of the state of the snapshot:
    the object is back, nothing is thrown, no batch" (CO5).
15. "the journal read again: the proposals of a session that used the normal path, built again from their
    records (A2-P7) and presented to a second instance, give the same snapshot, the gauge included" (CO5).
16. "restore and reset: the object receives hydrate with the state of the landing, nothing is thrown and no
    step is taken for it; after the jump a call outside an acceptor is refused as before it" (CO2).
17. "an object taken out of the model by an acceptor (a nullable field set to null; its node removed): its
    later signals throw nothing, call no hydrate and change nothing" (CO8).
18. "hydrate throws at the refusal: the user's onError receives what it threw, once; the call still throws
    WRITE_OUTSIDE_STEP; the model is unchanged and the next action steps" (CO6).
19. "create(input, { owned: false }) given through any: the container is owned all the same (the assertions of
    test 1)" (CO1).
20. "no batch without a step: over a scripted run of 200 calls drawn with a fixed seed (actions that step, that
    are refused, that change nothing; gauge.set from application code, from a reaction, from an autorun and
    from a timer), after each call either stepId rose by one with one more 'stepped' line and one more batch,
    or the snapshot, stepId, batchId and the batches are all unchanged; at the end the number of batches is the
    number of 'stepped' lines" (CO2: the order of Daniel, as an invariant).
- `test/container-facade.test.ts`, test 11, changed: "what remains: a field assigned outside a step throws
  WRITE_OUTSIDE_STEP, and so does the signal of a custom object outside an acceptor (A2-F6, CO2)"; its second
  half asserts the throw, no batch, `batchId` and `stepId` unchanged, and `dial.n` back to 1.
- `test/types/container-facade.ts`, extended: `create(input, { owned: false })` does not compile.

That is 22 tests: 20 that run in the file, one changed, one of types. Red before the code: 1 to 3, 5 to 12, 16
(its second half), 18 to 20, and the changed test 11; green already, and guards of the lot: 4, 13 to 15, 17
(the test author confirms each by running the file, and reports a green one that this list calls red). No
other existing test of Ravioli changes: none signals outside an acceptor (read: `step-errors.test.ts` replaces
its gadget inside a mutator).

### Choices made, open to challenge

1. **Refused, and not turned into a step by Ravioli** (an action that Ravioli would call for each signal, or a
   step with a proposal made up by Ravioli): a step answers a proposal that acceptors examined; a write with no
   acceptor has no outcome to journal. The application calls the action (CO5).
2. **The error is Crafter's `WRITE_OUTSIDE_STEP`**, against a code of Ravioli: Ravioli runs no line there, and
   it is the fault S12b already names for a field.
3. **Always on, with no option of `create`**, against `owned` passed through: an instance whose model can be
   written beside its steps is what the order forbids.
4. **The object is put back** (Crafter's OW4), against an instance marked "diverged" and against a read of the
   field that would give the last known state: the state of the instance never diverges, the read of a `custom`
   field is the object (a contract of Crafter), and Crafter cannot tell whether an object obeyed (OW9).
5. **Thrown into the object's own callback for a change it made by itself** (CO6), against a report to `onError`
   alone: one rule for every caller, and the class that needs another path has one (CO5).
6. **The branches of S5c, S8, U12 and RS3 stay** in this lot, against removing them with the door that fed
   them: they are Ravioli's defence, their tests pass through the rig, and taking them out is judged alone.

## Set aside

View and render: no main use case for now.
