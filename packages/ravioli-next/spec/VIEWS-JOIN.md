# The join of the views: contract of the second lot

> **In 2.0.1.** `join`, by `$id` and by key, ships in the published `@warfog/ravioli-next/views`. The status lines
> below are kept as they were written, before the code.

Status: **written 2026-12-27 by the design arbiter, on Daniel's decision of that day, relayed: « On part sur les
jointures »** (D16 of `VIEWS.md`). He saw this form, with `prefab` typed `Prefab | undefined`:

```ts
view(data.entities)
  .join('prefab', data.prefabs, e => e.prefab)
  .map((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? '…' }))
```

It is **the lot V2 of the views**, after the lot V1 (a view inside `setRepresentation`; `VIEWS.md`, part
"Declaration", `VW1` to `VW14`). Design only: nothing run, no test, no code. Same path as every lot: this
contract, a contradictor, the tests by a test author who is not the coder, the code reviewed by Opus on the
uncommitted diff, on `wip/views-k`, nothing into `dev`. Every name is provisional (`NM1`). The first writing of
this file, an hour earlier, held the join back for Daniel's answer and proposed the word `lookup` with a third
argument: both are replaced by his decision.

**Amended the same day after the contradiction** (`_perf-ravioli/VIEWS-SETREP-ATTACK.md`, objections B1, B2,
M1, M8 to M13 and the reductions R7 to R11; the rulings are `_perf-ravioli/VIEWS-SETREP-RULINGS.md`). A minimum
version is built first (`JN16`): **the example above, whole, on a model whose `prefab` is a `reference`**. What
Daniel's own lists still lack after it is said below, and one question is his: how a join finds its target when
the model names it by a field ("The question for Daniel", at the end).

**Amended the same day by the lot J0** (`JN10`, `JN15`; `VIEWS.md`, row AM17; nothing run). The clauses of the
part "Engine" of `VIEWS.md` that a join changes are rewritten there for the minimum version, with six new ones,
`LK1` to `LK6`; in the engine a join is a *link*. This file gains the exact test lists of J1 and J2 (`JN17`),
where the lint cases stand and how room is kept for a fourth argument (`JN18`), and three corrections: a `move`
of a target (`JN5`), what is a method and what is not (`JN9`), the days (`JN15`). **The relay's constraint:
Daniel has not chosen between the answers A and B of the question at the end; the minimum version is built and
tested by the id only, and nothing in it makes a fourth argument impossible to add.**

**Ruled the same day on the eleven premises the test authors of J1 and J2 doubted** (`VIEWS.md`, row AM19; the
tests read unrun and uncommitted, nothing run): the table "The rulings on the tests of J1 and J2", after the
lists of `JN17`. Four places of this file were inconsistent and are corrected: an array assigned to a joined
collection (`JN5`), the model of the example (`JN17`, J2, case 2), where a refused step is told (case 9), and
what `derived` counts when a `key` faults (case 53).

**Amended the same day on Daniel's answer to the question at the end** (relayed: yes to « Jointures avec vos
fiches Wizar : puis-je ajouter le quatrième argument `p => p._id` ? »). The answer is B. Its contract is the
last section, `JK1` to `JK14`: where `JN2`, `JN12` and `JN16` say "found by a field: not in this lot", it is
that lot. Design only, nothing run; the minimum version by the id is untouched by it (`JK12`).

Read for it: `VIEWS.md` (the scope E8, `SR1`, `SR2`, `SR5`, `SR8`, `FN1` to `FN3`, `OP-H6`, `EQ2`, `FB1`, `DV5`
to `DV13`, `VW1` to `VW14`); `IVM-FRAMEWORK.md`, section 2 (the `join` of the prototype, measured, not ported);
`IVM-2.0-PLAN.md` (question 25, "no `join` in 2.0": answered the other way by D16); and Daniel's own lists, read
only: `wizar-admin-build/packages/web/src/views/lignes.ts` (`lignesEntites`, `lignesPrefabs`).

## Why a join, on Daniel's own lists

His lists read a second collection to make a row: an entity shows the name of its prefab
(`noms.get(doc.prefab) ?? 'prefab introuvable'`), and the name of the entity that contains it, which is another
item of the same list. A view of the lot V1 cannot write that and stay incremental: its functions read their item
and the value of `with`, and nothing else (`FN1`). Without a join a developer has three ways, none good:

- **the plain array**, the current method: right, computed again at each chain;
- **a view with the table of names given through `with`**: right, and not worth it: any name that changes makes
  the whole list be read again, and the table is compared by content at each run;
- **a view function that reads `data.prefabs` through its closure**: wrong in silence, and refused by the lint
  rule (`VIEWS-LINT.md`, `outer-variable`).

**What these two lots serve, and what they do not** (objections B1 and M12; his files read, nothing run). They
serve the list shown to him: entities with the name of their prefab, on a model where an entity holds a
`reference` to its prefab. **They do not yet make his own lists views**, for four reasons, none of them hidden:

1. **His cards name each other by a field.** `Card = model('Card', { _id: str, doc: frozen<any>(…) })`
   (`wizar-admin-build/packages/model/src/world/world.ts:51`), and an entity names its prefab by `doc.prefab`,
   which is the prefab's `_id` (`packages/web/src/views/lignes.ts:66`, `:73`). A join finds by Crafter's id
   (`JN2`). It is the question for Daniel, below.
2. **His lists are sorted by a comparator**: `Intl.Collator('fr', { numeric: true })`, then by `_id`
   (`packages/model/src/tri.ts:7-11`). A view sorts by a key, texts by code unit (`DV9`, `OP-L3`): "É" after
   "z", "Lieu 10" before "Lieu 2". Until a sort key for a locale exists, the view gives the rows in the order of
   the collection and the screen sorts them, or the list stays a plain array.
3. **Rows of one name carry a mark made from the ids of all their homonyms** (`views/homonymes.ts:10-35`): it
   depends on a group of rows, which neither a join nor a count gives.
4. **His list of prefabs counts the entities of each**: the operator announced below, not built.

So the first list of his that a view can show whole is the one this lot is tested on, once his model holds a
reference or the question below is answered; the lines 2 to 4 stay in the screen or in a plain array.

## What a developer writes

```ts
setRepresentation(({ data }) => ({
  entities: view(data.entities)
    .join('prefab', data.prefabs, e => e.prefab)                     // the prefab the entity names
    .join('container', data.entities, e => e.location?.container)   // another entity of the same list
    .where((e, { prefab }) => prefab?.archived !== true)             // a filter on the joined object
    .map((e, { prefab, container }) => ({
      name: e.name,
      prefab: prefab?.name ?? 'prefab introuvable',
      inside: container?.name ?? null,
    }))
    .orderBy('prefab'),                                              // an order on the joined object, through the row
}))
```

In this example `location` is a child object of the entity, and `container` a reference it holds: a `key` may
give a reference found anywhere in its item. The model of the tests holds that reference on the entity itself,
`inside` (`JN17`), so their second join is `.join('container', data.entities, e => e.inside)`.

## The rules

- **JN1. One word, and the rows stay those of the main collection.** `join(name, collection, key)` finds, for
  each item of the view, one item of another collection. A view still has one main collection, the one given to
  `view`, and one row per item of it at most: **never a row per pair**, and a join neither adds nor removes a
  row. The joins stand right after `with` and before the first `where` or `map`, **in any number**, each under
  its own name.
- **JN2. `join(name, collection, key)`.**
  - `name` is a text, written in place: the name under which the functions read the joined object.
  - `collection` is a list or a Map of models of this instance (`VW8`). **It may be the main collection itself**:
    an entity and its container. An item may then be joined to itself.
  - `key(item, context)` says which item of `collection` is meant. It gives a reference of the item (a field
    declared `reference(...)`: in the item value it is `{ $ref: id }`, `FN2`), or the id itself as a text (so
    `e.prefab?.$ref` too), or `null` or `undefined` when there is nothing to find. It reads its item and the value of `with`, not what
    another join found: a join through a joined object, two hops, is not in this lot (`JN12`).
  - The item is found **by its id** (`$id`). The joined collection is a list; a `Map` is a later lot (`JN16`).
    Found by a field of the target (`p => p._id`): not in this lot, and Daniel's to say (the question below).
- **JN3. The second argument.** Every function of the head after the joins (`where`, `map`) receives its item
  and, as its second argument, one frozen record: **each joined object under its name**, and, when the chain has
  a `with`, the fields of its value beside them. A joined object is the item found, as a frozen plain copy with
  its `$id` (`FN2`): the same form as the first argument, so a reference inside it is `{ $ref: id }` and cannot
  be followed. The value of `with` is a plain object from the lot V1 on (`VW2`), and none of its keys is the name
  of a join (`PROJECTION_BAD_CHAIN`, `JN9`). *Reason*: Daniel's form reads the joined object in the second
  argument, where `DV7` puts the context; one record keeps one rule ("the second argument is what the chain
  gives a function beside its item") instead of an argument whose rank depends on the chain. The types of the
  merge hold (`JN-T6`, the second mock-up). **How the record is made is internal** (M9): one object per row
  computed, which need not copy the fields of `with` (they are the same for every row); `JN11` counts it.
  **A joined object is found in the collection, not among the rows of the view** (M8): in a list joined to
  itself, a container that the view's own `where` leaves out is still found.
- **JN4. Nothing found: `undefined`, and the row stays.** An empty reference, an id that no item of the
  collection has, a target that was deleted: the joined object is `undefined`, the row is still computed, and
  the function says what to show (`prefab?.name ?? '…'`). The engine remembers what the row asked for: **when an
  item with that id arrives, or comes back, the rows that asked for it are computed again.**
- **JN5. What is computed again, case by case.** "Computed again" is: the head of the chain runs once for that
  row, in the flush of the chain (`OP-H6`), and the row is compared with the one in place (`EQ2`): it is
  written, and its readers wake, only if it differs.

| what happens | what runs | what is shown |
|---|---|---|
| an item of the main collection changes | its `key` functions and its row, as today | its row |
| **the reference changes** (the item names another target) | the same: it is a change of the item | the row reads the new target |
| **the reference is emptied** | the same | the joined object is `undefined` |
| **the target changes** | the rows whose `key` named it, and only those | each row that reads the changed field |
| the target changes a field no row reads | the same rows run; they are equal | nothing is written, nobody wakes |
| **the target is deleted** | the rows that named it | the joined object is `undefined`. **It happens for a text key and for a reference declared `onDelete: 'nullify'`**, which the model empties in the same step: the row is still computed once. A target that a plain `reference` still names cannot be deleted: Crafter refuses the step (`DANGLING_REFERENCE`, `API.md:1849`, `:3467`) |
| **an object above the joined collection is replaced by an action** (`data.box = { … }` under a join on `data.box.prefabs`) | the joined source is loaded again (`FD5`, the row "a strict prefix"); every row of the view, once, with its `key`s | as `VW5`, 3: the same view, built once |
| **an array is assigned to the joined collection itself** (`data.prefabs = [ … ]`) | it is read patch by patch (`FD6`): the rows that name a target that changed, left or arrived, and no other; no `key` runs for them (a target that the assignment only moves to another place is the line of the `move`, below). An item of the main collection that the step itself changed (a `nullify` reference emptied because its target left) runs with its `key`s, as any changed item | each such row that differs. **Corrected on the tests of J2**: this line and the one above were one, "the joined collection, or an object above it, is replaced: every row", which `VW5`, 3, and `FD6` contradict for the collection itself |
| **the target comes back**, or arrives after the rows that name it | the rows that named that id | the joined object is there again |
| the order of the joined collection changes, by a `reorder` (a `sort`, a `reverse` of many items) | nothing | |
| a target is taken out and put back at another place (a `move`, a `swap`, a `sort` of few items) | the rows that named it run; they are equal (**corrected by J0**: it read "nothing"; `VIEWS.md`, `FB2`, `LK6`: the engine knows that the target was touched, not how) | nothing is written, nobody wakes |
| the value of `with` changes | the whole view, once (`FB1`): keys, joins, rows | |
| a list joined to itself: an item that is also a target changes | its own row, and the rows that named it | |

  **When `key` runs** (M8): for an item that changed, and in a pass over the whole view; **never for a change
  of the target**. The engine keeps the id each `key` last gave, and a row computed again because its target
  changed is made from that id. So the tests can count the runs of `key`.

- **JN6. A filter and an order that depend on the joined object.** A `where` reads the second argument: when
  the target changes, the rows that named it run again, **and a row may enter or leave the list for it**. The
  ends of a chain read the row, as today (`DV9` to `DV11`): to sort, sum or group by a field of the joined
  object, `map` puts it in the row and the end names it (`orderBy('prefab')` above); when the target is renamed,
  the rows that named it move. **A chain that joins on a reference field needs a `map`** (M1): with none the
  rows would be the items, and an item that holds a reference cannot be a row (`S3`; refused by the types,
  `VW12`).
- **JN7. What a function may read.** `FN1` gains one word: its item, the context, **and the objects its joins
  found**. `key` is a view function. The lint rule accepts every read of the second argument, joined objects
  included, as it accepts the item (`VIEWS-LINT.md`, `LN2`, `LN3`); it still reports `data.prefabs` read through
  the closure.
- **JN8. Which view it is, ids, order.** The shape of a chain (`VW3`) gains, for each join: its name and the
  path of its collection. A join added, removed, renamed or pointed at another collection makes another view
  (`VW7`). The id of a row is its place and the id of its main item (`DV16`); the order is that of the main
  collection, or of `orderBy`. A join changes neither.
- **JN9. Errors.** **A reference**, for `key`, is an object whose one member is `$ref`, a text (`FN2`). A `key`
  that gives anything but a reference, a text, `null` or `undefined` is a fault of the view,
  `PROJECTION_BAD_JOIN_KEY` (new), told as `VW11` says (a failure of the transformation: nothing of the step is
  shown), with the item in its message. Thrown by the method, inside the transformation, so a failure of the
  transformation too (V21), `PROJECTION_BAD_CHAIN`: a name that is not a JavaScript identifier, or is
  `__proto__`; two joins under one name; a `key` that is not a function; a join after a `where` or a `map`; a
  `with` after a join; a key of `with` that is the name of a join. A collection that is not a list of models of
  this instance, `null` and `undefined` included: `PROJECTION_BAD_SOURCE` (`VW11`): **a joined collection must
  be there**; in the minimum version a chain cannot be written with and without its join by a condition
  (`VW15`), so a model whose joined collection may be absent keeps a plain array for that list.
  **Corrected by J0, on what V1a built.** *A join after a `where` or a `map`, and a `with` after a join, are
  not `PROJECTION_BAD_CHAIN`: they are not methods.* The chain that `where`, `map` and `join` answer has no
  such member, as a chain has no `with` after a `where` since V1a; the types refuse both, and at run time the
  call is JavaScript's `TypeError`, a failure of the transformation as any other. *The other refusals of the
  method stand*, each with its sentence, and so do `PROJECTION_BAD_SOURCE` for the collection (judged by
  Ravioli at step 2 of `VW9`, not by the method: `view` does not judge its source either) and
  `PROJECTION_BAD_JOIN_KEY` (the fault `bad-link-key` of the engine, `LK2`). **The sentences are in
  `VIEWS.md`, `VW15`, "The sentences of the join": a proposal, Daniel has not seen them.** A name is an
  identifier name of JavaScript, a reserved word included, and not `__proto__`. In a message a join is named
  `join[i]`, `i` its position among the words of the chain, and **a join counts in the index of the words
  after it** (`VIEWS.md`, `RP4`): after one join the first `where` is `where[1]`. The message of a bad joined
  collection (`PROJECTION_BAD_SOURCE`) holds, beside the key of the view, **the name given to `join`**
  (ruling J2-7; `VIEWS.md`, `VW15`).
- **JN10. What the engine holds** (internal). A joined collection is a source like another: a path, a copy kept
  from the patches, shared with every view that reads that path (`SR1`, `SR2`); the main collection joined to
  itself is one copy. **The join index**, per join: for each element of the main source, the id its `key` last
  gave; and from an id to the elements that gave it, **kept for an id that no item has** (`JN4`), and for an
  element that a `where` rejects (`JN6`: it may enter). At a flush the dirty keys of a view are those of its
  main source, joined with the elements the index names for each item of a joined source that changed, arrived
  or left; the head still runs once per dirty key. The joined object handed to a function is the item value of
  the copy (`SR5`: the same object while the item did not change). The core still imports nothing (`AR1`). **The
  scope E8 is amended by this lot alone**: "one linear chain per projection" reads "one main source and the
  collections its joins name", and `join` leaves the list "Not in 2.0" in this form only.
  **That sentence understates the work** (M11): the part "Engine" was written for one source per projection.
  **J0 rewrites, before the tests of J1, each clause that changes**, and the list is: `LC2` (the chain holds
  its joins, each with the path of its collection; the closed list of malformed chains gains those of `JN9`);
  `LC1` and `FL3` (a projection waits while any of its sources is `unloaded`, and is `lost` when any is
  absent); `LC7` (a disposed projection leaves every source it reads); `SR2` (a joined source is shared like
  another); `FD4` and `FD1` (the dirty keys of a projection come from its main source and, through the index,
  from its joined sources); `OP-H6` (the head still runs once per dirty key); `FB1` and `FB3` (a fold and a
  build run `key` and read the joined copies); `FB2` (a reorder of a joined source is nothing); `RC1` to `RC3`
  (`recompute` with joins, the oracle of `join.test.ts`); `AT1` to `AT3` (a `key` that faults); `AD1` and `AD3`
  (the adapter loads the joined sources); `RP2` and `RP4` (`projection.source` stays the main path; a join is
  an operator, named `join[0]`). Nothing of the part "Output" changes: a join changes what a row holds, not
  how it is written.
  **Done by J0 (2026-12-27; `VIEWS.md`, row AM17).** Each clause of that list carries a paragraph "With
  links", or was reworded; what the engine holds and does for a join is `LK1` to `LK6` there, which replace
  the first half of this clause as the text to build on. **The list was short of ten places**, rewritten
  with it: the internal surface (section 3: `Link`, `Chain.links`, the member `link` of a fault, the adapter's
  `CollectionLink`); `SR3`, `LC6` and `IE3` (the projections of a source are those that read it either way);
  `OP-H1` (the second argument); `FL2` (a projection runs in the turn of its main source); **`FL4`** (the
  dirty set of a source is emptied when every projection that reads it has run: emptied after the
  projections of its own path, as the code does today, it would lose the change of a target for a projection
  whose main source comes later); `LC5` (the context of a chain with links is a plain object); `RC4`; and
  `VW3` (what a view carries for its joins). Two kinds of fault are added, `bad-link-key` and
  `bad-link-source`.
- **JN11. Cost, said before it is measured.** A change of a main item costs what it costs today, plus one read
  of the joined copy per join. A change of a target costs its fan-out: **one prefab renamed whose 500 entities
  are shown computes 500 rows in that step**, of the 5 000 of the list. Memory: the index, one entry per element
  of the main source and per join, and one more copy when the joined collection had no view before. The
  prototype's `join` (another engine, plain objects; `IVM-FRAMEWORK.md`, section 2) [measured there]: 0.0023,
  0.127 and 6.80 ms per step for 1, 100 and 5 000 rows changed on the main side, against 3.95, 5.46 and 5.25 for
  the full computation; with one item of the other side changed per step and a fan-out of 3 125 rows: 1.19, 1.75
  and 9.64 against 2.88, 4.45 and 5.74; 17.3 to 17.8 MB retained at 50 000 rows, against 10.8 for a filtered and
  sorted view. **Measured on this engine, 2026-12-28** (`JN14`; time per step, 5 000 entities): against a full
  recompute by the plain array (about 1 900 µs for `map`, 2 780 µs ordered), a change of a target that k rows
  name costs less than it up to A = 150 rows named (3.0 %) and more from B = 500 rows named (10.0 %), for a
  `key` that gives a reference, a `key` that gives a text and a join with a `by`, in both shapes; between A and
  B it is not measured.
  **The verdict expected, said now** (M10). On the engine as measured without joins, a view loses to the plain
  array from about 3 % of the rows changed in a step (README of `packages/projections`: at 10 % it costs 1.41
  to 2.39 times the array). A target that many rows name changes that many rows. So **"one prefab renamed, 500
  rows of 5 000" is 10 % and is expected to lose**, by that ratio and the join's own overhead; a prefab that 10
  entities name is expected to win widely; the measure confirms both (above). The sentence the README
  will carry, with the figures the measure gives: *"a join pays when a step changes a target that 3 % of the rows
  name, or fewer, and loses to the plain array from 10 %; a list where one target is named by a large share of
  the rows, and changes often, is a plain array"*. Per row computed the
  join adds one object for the second argument.
- **JN12. Not in this lot.** A row per pair; the list of the items that name a row, and their count (Daniel's
  `lignesPrefabs`: the number of entities of a prefab), which is another operator, announced below; a `key`
  that reads what another join found (two hops); a join found by anything but the id (a field of the target:
  the question for Daniel; the key of a Map); **a `Map` as the joined collection** (R8: its slot is the map
  key, `SR8`, so finding by `$id` asks an index from id to key that this lot does not build;
  `PROJECTION_BAD_SOURCE` meanwhile); a join into a view; the client side. What a join cannot write stays a plain array, as today.

## Types

**A types-only mock-up was run apart** (another agent, 2026-12-27; `_perf-ravioli/views-join-types/`: `api.ts`,
`model.ts`, `test.ts`, `brand.ts`, `probe.ts`; TypeScript 4.9.5, `strict`; the root of the repository asks
`^4.7.4`). Its files were read here, not run again. Its declaration:

```ts
join<N extends string, U>(name: N, source: List<U> | Map<any, U>,
                          key: (e: T) => NoInfer_<U> | null | undefined): View<T, J & { readonly [K in N]: U | undefined }>
map<R>(fn: (e: T, joins: J) => R): Rows<R>
```

The requirements, and what the mock-up says of each:

- **JN-T1. No annotation.** The item of every function is inferred from the collection given to `view`; a joined
  object from the collection given to `join`; the name from the text written in place.
- **JN-T2. A joined object is `T | undefined`.** So `prefab.name` without `?` does not compile.
- **JN-T3.** A field that the joined model has not does not compile.
- **JN-T4.** A name that no join of the chain declares does not compile (`{ quest }`).
- **JN-T5. The collection holds the model the reference designates.** `join('prefab', data.quests, e =>
  e.prefab)` does not compile when `prefab` is a reference to a `Prefab`. A `key` that gives a plain text is
  accepted for any collection: nothing can be checked there.
- **JN-T6. Several joins add up**: after several joins the second argument has every name, each with its own
  type; with a `with`, the fields of its value too.
- **JN-T7.** The type of the representation does not change: a list of the rows (`VW12`).
- **JN-T8. The item and a joined object are typed as what the function receives at run time: a plain copy
  (`FN2`), in which a reference is `{ $ref: id }`, which names its target and nothing more.** So `e.prefab` can
  be given to `join`, and `e.prefab.name` and `container?.container?.name` do not compile. **It is a requirement
  of the lot V1 too** (`DV13`, `VW12`), and the reason the join exists.

| requirement | verdict of the mock-up | what follows |
|---|---|---|
| `JN-T1` | **holds**: `prefab` is inferred, and the row is `{ name: string; prefab: string }` | the form Daniel saw stands. The key is kept out of the inference of the joined type by a helper, since this TypeScript has no `NoInfer` |
| `JN-T2` | **holds**: refused, TS18048 | |
| `JN-T3` | **holds**: `prefab?.colour` refused, TS2339 | |
| `JN-T4` | **holds**: `{ quest }` refused, TS2339. A name declared twice was not tried | declared twice is refused at run time (`JN9`) |
| `JN-T5` | **holds in part**: `data.quests` is refused (TS2322), **by the shape of the model only**. Two holes compile: a collection whose model has a subset of the target's fields (`Tag { name }` for a reference to a `Prefab`), and a model with the same fields under another name (`Monster`) | below |
| `JN-T6` | **holds** for several joins, one of them on a Map, and for a list joined to itself (the model that refers to itself needs the hand-written interface Crafter already asks for). With a `with` in the chain: not tried in the first mock-up, **holds in the second** | `JN3` stands |
| `JN-T7` | not in the mock-up | `types/view-join.types.ts` |
| `JN-T8` | **not met by the first mock-up**, which types the item and the joined object as the object of the model: a reference is its target itself (`dsl.ts:108-117`), so `e.prefab.name` compiles and reads `undefined` at run time (`FN2`). **Met by the second mock-up**, below, with the holes it lists | below |

**Ruling on `JN-T8`: the types follow the run time, not the reverse.** A function of a view receives a copy; that
is what makes a reference impossible to follow, and what lets a rule of text guard the rest (`VIEWS-LINT.md`).
Typed as the object of the model, a function that follows a reference compiles and shows nothing, in the very
place the join was made for. What the types need is to tell, in the type of an item, a reference from a child:
from `List<V>` the views have `V` alone, and in `V` both are the object they lead to (`types.ts:69`). **So one
change of Crafter's types is asked, at the type level only: the value type of a `reference` field carries a
mark**, from which the views derive the type of an item value.

**The second mock-up** (another agent, the same day; `_perf-ravioli/views-join-types/v2/`: `ref.ts`, `copy.ts`,
`api.ts`, `test.ts`, `crafter-tests.ts`; TypeScript 4.9.5, `strict`, exit 0 as reported; its files were read
here, not run again). Its three declarations:

```ts
// Crafter (ref.ts): the mark. The function type makes it invariant in the target.
interface RefMark<V> { readonly [REF]?: (v: V) => V }
type Ref<V> = V & RefMark<V>                     // the value type of a reference field; `reference(T)` answers it
// the views (copy.ts): what a function receives
type CopyRef<V> = { readonly $ref: string } & { readonly [TARGET]?: (v: V) => V }
type PlainCopy<T> = /* a leaf: itself; a marked field: CopyRef; a date: { $custom: 'Date', state: number };
                       a List: a read-only array; a Map: a record; a Set: an array; else field by field */
type Item<V> = PlainCopy<V> & { readonly $id: string }
// the chain (api.ts)
join<N extends string, U>(name: N, source: List<U> | Map<any, U>,
     key: (e: Item<T>, context: J) => CopyRef<NoInfer_<U>> | string | null | undefined)
     : View<T, J & { readonly [K in N]: Item<U> | undefined }>
```

**What it shows.** `JN-T1` to `JN-T6` hold on it, with no annotation, and `JN-T6` with a `with` in the chain:
the fields of its value and the joined objects are one record (`JN3` stands; the third argument is not needed).
`e.prefab.name` is refused, and so is a reference inside a child, inside a list of children, in a list of
references and inside a map; `e => e.prefab` is the reference, and `e.prefab?.$ref` is a text. A list joined to
itself: `container?.name` compiles, `container?.container?.name` does not. The copy is read-only, a list in it
has no method of Crafter's (`getById`). On the model, nothing changes for code that follows a reference
(`entity.weapon.damage = 2`) or assigns a plain object to one. **The first hole of `JN-T5` is closed by the
mark alone**, since it is invariant: a collection whose model has a subset of the target's fields (`Tag`) is
refused. **The second stays**: a model of the same fields under another name (`Monster`) compiles.

**What the types do not say, ruled one by one.** None of these is a stale row; each is either correct code
refused, or a read that gives `undefined` at once, at every row, from the first run.

| what | ruling |
|---|---|
| **A hand-written interface that forgets `Ref`.** A model that refers to itself needs the interface Crafter already asks for (`API.md`, section 8); each reference field of it must be written `Ref<X>`, a list of references `List<Ref<X>>`. Forgotten, the field is typed as a child: `e.next?.name` compiles and reads `undefined` | **accepted, documented in `API.md`, section 8.** The omission is a compile error as soon as the field is given to a `join`, which is where a reference of a view is used. Nothing at run time says it (D17) |
| **An `opaque` field.** Its value type is the developer's own type; the copy holds `{ $opaque: name }` (`FN2`), so a field read through it compiles and reads `undefined` | **not typed in these lots.** A mark on `opaque` is the same technique and one more change of Crafter's public types; an opaque is a handle (a socket), not what a row shows. Listed in the README of the views; the mark is taken if a real list trips on it |
| **A `custom` field.** Recognised by its shape (`hydrate`); typed `{ $custom: string; state: S }`: the state is exact, the name is a `string` and not its literal. A date is exact | **accepted** |
| **The `$id` of a model inside the item.** At run time every model of the copy has its `$id` (`FN2`); the type gives it to the item and to a joined object only | **accepted**: correct code is refused (`e.location.$id`), never wrong code accepted. A mark on models would give it; it is the brand below, later |
| **A `join` after a `where` or a `map`** (`JN1`) | **asked of the types in J2**: `where` answers a type that has no `join` (and no `with`), one interface more; the refusal at run time stays (`JN9`) |
| **A key of `with` that is the name of a join** (`JN3`) | the refusal at run time (`JN9`), thrown at the first run; not asked of the types |
| **The second argument of `key`.** The mock-up gives `key` the record of the joins declared before it; `JN2` gives it the value of `with` alone | **the contract stands**: the declaration of J2 keeps two parameters, the value of `with` and the joins, and `key` receives the first. A test of types refuses `(e, { prefab }) => …` in a `key` |
| **`PlainCopy` and a Map**: a Map is, by its shape, a read-only Set | the type tests a Map before a Set; one case of `types/api.types` pins it |

**What the mark costs Crafter** (the lot "Crafter's types" of `VIEWS.md`, 1 to 2 days [judgement], in
Crafter's lane, with a core review; **not run against Crafter's own tests**). `Ref` is exported and `reference`
answers it. Two lines of Crafter's type tests compare a reference value exactly and are rewritten with `Ref`
(`test/types/positive.ts:39-40`, `recursion.ts:98-99`: read here; the mock-up's `crafter-tests.ts` shows the
rewriting, and that a reference value and its target stay assignable both ways); the mock-up's author names as
likely to change `schema.ts`, `dates.ts`, `negative.ts`, the jest tests compiled by `ts-jest` and
`test/replay/tools/schema.ts`: not read here. **One change a developer of Crafter sees**: a reference value can
no longer be assigned to a reference field whose target is another model of a compatible shape; the target
itself still can. The emit of the declarations with the unique symbol, and Ravioli's own type tests, are to
check in that lot. **No fallback at run time exists if the lot fails** (D17): the types would stay those of the
first mock-up, the lint rule cannot see a read through the item (it has no type information, `LN1`), and what
is left is the fact of `FN2`: `e.prefab.name` is `undefined` at every row from the first run.

**Ruling on the brand of `JN-T5`: not taken into this lot.** The first mock-up shows that an optional phantom
member on the value type, carrying the name already given to `model()`, refuses the hole that is left (the
same fields under another name). Its cost: a second change of Crafter's public types (what `model` answers);
every hand-written interface of a model that refers to itself must extend it; two models of one name and one
shape stay the same type. About 1 to 1.5 days in Crafter's lane [judgement]. *Why not now*: what is left open
is loud, not silent. An id is unique in a container, so a join pointed at the wrong collection finds nothing:
every row shows "not found" from the first run, in every test. The gross mistake (`data.quests`) and the
subset are refused already. The brand stays an option of Crafter's; it would also type the `$id` of a nested
model.

## Tests, measures, lots

- **JN13. Tests**, written first by a test author, each naming its clause. **The exact list, case by case, is
  `JN17`** (lot J0); what follows is the first writing, kept for what it asked. In `packages/projections`,
  `join.test.ts`: one case per line of the table of `JN5`, each counting the runs of every function and reading
  the patches; several joins in one view; a list joined to itself, an item joined to itself; an empty
  reference; a target deleted then back under the same id; a target that arrives after the rows that name it;
  a `where` on the joined object (a row enters, a row leaves); an order through the row (a row moves); a
  container that the view's own `where` leaves out is still found; the joined collection replaced whole; the
  runs of `key` counted (never for a change of the target); the join added to the random differential against
  `recompute`; the faults of `JN9`.
  In `packages/ravioli-next`, `view-join.test.ts`: **first, the example shown to Daniel, word for word, inside
  `setRepresentation`** (an entity, the name of its prefab, a prefab that is absent, then set, then renamed,
  then deleted under a `nullify` reference); the list of entities with its prefab and its container against a
  twin written with plain arrays, on random steps, one batch per chain; a plain `reference` whose target is
  deleted: the step is refused by Crafter and nothing changes. With V1d: `JN8` (a join renamed is another
  view). `types/view-join.types.ts`: `JN-T1`
  to `JN-T8`, positive and negative, taken from the second mock-up, with the cases its table of rulings adds
  (a `join` after a `where`, a joined object read in a `key`). In the lint plugin: the second argument, and the
  `key` function.
- **JN14. Two measures, run on 2026-12-28** with the join built; records, not gates.
  1. **The memory of the join index**: the heap retained by a view of 5 000 and of 50 000 rows with no join, one
     join and two joins, and with a joined collection that no other view reads (its copy counts).
  2. **The fan-out, as a sweep** (M10; it was one point, "one prefab renamed, 500 rows of 5 000"): 5 000
     entities; the step that renames a prefab that 10, 50, 150 and 500 entities name, against the plain array,
     **to find where the two cross**; a prefab that no entity names (expected: nothing runs); and the step that
     changes one entity with no join, one join and two joins (the overhead). The sentence of `JN11` takes its
     figure from it. Run in the session of the grid of `VW13`, before any publication (R10).

  **Run on 2026-12-28**, on PC1, commit `1e7b62b`, Node v22.23.5, in a session of their own, without the grid of
  `VW13` (if the grid is run on another commit, both measures are run again in its session). **No gate was set
  and none is read.** Medians with [min - max]. Arms: `J0` no join; `J1` one join, its `key` gives a reference;
  `J1t` the same, its `key` gives a text; `J2` two joins, the second on the main list itself; `K1` one join with
  a `by`; `T` the plain array. One prefab per 100 entities in measure 1; 48 prefabs in measure 2. The scripts and
  all the tables: `_perf-ravioli/jn14-measure`.

  **Measure 1, the heap retained after creation** (3 passes), in bytes and in bytes per entity. The join index is
  the difference with the joined collection already read by another view:

| the join index | 5 000 entities | B/e | 50 000 entities | B/e |
|---|---|---|---|---|
| one join (`J1`) | 3 495 800 B [3 491 832 - 3 502 480] | 699.2 | 11 232 392 B [11 227 832 - 11 236 336] | 224.6 |
| two joins (`J2`) | 1 672 032 B [1 669 720 - 1 673 576] | 334.4 | 15 266 744 B [15 259 088 - 15 315 360] | 305.3 |
| one join with a `by` (`K1`) | 405 624 B [401 736 - 415 640] | 81.1 | 3 237 512 B [3 211 032 - 3 245 536] | 64.8 |

  With the joined collection read by no other view (its copy counts), per entity at 5 000 and at 50 000: `J1`
  698.5 and 226.6 B, `J2` 337.0 and 308.5 B, `K1` 83.6 and 66.9 B. The view with no join, over no view: 1 219.4
  and 1 122.0 B per entity. The copy of the joined collection is not told apart from zero at 5 000 and is 195.3 B
  per record at 50 000. At 5 000, `J1` retains more than `J2` and than `K1`; the cause was not looked for.
  Read again after 100 steps that each rename one entity, the join index per entity at 5 000 and at 50 000 is:
  `J1` 581.5 and 225.2 B, `J2` 342.6 and 306.2 B, `K1` 81.2 and 64.7 B.

  **Measure 2, time per step** (10 passes), µs, 5 000 entities; `map` is `join` then `map`, `sorted` the same
  then `orderBy`. The step that changes one entity:

| arm | `map` | `sorted` | to `J0`, `map` and `sorted` |
|---|---|---|---|
| `T` | 1941 [1919 - 2063] | 2782 [2716 - 2943] | |
| `J0` | 46.25 [44.04 - 48.42] | 48.61 [47.63 - 52.08] | |
| `J1` | 56.99 [55.06 - 62.69] | 59.57 [57.15 - 60.15] | 1.23 and 1.23 |
| `J1t` | 57.01 [53.38 - 57.88] | 59.42 [55.71 - 61.52] | 1.23 and 1.22 |
| `J2` | 67.90 [65.96 - 70.63] | 70.30 [68.09 - 73.51] | 1.47 and 1.45 |
| `K1` | 59.62 [57.09 - 63.56] | 63.61 [59.78 - 65.05] | 1.29 and 1.31 |

  The rename of a prefab, by the number of rows that name it:

| shape, rows named | `T` | `J1` | `J1t` | `K1` |
|---|---|---|---|---|
| `map`, 10 | 1941 [1905 - 2035] | 135 [132 - 140] | 136 [133 - 140] | 140 [137 - 143] |
| `map`, 50 | 1930 [1903 - 2011] | 484 [474 - 498] | 491 [475 - 501] | 491 [480 - 495] |
| `map`, 150 | 1878 [1846 - 1984] | 1313 [1293 - 1371] | 1348 [1300 - 1393] | 1340 [1323 - 1350] |
| `map`, 500 | 1938 [1902 - 2431] | 4742 [4599 - 4903] | 4828 [4620 - 5023] | 4827 [4728 - 4920] |
| `map`, none | 1828 [1786 - 1965] | 23.57 [23.01 - 24.35] | 23.45 [23.13 - 24.50] | 25.90 [25.32 - 27.85] |
| `sorted`, 10 | 2772 [2746 - 3024] | 139 [137 - 142] | 139 [137 - 146] | 143 [141 - 151] |
| `sorted`, 50 | 2747 [2709 - 2898] | 503 [488 - 512] | 496 [482 - 508] | 498 [489 - 506] |
| `sorted`, 150 | 2786 [2723 - 2929] | 1383 [1326 - 1400] | 1358 [1305 - 1386] | 1356 [1344 - 1388] |
| `sorted`, 500 | 2843 [2830 - 2967] | 4923 [4767 - 5025] | 4846 [4687 - 5597] | 4921 [4866 - 5034] |

  They cross between 150 rows named (3.0 %) and 500 (10.0 %), for the three arms, in both shapes. For a prefab
  that no entity names, no `key` and no `map` runs and nothing is written; the `by` of `K1` runs once.

  **The crossing in bytes allocated per step** (3 passes; a record, not the figure of `JN11`): between 50 rows
  named (1.0 %) and 150 (3.0 %), for `J1`, `J1t` and `K1`, in both shapes. `J1` to `T` at 10, 50, 150 and 500:
  0.180, 0.751, 2.21 and 7.14 (`map`); 0.155, 0.636, 1.86 and 6.03 (`sorted`).

  Not measured: a `where`; a `where` on the joined object and an order by a field of it; a second joined
  collection; fan-outs outside 10 to 500; another number of prefabs.
- **JN15. Lots and days** [judgement].

| lot | content | days |
|---|---|---|
| J0 | the clauses of the part "Engine" that change, rewritten (`JN10`: M11); the contradiction is done (R7), and the mark of `JN-T8` is counted with the lot V1 | 0.5 to 1 |
| J1 | the join in the engine (`packages/projections/src/core`): the index, kept for an id that no item has; the dirty keys; several joins; a list joined to itself; the second argument; `recompute`; tests, code, review | 3 to 4 |
| J2 | the word and its types (`names.ts`, the chain; `JN-T1` to `JN-T8` from the second mock-up), Ravioli (the shape, the sources of a view), the errors. The lint cases are V1L's (R10) | 1 to 1.5 |

  **After J0 (2026-12-27), the arbiter's judgement, nothing measured.** J0 is done. **J1: 3.5 to 4.5 days**
  (its tests, about 60 cases, 1 to 1.25; its code, 1.5 to 2; the review on the uncommitted diff and its
  fixes, 1 to 1.25). It is half a day above the first figure for what J0 found: a projection now has several
  sources, so the states (`LC1`, `FL3`), the internal errors (`IE3`) and the emptying of the dirty sets
  (`FL4`) are touched, in `core/index.ts` and `core/projection.ts`, beside the head (`core/cut.ts`) and
  `recompute`; the adapter gains a few lines. **J2: 1.5 to 2 days** (the word and its types from the second
  mock-up, with the two parameters of `key` and the chain that has no `join` after a `where`, 0.5 to 0.75;
  Ravioli, 0.5: the joined collections judged and matched, the sentences, the index of a word in a message;
  its tests, about 30 cases and 25 type cases, and the review, 0.5 to 0.75). **The minimum version: 5.5 to
  7.5 days with J0, 5 to 6.5 left.** The sentence below is the first writing.
  **The minimum version: 4.5 to 6.5 days.** J1 touches the core alone and its tests need nothing of Ravioli.
  **The full version: 5.5 to 8** (a `Map` as the joined collection, 0.25 to 0.5; the sweep of `JN14`, 0.5 to
  1), and 1 to 1.5 more if a join is found by a field. R9 (dropping `JN-T5` from the first types) is not
  taken: the invariant mark gives it at no cost. R11 (a change of a target reads the whole view again) is
  refused, as the contradictor advises: a list joined to itself would be read again at every step.
- **JN16. The minimum version** (`VW15`). In it: `join(name, list, key)`, found by `$id`; any number of
  joins; a list joined to itself; a target absent, arriving, changing, deleted, coming back; a `where` and an
  order on the joined object; the types of the second mock-up. Refused with a message, and later: a `Map` as
  the joined collection; a join found by a field; a chain whose join is under a condition. **Its proof of use
  is the example shown to Daniel**, the first test of `view-join.test.ts`.
- **JN17. The tests of J1 and J2, case by case** (lot J0, 2026-12-27; for a test author who is not the coder).
  The rules of `VIEWS.md`, section 19, hold: each `it` names its clauses first in its title; no test stops
  its suite from compiling; each test commit is run on the code of its parent, one file at a time, and a
  test that is green there is listed in the author's report with the assertion a wrong engine would break.
  The clauses `LK`, `LC`, `FL`, `FB`, `AT`, `RC`, `AD`, `IE`, `SR`, `OP` are those of `VIEWS.md`, part
  "Engine", under "With links"; `JN` and `JN-T` are this file's. The lists are below, after `JN18`.
- **JN18. Two things the relay asked to be said.**
  **Where the lint's join cases stand: done, with V1L** (R10; code `c01f2dc`, `47c4e87`). The contract is
  `VIEWS-LINT.md`: `LN2` (the `key` of a `join` is a view function; the collection of a `join` is not), `LN3`,
  1 (every read of the second parameter is allowed, a joined object as the context), `LN8` (the word
  `join[0]`), `LN9` and `LN11` (the cases). In the code: `join` is a word of the table (`src/names.ts`); its
  third argument is judged (`src/analysis.ts`); its collection is not a chain that escapes, and its name and
  collection are in the shape of `same-key-chains` (`src/chains.ts`). In the tests: three valid cases and
  three refused in `pure-view-function.test.ts` (a joined object destructured and not, after a `with`; the
  collections of `view` and `join` free to read anything; a `key` that reads an outer variable; a joined
  collection read inside a function; a `key` the rule cannot find), two reported and two not in
  `unverified-view-function.test.ts`; `names.test.ts` holds `join` and skips it while the chain has no such
  method, so it starts to bite when J2 lands, with no edit. **One case is left, an `it.todo`**: *"LN8 the
  index of a where that follows a join"*. It is ruled now (`VIEWS.md`, `RP4`: a join counts, `where[1]`), the
  lint code already prints that, and the test author of J2 writes the case. Nothing else of the lint waits
  for the join.
  **How the contracts keep room for a fourth argument, in one line**: a target is known everywhere by the
  value its `key` gave, and only `LK3` says how that value finds a slot; no clause counts the members of a
  link or the arguments of `join`, and no test gives, refuses or ignores a fourth.
  **What a `key` is called with is another matter, and is pinned** (ruling J1-4, below): case 12 of J1 asserts
  that a `key` receives two arguments, its item value and the context, as `head.test.ts` asserts it of a stage
  (`OP-H1`). The answer B adds a function of the target to a join; the `key` is still called with its item
  and the context, so that case stands under A and under B.

## The tests of the minimum version, case by case (`JN17`)

**Forbidden in both lots** (the relay's constraint; `LK3`, `JN18`): a test that gives `join`, or a `Link`, a
fourth argument or a fourth member, whether to see it refused, ignored or used; a test that reads the number
of parameters of `join` (`join.length`, `Parameters<…>`), or that compares the type of `join` exactly; a type
case that an optional fourth parameter, or a second overload, would turn red. A test that a `key` giving a
number is refused is allowed: it is about a join of three arguments.

### J1: `packages/projections/test/join.test.ts`

**The rig** (in the file, or beside it in `join-rig.ts`; it imports `../src/core`, `../src/adapters/container`
and the existing `rig.ts`, nothing else of `src`). The model: `Prefab { name: str, archived: bool, weight:
num }`; `Entity { name: str, tag: str, score: num, prefab: reference(Prefab, { onDelete: 'nullify' }), inside:
reference(lazy(() => Entity), { onDelete: 'nullify' }) }`, with the hand-written interface a model that refers
to itself needs (`API.md`, section 8); `Box { prefabs: list(Prefab) }`; `Root { entities: list(Entity),
prefabs: list(Prefab), spares: list(Prefab), byId: map(Entity), byKey: map(Prefab), box: Box }`. `tag` is a
text that holds the id of a prefab, or anything. **The input of a creation cannot name a target** (ids are
minted there: the facts of the question at the end), so the references are set by steps, and a target that
needs a chosen id is pushed in a step with its `$id`. The world is that of `rig.ts` on this model (a real
container, `attachContainer`, the batches fed from `subscribe`, a recording sink); the cases marked **(bare)**
run on `createEngine()` alone, with wires and patches written by hand, as `source.test.ts` does. Until the
code lands the type `Chain` has no `links` and `Fault` no `link`: the rig makes its chains through one
helper that casts, and reads `link` through `any`. Every function pushes the name of its item into a
record of runs, per function (`key` of each link, each stage, the sort key); **each case that advances a
projection ends with `expectCoherent`** (`RC5`: the sink, `content()` and `recompute` agree) and with the
equality against a plain oracle written in the rig (plain arrays, the target found by `find` on the item
values of the document), and asserts the runs of every function and the patches the sink received.
The default chain, called *the list* below: two links, `prefab` on `root.prefabs` by `e => e.prefab` and
`inside` on `root.entities` by `e => e.inside`; a `keep` `(e, { prefab }) => prefab?.archived !== true`; a
`shape` `(e, { prefab, inside }) => ({ name: e.name, prefab: prefab?.name ?? null, inside: inside?.name ??
null })`; the terminal a `list` in source order.

*The chain and `define`*

1. *"LC2 LK1 a chain with no links member, and one with an empty list, is the projection of before: the same
   content, the same calls, the context as the second argument"*.
2. *"LC2 a malformed link is bad-chain, and registers nothing"*: a table: `links` an object, a string; a link
   that is `null`, a number; a `name` that is a number, absent, `__proto__`; a `path` that is a number, absent;
   a `key` that is absent, a string; two links of one name. Each: `ProjectionInternalError`, kind `bad-chain`;
   `sourceState` of the main and of the linked path is `undefined`. **(bare)**
3. *"LC2 a link path that is not a JSON Pointer is bad-source, judged after the shape of the chain; the main
   path is judged before both"*: three throws, read in that order. **(bare)**
4. *"LC2 accepted: a link named with the empty text, two links on one path, a link on the main path"*. **(bare)**
5. *"LC2 LC5 a context that is not undefined nor a plain object, or that has a key named as a link: define
   throws bad-chain and registers nothing"*: `7`, `null`, an array, `{ prefab: 1 }`. **(bare)**
6. *"LC5 setContext with such a context throws bad-chain and changes nothing: no flag, the next flush is
   idle"*.
7. *"LC2 SR2 define registers the linked source: unloaded, in the order of FL2 after the main path; a second
   projection that links the same path shares it"* (`sourceState`, and `stale` of the first flush). **(bare)**
8. *"AD1 the adapter reads the path of each link's collection: projection.chain has links with paths, the head
   and the terminal are the objects given"*.
9. *"AD1 a link given with a path is taken as it is; a link source that has no path in the container is
   bad-source, and nothing is registered"*.
10. *"AD3 the adapter loads the linked sources with the main one, from one hydration"*: `getHydration` counted
    on a surface of four members; the first flush builds, no `stale`.

*The build, the record, the target*

11. *"FB3 LK2 a build runs each key once per element, in the order of the links, all before the first stage"*:
    the order of the calls recorded for one element; a `keep` that rejects does not spare the `key`s.
12. *"LK2 a key receives the item value and the context alone: not the record, never the row of a shape"*:
    its arguments recorded, with and without a context: **two arguments at each call**, the second
    `undefined` when the projection has no context, as `OP-H1` is asserted of a stage (ruling J1-4: it reads
    what a `key` is called with, not the arguments of `join` nor the members of a link).
13. *"LK2 a key gives a reference, a text, the empty text, null, undefined: the target is found by that id, or
    there is nothing to find"*: one chain per form (`e => e.prefab`, `e => e.prefab?.$ref`, `e => e.tag`).
14. *"LK3 SR5 the joined object is the frozen item value of the target, its $id kept, a reference inside it as
    { $ref }; the same object for two rows that name one target, and at the next flush while the target did
    not change"*.
15. *"LK4 the second argument of a stage is a frozen record: each joined object under its name; with a context,
    its fields beside them; a write into it or into a joined object is a fault threw"* (`FN1`).
16. *"LK3 JN4 nothing found: the joined object is undefined and the row is still computed"*: an empty
    reference, a text that no prefab has.
17. *"LK1 several links in one chain, two of them on one collection: each under its own name, each with its
    own key"*.
18. *"LK3 a list linked to itself: an element finds another, and one finds itself"*.
19. *"LK3 M8 a target that the head of this projection rejects is still found"*: the container of an entity
    is left out by the `keep` of the chain, and the row that names it still reads its name.
20. *"LK1 SR8 the main source may be a Map: the keys are the ids of its items, the link finds in a list"*
    (`root.byId`).
21. *"FL3 a projection waits while a linked source is unloaded: the line wait, stale holds that path, no
    function runs; loaded, it is built once"*. **(bare)**
22. *"FL3 LC1 JN9 a linked source that is absent: lost, the sink not called, not in the next report; a list
    lands at the path: built"*. **(bare)**
23. *"FL3 one source unloaded and another absent: wait first, then lost"*. **(bare)**
24. *"LK3 FB3 AT3 a linked source that is a map: fault bad-link-source, stage link, link the index, key null,
    derived 0, the sink not called; again at the next flush"* (`root.byKey` through the adapter, which judges
    no kind).

*The delta path: the table of `JN5`, one case per line, the runs counted, the patches read*

**In the cases 25 to 27 the item that changes is one that no row names** (ruling J1-3): the list is linked to
itself, so an item that another names by `inside` is a target too, and the rows that name it are derived with
it, without their `key`s (`LK6`, 2): that is case 40. "No other" is said of an item that is no target.

25. *"JN5 LK6 an item of the main collection changes: its keys and its row, no other"*.
26. *"JN5 LK5 the reference changes: the row reads the new target; then the old target changes and nothing
    runs, the new one changes and the row runs"*.
27. *"JN5 LK5 the reference is emptied: the joined object is undefined; then the old target changes and
    nothing runs"*.
28. *"JN5 LK6 OP-H6 the target changes: the head runs once for each row that named it and for no other, no key
    runs, one replace per row that reads the field"*: a prefab that three entities of eight name is renamed.
29. *"JN5 EQ2 the target changes a field no row reads: the same rows run, the line is delta with patches 0,
    the sink is not called"* (`weight`).
30. *"JN5 LK5 the target is deleted, named by a text: the rows that named it run once without their key, and
    read undefined"*.
31. *"JN5 the target is deleted, named by a nullify reference: the model empties the reference in the same
    step; the row is derived once, its key runs once"*. **"Once" is said of each row, not of the flush**
    (ruling J1-2). An entity whose reference the model emptied is a changed item, and in the list, which is
    linked to itself, a changed target: the rows that name it by `inside` are derived too, once, without
    their `key`s, and come out equal (`LK6`, 2; case 40). So `derived` is the entities that named the prefab
    plus the entities that name one of those, each counted once; the patches are the rows that read the
    prefab. With three entities that name the prefab and a fourth that names one of them by `inside`:
    `derived` 4, three `replace`; the `key`s ran for the three, the stages for the four.
32. *"JN5 JN4 LK5 the target comes back under the same id: the rows that named that id run, no key runs"*
    (a text key; the prefab is pushed again with its `$id`).
33. *"JN4 LK5 a target that arrives after the rows that name it"*: built with `undefined`, then the prefab
    is pushed with the id the tags hold.
34. *"JN5 FD6 an array assigned to the linked collection: only the rows that name a target that changed,
    left or arrived run"*.
35. *"JN5 LC1 an object above the linked collection is replaced: invalid when the feed returns, then one
    build, every row once, the keys again, one assign"* (`root.box`, with a fresh `$id`).
36. *"FB2 LK6 a reorder of the linked source: no function runs, the line is idle, reranked is false"*.
    **(bare)**: one `reorder` patch at the linked path.
37. *"FB2 LK6 a target moved in its list: the rows that named it run, nothing is written"* (`move` of one
    prefab on a real container).
38. *"FB1 LC5 the context changes: every key and every row once, in the order of the main source, one patch
    call; a key that reads the context names another target, and the index follows"*: then the old target
    changes and nothing runs.
39. *"FB1 a fold with no real change: the keys and the head run, no delta, the sink is not called"*.
40. *"JN5 LK6 a list linked to itself: an element that is also a target changes: its own row once with its
    keys, the rows that named it once without theirs"*.
41. *"OP-H6 IN1 a key dirty in both ways, its item and its target changed in one step: derived once, its keys
    run once, one delta"* (with `trace`).
42. *"OP-H6 LK1 two links on one collection and a row that names one target by both: derived once"*.
43. *"FL5 LK6 a target written by three batches before one flush: each row that names it derived once"*.
44. *"FL3 LK6 a dirty slot of the linked source that no row names: the line is delta, derived 0, no function
    runs, the sink is not called"*.
45. *"FL3 a projection of the same main source with no link is idle when only a target changed"*.
46. *"LK5 an element that leaves the main source drops its entries: its former target changes and nothing
    runs; an element that arrives runs its keys and then follows its target"*.
47. *"LK5 JN6 an element that the head rejects keeps its entry: its target changes and the row enters; it
    changes back and the row leaves"*: the `keep` on `archived`; one `add`, then one `remove`.
48. *"JN6 an order through the row: the target is renamed and the rows that named it move"*: a `list` with a
    sort key on the field `prefab` of the row; the content in the new order; `OUT3` holds (`economyErrors`).
49. *"LK6 a count with a keep on the joined object moves when a target changes; a sum and a group over a
    field of the joined object put in the row follow it"*: one projection per terminal, each coherent.
50. *"FL4 FL2 a projection that links to a source whose own projections run before it still sees the change
    of a target; and in the other order of definition"*: a projection on `/prefabs` defined first, then the
    list; and the reverse.
51. *"LC3 defining a projection that links to a present source builds no other projection"*.

*Faults*

52. *"AT2 AT3 LK2 a key that gives a number, a boolean, an array, an object that is not a reference, a
    reference whose $ref is not a text: fault bad-link-key, stage link, link the index, key the item, the
    error a TypeError; the projection invalid, the sink not called"*: in a build.
53. *"AT2 AT3 a key that throws: kind threw, stage link, link the index, the very value thrown: in a build, on
    the delta path, in a fold"*: three cases; the line `fault`, `patches: 0`, `derived` the elements started.
    **The element whose `key` faulted is counted** (ruling J1-1; `VIEWS.md`, `FL3`, the line `fault`): with
    links an element is started at the first `key` of its links, which is the first function run for it, so
    `derived` is the elements before it and itself, as for a stage that throws. A fault in the `key` of the
    third element of a build or of a fold: 3; of the one dirty key of a delta: 1.
54. *"AT3 AT5 after a fault of a link the next flush builds, the index anew: a target then changes and the
    rows follow"*.
55. *"AT2 a stage that throws for a key derived through a link: stage its index in the head, key the item of
    the main source, no member link"*.
56. *"AT3 a fault of a chain with no link has no member link, not even undefined"* (`'link' in fault`).
57. *"AT4 the other projections of the main source and of the linked source receive what they would have
    without the fault"*.
58. *"IE3 an internal error of a linked source: the projection that links to it is invalid, one Fault with
    internal true in its own turn, the line wait; loaded again, it is built"*. **(bare)**: a `remove` of a
    slot the linked copy does not hold.

*The life of a projection*

59. *"LC1 a load of the linked source makes the projection invalid when the call returns: held 0, content
    throws lifecycle; one build at the next flush, however many loads"*. **(bare)**
60. *"LC1 a linked source that becomes absent in a batch: the state is unchanged until the flush, which gives
    lost"* (the parent of the linked list removed). **(bare)**
61. *"LC6 after reset: wait, then one build once every source is loaded, the index anew"*. **(bare)**
62. *"LC7 dispose leaves the linked source: with no other reader its copy is dropped, sourceState is
    undefined; with another reader, by a link or as its main source, it stays"*. **(bare)**

*The recomputation*

63. *"RC1 RC4 recompute with links on an unbuilt and on an invalid projection answers the content and changes
    no state; with a linked source that is not present, or that is a map: lifecycle"*.
64. *"RC1 recompute reads no dirty set and no index: called between a feed and its flush it answers the
    content as the copies are, and the flush still emits its patches"*.
65. *"RC2 a chain given: its keys are the ones called, not the projection's; links that differ by number or
    by path: bad-chain"*.
66. *"RC4 a key that gives a number throws a TypeError to the caller, and a key that throws is thrown as it
    comes: no fault, no state changed"*.

*The differential*

67. *"RC5 on random steps, with links: held content == recomputation == oracle, the mirror == content, after
    each flush"*: fixed seeds; three projections (the list sorted through the row; a `count` with the `keep`
    on the joined object; a list on `/entities` linked to itself by a text key) and a projection with no
    link on `/prefabs` defined first (`FL4`). The steps drawn: a field of an entity, of a prefab; a reference
    set, changed, emptied; an entity pushed, removed, moved; a prefab pushed (with a chosen id, sometimes one
    that tags already hold), removed, moved; an array assigned to `prefabs`; `box` replaced; a context
    changed; two steps before one flush. The oracle is the rig's, on plain arrays.

### J2: `packages/ravioli-next/test/view-join.test.ts`

**The rig** (in the file; it uses `view-rig.ts` for what is there: `view` read through `any` from the views
entry, `../src/views`, since `VIEWS-ENTRY.md` (case 12; it was the main entry: an import, no assertion changed),
`thrown`, `expectError`, `onRep`, `batchesOf`, `rowsOf`). The model: `Prefab { name: str, archived: bool }`;
`Entity { name: str, tag: str, prefab: reference(Prefab, { onDelete: 'nullify' }), inside:
reference(lazy(() => Entity), { onDelete: 'nullify' }) }`; `Fixture { name: str, prefab: reference(Prefab) }`
(a plain reference); `Box { prefabs: list(Prefab) }`; `World { title: str, entities: list(Entity), prefabs:
list(Prefab), fixtures: list(Fixture), byKey: map(Prefab), tags: set(str), box: Box }` (**`Box` and `box` were
added on the tests of J2**, ruling J2-4: case 25 needs a joined list that an action can make dead, and a
list under an object that is replaced is one, as in the rig of J1); acceptors and actions as `gameBase`
writes them (`setPrefab`, `renamePrefab`, `removePrefab`, `addPrefab` with a chosen id, `addEntity`,
`setInside`, `setTitle`, `archive`, and those the cases need beside them: the list is the author's, with
`replaceBox`, which gives the box a fresh `$id`, and `replacePrefabs`, which assigns an array). The entities
are created with no prefab: the references are set by steps. Every
function counts its runs by the name of its item. A missing word (`join` is not a method until the code
lands) fails its own test, as in V1a.

1. **First, the example shown to Daniel, word for word** (AM16, `JN16`, `VW15`): *"JN16 VW15 the example shown
   to Daniel: an entity, the name of its prefab; a prefab that is absent, then set, then renamed, then
   deleted"*. The transformation is `({ data }) => ({ entities: view(data.entities).join('prefab',
   data.prefabs, e => e.prefab).map((e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? '…' })) })`.
   At creation, two entities with no prefab: both rows read `'…'`. A step sets the prefab of the first: its
   row reads the name, `map` ran for it alone. A step renames that prefab: the row follows, `map` ran for it
   alone, the `key` did not run, one batch of the representation, a reader of the other row did not wake. A
   step removes the prefab: the row reads `'…'` again. Each step: one batch, and the snapshot of the
   representation equals the plain computation.
   **Two instances, in one test** (ruling J2-2): the transformation written word for word has no place for a
   counter, so the instance made from it asserts what is shown (the rows, the batches, the readers that wake
   and those that do not, the equality with the plain computation), and a second instance, the same chain
   with a counter in its `key` and in its `map`, is taken through the same steps and asserts the runs, and
   the same rows. Neither stands for the other: both are asserted at each step.
2. *"JN1 JN3 several joins, one of them on the main collection: the prefab of an entity and the entity that
   contains it, each under its name"* (the example of "What a developer writes", without its `orderBy`, **on
   the model of this rig**: its second join is `.join('container', data.entities, e => e.inside)`, ruling
   J2-3; the example reads `e.location?.container`, a field this model has not).
3. *"JN2 the key gives the id as a text: e.prefab?.$ref, and a text field"*.
4. *"JN4 a target that arrives after the rows that name it, and one that comes back under the same id"*
   (the text field; `addPrefab` with the id).
5. *"JN5 a target renamed: one batch, the readers of the rows that name it wake once, the others do not"*.
6. *"JN6 a where on the joined object: a row leaves when its prefab is archived and enters when it is not"*.
7. *"JN6 orderBy through the row: the rows move when their prefab is renamed"*.
8. *"JN3 VW5 with and join: the fields of with and the joined objects in one second argument; a changed value
   of with reads the view once, the keys again, in one batch"*; and *"JN2 a key reads the value of with"*
   (`(e, c) => c.on ? e.prefab : null`).
9. *"JN5 a plain reference whose target is removed: the step is refused by Crafter, nothing changes, no
   function runs, no batch"* (`fixtures`; `DANGLING_REFERENCE`). **The refusal is the rejection of the call,
   and nothing goes to `onError`** (ruling J2-6; this file was silent): a commit check that fails undoes the
   whole proposal and rejects the promise of the action with that error (`RAVIOLI-NEXT.md`, N21b, N20b, S14);
   it is not an error of the chain (S15). The case asserts that the call rejects with an error whose `code`
   is `DANGLING_REFERENCE`, and that the list of `onError` is empty.
10. *"JN5 VW5 an action replaces the joined collection by an array: only the rows whose target changed, left
    or arrived are computed"* (`JN5`, the line "an array is assigned to the joined collection itself", as
    corrected by ruling J2-1; it is not the load of `VW5`, 3). The `key`s run for the items the step itself
    changed, and for no other.
11. *"DV24 after a restore and after a reset, with a join: one landing, the rows right, a row whose item is
    in both states the same object"*.
12. *"VW4 the key of a later run is never called: the key kept is that of the creation"*.
13. *"JN8 DV16 the id of a row is its place and the id of its main item: a join changes neither, nor the
    order of the rows"* (`rowId`).
14. *"JN13 on random steps the list of entities with its prefab and its container equals a twin written with
    plain arrays, the ids apart; one batch per chain at most"* (as `view-equivalence`; fixed seeds).

*The chain as a value* (the methods; no instance needed)

15. *"VW1 VW3 a chain with joins is a frozen chain, isChain is true, its links are a frozen list of frozen {
    name, source, key }, the collection as it was given"*.
16. *"VW3 JN8 the names of the joins are in the shape, in order: the same joins give one shape; another name,
    another order, a join more give another; neither the key nor the collection is in it"*.
17. *"DV5 join answers a new chain and changes none; any number of joins"*.
18. *"JN9 join is a method of view and of the chain after with and after join; it is not one after a where or
    a map, and with is not one after a join"* (the member is `undefined`).
19. *"JN9 VW15 the name of a join: PROJECTION_BAD_CHAIN with its sentence"*: `''`, `'a b'`, `'1a'`, `'a-b'`,
    `'__proto__'`, a number, `undefined` refused; `'prefab'`, `'_p'`, `'$p'`, `'p2'` accepted.
20. *"JN9 VW15 two joins under one name: PROJECTION_BAD_CHAIN with its sentence"*.
21. *"JN9 VW15 a join named as a key of with: PROJECTION_BAD_CHAIN with its sentence"*; a key of `with` given
    as `undefined` is absent, and its name is free (`VW2`).
22. *"JN9 VW15 a third argument that is not a function: PROJECTION_BAD_CHAIN with its sentence"*.
23. *"VW8 join does not judge its collection: a bad collection is a failure of the run, not a throw of join"*.

*In an instance: the errors*

24. *"JN9 VW8 VW15 the collection of a join is judged at step 2: null, undefined, a plain array, a Set, a Map
    (in this version), a collection of the representation, of another instance: PROJECTION_BAD_SOURCE with
    the sentence of the join; create throws, and the message holds the key of the view"*: a table. **The
    message holds the name of the join too** (ruling J2-7; `VIEWS.md`, `VW15`, "The sentences of the join"):
    the text given as the first argument of `join`, as it was written. The case asserts that the message
    contains the key of the view and that name, each as a text, and nothing else of its first part.
25. *"JN9 a collection of a join that becomes bad in a later run: nothing of the run is shown, the views are
    as they were"* (a dead collection, as the case of `VW8` in `view-errors`: the list of `box`, kept from
    the first run, once an action has replaced the box; ruling J2-4).
26. *"JN9 LK2 a key that gives a number: PROJECTION_BAD_JOIN_KEY with its sentence, the message holds the key
    of the view; nothing of the step is shown; mended by the data, the next chain lands"*; and at creation,
    `create` throws.
27. *"VW11 DV27 a key that throws: PROJECTION_FUNCTION_THREW with its sentence, the value thrown as its
    cause"*.
28. *"RP4 the word in a message is its position in the chain, a join counted: join[1] for the second join,
    map[2] after two joins"* (a `key` and a `map` that throw).
29. *"VW15 JN8 a later run whose join has another name, another collection, or is missing:
    PROJECTION_VIEWS_CHANGED with its sentence, nothing of the run is shown, and the next run that gives the
    same set lands"*.
30. `it.todo('JN8 a join renamed, or pointed at another collection, is another view, built once (V1d)')`.

**Three edits of files that exist**, in the same test commit: in `packages/projections/test/api-names.test.ts`,
`join` joins the words that no other file of `src` exports; in `view-joint.test.ts` the `it.todo` that points
at the example leaves; in `packages/eslint-plugin-ravioli/test/pure-view-function.test.ts` the `it.todo` *"LN8
the index of a where that follows a join"* becomes a test: `view(data.entities).join('p', data.prefabs, e =>
e.prefab).where(e => e.x < data.max)` reports `where[1]`.

### J2: `packages/ravioli-next/test/types/view-join.types.ts`

In the form of `types/view.types.ts`; the model of the rig above, typed, with the interface of `Entity`
written by hand and its two reference fields as `Ref<…>`; a second model `Quest { title: str }`, a model `Tag {
name: str }` (a subset of the fields of `Prefab`). Positive cases compile and compare a type exactly; a
negative case is one `@ts-expect-error` on the line at fault.

1. `JN-T1` no annotation: the item of `key`, of `where` and of `map` is inferred from the collection of `view`;
   `prefab` from the collection of `join`; the row of the example is `{ name: string; prefab: string }`.
2. `JN-T2` a joined object is `Item<Prefab> | undefined`: `prefab.name` without `?` does not compile.
3. `JN-T3` `prefab?.colour` does not compile.
4. `JN-T4` `{ quest }`, a name that no join of the chain declares, does not compile.
5. `JN-T5` `join('prefab', data.quests, e => e.prefab)` does not compile; nor on a list of `Tag`.
6. `JN-T5` a `key` that gives a text is accepted for any list (`e => e.tag`, `e => e.prefab?.$ref`); `null` and
   `undefined` are accepted.
7. `JN-T5` a `key` that gives a number, or an object that is no reference, does not compile.
8. `JN-T6` two joins add up: the second argument has both names, each with its type.
9. `JN-T6` with a `with`: the fields of its value and the joined objects in one second argument.
10. `JN-T6` a list joined to itself: `inside?.name` compiles.
11. `JN-T8` `e.prefab.name` does not compile; `e.prefab` is given to `join`; `e.prefab?.$ref` is a `string`.
    **The negative lines are two, and neither may be refused for `null`** (ruling J2-5): on the reference of
    `Entity`, which may be empty, `e.prefab.name` is refused by the `null` alone, whatever the mark does, so
    the line there is written `e.prefab?.name`; and on a reference that is never empty, the plain one of
    `Fixture`, `f.prefab.name`. Each is red if the copy is typed as the object of the model. With the `?.`,
    `e.prefab?.$ref` is a `string | undefined`.
12. `JN-T8` a joined object is a copy: `inside?.inside?.name` does not compile; `prefab?.$id` is a `string`;
    a write into a joined object does not compile.
13. the rulings under `JN-T8`: the second parameter of a `key` is the value of `with`: `(e, c) => c.on ?
    e.prefab : null` compiles after a `with`; `(e, { prefab }) => …` in the `key` of a second join does not.
14. the rulings: `join` after a `where` and after a `map` does not compile; `with` after a `join` does not;
    `join` after a `with` and after a `join` does.
15. `JN16` a `Map` as the collection of a `join` does not compile in this version.
16. `JN-T7` the type of the representation: at the key of the example, a `List` of `{ name: string; prefab:
    string }`; a chain with joins that ends in `count()` is a `number`.
17. `JN6` `VW12` a chain with a join and no `map` whose item holds a reference has the error type of AM13 at
    its key.
18. `JN2` `JN-T4` the name is a text written in place: a name given as a variable typed `string` does not
    compile. (Asked of the types by J0: with a name that is any `string` every member of the second argument
    would read as the joined object, and `JN-T4` would not hold. Not in the mock-ups.)

### The rulings on the tests of J1 and J2 (2026-12-27; `VIEWS.md`, row AM19)

The two test authors listed the premises they doubted. Read for the rulings, in `packages/projections/test`:
`join.test.ts`, `join-rig.ts` and `head.test.ts` (the case of `OP-H1`); in `packages/ravioli-next/test`:
`view-join.test.ts` and `types/view-join.types.ts`; the four new files unrun and uncommitted; and
`RAVIOLI-NEXT.md`, N20b, N21b, S14, S15. **Nothing run.** A test that comes out against a ruling when it is
run on the code comes back to the arbiter.

| | the premise | the ruling | the tests |
|---|---|---|---|
| J2-1 | `JN5` said that a joined collection replaced by an action computes every row; J2, case 10, and J1, case 34, say that an array assigned to it computes the rows whose target changed, left or arrived | **The cases hold; the line of `JN5` was wrong for the collection itself**, and is split in two. An array assigned to a collection is read patch by patch (`FD6`; `VW5`, 3, says it of the main collection in the same words); only an object above it that is replaced loads the source again (`FD5`), which is J1, case 35 | test stands |
| J2-2 | the example shown to Daniel, written word for word, cannot count its runs | **Two instances in the one test**: the word-for-word one asserts what is shown, a second one with counters goes through the same steps and asserts the runs. Case 1 says so | test stands |
| J2-3 | the example of "What a developer writes" reads `e.location?.container`; the model of J2 has `inside` | **The model of the rig rules the test**: case 2 is the form of that example with `e => e.inside`. The example stands as an illustration (a reference held by a child object), with a sentence that says so | test stands |
| J2-4 | case 25 needs a joined list that can die; the model of J2 had none | **`Box { prefabs }` and `box` are added to `World`**, as in the rig of J1, with the action that replaces the box | test stands |
| J2-5 | type case 11: `e.prefab.name` on a reference that may be empty is refused for `null`, whatever the types of the copy do | **The author is right, and the case is reworded**: `e.prefab?.name` on the reference that may be empty, and `f.prefab.name` on a reference that is never empty (`Fixture`) | test stands |
| J2-6 | case 9: where the `DANGLING_REFERENCE` of a refused step is told | **By the rejection of the call, and by nothing else** (N21b, S14): `onError` receives nothing | **test changes**: case 9 asserts that the call rejected with `code` `DANGLING_REFERENCE` and that `errors` is empty, in place of "one of the two holds the code" |
| J2-7 | the message of `PROJECTION_BAD_SOURCE` for a joined collection: must it hold the name of the join | **Yes: the key of the view and the name given to `join`, as texts**; the rest of the first part stays unpinned, and the sentence is pinned as before | test stands |
| J1-1 | case 53: does `derived` count the element whose `key` threw | **Yes.** An element is started at the first `key` of its links (`VIEWS.md`, `FL3`, reworded): 3 in a build and in a fold when the third element faults, 1 on the delta path | test stands |
| J1-2 | case 31: in the list linked to itself, the entity whose reference was emptied is a changed target of the entity inside it | **The author is right**: `derived` 4 and three patches on the rig's data. "The row is derived once" is said of each row. Case 31 says so | test stands |
| J1-3 | cases 25 to 27: "its keys and its row, no other" holds only for an item that no row names | **Right, and said above case 25**: those cases change an item that is no target; one that is a target is case 40 | test stands |
| J1-4 | case 12 asserts that a `key` is called with two arguments: does it close the room for a fourth argument of `join` (the answers A and B) | **Keep.** It pins what the engine gives a `key`, as `head.test.ts` pins it of a stage; it reads neither the arguments of `join` nor the members of a link, so it is not one of the forbidden tests. Under B a join gains a function of the target and its `key` is called as before. What it does close is a third argument given to a `key`, which no lot plans (a `key` that reads another join is `JN12`, not in this lot, and would change `LK2` first) | test stands |

## Announced, not in this lot

**Counting the items that name a row** (`countOf(name, collection, by)`, a number in the second argument: the
number of entities of a prefab in Daniel's `lignesPrefabs`). It is the accumulator of `group` behind the same
index. 1.5 to 2.5 days more [judgement], with its own short contract. Daniel has not seen it: it is built only
if he asks. (The first writing said it would also give the mark his lists put on homonyms: it does not, M12;
that mark is made from the ids of all the rows of one name, not from their number.)

## The question for Daniel: how a join finds its target (objection B1)

**Answered 2026-12-27: B, the fourth argument.** What follows is the question as it was asked; the contract of
the answer is the next section.

**The facts, read in the code, nothing run.**

- **A model cannot declare which of its fields is its id.** Crafter has no such word: `model(name, props)`
  takes nothing else (`packages/crafter/src/dsl.ts:32`), and a search of `packages/crafter/src` for an id
  field finds nothing. The id of an object is `$id`, minted (`<origin>:<key>:<rank>`, `API.md`, "Ids") or
  given.
- **`$id` can be given, but not in the input of a creation.** An entry assigned or pushed during a step may
  carry `$id`, and the object is born with that id (`API.md:1711`, `:1731`;
  `packages/crafter/src/reconcile.ts:258-266` for a `push`, `:352-364` for the id). The input of `create` is
  built by `fromInput`, which always mints (`packages/crafter/src/build.ts:60-67`, called at `index.ts:129`):
  a `$id` written there is not read.
- **One container has one space of ids.** An entry that carries the `$id` of an object of the same type that
  sits elsewhere **moves that object** (`API.md:1730`). Daniel's four lists hold the same model `Card`
  (`world.ts:52-57`): a prefab and an entity with one `_id` would be one card, moved.
- **His model**: `Card = { _id: str, doc: frozen }` (`world.ts:51`); cards are born from the input of `create`
  (`world.ts:127`, `:150`) and by `cards.push({ _id, doc: after })` (`world.ts:79`); an entity names its prefab
  by `doc.prefab`, inside the frozen document (`lignes.ts:73`). As it is, `join('prefab', data.prefabs, e =>
  e.doc.prefab)` finds nothing: every row reads "prefab introuvable". Loud, and useless.

**The two answers.**

```ts
// A. The join finds by the id, and only by it (this contract as it stands). His model changes: a card is
//    born with its `_id` as its id.
cards.push({ $id: _id, _id, doc: after })                                   // world.ts:79
view(data.entities).join('prefab', data.prefabs, e => e.doc.prefab)         // the three arguments he saw

// B. His model stays. A fourth argument says which field of the target the key is compared with.
view(data.entities).join('prefab', data.prefabs, e => e.doc.prefab, p => p._id)
```

| | A: by the id | B: by a field, as a fourth argument |
|---|---|---|
| what he writes | the form he saw, unchanged | one argument more, where the target is named by a field |
| what he changes | each place a card is born gives `$id`; **and the cards of the first load cannot come by the input of `create`**: either they are assigned in a first step, or Crafter learns to read `$id` in that input (a change of Crafter's, small, with a core review: about half a day, not verified) | nothing |
| what he must guarantee | an `_id` is unique among **all** the cards of the container, the four lists together; else a card is moved from one list to another | nothing; two targets with the same value: the first in the order of the collection is found |
| cost in the views | none | 1 to 1.5 days [judgement]: the index is kept by the value of that field, which may change; a target whose field changes moves the rows that named the old and the new value |
| the example shown to him | works | works (the fourth argument is optional) |

**Recommendation: B, as a small lot after the minimum version**, and the index of J1 is written from the start
by the value the key gives, so that B adds to it and rebuilds nothing. *Why*: A asks a change of how his cards
are born, a change of Crafter or of his first load, and a guarantee on his ids that Crafter turns into a moved
card if it fails; B is one argument, in the one place where it is needed, and a model that names its objects by
a field of its own is ordinary in data that comes from a database. *The other side*: with A nothing is added
to the views, and `$id` stays the one identity, which is Crafter's design. **Until he answers, the minimum
version is built by the id**: his example needs nothing more.

## The fourth argument: a join found by a field of the target (`JK1` to `JK14`)

Status: **written 2026-12-27 by the design arbiter, on Daniel's yes of that day** (relayed). Read for it, at
`dev` `5a3e7f7`: in `packages/projections/src`, `core/links.ts`, `core/cut.ts`, `core/projection.ts`,
`core/chain.ts`, `core/recompute.ts`, `core/source.ts`, `names.ts`, `adapters/container.ts`; `view-engine.ts`;
the lint's `analysis.ts` and `chains.ts`; the tests of J1 and J2. **Nothing run, and no type mock-up of the
fourth parameter**: the tests below are the proof. Same path as every lot (tests by an author who is not the
coder, code reviewed on the uncommitted diff). 1.5 to 2 days [judgement]. Where this section and an older
clause differ, this section rules **for a join that has a fourth argument**, and nothing else moves.

```ts
// Wizar: Card = model('Card', { _id: str, doc: frozen<any>(…) }); an entity names its prefab by doc.prefab
view(data.entities)
  .join('prefab', data.prefabs, e => e.doc.prefab, p => p._id)
  .map((e, { prefab }) => ({ nom: e.doc.nom, prefab: prefab?.doc.nom ?? 'prefab introuvable' }))
```

### The rules

- **JK1. The form.** `join(name, collection, key, by)`. `by` is optional. It is a function of **one record of
  the joined collection** and gives **the text by which that record is found**. The joined object of a row is
  the first record of `collection`, in the order of the collection, for which `by` gives the very text the
  row's `key` gave (`===`: no trim, no case, no number read as a text). With no `by`, or with `undefined` in
  its place, the join is the join of `JN2`, found by `$id`, in every respect (`JK12`). Everything else of `JN1`
  to `JN8` stands: one row per item of the main collection, the name, the second argument, `undefined` when
  nothing is found, the id and the order of the rows. The joined collection is still a list (`JN16`: a `Map`
  is `PROJECTION_BAD_SOURCE`, with a `by` as without). In the engine a link gains one optional member, `by`.
- **JK2. What `by` is called with, where, how often.** It is a view function (`FN1`, `VW4`): called by the
  engine, in the flush, never by `join` nor in the transformation; with **one argument**, the record as a
  stage reads a joined object (`LK3`: the frozen item value of the copy, its `$id` kept, a reference in it
  `{ $ref }`), and no `this`. **It receives neither the value of `with`, nor an item of the view, nor what a
  join found**: a record has one key, whatever the view shows. *Reason*: `by` runs when a record changes, not
  when a row or the context does; given the context, each change of `with` would key the whole collection
  again.
  **It runs once per record and per flush at most, and only for a record that is new to the view or that a
  batch touched.** In a build: once for every record of the collection, in its order, the joins in the order
  written, **all before the first `key`**. On the delta path and in a fold: once for each record that a batch
  wrote, added or moved, before any `key` or stage of that flush. Never for a record that left; never because
  an item of the main collection changed; never because `with` changed; never for a `reorder`. Each join that
  has a `by` calls its own, also when two joins read one collection, and so does each view.
  **`LK2` is unchanged**: the `key` is called and read as before, and what it gives is the text looked for (a
  reference is its `$ref`, an id: under a `by` it finds something only if `by` gives ids).
- **JK3. Two records with one key: the first of the list wins** (the relay's ruling). No error and no
  warning: the rows that name that key read the first record in the order of the collection, as a plain
  `find` does. "First" stays true: when a record with that key arrives before it, leaves, or stops giving
  that key, the rows that name the key are computed again and read the record that is now first. **A
  `reorder` of the joined collection** (a `sort`, a `reverse`): when no two records give one key, nothing
  runs, as today (`FB2`); when some do, **the rows that name a shared key, and only those, are computed
  again**, without their `key`s and without `by`. A developer who needs unique keys guarantees them in the
  model.
- **JK4. What `by` may give.** A text, the empty one included: it is the key of the record (the empty text is
  a key like another, as it is a value for `key`, `LK2`). **`null` or `undefined`: the record has no key; no
  row ever finds it, and it is no error**; when it later gives a text, the rows that name that text are
  computed again. **Anything else** (a number, a boolean, an array, an object, a reference): a fault of the
  view (`JK7`). *Why a number is refused and not read as a text*: `1` and `'1'` would join in silence what the
  model keeps apart; `String(p.id)`, written on both sides, says it, and the lint allows it.
- **JK5. A record whose key changes, and the rest of the table.** `JN5` holds; for a join with a `by` a line
  here replaces its line. No `key` runs in the first seven lines.

| what happens | `by` runs | the rows computed again |
|---|---|---|
| a record changes a field that is not its key | once, for it | those that name its key; equal rows write nothing (`JN5`) |
| **a record's key changes from `v` to `w`** | once, for it | those that named `v`: they read the next record that gives `v`, or `undefined`; and those that name `w`: they read the first record that gives `w` |
| a record arrives; a record that gave no key gives one | once, for it | those that name its key, the rows that waited for it included (`JN4`) |
| a record leaves; a record stops giving a key | no | those that named its key |
| a record is taken out and put back (a `move`) | once, for it | those that name its key: equal, unless the first changed |
| the joined collection is reordered | no | `JK3` |
| an array is assigned to the joined collection (`FD6`) | once per record written or arrived | those that name a key which a record that changed, arrived or left gives or gave. **A record made again under another `$id` with the same key is found again**, which the id cannot do |
| an item of the main collection changes | no (in a list joined to itself it is a record too: `JK6`) | its `key`s and its row, as today |
| the value of `with` changes | no | the whole view, `key`s and rows (`FB1`) |
| an object above the joined collection is replaced; the view faulted; `reset` | once per record | the view is built (`FB3`) |

- **JK6. One join, one collection.** A key is looked for **in the collection given to that `join`, and nowhere
  else**. Two collections may hold records with one key (Wizar's four lists hold one model, `Card`): a prefab
  and an entity with the same `_id` are two records, each found by the join on its own list; nothing is moved
  or merged, and the guarantee the answer A asked ("unique among all the cards") is not asked. A list joined
  to itself (`join('dans', data.entities, e => e.doc.dans, p => p._id)`): an item that changes is a row and a
  record; `by` runs once for it, then its `key`s and its row, then the rows that name its key. A view may mix
  joins with a `by`, each its own, and joins by the id, on one collection or on several.
- **JK7. Errors.** No new code. Each is a failure of the transformation (`VW11`): nothing of the step is
  shown, the view is built again at the next chain, and at creation `create` throws.

| code | case | the message says first (not pinned) | the message ends with (pinned; **a proposal, Daniel's to change**) |
|---|---|---|---|
| `PROJECTION_BAD_CHAIN` | the fourth argument of `join` is neither a function nor `undefined` (`null` included); thrown by the method | the kind of value given | "`join` takes a function as its fourth argument, which gives the text by which an object of the collection is found: give the function itself, or leave it out to find by id." |
| `PROJECTION_BAD_JOIN_KEY` | `by` gives what is neither a text, `null` nor `undefined` | the key of the view, the word (`join[0]`), the `$id` of the record, the kind of value given | "The fourth argument of a `join` returns a text for each object of the collection, or null for an object that is never found: return one of these." |
| `PROJECTION_FUNCTION_THREW` | `by` throws | the key of the view, the word, the `$id` of the record, the message of what was thrown; `cause` is the value thrown | the sentence of `VW15`, unchanged |

  **One bad record stops the view, whether a row names it or not**: `by` runs for every record. The two
  sentences of the third argument (`VW15`) are not reworded. In the engine: the kinds `bad-link-by` (new) and
  `threw`, `stage: 'link'`, `link` the index, **`key: null`, and one member more, `target`, the id of the
  slot of the record**; no other fault has `target`, not even as `undefined`. `derived` is 0 on every path:
  `by` runs before the first element. The next flush builds (`AT5`).
- **JK8. Which view it is.** `shape` (`VW3`, `JN8`) gains, for each join, **whether it has a `by`**, and
  nothing of the function; **the shape of a chain none of whose joins has one is the text of today, to the
  character**. So a join with a `by` and the same join without are two views: in the minimum version,
  `PROJECTION_VIEWS_CHANGED` (`VW15`). The `by` kept is that of the run in which the view appeared, and a
  later chain's is never called (`VW4`). A link of a view is a frozen `{ name, source, key, by }`; **a join of
  three arguments, or with `undefined` as its fourth, makes the link of today: three members, no `by` at
  all.** `define` (`LC2`): a `by` that is neither `undefined` nor a function is `bad-chain`. `recompute`
  (`RC1` to `RC4`): written plainly (per join, the first record of each text, then one lookup per item); it
  calls `by` once per record at each call, reads no index, takes the `by`s of a chain given (`bad-chain` when
  a link of that chain has a `by` where the projection's has none, or the reverse), and throws a fault as it
  comes.
- **JK9. Types.** One declaration and one optional parameter; no overload, so the errors of the
  three-argument form read as today.

```ts
join<Name extends string, Target>(name: …, collection: List<Target>,
  key: (row: Row, value: Value) => CopyRef<Uninferred<Target>> | string | null | undefined,   // unchanged
  by?: (target: Item<Target>) => string | null | undefined,
): ViewJoinable<…>                                                                             // unchanged
```

  `JK-T1`: the parameter of `by` is inferred from the collection, with no annotation: `Item<Target>`, the
  type of a joined object (`JN-T8`: a plain copy, its `$id`, a reference in it cannot be followed). `JK-T2`:
  it gives `string | null | undefined`; a number, a boolean, a reference do not compile. `JK-T3`: a second
  parameter does not compile. `JK-T4`: the type of the joined object and of the rows does not depend on `by`;
  `JN-T1` to `JN-T8` hold as they are. **Not asked of the types**: that the `key` gives a text when there is
  a `by` (`e => e.prefab`, a reference, compiles and finds nothing unless `by` gives ids: loud, every row
  "not found" from the first run). `doc: frozen<any>` makes `e.doc.prefab` an `any`: accepted.
- **JK10. The lint.** `LN2` gains: **the fourth argument of `join` is a view function**, judged by `LN3` to
  `LN5` and `LN11` as the third is, under the same word (`join[0]`; a report stands at the reference, which
  shows which of the two functions it is). No new id, no new message. So it may name what any view function
  may: its parameter, a `const` of the module, the listed globals; a variable of the transformation,
  `data.prefabs` through the closure, the clock are reported. An argument the rule cannot find:
  `which-function`; `undefined` written in place: nothing. The rule has no types: a second parameter read in
  a `by` is the types' to refuse (`JK-T3`). **`same-key-chains`**: the shape the rule compares gains whether
  a `join` has a fourth argument, as `JK8`: with and without are two shapes (not reported; refused at run
  time), and two chains that differ by their `by` alone are reported.
- **JK11. Time travel.** `TV1` to `TV15` stand word for word, and none is added. How `by` meets them: a
  navigation batch is a batch (`TV2`), so a visit runs `by` once at most for each record that batch names
  and for no other, builds no view and drops no index; the rows are those of the state visited (`TV1`) under
  the same condition, here that `by` reads its record alone (`JK2`); what `JK12` keeps is state of the view,
  of the state shown alone, and the history keeps nothing of it (`TV14`). A record removed and made again
  across a visit is found by its key, under the same `$id` or another.
- **JK12. Cost, and the common path.** *With a `by`* (internal): per such join the view keeps the text each
  record last gave and, per text, the records that gave it, the first by the order of the copy (`SR6`); it
  is dropped with the state of the view, as the index of `LK5`. Memory: one entry per record of the joined
  collection, per join that has a `by`, per view. The build calls `by` once per record; a step costs what
  `JN11` says, plus one call of `by` per record touched. `JN14` gains one join with a `by` in its measure 1
  and in its sweep; records, not gates. **Measured on 2026-12-28** (`JN14`, arm `K1`; PC1, `1e7b62b`): the step
  that changes one entity costs 59.62 µs (`map`) and 63.61 µs (`sorted`), 1.29 and 1.31 times the view with no
  join; the join index retains 81.1 B per entity at 5 000 and 64.8 B at 50 000.
  **The common path, said for the relay.**
  (a) *An instance with no view, the views entry loaded or not*: **not touched**. No file of
  `packages/ravioli-next/src` changes in this lot (the adapter already carries every member of a link,
  `adapters/container.ts:79`; Ravioli compares the shape as a text): a diff that touches one comes back to
  the arbiter.
  (b) *A view with no join*: **not touched**. `LK1` stands call for call; no statement is added where a chain
  has no link.
  (c) *A join of three arguments*: **the same finds, the same calls of the developer's functions, the same
  patches, reports and messages**: `join.test.ts`, `view-join.test.ts`, `history-view-join.test.ts`,
  `view-join.types.ts` and the existing cases of the lint stay green with no line changed. **Its code is
  touched in the letter**: `join` reads one argument more when the chain is made, and the engine may test,
  per link, whether it has a `by`: at most one comparison per link and per element derived, **no object, no
  call and no lookup more**. The reviewer reads the diff of `core/links.ts` and `core/cut.ts` for it.
  **So: touched, by (c) alone, and the relay's rule applies: the no-view measure of the lot 1 is run again on
  the code of this lot, its rule unchanged, before the merge into `dev`.** That measure sees (a). It runs no
  join: (c) is seen by the run counts of `join.test.ts`, and by the line "one entity changed, one join" of
  `JN14`, 2, measured on 2026-12-28 on the code that has the `by`: 56.99 µs (`map`) and 59.57 µs (`sorted`),
  1.23 times the view with no join in both. One build does not compare with the code before the `by`.
- **JK13. Not in this lot, and what the other contracts owe.** Not in this lot: a `Map` as the joined
  collection; a `by` that gives a number; a key of several fields (give one text: `` `${p.kind}:${p._id}` ``);
  a warning for shared keys; the list or the count of the rows that name a record (`JN12`); the client side.
  Owed a rewording by the lot that lands the code, with no meaning beyond this section: `VIEWS.md`, section 3
  (`Link.by`, `Fault.target`), `LC2`, `LK3` (its paragraph "Room for another way to find" becomes the way),
  `LK5`, `LK6`, `FB2`, `FB3`, `AT2`, `AT3`, `RC2`, `RC3`, `VW3`, `VW15` (the row "a join found by a field",
  the two sentences), a row AM; `VIEWS-LINT.md`, `LN2`, `LN4`, `LN9`. `TIME-TRAVEL-VIEWS.md` and
  `VIEWS-ENTRY.md`: nothing. **The ban of `JN17` on tests of a fourth argument is lifted for the new files
  below, and stays for the files of J1 and J2**, which are not edited.
  **The rewording is done (2026-12-28; `VIEWS.md`, row AM21; nothing run by the arbiter)**, once the code
  had landed and was reviewed. Every place of the list above carries its sentence for a link with a `by`,
  each marked "reworded 2026-12-28": in `VIEWS.md`, section 3 (`Link.by`, `Fault.target`, the kind
  `bad-link-by`, and the `by` of the adapter's `CollectionLink`), `LC2` (point 7, and `by` as a member the
  engine reads), `LK3` (its paragraph "Room for another way to find" is now "The other way to find: a link
  with a `by`"), `LK5`, `LK6`, `FB2`, `FB3`, `AT2`, `AT3`, `RC2`, `RC3`, `VW3`, `VW15` (the row of the
  join, and three rows of "The sentences of the join" with the two new sentences), the row AM21 and one
  paragraph of the status; in `VIEWS-LINT.md`, `LN2`, `LN4` (`same-key-chains`), `LN9`. **No meaning is
  added there: where one of those places and `JK1` to `JK12` differ, this section rules.**
  `TIME-TRAVEL-VIEWS.md` and `VIEWS-ENTRY.md` are not touched. **The list above was short of seven places of
  `VIEWS.md`, reworded with it on the relay's request, under the same rule**: they said "three members" or
  "by the id" alone. The row of the link in the table of `NM1` (it said that how a join finds its target
  was Daniel's to answer: it now names the fourth argument and the kind `bad-link-by`); the opening of "The
  links of a chain"; `LK1`; `OP-H6` (a `by` is counted by record, not by key); `FB1` (a change of the
  context runs no `by`); `AD1` (the adapter carries a `by` as it is); and the row of
  `PROJECTION_BAD_JOIN_KEY` in `RP3`. **Left as history, on purpose**: the days of the lots in `VIEWS.md`,
  "Tests and lots of the amendment" ("1 to 1.5 more if a join is found by a field"). Nothing else is left.

### JK14. The tests (for a test author who is not the coder)

The rules of `VIEWS.md`, section 19, hold: each `it` names its clauses first; each test commit is run on the
code of its parent, one file at a time; a test that is green there is listed with the assertion a wrong
engine would break. **No existing test file is edited**, but the two lint files, which gain cases and lose
none. 43 cases in four new files, and 12 lint cases.

**`packages/projections/test/join-by.test.ts`** (22), with `join-by-rig.ts` beside it (it imports
`../src/core`, `../src/adapters/container`, `rig.ts`, and `note`, `ran`, `inOrder`, `clearRuns`, `linked` of
`join-rig.ts`). The model: `Card { _id: str, name: str, of: str, inside: str }`; `Root { entities:
list(Card), prefabs: list(Card), byKey: map(Card) }`. Entities `e0` to `e5` and prefabs `P0` to `P2`, the
`_id` of each its name in lower case; `of`: `e0`, `e1`, `e2` hold `'p0'`, `e3` `'p1'`, `e4` `''`, `e5` `'zz'`;
`inside`: `e1` holds `'e0'`. *The list*: one link `prefab` on `/prefabs`, `key` `e => (e.of === '' ? null :
e.of)`, `by` `p => p._id`; a `shape` `(e, { prefab }) => ({ name: e.name, prefab: prefab?.name ?? null })`;
a `list` in source order. Each function notes its runs (a `by` under `by:<link>`, with the name of its
record). Each case that advances a projection ends with `expectCoherent` and the equality with a plain
oracle of the rig (per link, `find` over the item values of the document, by the text), and asserts the runs
of every function and the patches.

1. *"JK1 LK1 a link with no by, and one whose by is undefined, finds by the id: the content and the calls of
   a link of three members"*.
2. *"JK2 FB3 a build runs each by once per record, in the order of the linked copy, the links in order, all
   before the first key"* (two links with a `by`, on `/prefabs` and on `/entities`).
3. *"JK2 by receives one argument, the frozen item value of the record with its $id, and no this; it is the
   object a stage reads as the joined object"* (a `function` that records `arguments.length` and `this`).
4. *"JK1 JK6 the record is found by the text, in the linked collection alone: an entity and a prefab with one
   _id, a link on each list finds its own"*.
5. *"JK3 two records with one key: the first of the collection is found; one inserted before it takes its
   place; the first removed, the next is found"*: at each, the rows that name the key run once, no `key`
   runs, `by` runs for the record that arrived and for no other.
6. *"JK3 FB2 a reorder of the linked collection: with no shared key no function runs and the line is idle;
   with a shared key the rows that name it run once, no key, no by, and read the record now first; the rows
   that name another key do not run"*.
7. *"JK4 a by that gives null, or undefined: the record is never found, no fault; it then gives a text: by
   once, the rows that name that text run and find it"*.
8. *"JK4 the empty text is a key: a key that gives '' finds the record whose by gives ''"*.
9. *"JK5 a record's key changes: by once for it; the rows that named the old key run once and read
   undefined, those that name the new one run once and find it; no key runs, no other row"*; then with a
   second record that gives the old key: the rows that named it read that record.
10. *"JK5 a record changes a field that is not its key: by once, the rows that name it once, no key; a field
    no row reads: the line is delta, patches 0, the sink is not called"*.
11. *"JK5 a record leaves: no by, the rows read undefined; a new record with the same key and another $id
    arrives: by once, the rows find it"*.
12. *"JK2 an item of the main collection changes, then the context changes: the keys and the rows run as
    under a link by the id; no by runs"*.
13. *"JK2 OP-H6 a record written by three batches before one flush: by once, each row once; a record touched
    that no row names: by once, derived 0, the sink is not called"*.
14. *"JK6 a list linked to itself with a by: an element that is also a target is renamed: by once for it, its
    row with its key, the rows that name it without theirs; it changes its _id: the rows that named it read
    undefined"*.
15. *"JK6 LK1 two links on one collection, one with a by and one by the id, then two with two bys: each finds
    by its own"*.
16. *"JK7 AT2 AT3 a by that gives a number, a boolean, an array, an object, a reference: fault bad-link-by,
    stage link, link the index, key null, target the id of the record, a TypeError, derived 0, the sink not
    called"*: in a build and on the delta path.
17. *"JK7 a by that throws: kind threw, stage link, link the index, key null, target, the very value thrown; a
    fault of a key has no member target, not even undefined"*.
18. *"JK7 AT5 LC1 LC6 after a fault of by, after a load of the linked source, after reset: one build, by for
    every record again; then the rows follow a record that changes"*.
19. *"JK8 LC2 define: a by that is a text, null, an object is bad-chain, and nothing is registered"*.
20. *"JK8 RC1 RC2 RC4 recompute with a by: the content of the oracle, between a feed and its flush too; a
    chain given: its bys are the ones called; a by more, or less, than the projection's: bad-chain; a by
    that gives a number throws a TypeError to the caller, no state changed"*.
21. *"JK1 LK3 a linked source that is a map, with a by: bad-link-source, no by runs"*.
22. *"JK3 JK5 RC5 the differential"*: five seeds; random steps (an `of` set; the `_id` of a prefab set, to a
    text that another holds included; a rename; a record added at a random place; removed; moved; a `sort`
    and a `reverse` of the prefabs), on the list and on a list linked to itself; `expectCoherent` and the
    oracle after each flush. One test more, after the seeds, fails when in none of them a reorder met a
    shared key.

**`packages/ravioli-next/test/view-join-by.test.ts`** (12; `view-rig.ts` as `view-join.test.ts` uses it).
**The model is Wizar's**: `Card = model('Card', { _id: str, doc: frozen<any>({}) })`; `World { title: str,
entities: list(Card), prefabs: list(Card), byKey: map(Card) }`; actions that push a card, replace the `doc`
of a card, set its `_id`, remove it, and reverse the prefabs.

1. *"JK1 the shape { _id, doc }: an entity shows the name of the prefab its doc names, found by p => p._id"*:
   the chain at the head of this section, word for word, and a twin with counters (as J2, case 1). Steps: the
   prefab absent (`'prefab introuvable'`); pushed; its `doc` replaced (renamed); the `doc` of the entity
   replaced to name another prefab; the prefab removed; **a card pushed again with the same `_id`**, under
   another `$id`. After each: the rows equal the plain array (`data.prefabs.toArray().find(p => p._id ===
   e.doc.prefab)`); one batch when what is shown differs, none otherwise; the runs of `key`, `by`, `map` of
   the twin; `errors` empty.
2. *"JK3 two prefabs with one _id: the first of the list is shown; the list reversed, the other is, in one
   batch; nothing is told"*.
3. *"JK4 a by that gives null for some cards (p => (p.doc.cache ? null : p._id)): such a prefab is never
   shown, with no error; its doc replaced, it is"*.
4. *"JK5 the _id of a prefab is changed: the rows that named the old one show 'prefab introuvable', those
   that name the new one show it, in one batch; a reader of another row does not wake"*.
5. *"JK6 an entity and a prefab with one _id, a join on data.prefabs and a join on data.entities itself: each
   shows its own"*.
6. *"JK8 VW3 the chain as a value: with a by the link is a frozen { name, source, key, by }, by the function
   given; a join of three arguments, and one with undefined as its fourth, have a link of exactly three keys
   and one shape; a by gives another shape; two different bys give one"*.
7. *"JK7 join given a text, a number, null, an object as its fourth argument: PROJECTION_BAD_CHAIN with its
   sentence"* (a table; thrown by `join`).
8. *"JK7 a by that gives a number: PROJECTION_BAD_JOIN_KEY with its sentence; the message holds the key of
   the view and the $id of the record; nothing of the step is shown; mended by the data, the next chain
   lands; at creation, create throws"*.
9. *"JK7 a by that throws: PROJECTION_FUNCTION_THREW with its sentence, the value thrown as its cause"*.
10. *"JK8 VW4 VW15 the by of a later run is never called; a later run whose join has no by:
    PROJECTION_VIEWS_CHANGED with its sentence"*.
11. *"JK1 JN9 a Map as the joined collection, with a by: PROJECTION_BAD_SOURCE with the sentence of the
    join"*.
12. *"JK3 JK5 equivalence with plain arrays"*: five seeds, random steps, shared `_id`s drawn; after each
    chain the rows equal the twin's plain arrays, in one batch at most.

**`packages/ravioli-next/test/history-view-join-by.test.ts`** (2; the world of case 1 above with a history,
made as `yard` is; `history-view-rig.ts` may export what it lacks, nothing else of it changes).

1. *"JK11 TV1 TV3 each step visited"*: six steps (a prefab `p1` pushed; the entity names it; it is renamed;
   its `_id` is set to `p2`; it is removed; a card is pushed with `_id` `p1`). Visited 5 down to 0, then 1 to
   6: the column is that of the step; one batch of the representation when it differs from the one before
   the call, none otherwise; `errors` empty.
2. *"JK11 TV2 a visit is followed by its changes"*: a twin makes the steps forward and records its runs for
   the step that sets the `_id`; on the first instance, standing on that step: `rewindTo` the step before,
   the runs cleared, `fastForward()`: the runs of `key`, `by` and `map` equal the twin's (compared with the
   twin, no literal).

**`packages/ravioli-next/test/types/view-join-by.types.ts`** (7; `view` from `'../../src/views'`; models of
its own: Wizar's `Card`, and a `Prefab` with a text `tag`, a number `weight` and a reference `owner`).

1. `JK-T1` no annotation: `p => p._id` on a `list(Card)`; `p.$id` is a `string`; the row type is that of the
   same chain without `by`.
2. `JK-T1` a field the model has not (`p => p.nope`) does not compile; on a model that holds a reference,
   `p => p.owner.name` does not either.
3. `JK-T2` `p => p._id`, `p => null`, `p => p.tag ?? undefined` compile; `p => p.weight` (a number),
   `p => true`, `p => p.owner` (a reference) do not.
4. `JK-T3` `(p, c) => p._id` does not compile, after a `with` neither.
5. `JK-T4` with a `by`, `prefab.name` without `?` does not compile, and `prefab?.name` is `string |
   undefined`.
6. `JK-T4` `undefined` as the fourth argument compiles, and the type of the representation is the same list
   of rows.
7. The limits of `JK9`, pinned as compiling: `e => e.prefab` (a reference) beside a `by`; `e => e.doc.prefab`
   on a `frozen<any>`.

**The lint** (12), appended to `packages/eslint-plugin-ravioli/test/pure-view-function.test.ts` (1 to 10) and
`unverified-view-function.test.ts` (11, 12).

1. Valid, *"JK10 LN2 a by that reads its record"*: the chain at the head of this section.
2. Valid, *"LN3 a by that reads a plain const of the module and a listed global"* (`p => PREFIX +
   String(p.code)`); and `undefined` written as the fourth argument.
3. Valid, *"LN5 a function declared at the top level, given as the fourth argument, is followed"*.
4. Refused, *"JK10 a by that reads a variable of the transformation"* (`p => p._id + suffix`):
   `outer-variable`, word `join[0]`, `suffix`, the remedy of `outer-variable`.
5. Refused, *"JN7 a by that reads the joined collection through the closure"* (`p => (data.prefabs.length > 1
   ? p._id : null)`): `outer-variable`, `data`.
6. Refused, *"LN4 which-function: the fourth argument of a join"* (`makeBy('a')`): word `join[0]`.
7. Refused, *"LN5 a followed function given as a by that reads the clock"*: `clock`, word `join[0]`.
8. *"LN8 the by of a second join is join[1], and a where after a join with a by is where[1]"*.
9. Valid, *"LN4 same-key-chains: a join with a fourth argument and the same join without are two shapes"*.
10. Refused, *"LN4 same-key-chains: two chains that differ by their by alone"*.
11. Reported, *"LN11 imported-call in a by"* (`p => idDe(p)`): the parts `join[0]`, `idDe`.
12. Reported, *"LN11 imported-word: an imported function given as the fourth argument"*: the part `join[0]`.

### For Daniel (what a developer sees)

1. One optional argument more: `join('prefab', data.prefabs, e => e.doc.prefab, p => p._id)`. His model does
   not change, and a join of three arguments does not change.
2. Two records with the same key: the first of the list is found, with no error and no warning.
3. A record for which the function gives `null` or `undefined` is never found, with no error. **A key is a
   text**: a number is an error (`PROJECTION_BAD_JOIN_KEY`), and a numeric id is written `String(p.id)` on
   both sides. *The arbiter's choice; his to reverse.*
4. A record whose key changes: the rows follow in the same step. A record deleted and created again with the
   same `_id` is found again.
5. The function reads its record alone, not the value of `with`; the lint checks it as the other functions.
6. The same `_id` in two lists is no conflict: a join looks in its own list.
7. One record for which the function throws, or gives a number, stops the whole view, as any function of a
   view that throws.
8. The two sentences of `JK7`, proposed. Still refused: a `Map` as the joined collection. With time travel:
   nothing to know.

### Internal choices (the arbiter's)

The names (`by` for the fourth argument and for the member of a link, the kind `bad-link-by`, the member
`target` of a fault) and no new error code. One declaration with an optional parameter, no overload.
`undefined` is "no fourth argument", `null` is refused. Whether a join has a `by` is in the shape, the
function is not. `by` is given the record alone. `LK2` is not touched: a reference given by a `key` is still
its `$ref`. A reorder is followed only where a key is shared. What the view keeps for a `by` is per view and
per join, and is not shared between views. Two lines are added to the measures of `JN14`. The bound of
`JK12`, (c), is the coder's to meet and the reviewer's to read.
