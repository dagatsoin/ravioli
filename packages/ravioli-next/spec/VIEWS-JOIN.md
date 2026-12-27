# The join of the views: contract of the second lot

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
  sorted view. **Nothing is measured on this engine**: `JN14`.
  **The verdict expected, said now** (M10). On the engine as measured without joins, a view loses to the plain
  array from about 3 % of the rows changed in a step (README of `packages/projections`: at 10 % it costs 1.41
  to 2.39 times the array). A target that many rows name changes that many rows. So **"one prefab renamed, 500
  rows of 5 000" is 10 % and is expected to lose**, by that ratio and the join's own overhead; a prefab that 10
  entities name is expected to win widely. The sentence the README will carry, with the figure the measure
  gives: *"a join pays when a step changes targets that less than about 3 % of the rows name; a list where one
  target is named by a large share of the rows, and changes often, is a plain array"*. Per row computed the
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
- **JN14. Two measures, planned now, run later** on the PC of `ME0`, with the join built; records, not gates.
  1. **The memory of the join index**: the heap retained by a view of 5 000 and of 50 000 rows with no join, one
     join and two joins, and with a joined collection that no other view reads (its copy counts).
  2. **The fan-out, as a sweep** (M10; it was one point, "one prefab renamed, 500 rows of 5 000"): 5 000
     entities; the step that renames a prefab that 10, 50, 150 and 500 entities name, against the plain array,
     **to find where the two cross**; a prefab that no entity names (expected: nothing runs); and the step that
     changes one entity with no join, one join and two joins (the overhead). The sentence of `JN11` takes its
     figure from it. Run in the session of the grid of `VW13`, before any publication (R10).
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
