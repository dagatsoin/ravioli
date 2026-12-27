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
    declared `reference(...)`: in the item value it is the id of its target, `FN2`), or the id itself as a text,
    or `null` or `undefined` when there is nothing to find. It reads its item and the value of `with`, not what
    another join found: a join through a joined object, two hops, is not in this lot (`JN12`).
  - The item is found **by its id** (`$id`), in a list as in a Map.
- **JN3. The second argument.** Every function of the head after the joins (`where`, `map`) receives its item
  and, as its second argument, one frozen record: **each joined object under its name**, and, when the chain has
  a `with`, the fields of its value beside them. A joined object is the item found, as a frozen plain copy with
  its `$id` (`FN2`): the same form as the first argument, so a reference inside it is an id and cannot be
  followed. In a chain that has a join the value of `with` is a plain object, and none of its keys is the name
  of a join (`PROJECTION_BAD_CHAIN`, `JN9`). *Reason*: Daniel's form reads the joined object in the second
  argument, where `DV7` puts the context; one record keeps one rule ("the second argument is what the chain
  gives a function beside its item") instead of an argument whose rank depends on the chain.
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
| **the target is deleted** | the rows that named it | the joined object is `undefined`. With a reference declared `onDelete: 'nullify'` the model empties the reference in the same step: the row is still computed once |
| **the target comes back**, or arrives after the rows that name it | the rows that named that id | the joined object is there again |
| the order of the joined collection changes | nothing | |
| the value of `with` changes | the whole view, once (`FB1`): keys, joins, rows | |
| a list joined to itself: an item that is also a target changes | its own row, and the rows that named it | |

- **JN6. A filter and an order that depend on the joined object.** A `where` reads the second argument: when
  the target changes, the rows that named it run again, **and a row may enter or leave the list for it**. The
  ends of a chain read the row, as today (`DV9` to `DV11`): to sort, sum or group by a field of the joined
  object, `map` puts it in the row and the end names it (`orderBy('prefab')` above); when the target is renamed,
  the rows that named it move. A list with no `map` has its items as rows and cannot be sorted by a joined
  field.
- **JN7. What a function may read.** `FN1` gains one word: its item, the context, **and the objects its joins
  found**. `key` is a view function. The lint rule accepts every read of the second argument, joined objects
  included, as it accepts the item (`VIEWS-LINT.md`, `LN2`, `LN3`); it still reports `data.prefabs` read through
  the closure.
- **JN8. Which view it is, ids, order.** The shape of a chain (`VW3`) gains, for each join: its name and the
  path of its collection. A join added, removed, renamed or pointed at another collection makes another view
  (`VW7`). The id of a row is its place and the id of its main item (`DV16`); the order is that of the main
  collection, or of `orderBy`. A join changes neither.
- **JN9. Errors.** A `key` that gives anything but a reference, a text, `null` or `undefined` is a fault of the
  view, `PROJECTION_BAD_JOIN_KEY` (new), told as `DV29` says, with the item in its report. Thrown by the method,
  inside the transformation, so a failure of the transformation (V21), `PROJECTION_BAD_CHAIN`: a name that is
  not a text or is empty, two joins under one name, a `key` that is not a function, a join after a `where` or a
  `map`, a key of `with` that is the name of a join. A collection that is not a list or a Map of models of this
  instance: `PROJECTION_BAD_SOURCE` (`VW11`).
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
- **JN11. Cost, said before it is measured.** A change of a main item costs what it costs today, plus one read
  of the joined copy per join. A change of a target costs its fan-out: **one prefab renamed whose 500 entities
  are shown computes 500 rows in that step**, of the 5 000 of the list. Memory: the index, one entry per element
  of the main source and per join, and one more copy when the joined collection had no view before. The
  prototype's `join` (another engine, plain objects; `IVM-FRAMEWORK.md`, section 2) [measured there]: 0.0023,
  0.127 and 6.80 ms per step for 1, 100 and 5 000 rows changed on the main side, against 3.95, 5.46 and 5.25 for
  the full computation; with one item of the other side changed per step and a fan-out of 3 125 rows: 1.19, 1.75
  and 9.64 against 2.88, 4.45 and 5.74; 17.3 to 17.8 MB retained at 50 000 rows, against 10.8 for a filtered and
  sorted view. **Nothing is measured on this engine**: `JN14`.
- **JN12. Not in this lot.** A row per pair; the list of the items that name a row, and their count (Daniel's
  `lignesPrefabs`: the number of entities of a prefab), which is another operator, announced below; a `key`
  that reads what another join found (two hops); a join found by anything but the id (a name, the key of a
  Map); a join into a view; the client side. What a join cannot write stays a plain array, as today.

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
  (`FN2`), in which a reference is an id that names its target and nothing more.** So `e.prefab` can be given to
  `join`, and `e.prefab.name` and `container?.container?.name` do not compile. **It is a requirement of the lot
  V1 too** (`DV13`, `VW12`), and the reason the join exists.

| requirement | verdict of the mock-up | what follows |
|---|---|---|
| `JN-T1` | **holds**: `prefab` is inferred, and the row is `{ name: string; prefab: string }` | the form Daniel saw stands. The key is kept out of the inference of the joined type by a helper, since this TypeScript has no `NoInfer` |
| `JN-T2` | **holds**: refused, TS18048 | |
| `JN-T3` | **holds**: `prefab?.colour` refused, TS2339 | |
| `JN-T4` | **holds**: `{ quest }` refused, TS2339. A name declared twice was not tried | declared twice is refused at run time (`JN9`) |
| `JN-T5` | **holds in part**: `data.quests` is refused (TS2322), **by the shape of the model only**. Two holes compile: a collection whose model has a subset of the target's fields (`Tag { name }` for a reference to a `Prefab`), and a model with the same fields under another name (`Monster`) | below |
| `JN-T6` | **holds** for several joins, one of them on a Map, and for a list joined to itself (the model that refers to itself needs the hand-written interface Crafter already asks for). With a `with` in the chain: not tried | the test author tries it first; if the two do not merge, the value of `with` goes back to a third argument and `JN3` is rewritten |
| `JN-T7` | not in the mock-up | `types/view-join.types.ts` |
| `JN-T8` | **not met: the mock-up types the item and the joined object as the object of the model.** In that type a reference is its target itself (`dsl.ts:108-117`), so `e.prefab.name` compiles, and so does `container?.container?.name` in the mock-up's own test; at run time both read `undefined` (`FN2`) | below |

**Ruling on `JN-T8`: the types follow the run time, not the reverse.** A function of a view receives a copy; that
is what makes a reference impossible to follow, and what lets a rule of text guard the rest (`VIEWS-LINT.md`).
Typed as the object of the model, a function that follows a reference compiles and shows nothing, in the very
place the join was made for. What the types need is to tell, in the type of an item, a reference from a child:
from `List<V>` the views have `V` alone, and in `V` both are the object they lead to (`types.ts:69`). **So one
change of Crafter's types is asked, at the type level only: the value type of a `reference` field carries a
mark** (an optional phantom member, as the brand below), from which the views derive the type of an item value:
a reference becomes "a reference to `Target`", with no field to read, a list becomes a read-only array, `$id` is
added. The `key` of a join then gives that reference type, and the joined object is the item value of the
collection. **It is not verified: a second mock-up is owed before the tests of the lot V1a**, on four points:
the item value derived from `List<V>`; `e.prefab.name` refused; `JN-T1` to `JN-T6` still holding on it; and
whether a reference type that is invariant in its target closes the first hole of `JN-T5` by itself. *If it
fails*: the types stay those of the mock-up, and development says what they cannot: in development and in tests
a reference of an item value throws when a field of it is read, with the remedy "use `join`"
(`PROJECTION_UNDECLARED_READ`, `RP3`).

**Ruling on the brand of `JN-T5`: not taken into this lot.** The mock-up shows that an optional phantom member
on the value type, carrying the name already given to `model()`, refuses both holes. Its cost: a change of
Crafter's public types (what `model` answers); every hand-written interface of a model that refers to itself
must extend it, or the hole stays for that model (checked); it was not run against Crafter's own type tests,
where a value type compared exactly gains a member; two models of one name and one shape stay the same type.
About 1 to 1.5 days in Crafter's lane [judgement], with its line of `API.md`, its type tests and a core review.
*Why not now*: what is left open is loud, not silent. An id is unique in a container, so a join pointed at the
wrong collection finds nothing: every row shows "not found" from the first run, in every test. The gross
mistake (`data.quests`) is refused already. The brand stays an option of Crafter's, to take with the mark of
`JN-T8` if the second mock-up shows that one change gives both.

## Tests, measures, lots

- **JN13. Tests**, written first by a test author, each naming its clause. In `packages/projections`,
  `join.test.ts`: one case per line of the table of `JN5`, each counting the runs of every function and reading
  the patches; several joins in one view; a list joined to itself, an item joined to itself; an empty
  reference; a target deleted then back under the same id; a target that arrives after the rows that name it;
  a `where` on the joined object (a row enters, a row leaves); an order through the row (a row moves); a Map as
  the joined collection; the join added to the random differential against `recompute`; the faults of `JN9`.
  In `packages/ravioli-next`, `view-join.test.ts`: Daniel's list of entities against a twin written with plain
  arrays, on random steps, one batch per chain; `JN8` (a join renamed is another view); a reference declared
  `onDelete: 'nullify'` whose target is deleted: the row is computed once. `types/view-join.types.ts`: `JN-T1`
  to `JN-T7`, positive and negative, taken from the mock-up. In the lint plugin: the second argument, and the
  `key` function.
- **JN14. Two measures, planned now, run later** on the PC of `ME0`, with the join built; records, not gates.
  1. **The memory of the join index**: the heap retained by a view of 5 000 and of 50 000 rows with no join, one
     join and two joins, and with a joined collection that no other view reads (its copy counts).
  2. **"One prefab renamed, 500 rows of 5 000"**: 5 000 entities, 500 prefabs, one prefab that 500 entities
     name; the step that renames it, against the plain array; and beside it the step that renames a prefab of
     10 entities and the step that changes one entity.
- **JN15. Lots and days** [judgement].

| lot | content | days |
|---|---|---|
| J0 | the contradictor on this file, the rulings. The second types mock-up and the mark of `JN-T8` in Crafter's types are counted with the lot V1 (`VIEWS.md`), which needs them first | 0.5 to 1 |
| J1 | the join in the engine (`packages/projections/src/core`): the index, the dirty keys, the second argument, `recompute`; tests, code, review | 2.5 to 3.5 |
| J2 | the word and its types (`names.ts`, the chain), the line of the lint rule, Ravioli (the shape, the sources of a view), the errors | 1.5 to 2 |
| | the two measures of `JN14` | 0.5 |

  **5 to 7 days.** J1 touches the core alone and its tests need nothing of Ravioli.

## Announced, not in this lot

**Counting the items that name a row** (`countOf(name, collection, by)`, a number in the second argument: the
number of entities of a prefab in Daniel's `lignesPrefabs`; with a key other than the id, the mark his lists put
on homonyms). It is the accumulator of `group` behind the same index. 1.5 to 2.5 days more [judgement], with its
own short contract. Daniel has not seen it: it is built only if he asks.
