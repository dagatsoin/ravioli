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
| **the joined collection, or an object above it, is replaced by an action** | the joined source is loaded again (`FD5`); every row of the view, once | as `VW5`, 3 |
| **the target comes back**, or arrives after the rows that name it | the rows that named that id | the joined object is there again |
| the order of the joined collection changes | nothing | |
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

- **JN13. Tests**, written first by a test author, each naming its clause. In `packages/projections`,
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
