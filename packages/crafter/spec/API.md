# Crafter core: public API contract

> **In 2.0.1.** This is the contract of `@warfog/crafter`, published on npm (`npm install @warfog/crafter`), and the
> design record of each of its rules: the status lines, acceptance rules and "after the alpha" lists below are kept
> as they were written, and describe how the core was built, not a pre-release state of the published package. The
> user documentation is the package README and the README of the repository. Where a rule below was amended later
> in this file, the later text holds; where this file and the published code differ, the code decides.

Status: written by the test author (TDD phase 1) from `CRAFTER-PLAN.md`. The core in `src/index.ts` must
satisfy this contract; the tests in `test/` are the executable form of it and must not be edited by the
core author. Where the plan does not decide, the choice is listed in the last section ("Choices made by
the test author") for Daniel to validate.

Everything is exported from `packages/crafter/src/index.ts`. All text, names and error messages are English.

## Acceptance for the alpha 2.0 (Daniel, 2026-12-21)

Daniel decided on 2026-12-21 to ship the alpha 2.0. This heading takes precedence over every acceptance sentence
below it, in this file and in `RAVIOLI-NEXT.md`.

- **The rule. A brick (a lot) is accepted for the alpha once its tests pass and its blocking review is done.**
  The known reds of a lot are named in its choice; a test that waits for another lot is not a red of this one.
- **Speed blocks nothing, the free container included.** The fine thresholds of choices 61, 62, 67 and 68 (the
  budgets of a transaction, the criteria of the walker, the guards G3, G4, G5 and G6 against the declared twins,
  the guards of a held step) stay written where they are, with their reasons: they are the targets and the method
  of after the alpha, and no longer a condition of it. Every gap they show goes to the list below. (A first wording
  of the same day, "nothing more than 2 times slower than MobX on the same case", was withdrawn by Daniel.)
- **One final check against MobX before delivery: a record, not a condition.** No other measure series is run for
  the alpha, the read of AM1 apart.
- **AM1. The one blocking condition of memory: the free container no longer copies the entry at each step (lot
  C68b).** Bytes allocated per step, read as `g6.js` reads them (mode `bytes`, one run on GLaDOS, no time verdict
  taken from it), on `same`, `one` and `all`, at 2 000 and at 50 000 rows, with `$id` and without: **at most 2
  times the bytes of the declared twin on the same case, plus 8 KB.** Pass 1 read 0.43 to 14.7 MB per step where
  the twin allocates 145 to 593 B on `same`: that does not ship. *Reason of the bound, which rests on no figure:*
  a copy of the entry, a set of its names or an array of the keys of each object makes at least one allocation
  per row, and 8 KB over 2 000 rows is 4 bytes per row, less than one pointer: whatever is allocated per object
  of the entry misses the bound at the smaller size, and 25 times further at the larger, while what a call
  allocates once (a context, the list of the notes, the closures of a transaction) fits in it. The factor 2 is
  the room G4 (b) gives in time, for the same reason: where the twin allocates for a change (the journal of a
  write, a patch, a name), the free object may allocate that and as much again for a key found by its name. The
  finer bound G4 (g) (the twin plus 1 KB, 1.1 times) is recorded and does not block. **Arbiter's reading:** the
  three cases are the ones Daniel named, and all three are answered by the walk in place (W2); a step that the
  general walk takes (`pushpop`: a row added) is read in the same run and reported with the delivery. The ruled
  design has no copy there either (W1, W4); if the simplest version that passes AM1 still copies on that path,
  it is the first line of the list below, shown to Daniel as such.
- **The pending questions to Daniel are settled by their recommendation**, which was already applied: every
  "Questions for Daniel" list of this file and of `RAVIOLI-NEXT.md` reads as answered yes, as recommended, on
  2026-12-21, except R3 question 11 (an instance fed by another's batches), not applied in the alpha. Question 1.5 (the field slot of a refused transaction) is accepted: choice 61, point 7.
- **Order of the work**: the free container (the simplest version that passes the rule and AM1), then lot R5 of
  Ravioli, then the final check, then the delivery.

**After the alpha** (recorded with the last figure read; none blocks):

| Item | Last figure | Where |
|---|---|---|
| Walker, criterion 1a | 1.13 times `e9598d3` (`crafter-before`) | choice 62 |
| Case C, one leaf, C = 100 | ratio 3.06; 1.79 with `fix2`, which is not merged | choice 62, criterion 4 |
| `refuseSame` | +3.0 to +3.9 µs for 100 fields undone, inside the 60 ns per field accepted by question 1.5; the journal by accessor that would lower it is not made | choice 61, point 7 |
| The walker's share of `list splice` | 1.047 against `6882cbe` at `5e4bcf4`, ranges overlapping; +5 to +6 % against `crafter-before` at 2 000 nodes; the verdict series of point 7 was not run | choices 61 (point 7) and 62 (criterion 5) |
| C68b against its declared twin, in time | pass 1: `same` 4.11 with `$id` and 2.97 without at 2 000, 6.48 and 3.15 at 50 000; `one` 1.58 to 1.79; `all` 1.46 to 1.65; G4, G5 (b) and G6 beyond AM1 are not run again | choice 68 |
| Ravioli S5c, one rule in every phase | no figure: an action called inside a transaction that Ravioli did not open is discarded `STEP_LOCKED` only when nothing of Ravioli runs; while a chain runs or a step is parked it waits its turn and is a step after that transaction (no state mixed). The one rule needs a read of this file: AC5 specified (an answer for the commit that is not `'transaction'`), or a member that tells who opened the root transaction | `RAVIOLI-NEXT.md`, S5c; choice 70, AC5 |
| MobX record, set member (rotating), 50 000 nodes | 2.10× (0 readers), 2.51× (1 000 readers); all others ≤ 1.78× | `FINAL-CHECK.md` |
| MobX record: 27 of 36 rows faster than MobX | Node 22.23.4, MobX 6.15.0, GLaDOS, median of 5 passes | `FINAL-CHECK.md` |

The first two figures are those the lane reported on 2026-12-21; they are not read again for the alpha.

## 1. Vocabulary

- **Container**: owns one model tree (the root instance), the step engine, the batch counter, the observers.
- **Step**: the unit of atomic change. All writes happen inside a step. A step is accepted (commit) or
  refused (rollback: state, identities, observers and the batch counter are as before; **a refused step leaves no
  trace, ids included**: ids are a pure function of origin, step key and creation rank, section 6 "Ids", so nothing
  is minted for good by a step that did not commit).
- **Batch**: the patches of one accepted root step, numbered. An empty net change produces no batch and
  consumes no number.
- **Instance**: a live node (model, list, map, set). Models, and list/map items that are models, have an id.
- **Dead**: an instance removed for good at commit. Any read or write on it throws `DEAD_INSTANCE`.
- **Wire form**: the JSON form with ids that patches and hydration use (section 6). **User snapshot**: the
  same data without ids (section 5).
- **Entry**: plain data given where a node is expected (an Input, a user snapshot, a wire form, or a mix of them).
  An entry is content, not an identity: it is reconciled with the node in place, which stays the same instance
  (section 5, "Assigning an entry"; choice 55). An **instance** given at the same place is that very node: a move
  (section 4). When it takes the place of a node that then dies, the place is **replaced**: every reader that read
  the place wakes, and a reader that holds the old node itself wakes only if a value it read differs (section 5,
  "Assigning an instance"; choice 62).

## 2. Schema constructors

```ts
str: Type<string, string, string>
num: Type<number, number, number>
bool: Type<boolean, boolean, boolean>

model<N extends string, P extends Props>(name: N, props: P): ModelType<N, P>
list<T extends Type>(item: T): Type<List<Value<T>>, Snapshot<T>[], Input<T>[]>   // Input optional in a model
map<T extends Type>(item: T, options?: { key?: 'string' }):
        Type<Map<string, Value<T>>, Record<string, Snapshot<T>>, Record<string, Input<T>>>
map<T extends Type>(item: T, options: { key: 'number' }):                         // number keys (choice 56)
        Type<Map<number, Value<T>>, Record<number, Snapshot<T>>, Record<number, Input<T>>>
set<P extends PrimitiveType>(item: P): Type<Set<Value<P>>, Value<P>[], Value<P>[]>
nullable<T extends Type>(t: T): Type<Value<T> | null, Snapshot<T> | null, Input<T> | null>  // Input optional in a model
frozen<T extends Json>(initial: T, options?: { compare?: 'reference' | 'content' }): Type<DeepReadonly<T>, T, T>
opaque<N extends string, T>(name: N, create?: () => T): Type<T, { $opaque: N }, never>   // factory optional (choice 39); Snapshot also `| null` when null extends T
custom<N extends string, C extends CustomObject<any>>(name: N, cls: new (...args: any[]) => C,
        options?: { create?: () => C }): Type<C, { $custom: N; state: StateOf<C> }, { $custom: N; state: StateOf<C> }>
date: Type<CrafterDate, { $custom: 'Date'; state: number }, Date | CrafterDate | { $custom: 'Date'; state: number }>
reference<T extends IdentifiedType<any, any, any>>(target: T): Type<Value<T>, { $ref: string }, { $ref: string }>
reference<T extends IdentifiedType<any, any, any>>(target: T, options: { onDelete: 'nullify' }):
        Type<Value<T> | null, { $ref: string } | null, { $ref: string } | null>
lazy<T extends Type>(fn: () => T): T
```

> **Decided by Daniel (2026-12-20, functional question 6): `late` is renamed `lazy`.** `lazy` is the most common term
> in TypeScript (Zod, Yup) and the most exact: the type is resolved at first use. `lazy(() => Model)` is used only
> inside a model, for a field that refers to itself or to a model declared later; at the root the model itself is
> passed, and `lazy` at the root is `SCHEMA_ERROR` (choice 54). Pure renaming: no alias for `late` (D12), which is no
> longer exported.

`Type<V, S, I>` is the base interface (three phantom types, section 8). `Json` is
`string | number | boolean | null | Json[] | { [k: string]: Json }`. `PrimitiveType` is `str | num | bool`.

Rules:
- `Props` is a record `name -> Type`, a plain object. A prop name must not start with `$` (reserved by the wire form),
  and must not be `__proto__` (provisional choice of the technical director, to be validated by Daniel; choice 49):
  `SCHEMA_ERROR` when the model is built. Props written as a literal with a `__proto__: type` key are not a plain
  object (that key sets the prototype, and the prop would vanish unseen): `SCHEMA_ERROR` when the model is built too
  (choice 54).
- **List and map items** are a primitive (`str`, `num`, `bool`) or a `model` (or a `lazy` type that resolves to one).
  Anything else is a `SCHEMA_ERROR` at runtime (no list of lists, no list of nullable, no list of references in this
  first version). The compiler does not reject it, so that a `lazy` annotated as `Type<V, S, I>` is accepted as an item.
- **Set items** are `str`, `num` or `bool` only. Compile-time error otherwise (negative type test).
- **`reference(target)`**: `target` must be a `model` (the only identified type). A reference is a leaf holding the id of
  its target. Plain `reference(T)` is never null; with `{ onDelete: 'nullify' }` it is `T | null`.
- **`nullable(t)`**: Value never `undefined`. Input of a nullable field may be omitted (defaults to `null`).
- **`custom`**: `cls` is called with no argument (`new cls()`) unless `options.create` is given. If `cls.length > 0`
  and there is no `create`, and the field is not `nullable`, building the container throws `SCHEMA_ERROR` (a rule of
  the engine, raised by the seal: "Shape API" below; `custom()` itself checks nothing).
- **`date`** (choice 56): a constant, like `str`, `num` and `bool` (it takes no parameter). The first `custom` type
  built into Crafter: the value is an immutable `CrafterDate` (section 5, "Date"). A leaf of a model field,
  `nullable(date)` included; not an item of a list, a map or a set (`SCHEMA_ERROR`, by the rule of items above).
- **`map(item, { key })`** (choice 56): `key` is the kind of the keys of that map, `'string'` (the default) or
  `'number'` (section 5, "Map"). Any other value is `SCHEMA_ERROR` at the seal, like every error about the content
  of a field.
- **`opaque`**: the factory `create` is **optional** (decision of Daniel, 2026-12-17; choice 39). With a factory,
  `create()` builds the initial value and the value made when a marker is received (patch or hydration). Without
  one (`opaque<'Socket', Socket>('Socket')`, `T` given explicitly, nothing to infer it from), a marker received
  gives `null` if the field is `nullable`, else the field **keeps its local value**, which may differ from one
  instance to another, without error. Declaring an `opaque` without a factory is allowed (no `SCHEMA_ERROR`).
- **`lazy(() => T)`** (renamed from `late`, Daniel, 2026-12-20): for recursion, **in a field position only** (a prop of a model, a list or map item, the inside
  of `nullable`, the target of `reference`). TypeScript needs an explicit annotation on the const (section 8). Given
  as the root of `createContainer` or as the type of `create`, a `lazy` type is not a shape: `SCHEMA_ERROR` (choice
  54; the compiler does not catch it, since `lazy` returns `T`). Pass the model itself: where a container is created
  or `create` is called, the model exists.

### Shape API (the entry of the engine; lot E1)

`shape(name, fields)` is the only way a schema reaches the engine. The typed constructors above (`model`, `list`, ...)
are a layer over it (`src/dsl.ts`): `model()` returns the shape itself, cast to its `ModelType`. The rules of this
section (which error, which code, at which moment) were settled by the design arbiter: choice 54.

```ts
const STR = 1, NUM = 2, BOOL = 3, JSON = 4, LOCAL = 5, EXTERN = 6, REF = 7, NODE = 8, LIST = 9, MAP = 10, SET = 11,
      DATE = 12   // numbers
interface FieldSpec {
  slot: number              // one of the twelve kinds
  nullable?: boolean        // any kind
  shape?: Shape             // NODE: the child; REF: the target; LIST, MAP: the item when it is a node
  item?: number             // LIST, MAP, SET of primitives: STR, NUM or BOOL
  key?: number              // MAP: the kind of the keys, STR (the default) or NUM
  nullify?: boolean         // REF: deleting the target sets the field to null; only with nullable: true
  eqContent?: boolean       // JSON: net equality by content
  init?: unknown            // JSON: value when the key is absent from the input
  name?: string             // LOCAL, EXTERN: the name written in the wire marker; required for these two kinds
  create?: () => unknown    // LOCAL, EXTERN: factory
  cls?: new (...args: any[]) => object   // EXTERN: class checked on write; required for this kind
}
type Field = FieldSpec | (() => FieldSpec)   // a thunk is for recursion, at field level only: called once, by the seal
interface Shape { readonly name: string }
shape(name: string, fields: Record<string, Field>): Shape
```

The correspondence with the typed constructors: `str`, `num`, `bool` are `STR`, `NUM`, `BOOL`; `frozen` is `JSON`
(`init`, `eqContent` for `compare: 'content'`); `opaque` is `LOCAL` (`name`, `create`); `custom` is `EXTERN` (`name`,
`cls`, `create`); `reference(T)` is `REF` with `shape: T`, and `{ onDelete: 'nullify' }` is `nullify: true` together
with `nullable: true`; a model as a field is `NODE`; `list`, `map`, `set` are `LIST`, `MAP`, `SET`; `nullable` is the
flag; `lazy` is a thunk (a field, never a root). `date` is `DATE`, which needs nothing else (the class, the name
`Date` of its marker and the way to build it belong to the engine); `map(V, { key: 'number' })` is `MAP` with
`key: NUM` (choice 56).

A declaration that is refused is refused with a `CrafterError` of code `SCHEMA_ERROR`, at one of two moments and at
no other.

- **At `shape()`** (the moment is the one of `model()`), two checks and nothing else; no thunk is called:
  - `fields` must be a **plain object**: its prototype is `Object.prototype` or `null`. An array, a class instance,
    `null` and `undefined` are refused, and so is the case the rule is made for: a literal written with a
    `__proto__: value` key. That key declares no field, it sets the prototype of the literal, so `Object.keys` never
    sees it and the field would vanish without a word;
  - a field name that starts with `$`, or is `__proto__` (an own key of that name, as `Object.defineProperty` or
    `JSON.parse` make one), is refused.

  The fields are the own enumerable string keys of `fields`, in their order. `fields` and every `FieldSpec` are copied
  and read once: changing them afterwards changes nothing.
- **At the seal**: everything about the content of a field. Every shape reached from the sealed one is sealed with it;
  thunks are called here, once per shape for the whole process. Refused:

  | kind | refused at the seal |
  |---|---|
  | any | a slot number that is not one of the twelve (a field that is no `FieldSpec` at all, `undefined` or `null` for instance, is such a field) |
  | `NODE` | `shape` is not a shape |
  | `REF` | `shape` is not a shape; `nullify: true` without `nullable: true` |
  | `LIST`, `MAP` | an item that is neither a shape nor `STR`, `NUM`, `BOOL` |
  | `MAP` | a `key` that is neither absent (`undefined`), `STR` nor `NUM` |
  | `SET` | an item that is not `STR`, `NUM` or `BOOL` |
  | `LOCAL` | `name` is not a string; `create` is neither absent (`undefined`) nor a function |
  | `EXTERN` | `name` is not a string; `cls` is not a function; `create` is neither absent (`undefined`) nor a function; the field is not nullable, has no `create`, and `cls.length > 0` |

  - **`nullify` never makes a field nullable**: `nullable` alone says whether `null` is a value of the field, for the
    engine and for anyone who reads a `FieldSpec`. `nullify: true` with `nullable` absent or false is refused, not
    completed. On another kind than `REF`, `nullify` is not read.
  - **The arity rule of `EXTERN` is a rule of the engine**, not of the typed constructors: the engine is the one that
    calls `new cls()` with no argument when there is no `create`, and only the sealed field knows whether it is
    nullable. It stays in Crafter when the typed constructors leave the package (lot B2).
- **Where the seal happens**, and in which order:
  - `createContainer(root, options)`: a `root` that is not a shape is refused; then the root is sealed; then the tree
    is built from the input or the hydration.
  - `container.create(type, input)`: **the step comes first**. Outside a step the call is `WRITE_OUTSIDE_STEP`,
    whatever `type` is: nothing is sealed and no thunk is called. Inside a step: a `type` that is not a shape is
    refused; then the shape is sealed if it is not yet; then the instance is built. A `SCHEMA_ERROR` raised here is
    thrown by the call to `create` and **dooms the root step**, like any `CrafterError` of a mutator (section 4): if
    the function lets it out, `step` rethrows it; if the function catches it, the step is refused with `STEP_DOOMED`.
  - **A shape** is a value returned by `shape()` (so by `model()`), and nothing else: the result of another typed
    constructor (`str`, `list(...)`, a `lazy` type), a `FieldSpec`, a thunk, an object that merely has a `name`,
    `null` and `undefined` are not shapes.
  - A shape that fails is not marked sealed: the next container or `create` raises again. A shape that is never used
    never raises. The seal belongs to the process, not to a container: a shape sealed by a `create` stays sealed when
    the step of that `create` is refused.
- One `shape()` call is one node class for every container; two calls with the same name are two independent shapes.
- `createContainer(shape)` is loosely typed (`Container<any>`); the typed constructors give the typed container.

### Optional / required in `Input`

In `InputOf<model>`, these keys are optional: `nullable(...)`, `list`, `map`, `set`, `frozen`, `opaque` (never present
in Input; see section 8) and `reference(..., nullify)`. Primitive, nested model, plain `reference`, `custom` and
`date` keys are required. Omitted list/map/set = empty, omitted frozen = its `initial`, omitted nullable = `null`.

## 3. Container

```ts
createContainer<M extends IdentifiedType<any, any, any>>(schema: M, options?: ContainerOptions<M>): Container<M>

interface ContainerOptions<M> {
  input?: InputOf<M>            // build the initial tree from an input (fresh ids)
  hydration?: Hydration         // or from a hydration snapshot (ids kept); not both
  origin?: string               // id prefix, default "o"; two containers with different origins never mint the same id
                                 // (any string, escaped inside the id: section 6 "Ids")
  inverse?: boolean             // when true, every batch also carries `inverse`
  alwaysEmit?: boolean          // when true, every step that changes something builds its batch even with no subscriber
                                 // (readable through `lastBatch`); default false
  onError?: (e: unknown) => void // errors of queued steps and of observers; default: queued steps console.error,
                                 // observers rethrown to the caller of the step (section 5, "Autorun errors")
  owned?: boolean               // when true, the container opens no root transaction by itself: the signal of a
                                 // `custom` object outside a transaction is refused (choice 74, OW1 to OW13;
                                 // coded in 86de1d1); default false: the container of today
}

interface Container<M> {
  readonly root: Instance<M>
  readonly batchId: number                    // number of the last batch (0 before the first)
  readonly lastBatch: ReadonlyBatch | undefined   // last batch built (section 3, "alwaysEmit"); always undefined without the option
  step<R>(fn: (root: Instance<M>) => R, options?: StepOptions): R    // see section 4
  // StepOptions = { key?: string | number }   the step key of the ids minted by a root step (section 6 "Ids")
  create<T extends Type>(type: T, input: InputOf<T>): Instance<T>   // detached instance of a model (a shape: section 2,
                                                                    // "Shape API"), only inside a step
  getSnapshot(): SnapshotOf<M>
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  applyBatch(batch: ReadonlyBatch): void      // a `Batch` is a `ReadonlyBatch`
  autorun(fn: () => void): () => void         // returns the disposer
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>   // section 5, "Computed" (content by default, 'reference' the option: Daniel, 2026-12-20)
  untracked<R>(fn: () => R): R                // section 5, "Observable objects without schema" (lot E7; choice 57)
  tracker(onInvalidate: () => void): Tracker  // an observer driven from outside, same heading (Q7; choice 57)
  hasNetChange(): boolean                     // has the open root transaction a net change so far ("Net change of the open
                                              // transaction, and atoms", below; choice 66; not coded yet)
  createAtom(name: string): Atom              // a source with no value, outside the tree and the batches (same heading; choice 66;
                                              // not coded yet)
  stepChanges(): StepChanges | undefined      // what the open root transaction wrote so far ("The public reading of a
                                              // step", below)
  hold<R>(fn: (root: Instance<M>) => R, options?: TransactionOptions): R   // a root transaction whose step, if it is one, is
                                              // held: its batch does not leave, it can be undone ("A held step", below;
                                              // choice 67; since the lot C67a; `undo` is lot C67b)
  readonly held: HeldStep | undefined         // the step that is held, if any (same heading; choice 67; since the lot C67a)
  reconcile(entry: InputOf<M> | SnapshotOf<M>): void   // a write: the root takes the content of the entry and stays the
                                              // same object (section 5, "The root reconciled with an entry, and the
                                              // free container"; choice 68; not coded yet)
  readonly activity: 'rest' | 'computed' | 'waking' | 'transaction'   // where the container is: what `transaction(fn)`
                                              // called now would do ("Where the container is", below; choice 70; lot
                                              // C67c, coded)
}

interface Computed<R> { get(): R }
interface Atom { readonly name: string; reportObserved(): void; reportChanged(): void }
interface HeldStep { readonly id: number; readonly undoable: boolean; release(): void; undo(): boolean }

getSnapshot(node): any     // user snapshot of any instance (model, list, map, set), alive; throws DEAD_INSTANCE on a dead
                           // one and when it meets a dead instance under it (section 5, "User snapshot"; choice 69)
idOf(node): string         // id of a model instance; throws DEAD_INSTANCE on a dead one
isAlive(node): boolean     // never throws
isNode(v: unknown): boolean   // a model instance or a collection, dead ones included; never throws ("The public reading
                              // of a step", S8)
pathOf(node): string | undefined   // the place of a model, list, map or set instance: the path its patches carry (section 6, "Place of a node: `pathOf`")
sameContent(a: unknown, b: unknown): boolean   // the content equality of content computeds, exported (section 5, "Compared by content"; section 6, "Place of a node: `pathOf`")
class CrafterError extends Error { readonly code: ErrorCode }
```

A container created from a hydration keeps the ids of the hydration and mints nothing; there is no id counter to
restore afterwards (the old `reserveIds` step after hydration disappears with the counter). Its next default step key
is `batchId + 1`, so a hydrated container of the same origin continues exactly as the source would have.

`createContainer` without `input` and `hydration` builds the defaults; it throws `SCHEMA_ERROR` when a required
key has no default (primitive, nested model, plain reference, custom, date).

`Hydration` is `{ batch: number; state: Wire }`. A container created from a hydration starts with
`batchId === hydration.batch`.

`Batch` is `{ id: number; origin: string; patches: Patch[]; inverse?: Patch[] }`; `origin` is the producing
container's origin.

**The epoch (choice 73, lot 2.0.0-alpha.2: a contract, not coded).** A container is at a pair (epoch, step):
`container.epoch` beside `batchId`. A batch and a hydration carry `epoch` when it is not 0, and an absent `epoch` is
read as 0, so those of 2.0.0-alpha.1 are read as they are; `applyBatch` judges the pair (`BATCH_GAP`). Nothing of
that lot changes the epoch of a container. Until it is coded, this section describes today's core.

`subscribe`: the listener is called once per sealed batch, after the commit, before observers wake. A refused
step calls nobody. Patches may be computed lazily only when a subscriber exists, but **the number advances for
every non-empty net change even with no subscriber**. While a step is held ("A held step", below; choice 67) no
listener is called: the batches wait for the release, and the batch of a held step that is undone is never given.

**`alwaysEmit: true`** (choice 51): every step that changes something builds its batch even when nobody subscribes,
and `container.lastBatch` (read-only) returns the last one: `undefined` before the first batch, replaced at every
batch, never changed by a refused step or a step with no net change. It is the batch a subscriber of a twin container
would receive (same `id`, `origin`, `patches`, and `inverse` when the `inverse` option is set), and `batchId` is
unchanged by the option. With a subscriber too, the subscriber receives that very object (`batch === lastBatch`). A
batch received by `applyBatch` is not a batch the container built: `lastBatch` is not touched by it. Without the
option nothing is built while nobody subscribes (the lazy rule above) and `lastBatch` is always `undefined`, with or
without a subscriber.

`applyBatch(batch)` makes the container a replica of the producer: it applies the patches in one root step that
produces no batch of its own, wakes observers as for a commit, then calls its own subscribers with the received
batch **as is** (same object content, same id): that very object, typed read-only: a listener that wants another batch
builds one. `batch.id !== batchId + 1` throws `BATCH_GAP` and changes nothing.
An invalid patch (unknown path, slot occupied, ...) throws `BAD_PATCH` and changes nothing (rollback). The
receiver resolves ids with its own index. **References are resolved at the end of the batch**, not patch by patch:
a `$ref` (in a `replace`, or inside the value of an `add`) may name a node that the same batch adds or places later,
or one that sits in `/$limbo` at that moment. A reference still without a published target at the end of the batch
makes the whole batch `BAD_PATCH`, nothing changes (a `nullify`d reference arrives as `replace <path> null`).
A received `$opaque` marker becomes `create()` if the field declares a factory; else `null` if the field is nullable;
else the field keeps its local value (section 2, `opaque`); a received `$custom` state is given to the existing object by
`hydrate(state)` (never a signal back; a `date` field gets a new object instead, the one it held is never modified:
section 5, "Date"); a created `custom` object is `new cls()` or `create()` then `hydrate`. In both
cases `hydrate` receives a copy made for that call, never the `state` object of the batch, and Crafter keeps no
object of the batch (section 5, "Ownership of the state", choice 53): the received batch stays as it was received.
A replica accepts an `add` that carries the id of an instance that died earlier (the id is no longer in its index):
a new instance is created for it. Within one batch the applier-side rule is stricter: a node id removed and added
again in the same batch, or a patch placed at or under (or moving something out of) a node added by the same batch,
is `BAD_PATCH` (the emission rule never produces it; the only legitimate way to keep an id is a `move`). One exception
that the emission rule needs: a `move` whose `from` is `/$limbo/<n>` may take as destination a path under a node
added by the same batch (an existing node moved under a newborn one), and what concerns the node so placed, or
what is born under it, is as legitimate as anywhere else.
A `reorder` (section 6, "Reordering inside a collection") follows the same rules: its `path` at or under a node added
by the same batch is `BAD_PATCH` (with the same exception under a node placed from the limbo), and so is an `order`
that is not exactly the keys the collection holds at that point. Applied, it creates and kills nothing: every element
keeps its instance, and observers wake by the net change of order, as for the `move` patches it stands for.
A `replace` that carries the wire of a node (section 6, "Replacing a node"; choice 62) replaces the node of a model
field by a new instance built from that wire: the node it brings counts as a node added by the batch for the rules
above, and the readers of the replica wake by the rule of section 5, "Assigning an instance" (those that read the
field, whatever they read through it, and those that hold the old node, if a value they read differs).

A **replica** is a plain container, usually created from a hydration. There is no read-only mode (decision of Daniel,
fifth set, 2026-12-17: the `replica: true` option and the `REPLICA_READ_ONLY` error are removed): any container may run
a local `step`, which produces a batch and advances `batchId` like anywhere. A client writing locally in its copy is
intended (prediction). The core neither enforces a single writer nor blocks nor resynchronises: `BATCH_GAP` is only
a check of the batch number. A container that stepped locally expects a number the server does not send, so
`applyBatch` of the server's next batch throws `BATCH_GAP` and changes nothing (state, `batchId`, snapshot,
subscribers). The divergence is handled outside the core, by the rollback of the optimistic layer: the client takes
back its local steps before applying the server's batch, and the numbering realigns (decision of Daniel,
2026-12-17). Writes outside a step still throw `WRITE_OUTSIDE_STEP`. Autoruns and computed values work on a replica
as on any container, and wake after `applyBatch`.

### Net change of the open transaction, and atoms: `hasNetChange`, `createAtom` (normative for lot C66; choice 66)

Two additions for a layer that keeps a state of its own beside a container and must publish it with the step
(Ravioli: the step number, the control states, the last outcome). **Not coded yet**: until the lot lands, the rest of
this document describes today's core. Neither adds a line to a write (`putSlot`, `writeSlot`, the collection
writers), to `rootStep` or to `wake`: the cost rules are in choice 66.

**`container.hasNetChange(): boolean`**, a read of the notebook of the open root transaction.

- **NC1. Inside a transaction** (root or nested; a queued one when it runs): **the answer is the one the commit
  would give, were the root function to return at the call** (the nested transactions still open being kept). It is
  `true` when the patches of the emission rule (section 6), were they built between the state before the root
  transaction and **the state that commit would leave**, would not be empty. That state is the state at the call
  with the one write a commit adds (section 4, "Commit checks"): a `nullify` reference, held by a node in the tree,
  that points at the call at a node out of the tree (removed, or never attached) counts as `null`. The writes of the
  nested transactions still open count; those of an abandoned one do not (T8). The commit checks are not run by the
  call: where that commit would be refused (`REQUIRED_SLOT_VACATED`, `DANGLING_REFERENCE`, a doomed transaction),
  the answer is the one of the state so defined, a plain reference counting as it stands, and NC4 promises nothing.
  (Amended on 2026-12-20, arbitration of the review of lot C66a, choice 66: the first text compared with the state
  at the call as it stands, and so broke NC4.)
- **NC2. Net, not written.** `false` after a field written back to the value it held, an element added then
  removed, a move taken back, a date set to the same time, a reference set to the same target, a `frozen` field with
  `compare: 'content'` given an equal JSON, a `custom` object of the same state, an entry that reconciles to no
  difference (choice 55), a node created and never attached, **and a `nullify` reference that was `null` and is
  given a node born in the transaction that is out of the tree at the call** (never attached, or attached then
  removed, alone or with a node above it: the commit will write the `null` back, NC1). `true` for what the wire does
  not show: an `opaque` field given another object, a node replaced by an equal copy (a new id).
- **NC3. Outside any transaction: `false`**, never an error (nothing is open, so nothing changed). After a root
  transaction that was refused or that failed: `false`.
- **NC4. It is the commit's answer** (the promise a caller builds on; where a reading of NC1 seems to differ, NC4
  holds). Read as the last act of the root function: `true` means that the commit, if it succeeds, is a step
  (`batchId` one more, one batch for a subscriber); `false` means that it has no batch, consumes no number (T24) and
  wakes no reader of the model (the observers of an atom that changed wake: AT6). With or without subscriber,
  `alwaysEmit`, `inverse`. The only write a commit makes itself is the
  `nullify` of a reference whose target is out of the tree. When the target was in the tree before the transaction,
  its removal is a net change already, and the answer is `true` before and after that write. When the target was
  born in the transaction, the `null` can undo the only difference there is: this is why NC1 counts such a
  reference as `null`. Nothing else a commit does moves the answer (the list is in choice 66).
- **NC5. A read without effect.** Not a tracked read (an observer or a computed that calls it gains no source); it
  mints no id, writes nothing, dooms nothing, builds no batch and leaves `lastBatch` alone; the batch, the inverse,
  the ids and the observers woken are those of the same transaction without the call. It may be called any number
  of times. **It judges no reference**: after a call that counted a `nullify` reference as `null`, the field still
  reads its node, the node is alive, and a transaction that goes on and attaches the node commits with the
  reference kept.
- **NC6. An atom is not a net change** (AT6).
- Not in this lot: the same member on an `observable()` container; the answer inside the root step of `applyBatch`
  (read from a `hydrate` or a factory that it calls: a replica takes the number of the batch it receives, whatever
  the net change).

**`container.createAtom(name: string): Atom`**, a source with no value: `reportObserved()` is its read, `reportChanged()` its write. It makes a
state kept outside the container observable by the observers of the container, in the wake phase of the step. The
names are MobX's (`createAtom`, `reportObserved`, `reportChanged`; Daniel, 2026-12-20: an explicit API, even a longer
one). `name` is required as in MobX, a non-empty string kept as `atom.name` and used in error messages and, later, by
the profiler; it is not an id (two atoms may share a name) and costs one field per atom; a name that is not a
non-empty string throws `INVALID_VALUE`.

- **AT1. An atom has no value, no id and no place**: it is in no tree, snapshot, hydration, patch or batch, and is
  not a node (`idOf`, `pathOf`: `INVALID_VALUE`; `isAlive`: `false`). `createAtom()` may be called anywhere (outside a
  transaction, inside one, while observers wake, from a computed): it writes nothing and mints no id, so the ids of
  a transaction are those of the same transaction without the atoms it created. Each call returns a new atom.
- **AT2. `reportObserved()` is a tracked read**: the observer of this container that is running (autorun, reaction,
  computed, tracker) depends on the atom. Outside an observer, or inside `untracked`, it does nothing.
- **AT3. `reportChanged()` is a write**: outside a transaction of its container it throws `WRITE_OUTSIDE_STEP` and wakes
  nobody. Called several times in one root transaction it is one change.
- **AT4. One wake phase.** At the commit of the root transaction the observers that depend on a changed atom wake in
  the wake phase of that transaction, with the readers of the model: same phase, same order (creation), same rule
  of one run per phase. An observer that read a field that changed and an atom that changed runs once. A batch
  subscriber is called before them, as today, and after the commit: what the layer wrote beside the atom inside the
  transaction is what the subscribers and every observer of the phase read.
- **AT5. Undone with the transaction.** In a root transaction that is refused, fails, is doomed or misses a commit
  check, `reportChanged()` leaves no trace (T25): nobody wakes, no computed is recomputed. In a nested transaction that is
  abandoned it is undone with it (T8, T10: the root transaction wakes whom it would have woken without that nested
  transaction); kept, it belongs to the enclosing one (T7, T11). Nothing wakes before the root commit (T18).
- **AT6. An atom is not the model.** `reportChanged()` is no net change: no patch, no batch, no number, `lastBatch` and
  `hasNetChange()` unmoved, snapshot and hydration equal, no subscriber called for it. A root transaction that only
  changes atoms commits, wakes their observers, and has no batch and no number (T24); with a change of the model
  too, its batch is the one of the same transaction without the atoms.
- **AT7. A computed that called `reportObserved()`** is out of date once the atom changed: it recomputes at its next read
  (inside the transaction after `reportChanged()` too, as after a write of a field) and its own readers wake only when
  its value differs. After a transaction that was undone it is still valid and is not recomputed.
- **AT8. An atom belongs to its container.** An observer of another container never depends on it; `applyBatch`
  changes no atom; nothing of an atom travels to a replica.
- **AT9. No leak.** The container keeps nothing of an atom that nobody observes: an atom that is dropped with its
  observers disposed is garbage.
- Not in this lot: an atom of an `observable()` container, a module-level `createAtom` (outside any container, as
  MobX's), MobX's `onBecomeObserved` / `onBecomeUnobserved` arguments, an atom that carries a
  value.

### The public reading of a step: `stepChanges`, `isNode`, `keys` (normative; R7, `docs/design/R7-STEP-CHANGES.md`)

For a layer that must look at what a step wrote before it is committed, and give places back the objects they held.

```ts
type StepKind = 'str' | 'num' | 'bool' | 'frozen' | 'opaque' | 'custom' | 'reference' | 'model' | 'date' | 'list' | 'map' | 'set'
interface StepSlot { node: object; key: string; before: unknown; kind: StepKind; stateBefore?: unknown }
interface StepList { list: List<unknown>; owner: object; key: string; linesBefore: unknown[] }
interface StepMap { map: Map<string | number, unknown>; owner: object; key: string; entriesBefore: [string | number, unknown][] }
interface StepSet { set: Set<unknown>; owner: object; key: string; valuesBefore: unknown[] }
interface StepChanges { transaction: object; slots: StepSlot[]; lists: StepList[]; maps: StepMap[]; sets: StepSet[] }
stepChanges(): StepChanges | undefined   // Container<M>, and the read container of ravioli-next
```

`StepKind`, `StepSlot`, `StepList`, `StepMap`, `StepSet` and `StepChanges` are exported. `maps` and `sets` are always there, `[]`
when nothing of the kind was touched. `Map` and `Set` are the types the typed constructors give a map and a set field.

- **S1. Where.** On `Container`; the read facade of ravioli-next passes it through, as `hasNetChange`. Not on
  `observable()` containers, not on free containers.
- **S2. When.** Inside a root transaction, at any depth, `hold` included: the reading of the whole root transaction so
  far. With none open, also after a refusal or a throw: `undefined`.
- **S2b. While a root transaction is taken back** (refused, thrown, a commit that fails, or held then undone). From the
  user code Crafter calls then (the `hydrate` of a custom object, its `subscribe`, its unsubscribe function, `onError`
  for what they throw), `stepChanges()` answers the reading of that root transaction; inside `held.undo()`, of the held
  one. It lists what that transaction wrote, by S3 and S4, and at an undo what its commit wrote too: the `null` of a
  `nullify` reference is a slot of kind `'reference'` whose `before` is the target. In `hydrate` the tree is entirely
  back: `node[key]` is `before` for every slot, each list, map and set holds what it held, and all stays listed.
  Elsewhere it is `undefined`: while the step is held and at rest, after the undo, in the observers the undo wakes, in
  the listeners of a `release()`.
- **S3. What.** Every kind of field and every collection, on the nodes that were in the model when the root
  transaction began only: a node born in it is named neither as `node` nor as `list`, `map` or `set`, and its maps and
  sets have no entry. `slots`: one entry per field written; `before` is the very value `node[key]` read then (a leaf's
  object, an instance, a `CrafterDate`, a custom object or `null`). A list, map or set field is never a slot: assigning
  it reconciles the same collection, which shows in `lists`, `maps` or `sets`. One exception: a collection field declared
  `nullable` and given `null` is a slot, whose `before` is the collection. The slots of one node are together, in
  the order of their first write; the nodes come in the order of their first write. `lists`, `maps`, `sets`: one entry
  per collection touched, each array in the order of first touch (no order is kept across the three); `owner[key]` is
  the collection. A field or a collection given back what it held stays listed: the reading says what was written,
  `hasNetChange()` what differs.
  - `lists`: `linesBefore`, the lines of before, by identity.
  - `maps`: a value set in place, a key added or removed, `clear`, an order changed by an assignment.
    `entriesBefore`: the pairs `[key, value]` of before, in the order of before; the key as `map.keys()` gives it (a
    number in a number map), the value by identity (an instance that left stays readable).
  - `sets`: `valuesBefore`, the values of before, in the order of before.
- **S3, a slot's `kind`.** The kind of the field, on every slot, as a word (`StepKind`, a union of string literals:
  no enum, no constant to import):

  | `kind` | what the model declares | `before` |
  |---|---|---|
  | `'str'` | `str` | the text, or `null` |
  | `'num'` | `num` | the number, or `null` |
  | `'bool'` | `bool` | the boolean, or `null` |
  | `'frozen'` | `frozen(...)` | the frozen value |
  | `'opaque'` | `opaque(...)` | the object held, or `null` |
  | `'custom'` | `custom(...)` | the object held, or `null`; with `stateBefore` |
  | `'reference'` | `reference(T)`, plain or `nullify` | the target instance, or `null` |
  | `'model'` | a model, as a child record | the instance, or `null` |
  | `'date'` | `date` | the `CrafterDate`, or `null` |
  | `'list'`, `'map'`, `'set'` | a `nullable` list, map or set, given `null` | the collection |

  `nullable` and `lazy` are not kinds: `nullable(str)` is `'str'`, `nullable(Sub)` and `lazy(() => Sub)` are `'model'`.
  `kind` tells a child record (`'model'`), whose `before` a reader may go down into, from a reference (`'reference'`),
  whose `before` it must not: both are instances.
- **S3, date.** `before` is the `CrafterDate` held, or `null`; it never changes, so it is the state of before. A date
  written with the time it had is no write: no slot.
- **S3, reference** (plain or `nullify`). `before` is the target instance, not its id (`idOf(before)` gives the id), or
  `null`. Inside the open root transaction it is alive and its fields read; it may be out of the model
  (`pathOf(before) === undefined`), and it was in the model when the root transaction began. A target removed writes no
  slot of its referrer, whose field still reads it; the `null` a `nullify` writes at the commit shows in no reading.
  A reading asked while a received batch is applied holds the target of before.
- **S3, custom.** `before` is the object the field held, or `null`: the same object after a signal, another one after
  the field was given a new object. `stateBefore` is the state Crafter knew for it when the root transaction began, the
  deep-frozen value the snapshot of before carried, the same object at each call. The key is there only when `before`
  is an object (a state may be `null`). Giving the object back to the field does not give it its state: the state goes
  back by the object's own protocol, its signal.
- **S3, giving back.** A leaf, a date, a reference: `node[key] = before`. A custom object: `node[key] = before`, its
  state by its own protocol. A list: `owner[key] = linesBefore`. A map: `owner[key] = { $map: [{ $key, value }] }`
  made from `entriesBefore`, `$key` being the key as text (`String(key)`: a number map gives numbers, and a cell with a
  numeric `$key` is refused). A set: `owner[key] = valuesBefore`.
- **S4. Nested, refused.** A nested transaction that is refused or thrown takes its first writes and its first touches
  out of the reading, for every kind; a field or a collection written before it stays listed, with the `before`,
  `stateBefore`, `entriesBefore` or `valuesBefore` of the root transaction. A reading asked from the `hydrate` that
  gives a custom object its state back is already without the write. A Ravioli mutator runs in a nested transaction: it
  reads the writes of the mutations accepted before it, none of a refused one.
- **S5. `transaction`** names the root transaction the reading is of, by an object. It gives no number.
  - **T1.** It is the same object at every call and at every depth of one root transaction, `hold` included.
  - **T2.** It is another object at each root transaction, refused, thrown and empty ones included; none comes twice.
  - **T3.** It is a frozen object with no key: it carries nothing and has no order. It is compared with `===` and used
    as the key of a `WeakMap`. It is not a handle: nothing is called on it.
  - **T4.** S6 holds: no tracked read; a reading that is kept keeps its object, which no later transaction gives.
  - **T5.** An undo is not a root transaction (HS12): inside `held.undo()`, `transaction` is the object of the held
    transaction, the one read inside its `hold`; when none was read there, a new one, the same at each call inside the
    undo. No other root transaction gives it.

  It is not the step number, the tick of the logical clock, which the reading does not give: that is read where it
  already is, `container.batchId` in Crafter, `instance.stepId` in Ravioli.
- **S6. No effect.** A new plain object per call, with new arrays, entries and pairs: a snapshot that later writes do
  not change. `before`, the values of the pairs and `stateBefore` are by identity. Not a tracked read; the batch and
  `hasNetChange()` are those of the same transaction without the call.
- **S7. No refusal.** `stepChanges()` raises nothing, whatever the step wrote. (The earlier `INVALID_VALUE` for a
  reference, custom or date field and for a map or a set is gone.)
- **S8. `isNode(v: unknown): boolean`** is `true` for a model instance or a collection of any Crafter container, dead
  ones included; it never throws.
- **S9. `keys(instance)`** also takes an instance of a declared model: a new array of its fields in declaration order,
  with no tracked read.

The reading is built at the call from the notebook of the step: nothing is added to a write.

### Where the container is: `activity` (normative for lot C67c; choice 70)

For a layer that must decide, before it opens anything, what a call made now may do (Ravioli: an action called from
a computed, from an observer that wakes, or inside a transaction that Ravioli did not open; the tests tagged
`[C67]`). **Coded: `7029c82` (lot C67c, 2026-12-21).**

```ts
interface Container<M> { readonly activity: 'rest' | 'computed' | 'waking' | 'transaction' }
```

- **AC1. The answer is what `container.transaction(fn)` would do if it were called at that point**, judged in the
  order `transaction` judges a call: `'computed'` while the function of a computed value of this container runs,
  whatever else is running (it would throw `TRANSACTION_IN_COMPUTED`: T27); else `'waking'` while observers of this
  container wake: a batch listener, an autorun or a reaction that runs, its first run included, the
  `onInvalidate` of a tracker (it would be queued: T26); else `'transaction'` while a transaction of this container
  is open, root or nested, whoever opened it: `transaction`, `step`, `hold`, a queued one when it runs, the root
  step of `applyBatch` (read from a factory or a `hydrate` that it calls) (it would be a nested transaction); else
  `'rest'` (it would be a root transaction, run at once).
- **AC2. `'rest'` is "at rest"** as "A held step" defines it, below: no transaction open, no observer waking, no
  function of a computed running. `release()` and `undo()` of a held step throw `HOLD_NOT_AT_REST` exactly where
  the answer is not `'rest'` (HS15).
- **AC3. A read without effect, that never throws.** Not a tracked read (an observer or a computed that reads it
  gains no source); it writes nothing, mints nothing, dooms nothing; the batch, the ids and the observers woken are
  those of the same run without the read. In a doomed transaction it is `'transaction'`.
- **AC4. Of this container only.** A transaction, a wake phase or a computed of another container does not show.
- **AC5. Not specified**: the answer between the return of the root function and the wake phase (the commit: the
  release of a `custom` object, `hydrate`), where it is `'transaction'` or `'rest'`. Not in this lot: the member on
  an `observable()` container. **On the container of `createFreeContainer`** (since 2.0, provisional; asked by DV25
  of `packages/ravioli-next/spec/VIEWS.md`, ruling I8): the same member, read-only, of the same type, answered from
  the free container's own kernel by AC1 to AC4. A free container has no `transaction` of its own: the call AC1
  judges is `reconcile` or `writeStep` of its owner (RC13, RC31: `'computed'` it throws, `'waking'` it is queued,
  else it runs at once).
- **Cost: none on a write.** The member is a getter of the facade (`index.ts`) that reads three fields the kernel
  already keeps (the count of computed functions running, the wake flag, the depth). No field is added and no line
  changes in a write, in `rootStep`, in `nested` or in `wake`: the diff of the lot is the getter and its type, the
  engine files are byte-identical, and nothing is measured for it.
- **The name is the arbiter's** (not asked to Daniel: a rename before the alpha is one getter and one internal
  reader in Ravioli): a noun, read as a property like `held` and `batchId`; `'rest'` is the word of "at rest",
  `'waking'` and `'computed'` those of `CREATE_WHILE_WAKING` and `TRANSACTION_IN_COMPUTED`. MobX has no public
  name for it. *Set aside*: three booleans (three public names for one question, and the caller must know their
  order); a function queued "after the wake phase" (it tells the end of a wake, which T26 already tells, and
  neither the computed nor the open transaction).

### A held step: `hold`, `release`, `undo` (normative for lots C67a and C67b; choice 67)

For a layer that must not let a step leave before something outside has confirmed it, and must take the step back
when it has not (Ravioli: an awaited reaction, decision D1 of Daniel: the batch of a step is held until the save has
finished; if the save fails the step is undone and its number is given back). It is the "journal of a step kept on
demand, and a function that undoes a kept step" of the plan. **Coded**: `hold`, `held` and `release()` (lot C67a)
and `undo()` (lot C67b: the state of before given back while `undoable`, never cut by a rethrowing `onError`). A container that never calls `hold` runs the code of today: the cost rules are in
choice 67.

```ts
interface Container<M> {
  hold<R>(fn: (root: Instance<M>) => R, options?: TransactionOptions): R
  readonly held: HeldStep | undefined
}
interface HeldStep {
  readonly id: number          // the batch number the step took
  readonly undoable: boolean   // HS12
  release(): void              // the step leaves: HS9
  undo(): boolean              // the step is taken back whole, or nothing is: HS12, HS13
}
```

**Words.** A step is **held** from its commit until it is **released** (its batch leaves the container) or **undone**
(the container is given the state of before the step, and the number of the step is given back). Its **journal** is
what the container keeps to undo it. The container is **at rest** when no transaction of it is open, none of its
observers is waking and no function of one of its computed values is running.

**The call.**

- **HS1. `hold(fn, options)` is a root `transaction(fn, options)`** in everything this heading does not name: what it
  returns (T2), a refusal (T4, T5), the errors (T13, T14), the nested transactions opened inside it, the commit checks
  (T22), the key and the ids, `hasNetChange()` read inside it (NC1 to NC6). Called while observers are waking it is
  queued as `transaction` is (T26: it returns `undefined`; what it held is read at `container.held` once it has run).
  Called from the function of a computed it throws `TRANSACTION_IN_COMPUTED` (T27).
- **HS2. It is a root transaction or nothing.** Called while a transaction of the container is open, it throws
  `HOLD_NOT_AT_REST`: nothing is opened, the function is not run, the open transaction is not doomed. **(arbiter's
  choice:** a nested transaction has no batch to hold, and running it as a plain nested one would lose the request
  without a word.**)**
- **HS3. One step is held at a time.** Called while a step is held, `hold` throws `STEP_HELD` before the function
  runs, and nothing changes. A queued `hold` that finds a step held when its turn comes fails the same way, and the
  error goes to `onError` as for any queued transaction that throws (T26). **The refusals of a call of `hold` are
  judged in this order**: `TRANSACTION_IN_COMPUTED` (HS1), inside a transaction or not; then `INVALID_VALUE` for a
  key that is not one, when no transaction is open (the check of `transaction`: a fault of the call, a step held or
  not); then, when observers wake, the call is queued and the rest is judged when it runs; then `HOLD_NOT_AT_REST`
  (HS2: where the call is made, before what the container holds); `STEP_HELD` last.
- **HS4. Only a step is held.** A root transaction that is refused, that fails, or whose net change is empty holds
  nothing: `container.held` stays `undefined`, and nothing else differs from `transaction` (no batch, no number; the
  observers of an atom that changed wake: AT6). When it commits a net change, the step is held: `container.held` is
  its handle from the commit on (an observer woken by that commit reads it), and `held.id === container.batchId`.

**While the step is held.**

- **HS5. For every local reader the step is a step like any other.** The state, `getSnapshot()`, `batchId` (one
  more), `lastBatch` (with `alwaysEmit`: the batch of the step), the deaths (an instance the step removed for good
  is dead: `isAlive` is `false`, any access is `DEAD_INSTANCE`), the hand-over of the readers at a place that
  changed occupant (choice 62), the computed values and the wake-ups are those of the same transaction committed by
  `transaction`: the observers wake once, in the wake phase of the commit, on the net change, with the observers of
  the atoms that changed (AT4). **(arbiter's choice:** the plan of 2026-12-16 postponed the death of the removed
  instances to the release of the journal; a death postponed would leave the readers that hold the old node of a
  replaced place neither woken nor handed over. The death is a death at the commit, and the undo takes it back:
  HS13.**)**
- **HS6. Nothing leaves.** No listener of `subscribe` is called for the held step, nor for any batch that the
  container builds or receives while the step is held (HS8): they wait, in order. `getHydration()` throws
  `STEP_HELD`: a hydration would carry a step that may be undone, and a number that may be given back. The batch of
  the held step is built at its commit by the rule of every step (a listener is subscribed then, or `alwaysEmit`);
  a batch that was not built is not built later. The same rule holds for every step committed while the step is
  held: a number taken while nobody is subscribed and `alwaysEmit` is off has no batch (none is built; a batch
  received is kept for nobody), and nothing waits for that number (HS9 b says what becomes of the batches that
  waited before it). With `alwaysEmit` every batch, built or received, waits, listeners or not: none is lost when
  the last listener leaves.
- **HS7. `subscribe` and its disposer work while a step is held**; who is called at the release is who is
  subscribed then, and what each receives has no gap (HS9 b, c).
- **HS8. Other transactions.** `transaction`, `applyBatch`, the signal of a `custom` object and the queued
  transactions run while a step is held as they always do: state, observers, and numbers, which go on from the
  number of the held step. Their batches, built or received, wait behind the batch of the held step. **Any root
  transaction of the container that ran since the commit of the held step closes its undo for good** (HS12),
  whether it committed, was refused or changed nothing; an `applyBatch` refused with `BATCH_GAP` opened nothing and
  is not one. The step stays held until it is released. **(arbiter's choice:** the journal names slots, cells and
  links as the step left them; only "nothing ran since" keeps that true at no cost on the path of a step.**)**

**Release.**

- **HS9. `release()` lets the step leave**, in this order:
  - **(a) the step is no longer held, before any listener is called.** The handle is spent (HS11),
    `container.held` is `undefined`, `getHydration()` answers, and the journal is dropped: the values, the removed
    instances and the readers it kept are garbage if nothing else holds them. Whatever is thrown after that, the
    release stands.
  - **(b) what is given has no gap.** The batches that waited are given in order, the batch of the held step first
    when it was built. When a number was taken while the step was held with no batch waiting for it (HS6: nobody
    was subscribed at that commit, `alwaysEmit` off), every batch that waited before that number is dropped and
    never given: the listeners receive the batches from the first one after the last such number. A listener
    subscribed since the commit of the held step, and every listener of an `alwaysEmit` container, lose nothing:
    every batch was built. **(arbiter's choice, after the review of C67a:** HS16 wins over "every batch that
    waited". A listener that came back after a number nobody listened to would be given a batch, then a later one
    with a number missing between them, and a replica fed by it would meet `BATCH_GAP`. Building every batch while
    a step is held, in case a listener comes, would cost each held step the emission that a container with no
    listener never pays. HS7 stays: a listener added while held receives what waits, when it is consecutive up to
    the last number.**)**
  - **(c) to whom.** Each batch is given as the wake phase of its commit would have given it: the object that was
    built (with `alwaysEmit`, the last one is `lastBatch`), to the listeners subscribed when its turn comes, each
    called once; a listener added or removed by a listener during the release counts from the next batch. No
    observer wakes: they woke at the commits. A `transaction` or a `hold` that a listener calls is queued and runs
    once the last batch was given (T26); `hold` may be called again from then on.
  - **(d) what a listener reads.** The container as it is at the release, whichever batch the listener is being
    given: the state, `getSnapshot()`, `batchId`, `lastBatch` and `getHydration()` are those of after the last
    batch that waited, and `container.held` is `undefined`. A hydration read there carries the number of the last
    batch: whoever starts a replica from it skips the batches up to that number, which are in it. **(arbiter's
    choice:** one rule for every read, and nothing in such a hydration can be taken back, which was the reason of
    HS6. Throwing `STEP_HELD` until the last batch is being given was set aside: a listener that saves a hydration
    at each batch would fail at every release that carries more than one. Question 5 of choice 67.**)**
  - **(e) errors: a release is never cut.** What a listener throws follows "Autorun errors", section 5: to
    `onError`, else rethrown to the caller of `release` once every listener was called for every batch (one error
    as it is, several as an `AggregateError`). An `onError` that itself throws does not stop the release: what it
    threw is kept, every remaining listener is called for every remaining batch, the queue runs as after any wake
    phase, and it is then rethrown to the caller of `release`, in the same form. **(arbiter's choice:** the wake
    phase of a commit that such an `onError` cuts loses the end of one phase; a release that was cut would lose the
    batches of several steps for good, since the step is no longer held, and the next step would give its listeners
    a gap.**)**
- **HS10. The oracle of a release.** A container on which steps were held and released is, after each release, the
  container on which the same transactions were committed by `transaction`: same state, same ids, same `batchId`
  and `lastBatch`, and a listener subscribed throughout received the same batches (ids, patches, inverse) in the
  same order; the observers ran the same number of times with the same values. Only the moment at which the
  listeners were called differs, and with it what a listener reads on the container while it is called (HS9 d): on
  the twin, the state and the number of the batch it is given, before the observers of that commit woke. A listener
  that was not subscribed throughout is not in the oracle: HS7 and HS9 b say what it receives.
- **HS11. A handle is spent once its step is released or undone**: `release()` does nothing, `undo()` returns
  `false`, `undoable` is `false`; `id` keeps its value. A spent handle answers so wherever it is called (inside a
  transaction, in a wake phase, from a computed, from a listener of its own release): it is judged before HS15.

**Undo.**

- **HS12. All or nothing.** `undoable` is `true` while the step is held and no root transaction of the container ran
  since its commit (HS8). `undo()` on a handle that is not undoable returns `false` and changes nothing: no state is
  ever given back in part.
- **HS13. `undo()` gives the container the state of before the held step**, in one act, and returns `true`:
  - **(a) the tree.** Values, parents, positions and the order of collections, map and set keys, the reference
    index: every instance that was in the tree before the step is in it again, the same object with the same id, at
    its place. `opaque` and `frozen` fields hold the very value they held (the same reference), a date field its
    previous `CrafterDate` object.
  - **(b) a death that is undone is no death** (as for a refused step, section 4). An instance that the step removed
    for good is alive again: the same object, with its subtree, its `custom` objects subscribed again, counted again
    among the referrers of what it references.
  - **(c) what the step created is dead**, as at any death, and its ids are free: a later instance may take them
    (T20), with no `DUPLICATE_ID`.
  - **(d) `custom`.** Each field is given back the object and the state it held, by the rules of T21: the previous
    object is subscribed again, the one that replaced it is released, and `hydrate(previous state)` (a copy) is
    called once the tree is entirely back; the signals it emits about the object being hydrated are ignored. A
    `hydrate` that throws goes to `onError`; the undo stands. **(arbiter's choice:** there is no transaction left to
    doom, and the rest of the tree is exact.**)** An undo is never cut, as a release (HS9 e): if `onError` rethrows,
    the error is kept, the whole state is still given back, the container is at rest again (no transaction open)
    and the observers still wake (f); then the error is rethrown to the caller of `undo` (several errors: an
    `AggregateError`). **(session's ruling after the C67b review, 2026-12-21:** the same rule as a release, so a
    throwing `onError` can never leave the container half undone or inside an open transaction.**)**
    `stepChanges()` called from these calls reads the held transaction (S2b, "The public reading of a step").
  - **(e) the number.** `batchId` is `id - 1` and `lastBatch` is what it was before the held step. The batch of the
    held step is dropped: no listener ever receives it. The next step takes the number `id` and, by default, the
    step key `id`.
  - **(f) the observers wake once, after the whole state is back**, in one wake phase, in the order of their
    creation, and with no listener called. **A reader wakes when something it read differs between the held state
    and the state given back**: the net change of the undo is the net change of the step, read the other way; a
    slot the step wrote and wrote back wakes nobody. An atom that the held step reported changed is reported changed
    by the undo: its observers wake in that phase (a layer puts its own values back before it calls `undo`). A
    reader of an instance born in the step is released, as at any death.
  - **(g) the readers of an instance that comes back** (b), and the readers that the commit of the held step handed
    over to an instance born in the step (choice 62): **those that have not run since that commit are woken by the
    undo, once, in that phase, whatever they read.** They run on the instance that came back and are subscribed to
    it from then on: a later write of what they read wakes them. A reader that ran since has the sources of its
    last run, and (f) applies to it. **(arbiter's choice:** one run at an undo, which is the path of a failure,
    against a journal of the sources of every such reader and a second walk of the places; no wake-up is ever
    lost.**)**
  - **(h) computed values.** No cache is given back (the held state was read): a computed that read something the
    undo changes, or an instance that comes back, is out of date, is recomputed at its next read, and its readers
    wake only when its value differs; from then on it follows the instance that came back.
  - **(i)** when the observers wake, `container.held` is `undefined` and `batchId` is `id - 1`.
- **HS14. The oracle of an undo.** After `undo()` the container is, for everything Crafter observes, the container
  that never ran the held transaction: `getSnapshot()` and `getHydration()` deeply equal, the instances that were
  there the same objects, `batchId`, `lastBatch`, and every later transaction gives the same batches (ids, patches,
  inverse) and mints the same ids as on that twin. What happened meanwhile is not undone: the runs of the observers
  and what they did, what the function of the transaction did outside the container, an autorun created in the held
  transaction (it ran: it is not disposed), an `opaque` object changed in place.
- **HS15. `release()` and `undo()` are called at rest.** Called while a transaction of the container is open, while
  its observers wake or from the function of a computed, they throw `HOLD_NOT_AT_REST` and do nothing. What an
  observer woken by `undo` throws follows "Autorun errors" (section 5), with the caller of `undo` in the place of the
  caller of the step.
- **HS16. A number that left the container never comes back.** `undo` is the only act that lowers `batchId`, and it
  lowers it by the one number that no batch and no hydration carried out (HS6). For a listener, a replica or a
  hydration, the numbers only move forward and are consecutive (D5): after an undo the next batch a listener
  receives has the number of the step that was undone, and `applyBatch` on a replica meets no `BATCH_GAP`. A
  listener that subscribes, or comes back, while a step is held starts at the first batch the release gives it and
  has no gap from there (HS9 b); a hydration read by a listener at a release may be ahead of the batch that
  listener is being given, never behind, and its number says which batches it already holds (HS9 d).
- **HS17. Memory.** While a step is held the container keeps, beside the batch: what the root notebook of that step
  held at its commit (the value before of each field written, the state before of each collection cell and header
  touched, the link before of each node moved, attached or removed: proportional to what the step touched, never to
  the number of its writes, of its nested transactions or to the size of the model), the instances the step removed
  with their subtrees, and the readers they had. Nothing of it outlives the release or the undo. A container that
  holds every one of its steps keeps one journal at most (HS3). **Lot C67a leaves one thing of it** (accepted by the
  arbiter after its review, closed by C67b): the link before of a moved node that is still alive stays on that node
  after the release, as it does after a commit by `transaction` (until the node is linked again); a parent that the
  step removed, and out of which a node was moved in the same step, is so retained as on the twin, no more. C67b,
  which copies the list of the moved nodes for the undo, lets these links go at the release. The link that a dead
  node keeps to name its place in its message (choice 62: the place of a node replaced with nobody to observe the
  pair) is no journal: it stays, as after any step, and C67b does not touch it.
- **Not in this lot**: several steps held at once (the optimistic layer: local steps kept until a server confirms
  them; `release` and `undo` are members of a handle, not of the container, so that it can come without a change of
  form); `hold` on an `observable()` container (none of
  these members exists on `ObservableContainer`); a received batch that is held; `hasNetChange()` read from a
  `hydrate` that an undo calls; a time limit for a hold; the undo of a step that was released (a jump back is a new
  step: decision D4).

## 4. Steps

> **Note on the word "transaction"** (Daniel, 2026-12-19; the API below still uses `step(fn)`, its renaming is pending).
> In databases, a transaction is an atomic unit of work: everything is committed or everything is rolled back; that is
> the established meaning. MobX uses the word in a weak sense, without rollback (it only batches notifications), and
> points to its `action` instead (which Crafter calls `update`, below). Nesting follows the model of SQL savepoints: a nested transaction that fails rolls back
> to its savepoint (its mark in the undo log) and the enclosing work goes on. Crafter therefore keeps `transaction` for
> the atomic unit; a nested transaction reports its refusal by its return value, not by an exception. MobX's
> `transaction` is not exposed. MobX names are taken where their meaning is right, not blindly.
>
> **Who refuses** (Daniel, 2026-12-19; framing to validate before any code of `transaction` or `refuse`). In SAM an
> action does not read the state and refuses nothing: it computes a proposal from its input and presents it to the
> model. The model's acceptors read the state, accept or refuse, then write. So `refuse()` and nested transactions
> serve the acceptors and the mutations of the model, never SAM actions: an acceptor is an atomic nested block, and
> partial acceptance (D3) is the sum of the acceptors' verdicts. In Ravioli an action has no write access to the state
> and receives neither verdict nor reason (the reason is published in the representation). In Crafter's simple
> MobX-like mode (`observable()`, outside SAM), the function that reads the state, decides, writes and may refuse is
> named **`update`** (Daniel, 2026-12-20): it plays the role of MobX's `action`, writes directly to the state, and
> may return `refuse(reason)`, which undoes its writes (only its own when it is nested). The word `action` was shared
> with Ravioli's pure action and a known source of confusion; no term is now shared between Crafter and Ravioli.
>
> **Naming decided** (Daniel, 2026-12-20). There is one function name, `transaction`. The root transaction (what this
> section calls a step) and a nested transaction differ only by a comment at the call site, not by their name. `step`
> stays the name of the clock unit: the step number, which never goes back (D5). The nesting rule is validated
> (2026-12-20): a refusal at any depth inside a nested transaction undoes that whole transaction, the enclosing work
> goes on. Its contract and tests come first; the API below keeps `step(fn)` until its code, which comes after the
> open shape of `observable()`. **The contract is the heading "Transactions and nesting" at the end of this section
> (choice 58)**: where it differs from the text in between, it is the rule of the `transaction` lot. Ravioli's side of
> these decisions (acceptors `{ condition, mutator }`, `refuse(reason)`, actions returning a proposal, the proposal
> tree) is in `RAVIOLI-NEXT.md`.

`container.step(fn, options?)` runs `fn(root)` as a root step and returns what `fn` returns.

- **Step key**: `options.key` (a string or a finite number) is the key of the root step, used in the ids of the
  instances it creates (section 6 "Ids"). Without it the key is the number of the next batch, `batchId + 1`. Any other
  type (boolean, object, `NaN`, infinity, `undefined` given explicitly is "absent") throws `INVALID_VALUE` before `fn`
  runs, and nothing changes. The key of a nested step is ignored: nested steps share the root step's key and rank.

- Writes outside a step throw `WRITE_OUTSIDE_STEP`. Reads are always allowed.
- **Accepted**: `fn` returned and the commit checks pass. The net change (before the step against after the step)
  is sealed as one batch (none if the net change is empty), then observers wake.
- **Refused**: `fn` threw, or a commit check failed. Everything is rolled back (values, ids, instances, parents,
  `custom` states and objects, reference indexes), nothing is emitted, no observer runs, no number is consumed, and
  `step` rethrows the error of `fn` or throws the commit error (a `CrafterError`).
- **Nested steps**: calling `container.step` inside a step runs inline in the root step (one carnet, one batch).
  If the inner `fn` throws, the error propagates from the inner call, and **the root step is doomed even if the
  outer function catches it**: the root step is rolled back and throws `STEP_DOOMED`. If the outer function itself
  throws, `step` rethrows that error (doomed or not), not `STEP_DOOMED`.
- **A refusal has exactly one cause, judged on the net result**: the function threw (its error), a nested step or a
  mutator failed (`STEP_DOOMED` / the mutator's code), or a commit check failed (below). Nothing else may refuse a
  step: a core that refuses a step whose net result is valid is wrong, as is one that accepts a step that breaks a
  commit check. If a step breaks several commit checks, any of their codes is acceptable.
- **A required model field vacated by a move reads as `null` inside the step** (the commit then refuses with
  `REQUIRED_SLOT_VACATED` unless the field was filled again).
- A `CrafterError` raised by a mutator (invalid value, cycle, ...) dooms the root step in the same way. `create` is
  one of them: a `SCHEMA_ERROR` it raises inside a step (a type that is not a shape, a shape that fails its seal, a
  missing required key) dooms the step too (section 2, "Shape API"; choice 54).
- **Commit checks** (judged on the net result of the step; a removal followed by a re-insertion is a move, not a
  deletion):
  - a required slot (non-nullable model field) left empty by a move: `REQUIRED_SLOT_VACATED`;
  - a published reference whose target is not published after the step (removed, or never attached):
    `DANGLING_REFERENCE`, unless the field is `nullify` (then it becomes `null`, an ordinary write of the step);
  - **the order of the `nullify` writes** (normative; choice 61; **validated by Daniel, 2026-12-20**): the commit sets
    the `nullify` referrers of one
    removed target to `null` in the order of the ids of the referrers, then of the names of their fields. Both are
    compared as strings by UTF-16 code units (the `<` of JavaScript: no locale, no number, so `p:k:10` comes before
    `p:k:9`). It is never the order in which the references were written: the referrers of a target are a set, and
    their order is not part of the state. So the order of these writes, and of their patches when nothing else wrote
    these fields in the step, depends on the state alone: not on what was undone before (an abandoned transaction, a
    refused root transaction), nor on whether the container was built by its history or from a hydration;
  - **cost of a reference write** (normative; choice 61; **session decision, 2026-12-20; performance lot, behaviour
    unchanged**): writing a reference, or retargeting it, costs O(1) amortised whatever the number of referrers of the
    old target and of the new one, at the root of a step and at any depth of nesting, kept or refused. Nothing else
    changes: the `nullify` order above (referrers by `$id`, then field name), `DANGLING_REFERENCE`, and the rule that
    a reference is never redirected to a replacing node (choice 62) stay as written. The sort of the referrers is paid
    only at the commit that removes a target;
  - a created instance never attached is simply dead after the commit (no error).
- **Observers and steps**: `container.step` called while observers are waking is **queued** and runs after the
  current wake phase as a new root step (it returns `undefined`). A queued step that fails is rolled back and its
  error goes to `options.onError`.
- **Death**: an instance removed for good is dead after the commit, with its whole subtree. Before the commit it is
  alive and may come back (re-inserted in the same step = move). Observers of dead instances are released and never
  wake again. **A death that is rolled back is no death** (S3 of the Opus review of `0283ffa`): if the step is
  refused after the node was marked dead (for example a user `onError` that rethrows during the unsubscription of
  its `custom` objects), the node and its channels are live again and their readers wake as before the step.
- **Moves**: assigning, inserting or setting an instance that is attached elsewhere in the same container **moves**
  it: same instance, same id, descendants kept, observers kept. The old slot is vacated: a list or map slot is
  removed, a nullable model field becomes `null`, a required model field is checked at commit. Doing this to an
  instance of another container throws `CROSS_CONTAINER_MOVE`; moving a node into its own subtree throws `CYCLE`;
  `push`, `unshift`, `insert` and `splice` of an instance that the very same list already contains throw
  `ALREADY_IN_LIST` (use `move` or `swap`). **`set(i, x)` with `x` taken from the same list is a move** (plan, Q3:
  `list[0] = list[2]`): `x` takes the place of the occupant of `i`, the occupant is detached (dead at commit unless
  re-attached), and the old slot of `x` disappears, so the length drops by one. The final index of `x` is `i` if
  `x` was after `i`, and `i - 1` if it was before. `set(i, x)` with `x` already at `i` is not a change.
  An **entry** (plain data) given at the same places is not a move: it is reconciled with the node in place (section
  5, "Assigning an entry"; choice 55). **An occupant that an instance replaces and that dies at the commit hands over
  to that instance the readers that hold it and that the commit does not wake; the readers of the place wake, as
  before** (section 5, "Assigning an instance"; choice 62): what this bullet says of the instance, of its id and of
  the occupant is unchanged.
- Writing a reference: `inst.ref = target` writes the id (no move). The target must be alive.

### Transactions and nesting (normative for the `transaction` lot; choice 58)

Status: decisions of Daniel of 2026-12-19 and 2026-12-20 (the three notes at the head of this section), contract by the
design arbiter. A point marked **(arbiter's choice)** was decided by the arbiter, not by Daniel; the ones a user sees
are asked to Daniel in choice 58. Until the code of this lot lands, the rest of the document describes today's `step`;
this heading says what replaces it. Everything this heading does not mention is unchanged, with "root transaction"
read where the text says "root step" and "transaction" where it says "step" as a function.

```ts
interface Container<M> {
  transaction<R>(fn: (root: Instance<M>) => R, options?: TransactionOptions): R   // replaces step(fn, options)
}
interface ObservableContainer {
  transaction<R>(fn: () => R, options?: TransactionOptions): R                    // replaces step(fn, options)
}
type TransactionOptions = { key?: string | number }   // replaces StepOptions: the key of the step (section 6, "Ids")

refuse(): Refusal<undefined>
refuse<T>(reason: T): Refusal<T>
isRefusal(value: unknown): value is Refusal<unknown>
interface Refusal<T = unknown> { readonly reason: T }
```

**Words.** A **transaction** is the atomic unit of work: all its writes are kept, or all are undone. A **root
transaction** is one opened while no transaction of the container is open; a **nested transaction** is one opened
while another is open, at any depth. A nested transaction is **kept** or **abandoned**; abandoned means **refused**
(its function returned a refusal) or **failed** (its function threw, or it was doomed). Its **savepoint** is the
state of the container when it opened. A **step** is the clock unit and nothing else: a root transaction that commits
a net change is one step, with one number and one batch; the number never goes back (D5). (One act lowers `batchId`:
the undo of a held step, which gives back a number that never left the container; section 3, "A held step", HS16;
choice 67.)

**The call.**

- **T1. One name.** `container.step` no longer exists (no alias: D12); `container.transaction` is the only way to
  open a transaction. The same call is a root transaction or a nested one by where it is made, and by nothing in its
  arguments: the two differ by a comment at the call site.
- **T2. It returns what the function returns** (the very value, `Object.is`), root or nested, kept or refused.
  **(arbiter's choice:** no `{ ok, value }` wrapper; a kept transaction allocates nothing for its result and the
  values `step` returned are unchanged.**)**
- **T3. `refuse(reason)` makes a refusal**: a new object at each call, whose `reason` is the value given, as it is
  (`undefined` when none); Crafter never reads the reason. `isRefusal(v)` is `true` for an object made by `refuse`
  and `false` for anything else (`{ reason: 'x' }`, `null`, `true`). It is the only thing `refuse` does: it opens
  nothing, undoes nothing, throws nothing, and may be called outside any transaction. **(arbiter's choice)**
  The mark of a refusal is the well-known symbol `Symbol.for('crafter.refusal')`, carried by the prototype of the
  object (its one own property is `reason`): two copies of the package loaded in one program (an ESM and a CommonJS
  build, a bundle that holds its own) agree on what a refusal is, so a refusal made by one refuses a transaction of
  the other instead of being kept as a value. `isRefusal` never throws and tracks nothing: a value that cannot be
  read (a revoked proxy, a proxy whose trap throws) is not a refusal. **(arbiter's choice; choice 61)**
- **T4. A transaction is refused when its function returns a refusal**, and only then. A refusal that is made and
  not returned, or returned inside an array, an object or a promise, refuses nothing: the transaction is kept.
- **T5. A refused transaction returns that refusal and throws nothing**, root or nested.
- **T6. A refusal goes up by being returned.** `return c.transaction(inner)` refuses the outer transaction when the
  inner one was refused; a function that reads the refusal and returns something else goes on.

**A nested transaction.**

- **T7. Kept**: its function returned a value that is not a refusal (and it is not doomed, T14). Nothing happens at
  its close: no commit check, no batch, no number, no wake-up. Its writes belong to the enclosing transaction from
  then on.
- **T8. Abandoned**: everything it did is undone before `transaction` returns or throws, and the container is as it
  was at the savepoint: values, instances and their identity, parents, positions and the order of collections, map
  and set keys, the reference index, `custom` objects and states (T21), pending types and added keys (T23), the rank
  of ids (T19), the caches and sources of computed values (T17).
- **T9. The enclosing work goes on.** After an abandoned transaction the enclosing function reads the state of the
  savepoint, its later writes are kept, and the root transaction commits as if the abandoned one had not been called.
- **T10. The oracle.** A root transaction that holds an abandoned transaction gives the same state, the same batch
  (same patches in the same order), the same inverse, the same `lastBatch`, the same ids for what it creates
  afterwards and the same wake-ups as the same root transaction without that nested one. Only the number of runs of
  the function of a computed may differ (once more, never once less: T17).
- **T11. A kept transaction is undone with the one that encloses it** when that one is abandoned later: keeping
  merges into the enclosing level, it protects nothing.
- **T12. Depth.** Each level has its own savepoint: abandoning a level undoes that level and the levels kept inside
  it, and nothing of the levels that enclose it.

**Errors.**

- **T13. A function that throws.** The transaction is undone, then the error is rethrown as it is (the same object)
  to the enclosing function. If that function catches it, the enclosing transaction goes on (T9). If nobody catches
  it, each level it leaves is undone in turn and the root transaction rethrows it with everything rolled back, as
  today. An exception is the dear path (5.5 to 7 µs against 0.1 µs for a refusal, `ATOMIC-ZONES-ARBITRATION.md`): a
  refusal that is part of the normal flow is a returned `refuse`.
- **T14. A failed write dooms the transaction it was made in.** Every error that dooms the root step today (a
  `CrafterError` raised by a write or by `create`: `INVALID_VALUE`, `CYCLE`, `SCHEMA_ERROR`, `DUPLICATE_ID`, ...)
  dooms the **innermost open transaction** instead, because the write may be half done. A doomed transaction cannot
  be kept: **(arbiter's choice)**
  - its function lets the error out: T13 (undone, that error rethrown);
  - its function catches the error and returns a value that is not a refusal: the transaction is undone and
    `transaction` throws `TRANSACTION_DOOMED` in place of returning;
  - its function catches the error and returns a refusal: it is refused as any other (T5), nothing is thrown;
  - its function catches the error and throws another one: T13 with that error.
- **T15. `TRANSACTION_DOOMED` thrown by a nested transaction does not doom the enclosing one**: the faulty level is
  already undone. The enclosing function may catch it and go on; uncaught, it is an error of that function (T13) and
  the root transaction ends refused with `TRANSACTION_DOOMED`.
- **T16. The code `STEP_DOOMED` is replaced by `TRANSACTION_DOOMED`** (what is doomed may be a nested transaction,
  which is not a step). `WRITE_OUTSIDE_STEP` keeps its name: a write outside any transaction belongs to no step.
  **(arbiter's choice)**

**Computed values and observers.**

- **T17. An abandoned transaction gives back to every computed value recomputed since it opened the cache, the
  clock, the sources and the registrations it had at the savepoint** (rule B1 of the arbitration; the rule of a
  refused step, at the scale of the level). It follows that, after an abandon: `get()` returns the value of the
  restored state, inside the root transaction and after its commit; the sources of before still wake the readers of
  the computed; `get()` may run `fn` once more than without the nested transaction, never once less. A computed
  created inside an abandoned transaction over a node born there throws `DEAD_INSTANCE` at its next `get()`.
- **T18. Nothing wakes at the close of a nested transaction**, kept or abandoned, and no subscriber is called.
  Observers wake once, after the commit of the root transaction, on its net change (section 5, "Autorun", and
  decision W2): a slot written only inside abandoned transactions has no net change, wakes nobody and emits nothing.
  An autorun or a reaction created inside an abandoned transaction is disposed: it never runs, whatever commits later,
  and its disposer is harmless. Created inside a kept one, it first runs after the commit of the root transaction.

**Instances and ids.**

- **T19. The ranks of an abandoned transaction are given back**: the next id the root transaction mints takes the
  rank the abandoned transaction started at, so the ids of a root transaction do not depend on what was abandoned
  inside it. The key of a nested transaction is ignored, and a kept one shares the counter of the root (unchanged).
- **T20. Born and removed.** An instance created inside an abandoned transaction is dead as soon as the transaction
  is abandoned, inside the root transaction: `isAlive` is `false`, any access is `DEAD_INSTANCE`, and no collection
  holds it. A later instance may take its id (T19): this raises no `DUPLICATE_ID`, and `idOf` of the dead one throws.
  An instance removed or moved inside an abandoned transaction is alive at its place of the savepoint, the same
  object with the same id. Nothing dies inside a transaction for another reason: death is decided at the root commit.
- **T21. `custom`.** An abandon gives each field back the object and the state it held at the savepoint: an object
  that received a signal there is given its previous state by `hydrate`, an object replaced there is subscribed
  again and the one that replaced it is released (it may be attached again). These calls are user code: they run
  last, once the transaction is entirely undone and closed, so what they write is a write of the enclosing
  transaction, and the signals they emit about the object being hydrated are ignored as in a rollback. A `hydrate`
  that throws there goes to `onError` and dooms the root transaction, which ends undone by T14 (the state of the
  object is unknown, the rest of the transaction must not build on it). A date field gets its previous `CrafterDate`
  object back, with no `hydrate`. What Crafter does not observe (an `opaque` object changed in place, an effect
  outside the container) is not undone.

**Commit checks, batch, step.**

- **T22. Commit checks are made once, at the end of the root transaction, on its net result** (Daniel, functional
  question 3). A nested transaction is never refused by `REQUIRED_SLOT_VACATED` or `DANGLING_REFERENCE`: it may leave
  a required field empty or a reference without target, and the root transaction is accepted if the net result is
  valid at its end. When it is not, the root call throws the code, never the nested call. A vacancy made inside an
  abandoned transaction is undone with it.
- **T23. Open shape** (`observable()`, section 5). A pending type fixed, a kind of `Map` keys fixed, a key added,
  removed or given another kind inside an abandoned transaction is as it was at the savepoint: a field typed there is
  pending again and takes a value of another kind afterwards, in the same root transaction.
- **T24. One step.** The root transaction that commits a net change is the step: one batch, one number, whatever the
  number of nested transactions and of abandons. A root transaction that is refused (T5), that fails (T13, T14) or
  whose net change is empty has no batch and consumes no number.
- **T25. A root transaction is undone for exactly one cause**: its function threw (that error is rethrown), its
  function returned a refusal (the refusal is returned, nothing is thrown), it is doomed (`TRANSACTION_DOOMED`), or
  a commit check failed (its code). A refused root transaction leaves no trace, as a refused step: state, identities,
  ids, batch number, observers, computed caches. The order in which a later step sets `nullify` references to `null`
  is no trace either, after a refused root transaction as after an abandoned one (T10): it is fixed by the ids
  (commit checks, above; choice 61).

**Other callers.**

- **T26. While observers are waking**, `transaction` is queued as today: it runs after the wake phase as a root
  transaction and returns `undefined` to its caller. A queued transaction that throws goes to `onError`; one that
  returns a refusal is undone and says nothing (a refusal is not an error). **(arbiter's choice)**
- **T27. From the function of a computed** (decided by Daniel, 2026-12-20, at least in the first version).
  `transaction` or `update` called while the function of a computed is running throws `TRANSACTION_IN_COMPUTED`,
  whether or not a transaction is already open (the computed read inside one, or read outside any): nothing is
  opened, nothing is written, and an enclosing transaction is not doomed. It follows, with T28, that
  `observable(value)` creating an object from the function of a computed read outside any transaction throws the
  same code and creates nothing (it would be a root transaction of its own); `observable(obj)` of an object that is
  already observable opens nothing and returns it, there as everywhere. A creation made from a computed while a
  transaction is open is a write made from a computed: not specified (section 5). **(the arbiter's reading of T27
  and T28; choice 61; validated by Daniel, 2026-12-20)**
- **T28. `update(fn)` of `observable()` is `transaction` and nothing more** (Daniel, 2026-12-20: named `update`, not
  `action`, so that no term is shared with Ravioli's pure action; section 5, "Observable objects without schema"):
  the function it returns runs `fn` in `transaction` of its container and returns what `transaction` returns. A root
  update is a root transaction; an update called inside an update, or inside `transaction` of the same container, is
  a nested transaction. So: an inner update that throws is undone alone, and the outer update that catches the error
  goes on and commits its own writes; **an update may return `refuse(reason)`: it is then undone and returns the
  refusal, with no batch and nothing thrown at the root; nested, only its own writes are undone and the outer update
  goes on**; a refused write dooms the update it was made in (T14). `observable(value)` called inside an update
  belongs to that transaction: abandoned, it created nothing (the object is dead, the root list is as before, its
  rank is free). Outside any transaction it is a root transaction of its own, as today. This `update` writes the
  state directly: it is not a SAM action (note "Who refuses"); it plays the role of MobX's `action`.
- **T29. Not in this lot.** A module-level `transaction(fn)` bound to the shared container
  (`sharedContainer().transaction(fn)` and `update(fn)()` say it; Ravioli builds the groups of a proposal with `all(...)`
  and joins parts with `compose(...)`, decided by Daniel 2026-12-20: `RAVIOLI-NEXT.md`); MobX's `transaction`, which batches without rollback; `applyBatch` called
  inside a transaction and a transaction of one container opened inside a transaction of another (not specified);
  a commit check at the close of a nested transaction; a limit of depth. **(arbiter's choice)**

**Cost** (acceptance of the core lot, not of the tests; `ATOMIC-ZONES-ARBITRATION.md` sections 3.5 and 6.3). With no
nested transaction: no case of the main bench loses more than 5 % with non-overlapping passes, and the write-dense
cases stay within 2 % or within the gap of two identical builds; a root transaction costs at most 25 ns more than a
step of before the lot. Inside a nested transaction: a first write of a slot
at most +60 ns with 8 model types and +35 ns with one; an update of 5 writes at most +300 ns; an empty nested
transaction at most +90 ns; a refusal by return value at most 0.2 µs over the same transaction kept, plus 15 ns per
cell, header or link the level touched, 60 ns per cell it created or removed and 60 ns per field slot it wrote
(question 1.5, accepted by Daniel on 2026-12-21: choice 61, point 7). The nested cases are in the bench
(`bench/nested.js`). Bytes allocated per step with no nested
transaction: those of before the lot, plus, for each cell, each collection and each computed value the step creates,
the level number it carries (8 bytes at rest on 64-bit Node; arbitration, 5.2) and what one more class field
allocates at creation under the build of the package (measured: 56 bytes of garbage, one property descriptor), and
nothing else; a step that creates none allocates the same bytes as before. The list of the nested cases and their
criteria, as amended after the two measures: choice 61, points 4, 5 and 6; what "before the lot" means once other
lots are interleaved with this one, as proposed to Daniel after the acceptance measure: point 7.

## 5. Instances

**Model instance**: one accessor per prop. Read returns the Value; write (inside a step) takes the Value or, for a
node field (model, list, map, set), an entry.
Writing a wrong runtime type throws `INVALID_VALUE`. Writing `undefined` throws `INVALID_VALUE`. Writing `null` to a
non-nullable field throws `INVALID_VALUE`. Writing the value a leaf already holds (`Object.is`) is not a change.
Assigning an **instance** to a model field: the old node is detached (dies at commit unless re-attached) and the
instance takes its place (a move when it sat elsewhere, section 4); every reader that read the field wakes, whatever
it read through it; a reader that holds the old node wakes only if a value it read differs; and the batch carries one
`replace` ("Assigning an instance", below; choice 62).
Assigning an **entry** (plain data) to a node
field keeps the node in place and writes only what differs: "Assigning an entry" at the end of this section (choice
55).

**Values the model refuses (decision of Daniel, 2026-12-19, D8; choice 56).** `undefined` and `NaN` are never values
of the model: neither exists in JSON, and `NaN` breaks comparison. Writing `undefined` (a field, a list item, a map
value, a set member, a map key) is `INVALID_VALUE`; in an Input or an entry, a key given as `undefined` is an absent
key. A number is finite wherever a number goes (a `num` field, an item of a list, a map or a set, a number inside a
`frozen` value, a key of a number map): `NaN`, `Infinity` and `-Infinity` are `INVALID_VALUE`. **The empty value is
`null`**, and only where the type says so (`nullable`, a `nullify` reference, an `opaque`). This is the rule the core
already had: the decision confirms it and changes nothing. **`-0` is stored as `0`** (decision of Daniel, 2026-12-20, D8, final; choice 60): wherever a number goes (a `num`
field, an item of a list, a value of a map, a member of a set, a number inside a `frozen` value, an `Input`, an entry,
the value of a patch received by `applyBatch`), `-0` is accepted and read back as `0` (`Object.is(x, 0)`). There is no
difference between `0` and `-0` in the model, the patches, the snapshot, the hydration or any comparison: writing `-0`
where `0` is held (or the reverse) is not a change (no batch, no wake-up), and a patch never carries `-0` (JSON
writes it `0`, so a producer and its replica hold the same value). Number map keys already read so (`-0` is the key
`0`).

**List<T>**:

```ts
interface List<T> extends Iterable<T> {
  readonly length: number
  at(index: number): T | undefined            // 0 <= index < length, else undefined
  getById(id: string): T | undefined          // the element of this list that has this id, else undefined
                                              // ("Direct access by id", below; choice 63; new in 2.0)
  indexOf(item: T): number
  toArray(): T[]
  push(...items: T[]): number
  pop(): T | undefined
  shift(): T | undefined
  unshift(...items: T[]): number
  insert(index: number, ...items: T[]): void  // 0 <= index <= length
  splice(start: number, deleteCount?: number, ...items: T[]): T[]
  set(index: number, item: T): void           // 0 <= index < length
  replaceAt(index: number, item: T): T        // 0 <= index < length; the old occupant leaves, `item` takes the
                                              // position; returns the old occupant ("Replacing one element", below;
                                              // choice 64; new in 2.0)
  move(from: number, to: number): void        // `to` is the final index of the moved element
  swap(i: number, j: number): void
  reverse(): void                             // lists only (not on Map or Set)
  sort(compare: (a: T, b: T) => number): void // lists only; the comparator is mandatory; stable
  clear(): void
}
```

**`reverse()` and `sort(compare)`** are moves, like `move` and `swap`:
- Same instances, same element ids; no instance dies and none is created. In a list of primitives the id of a cell
  follows its value (the cell moves, it is not rewritten): no `replace`, no `remove`/`add`.
- `sort` is stable (equal elements keep their relative order). The comparator is mandatory (no default ordering).
  It follows the `Array.prototype.sort` contract: `compare(a, b) < 0` puts `a` first. Both methods return `void` and
  sort in place.
- An error thrown by the comparator propagates to the caller **and leaves the list as it was** (order, identities,
  nothing half sorted). It does not doom the step: the step may go on and commit, or catch the error itself.
  A comparator that writes to the model is not supported (behaviour not guaranteed).
- Patches (section 6, "Reordering inside a collection"; choice 52, which revises choice 36): the form is chosen from
  the net change of order at commit, never from the method called. When few elements must move (at most 2, or at
  most one resident in 16): `move` operations through `/$limbo/<n>`, with as few moves as the net change of order
  needs. Otherwise: one `reorder` operation that carries the new order of the list. So `reverse()` of 2 or 3 elements
  gives 1 or 2 moves, and `reverse()` of 4 elements or more gives one `reorder`. A list of length 0 or 1, a `sort`
  that leaves the order as it is, and two `reverse()` in one step (net order unchanged) emit nothing (no batch, no
  batch number) and wake nobody.
  The test is on the **net order of the element ids** at commit, as for `move` and `swap`.
- Wake-ups: the order channel of the list (iteration, `toArray`, spread) wakes if the net order changed; `length`
  never wakes (the length does not change); `at(i)` wakes only if the occupant of position `i` is not the same
  instance (or, in a list of primitives, not the same value) as before the step.
- Rollback restores the previous order and the same identities.

Removed elements returned by `pop`, `shift`, `splice` are detached, alive until commit. `set` on a list of primitives
replaces the leaf **in place** (same element id; patch `replace`); on a list of models it detaches the old one and
attaches the new one. Out of range indexes throw `INVALID_VALUE`.

**Direct access by id: `list.getById(id)`** (normative for the `getById` lot; decision of Daniel, 2026-12-20; choice
63; new in 2.0). `getById(id)` returns the element **of this list** whose id is `id` (`idOf(element) === id`), and
`undefined` otherwise. It is the read of one element by its name, as `map.get(key)` is in a map: it does not walk
the list.
- **What it finds.** An element of this very list, at the moment of the call. It returns `undefined`, and never
  throws, for: an id that no node has; the id of a node that sits elsewhere (in another list, in a field, in a map,
  or deeper under an element of this list: a descendant is not an element); the id of a dead node; the id of an
  instance that was created and is attached nowhere; an argument that is not a string (as `map.get` with a key of
  the wrong kind). On a list of primitives it always returns `undefined` (the ids of the cells are not names a
  caller holds). On a dead list it throws `DEAD_INSTANCE`, like any access.
- **Inside a transaction** it reads the state of the transaction, as every read does: an element added or moved in
  by the transaction is found, one that it removed or moved out is not (though it is alive until the commit). After
  a nested transaction that is abandoned, and after a refused one, it answers as before that transaction.
- **On a replica** it is the same: the ids of a replica are those of its source (section 6, "Ids"), so an id is a
  name valid on both sides.
- **Cost.** One lookup in the id index of the container and one test of the parent of the node found: `O(1)`,
  independent of the length of the list, no allocation.
- **What wakes its reader.** Inside a reader, `getById(id)` reads **the presence of this id in this list**, and
  nothing else of the list: the reader wakes when the answer is no longer the same (the element arrives: added,
  moved in, born from an entry that carries this `$id`; or leaves: removed, moved out, dead). It does not wake when
  another element arrives, leaves or moves, when the length or the order changes, nor when this element moves
  inside the list (the position is not read). What the reader then reads on the element is an ordinary read of that
  element. **With decision B** (section 5, "Assigning an instance", H6): the slot that `getById(id)` reads is named
  by the id, and an id never names two nodes in one commit (an entry that carries the `$id` of a node detached in
  the step brings that very node back; a batch that removes an id and adds it again is `BAD_PATCH`, section 3); so
  its occupant changes identity only by arriving or leaving, which wakes the reader. When the element is **replaced**
  (`replaceAt`, `set` with an instance), the old one is removed: the reader of `getById(oldId)` wakes and gets
  `undefined`; it is not sent to the node that took the position, which has another id.
- **Typing.** `getById(id: string): T | undefined` on `List<T>`. The same member exists, with the same contract, on
  the root list of an `observable()` container (`RootList`, "Observable objects without schema"). **A map and a set
  have none (arbiter's choice):** in a map the key is the direct access (`get(key)`, already `O(1)` and read by key),
  and the key, unlike the id, still names the slot after its value is replaced; a set holds no node.

**Passing an element to a child** (documentation; decision of Daniel, 2026-12-20). A parent that renders the elements
of a list gives each child **the id of the element** (`idOf(todo)`; in React also as the `key`), not the object,
and the child finds the element itself: `const todo = todos.getById(id)`, inside its own reader. The child then
reads the presence of its element and the fields it shows, and nothing of the rest of the list; it holds no node
between two runs, so it can never read a dead one (a child that keeps the object it was given holds a node:
"Assigning an instance", H9 and H12); and when its element is removed it wakes and gets `undefined`. In a map the
parent gives the key, and the child calls `get(key)`.

**Replacing one element: `list.replaceAt(index, item)`** (normative for the `replaceAt` lot; decision of Daniel,
2026-12-20; choice 64; new in 2.0). `replaceAt(i, x)` is `splice(i, 1, x)` said plainly, with a checked index and
one case of its own (the same instance, below): the occupant of position `i` leaves the list, `x` takes the
position, the length is unchanged, and the call returns the old occupant (detached, alive until the commit, as what
`splice` returns).
- **Index.** An integer with `0 <= index < length`; anything else (negative, `length` or more, not an integer, any
  index on an empty list) throws `INVALID_VALUE`, as `set` does; it is never clamped.
- **`item`** is what `splice` accepts as an inserted item: an instance, or an entry, which makes a **new** node
  (the place is new: section 5, "Assigning an entry", "Places"); in a list of primitives, a value, which gets a new
  cell. This is the difference with `set(i, x)`: `set` with an entry keeps the occupant and reconciles it (same
  instance, same id), and `set` with a primitive rewrites the cell in place; `replaceAt` always ends with another
  element at the position.
- **The same instance.** `replaceAt(i, list.at(i))` is not a change: no batch, nobody wakes, and the call returns
  that instance. An instance that the same list holds at another position throws `ALREADY_IN_LIST`, as `splice`
  does (use `move`, `swap`, or `set(i, x)`, which is a move).
- **A node that sits elsewhere in the tree** is moved (section 4, "Moves"): its old place is vacated (a required
  field left empty refuses the step at the commit, `REQUIRED_SLOT_VACATED`), its own readers stay with it. `CYCLE`
  and `CROSS_CONTAINER_MOVE` are what they are for `splice`.
- **Patches.** `remove <path of the old element>`, then `add <path of the new one>` with `after: <key of its left
  neighbour>` (`null` at the head); a node that was moved in gets its `move`s instead of the `add`; the old
  occupant put back elsewhere in the same step is a move, not a `remove`. Never a `replace` (decision of Daniel:
  in a list and in a map, replacing an element stays `remove` then `add`, so that whoever follows the composition
  of the collection sees it change; section 6, "Replacing a node").
- **Wake-ups** (section 5, "Assigning an instance"): the readers of the position (`at(i)`, an iteration, `toArray`,
  a `filter` or a `find` written over them) wake, **even when the new element has the same content** (decision B);
  the readers of another position and of `length` do not; the reader of `getById(id of the old element)` wakes;
  a reader that holds the old element wakes only if a value it read differs, and is handed over to the new one
  otherwise (H8, H9), also when the same transaction inserts or removes elements elsewhere in the list (the pair
  is judged on the net result and named by the neighbours, not by the index: "Assigning an instance", "Words"); in
  a list of primitives the readers wake by value, as for `splice`.
- **Transactions.** Inside a transaction nothing wakes before the root commit. In a nested transaction that is
  abandoned, or a refused one, the call never happened: the old occupant is at its position, the same object, with
  its id and its readers; an item created inside is dead; no patch, no wake-up (T8, T10, T19, T20).
- **Typing.** `replaceAt(index: number, item: T): T`; an entry needs the cast that every entry needs (section 5,
  "Assigning an entry", "Typing").

**Replacing the whole content of a list** (documentation; decision of Daniel, 2026-12-20). There is no
`list.replace(items)` as in MobX: **assigning an array to the field is that operation** (`board.todos = [...]`,
section 5, "Assigning an entry"; choice 55). The list stays the same instance, the array is reconciled with it
(the elements named by `$id` are kept or moved, the others are matched by place, and only what differs is written),
so equal content is an empty step. For a user of MobX: `list.replace(items)` is written `owner.list = items`; to
put another element at one position, `list.splice(i, 1, x)` is written `list.replaceAt(i, x)`; `list.clear()` is
unchanged. `replaceAt` replaces one element, the assignment of an array replaces the whole content.

**Map**: `Map<string, V>` semantics (`get`, `set`, `delete`, `has`, `clear`, `size`, `keys`, `values`, `entries`,
`forEach`, iteration in insertion order). `set` of an existing key replaces the occupant (primitive: in place;
model: detach old, attach new). Re-inserting a key after deleting it in the same step puts it at the end.

**Number keys (decision of Daniel, 2026-12-19, D8; choice 56).** The kind of the keys of a map is declared with the
map: texts by default, numbers with `map(V, { key: 'number' })`, which gives `Map<number, V>` semantics. A map holds
keys of its kind only:
- a number key is a finite number; `-0` is the key `0`; `NaN`, `Infinity` and `-Infinity` are refused;
- `set` with a key of the other kind (a text in a number map, a number in a text map), or with any other key (a
  boolean, an object, a symbol, a bigint, `null`, `undefined`), is `INVALID_VALUE`: the step is doomed, the state
  unchanged. A map that mixes texts and numbers does not exist;
- `get`, `has` and `delete` with such a key find nothing (`undefined`, `false`, `false`) and throw nothing: in a
  number map `get('1')` is `undefined` even when the key `1` exists;
- `keys()`, `entries()`, `forEach` and the iteration give numbers;
- the rest is the rule of every map: insertion order, patches, `reorder`, observers by key.

In a path, in `after` and in the `order` of a `reorder`, a number key is written `String(key)`; the receiver reads it
back with `Number`, because the schema says that the map has number keys (section 6, "Paths" and "Wire form"). An
Input, a user snapshot and an entry (choice 55) give a number map as a record whose keys are those texts; a key of
such a record that is not the canonical text of a finite number (`'a'`, `'01'`, `'1.0'`) is `INVALID_VALUE`. The
values of a set are unchanged (`String(value)`, read with the type of the set). For `observable()`, which has no
schema, the kind of the keys is fixed by the first key, as its pending types are: "Observable objects without
schema", "Map keys", at the end of this section (choice 57).

**Set**: `Set<P>` semantics, insertion order, values are their own keys; adding an object throws `INVALID_VALUE`.

**User snapshot** (`getSnapshot`): model = plain object of prop snapshots; list = array; map = record; set = array;
`frozen` = the value itself (shared, frozen); `opaque` = `{ $opaque: name }` (or `null`); `custom` =
`{ $custom: name, state }` (renamed from `etat`, Daniel 2026-12-17) built from the last known state without calling the object
(`state` is deep-frozen: "Ownership of the state" below, choice 53); `reference` = `{ $ref: id }`
(or `null`); nullable = value or `null`. No ids except those inside `$ref`. A snapshot is a deep, immutable-by-contract
JSON value; asking again with no change in between returns an equal value.

**A snapshot never holds a dead instance (Daniel, 2026-12-21; choice 69).** `getSnapshot(node)` throws
`DEAD_INSTANCE` when `node` is dead, and also **when its walk meets a dead instance under a live one** (a model, a
list, a map or a set, at any depth): nothing is returned, whole or in part. It is seen only during a commit, in the
code of the caller that the commit runs (the release of a `custom` object, an `onError` called there): the commit
kills the instances that left the tree one after the other, so `getSnapshot(parent)` may be called on a parent that
is not killed yet while a child put under it in the step already is. **The dead instance gains no reader**: the
liveness of each model and of each collection is checked when the walk enters it, before any read of it is tracked,
so no channel is ever made on a dead instance, on a collection of one, or on anything under it. What the walk
tracked on the live instances before the throw is what any observer whose function throws keeps, and it is released
when those instances die. The message is the one of any access to that dead instance (H12b when a replacement
killed it). `container.getSnapshot()` is the same walk from the root, where it meets none (what left the tree is not
under the root; a reference is `{ $ref: id }`, not a descent). Who wants the state from such a callback reads the
container, or asks `isAlive` first. *Set aside*: reading the dead child untracked, which returns as content of the
tree the data of a node that has left it.

**Frozen**: JSON only (plain objects, arrays, string, finite number, boolean, `null`; no `undefined`, no class
instance, no `Date`, no `NaN`/`Infinity`): else `INVALID_VALUE`. Deep-frozen in place at assignment (and the initial
value at build); a write inside throws (a `TypeError`). `compare: 'reference'` (default): assigning the same
reference is not a change. `'content'`: JSON-serialized content compared; equal content is not a change.

**Opaque**: stored as given (no copy, no check, no freeze). Only reassignment is tracked: `Object.is` comparison;
the same object is not a change; a different one is a change that emits `replace <path> {"$opaque": name}`
(the inverse patch carries the same marker). Writes inside the object are invisible and not rolled back. Rollback
gives back the previous reference. A replica never receives the value: with a factory it gets `create()`; without
one, `null` if the field is nullable, else it keeps its local value (no error). A factory-less, non-nullable field
that nobody assigned has no value to read (not specified, not tested: assign it first).

**Custom**: the object implements `hydrate(state)` and `subscribe(listener)` (decision of Daniel, night of
2026-12-17, third decision; there is no `onChange` property and no type for it):

```ts
interface CustomObject<S> {
  hydrate(state: S): void
  subscribe(listener: (state: S) => void): () => void   // returns the unsubscribe function; the signal carries the whole state
}
```

Both methods are required (a class lacking either is not a valid `custom` class: `SCHEMA_ERROR` at runtime, a compile
error in the types).

Crafter keeps the last known state per `custom` field (a leaf: copy-on-write, restored by a rollback), as its JSON
text ("Ownership of the state" below, choice 53). **Subscription
lifecycle**: Crafter calls `subscribe` once when an object is attached to a field (at construction, at assignment, at
the reception of a state that makes Crafter build the object: replica batch, hydration) and keeps the function that
`subscribe` returned. It calls that function exactly once when the object leaves the field: replaced by another object
(or `null`), the instance dying at commit, or the rollback of a step that had attached it. A rollback that restores the
previous object resubscribes to it (a new call to its `subscribe`, never a second subscription: at any time at most one
subscription of Crafter lives per `custom` field, the one of the object held by the field). Nothing leaks: after any
number of replacements the replaced objects have no listener of Crafter left.

The object calls its listener with the whole state after an internal change. That is a write of the current step;
**outside a step it opens an implicit root step** holding that one write. At commit, if the state differs (equality of
the JSON texts, choice 53) from the last known state: `replace <path> {"$custom": name, "state": state}` (inverse: the previous state).
**On a container created with `owned: true` no implicit root step is opened** (choice 74; coded in
86de1d1): outside a transaction a signal of another state than the known one is refused with `WRITE_OUTSIDE_STEP`,
nothing of the container changes and the object is given its known state back by `hydrate` (OW3, OW4); a change
that an object makes by itself reaches the container through its owner (OW12). Without the option, the rule above.
`hydrate` calls made by Crafter (reception, rollback) never cause a signal back: a listener call made while Crafter is
inside its own `hydrate` is ignored. Assigning a **new object** to the field is tracked like any replacement; the known
state becomes the state that object signals (the new object must signal its state in the same step; until then the
known state stays the previous one, and the divergence is the type's contract). Rollback restores the previous object
**and** calls `hydrate(previous known state)` on it (with a copy made for that call, as for every `hydrate`).

**Ownership of the state (choice 53).** The known state of a `custom` field is **the JSON text of the state**
(`JSON.stringify(state)`), taken by Crafter at the moment a state comes in. Crafter keeps the text and nothing else:
never an object it was given. A text cannot be changed by anyone, so no published state changes without a batch.

- **In: a text is taken at once; the object given is neither kept nor frozen.** This holds for the `state` of an
  input (`createContainer`, `create`), of a hydration, of a received patch (a `replace`, or inside the value of an
  `add`), and for the state the object passes to its listener (the text is taken during the listener call, not at
  commit; a state signalled during `subscribe` alike). Once the call has returned, whoever gave the object (the
  caller, the received batch, the `custom` object) may keep it and write in it: Crafter does not see it, and nothing
  published moves. A `custom` object that changes its state in place is seen when it signals, and then always: the
  comparison is made against the text, which nobody else holds.
- **`hydrate(state)` receives a copy made for that call**, parsed from the text: nobody else holds it and it is not
  frozen, so the object may keep it and write in it. This holds for every call of `hydrate` (construction, reception,
  rollback). It is never the object of the input, never the object of a received batch, never an object that Crafter
  publishes.
- **Out: the published state is deep-frozen.** The `state` read in a user snapshot, in `getHydration()`, and in a
  patch value (`replace`, or inside an `add`) of `patches` and of `inverse`, so in `lastBatch` too, is a deep-frozen
  JSON value parsed from the text. A write in it throws a `TypeError` in strict code and changes nothing in any case.
  **Validated by Daniel (2026-12-20):** to change the state, one goes through the `custom` object, which emits a new
  signal (`subscribe`); the published state is never a way to write.
  Crafter builds this value at most once per known state, at the first place that publishes it, and may give the same
  frozen object at several places and several times (the patch of a batch, the inverse of the next one, every
  snapshot until the state changes); **whether two places give the same object is not specified**. A published
  `state` may be given back as an input, as a hydration or in a batch: Crafter takes its text like any other.
  The types do not change (`state` is typed `StateOf<C>`, not `DeepReadonly`).
- **Equality is the equality of the texts.** Two states are the same state if and only if `JSON.stringify` gives the
  same string for both. This is what "deep JSON equality" means for `custom` everywhere in this document. So:
  **the order of the keys counts** (the same members in another order are another state: one `replace` that carries the
  new order, and a wake-up; a class builds its state with a stable key order); what JSON does not carry does not exist
  (a member that is `undefined`, a function or a symbol is absent; `NaN` and the infinities are `null`; `-0` is `0`; an
  object with `toJSON`, a `Date` for instance, is what `toJSON` returns); and the published state is always the round
  trip `JSON.parse(text)`, the state given at creation included.
- **A state with no JSON text** (`JSON.stringify` returns `undefined` or throws: `undefined`, a function, a cycle, a
  `BigInt`) is `INVALID_VALUE` in an input and in a signal (the listener call throws and the step is doomed, as for a
  mutator), and `BAD_PATCH` in a received batch or in a hydration.
- An object assigned to the field that does not signal leaves the known state as it is (the same text). A rollback
  gives back the previous known state (the same text, the same published value).

**One object, one field (provisional).** Attaching an object that is already attached to a field (the same one or
another, of this container or another) is refused with `CUSTOM_ALREADY_ATTACHED` (forbidden, confirmed by Daniel,
fifth set: the `{$custom, state}` wire form has no identity, a replica would create two objects; **the error message
tells to share the object through a `reference` to a `model` that holds the `custom` field**), at the attachment (the assignment
throws, the step is doomed and rolls back). Re-assigning the object a field already holds is not an attachment (no
error, no change). Reason: an ambiguous signal path. A third-party class that cannot get `subscribe`/`hydrate` (a
`Decimal`) goes through a wrapper class that exposes them.

- **The change signal is a write of the step and wakes the readers of the field.** What a reader of a `custom` field
  sees is the known state, compared by the equality of the JSON texts (choice 53; not the identity of the object): a signal that changes
  the state wakes the readers at commit; a signal that ends on the same state, or a replacement by an object that
  signals the same state, wakes nobody and emits nothing. **A `custom` object replaced by one of the same state is not
  a change** (decision of Daniel, 2026-12-17; choice 40): the new object is the one held from then on, but no batch,
  no batch number, no wake-up, even when other writes of the same step do emit. A replacement by an object of another
  state is a change: wake-up and `replace`, as before.
- **A computed never keeps a replaced object.** The replacement wakes nobody, but it invalidates the cache of every
  computed that read the field: its next `get()` re-runs `fn` and returns the object now held, so a read through a
  computed and a direct read of the field always give the same object. This invalidation is not a wake-up: no autorun
  runs because of it, not even one that reads such a computed; that autorun sees the new object at its next run.
  Whether a later commit that makes this autorun a candidate for another reason re-runs it because the computed now
  returns another object is not specified, not tested. General rule: a channel gets its old stamp back at commit only
  if a read of the slot returns the very same value (`Object.is`) as before the step; wake-ups keep following the net
  value (the state, for `custom`).
- **Only the object attached to the field signals.** After a replacement, a signal from the previous object (inside
  the same step or later) is ignored: no write, no implicit step, no batch.
- **A signal emitted while observers are waking** (an autorun that calls `obj.set(...)`) opens an implicit root step
  that is queued like any step called at wake time (section 4): it runs after the current wake phase and has its
  own batch. Its failure goes to `onError`. (On an owned container it is refused at once and nothing is queued:
  choice 74, OW11.)

**Date** (`date`; decision of Daniel, 2026-12-19, D8; choice 56): the first `custom` type built into Crafter. A date
is an **immutable** object: it is replaced, never modified; two dates are the same value when their times are equal;
a date that arrives as a state is rebuilt from it (`new CrafterDate()`, then `hydrate`). The object is a
`CrafterDate`, not a native `Date`: `Object.freeze` does not protect the time of a `Date` (`setTime` still works on a
frozen one).

```ts
class CrafterDate implements CustomObject<number> {
  constructor(time?: number | Date | CrafterDate)    // a copy of the time; no argument: no time yet (it waits for hydrate)
  getTime(): number         // milliseconds since the epoch
  valueOf(): number         // the same number: dates compare with < and >, and subtract
  toISOString(): string
  toJSON(): string          // the ISO text, as Date.prototype.toJSON
  toDate(): Date            // a new native Date at each call: changing it changes nothing
  hydrate(state: number): void                              // gives its time to a date that has none; once
  subscribe(listener: (state: number) => void): () => void  // never calls the listener
}
```

- **The time** comes from a number, a `Date` or a `CrafterDate`, and from nothing else. A number is kept as a `Date`
  keeps it (`new Date(n).getTime()`): whole milliseconds, `-0` is `0`, at most 8.64e15 in absolute value. What has no
  time (`NaN`, a number out of range, an invalid `Date`) and what is none of the three (a string, a boolean, `null`,
  another object) is `INVALID_VALUE`, thrown by the constructor: nothing is parsed, nothing is converted. There is no
  setter, and the time cannot be reached from outside.
- **`new CrafterDate()` without argument has no time yet.** This is how Crafter builds one, as it builds every
  `custom` object, before `hydrate(ms)`. Until then it reads as an invalid date does (`getTime()` and `valueOf()` are
  `NaN`, `toJSON()` is `null`, `toISOString()` throws a `RangeError`) and it is not a value of a field. `hydrate` on
  a date that has a time, or with what has no time, throws `INVALID_VALUE` and changes nothing: **once it has a
  time, a `CrafterDate` never changes**. (The present moment is `new CrafterDate(Date.now())`.)
  **Validated by Daniel (2026-12-20):** `new CrafterDate()` is an empty date, never the present moment, so that a
  replay stays deterministic. The time is an input: in Ravioli the action reads it (`Date.now()`) and passes it in
  its proposal, and the acceptor writes it; nothing in Crafter reads the clock.
- **No time zone (decided by Daniel, 2026-12-20).** The state is the number of milliseconds since
  1970-01-01T00:00:00Z (UTC), what a JavaScript `Date` holds. A date carries no time zone: a `Date` built from a
  text with an offset (`'2026-12-20T08:00:00+01:00'`) gives the instant in UTC (`Date.UTC(2026, 11, 20, 7)`), and
  the snapshot does not depend on the time zone of the process. The representation chooses the time zone when it
  displays a date. A model that needs a time zone stores it in a separate field, as an IANA name (for example
  `'Europe/Paris'`).
- **State and forms.** The state is the time, a number. Snapshot and wire form are those of a `custom`:
  `{ $custom: 'Date', state: <ms> }`; a change is `replace <path> {"$custom": "Date", "state": <ms>}`, whose inverse
  carries the previous time. Two states are equal when the times are (which is the equality of the texts of choice
  53). The name `Date` reserves nothing: the wire form is read with the schema, so a `custom('Date', X)` declared by a
  user stays what it is.
- **Reading** a date field returns the `CrafterDate` it holds: the same object until the field changes.
- **Writing** takes a `CrafterDate` that has a time (held as it is, without a copy) or a native `Date` (copied into a
  new `CrafterDate`: changing the native date afterwards changes nothing; an invalid `Date` is `INVALID_VALUE`).
  Anything else (a number, a string, the marker, `undefined`, `null` unless the field is nullable) is
  `INVALID_VALUE`. **Writing a date of the same time as the one held is not a change**: no batch, no batch number,
  no wake-up, and the field keeps the object it held.
- **Replaced, not modified.** Where another `custom` object would receive `hydrate` (a state received by
  `applyBatch`, an entry of choice 55 that carries another time), a date field gets a **new** `CrafterDate`, and the
  object it held keeps its time for whoever kept it. A rollback gives the previous object back, with no `hydrate`.
  Crafter never calls `hydrate` on a date that a field holds and never subscribes to one: it reads the time with
  `getTime()`.
- **One date, several fields.** The same `CrafterDate` may be held by several fields, of one container or of several:
  `b.due = a.due` is allowed. `CUSTOM_ALREADY_ATTACHED` does not concern dates: there is no signal to route.
- **Input**: a `Date`, a `CrafterDate` or the marker. The key is required unless the field is nullable (there is no
  default date). A date is a leaf of a model field, like every `custom`; `frozen` still refuses a `Date`.
- **Observers**: a reader of the field wakes when the time changes, and only then.
- **Typing**: the Value is `CrafterDate`, so TypeScript wants `x.due = new CrafterDate(d)` for a native `d`; the
  runtime accepts `d` itself (a mapped type cannot widen the write type, as for the entries of choice 55).

**Autorun**: `container.autorun(fn)` runs `fn` once now (outside a step; inside a step, after the commit, see below) and
tracks every slot it reads through the instances. It re-runs after a commit, **at most once per commit**, **only if
something it read has a different net value** (leaf: `Object.is`; the occupant of a list position: same instance
or same primitive; list length; ordering of the elements it iterated; the id held by a reference field). A move of
a node that the autorun read through a fixed path to its leaf does not wake it unless what it reads at the end of
that path changed. **A node replaced by another instance** (the occupant of a place dies, an instance takes the
place) wakes the autorun that read the place, whatever it read through it (a model field, a list position, a map
value read by its key: the occupant is another instance); an autorun that holds the dead node without having read
the place wakes only if a value it read on it differs from the same value of the instance: "Assigning an
instance", below (choice 62). **A computed read twice in one run**: the observer (autorun, reaction, tracker) keeps the
**last** value it read, as for any source (decided 2026-12-20, S1 of the Opus review of `0283ffa`): if the value
changed between the two reads, a later commit that gives the first value back wakes it. **Autorun errors** (choice 34 completed, decision of Daniel, 2026-12-17): an autorun whose function
throws **keeps the sources it read before the error** (it is woken again when one changes), and the error is never
swallowed. With `options.onError`, each error goes to it, one call per error, and the step returns normally.
Without one, the error is rethrown to the caller of the step **once every observer has run**; the commit stands
(batch sealed, subscribers called, state kept, the step's return value is lost); one error is rethrown as is, several
come together as one `AggregateError` (`errors` in observer order). It is the error of an observer, never a refusal:
no rollback, no `STEP_DOOMED`. Errors of queued steps are not concerned (they go to `onError`, default `console.error`).
It never runs on a refused step, never runs during a step, and its first run, when created inside
a step, happens after that step's commit (if that step is refused, it never runs and is disposed: a later commit
never runs it, and calling its disposer is harmless). Observers of
a replica wake after `applyBatch` like after a commit.

**The order channel.** Reading a list by iteration (`toArray()`, `for...of`, spread) subscribes to the **order
and membership** of the list, and, for a list of primitives, to the values. It does not subscribe to the leaves of
the elements of a list of models: an autorun that iterates `todos` and reads only their ids is woken by a swap, a
move, an insertion or a removal, and not by the write of `todos[i].title`. `length` subscribes to the length only;
`at(i)` to the occupant of position `i` (and nothing else).

**Snapshots read inside an observer.** `getSnapshot()` (of the container or of a node) called inside an autorun or a
computed **subscribes to everything it reads: the whole subtree of the node, every slot, the order and the length of
every collection in it** (as if the observer had read each of them one by one). That is the subtree channel of the plan
in its simplest form, and it is why the tests of the order channel and of leaf wake-ups never use a snapshot as a
lightweight read: a snapshot read in an observer is woken by any change under the node.

**Computed**: `container.computed(fn)` returns `{ get() }`.
- **Lazy and cached**: `fn` is not run at creation; `get()` runs it the first time and caches the value. Two
  `get()` calls with no write to a source in between run `fn` once. Nothing evaluates a computed that nobody reads.
- **Revalidation by stamp**: a computed remembers the sources it read (instances' slots and other computed values,
  like an autorun) and the step stamp of its last computation. `get()` re-runs `fn` only if one of its sources was
  written since (a write elsewhere never causes a re-run). The sources are the ones read by the last run (a branch
  that stops reading a slot stops depending on it).
- **Reads inside a step see the state of the step**: `get()` inside a step reflects the writes made so far, and
  re-runs as often as needed; the value cached by the last read of the step stays valid after the commit when
  nothing was written since that read.
- **Net value**: the value is compared with the previous one, **by content by default** (next bullet). A reader
  (autorun, computed) of a computed is woken only if the value changed; a computed whose value did not change does
  not make its dependents re-run nor re-compute. Decided by Daniel (2026-12-20, reversing the first answer of
  functional question 14): comparison by content is the default; comparison by reference (`Object.is`) is the
  option, `computed(fn, { compare: 'reference' })`.
- **Difference with MobX** (read this if you come from MobX). MobX compares a computed by **reference** by default
  (`computed.struct` is its option for content). Crafter is the other way round: **content by default**,
  `{ compare: 'reference' }` for the MobX default. A computed returning a fresh array or object each time (a
  `filter`, a `map`, a literal) wakes nobody in Crafter when the content is the same, and wakes every reader in
  MobX. Code ported from MobX that relies on a wake for an equal copy must say `{ compare: 'reference' }`.
- **When to choose `{ compare: 'reference' }`** (documentation note, validated by Daniel, 2026-12-20). For a computed
  that returns a **very large array of plain objects that is almost always equal**, say `{ compare: 'reference' }`:
  the walk of an equal content reads everything, and it can cost more than the recompute it follows. Measured
  (`bench/results/glados/COMPUTED-CONTENT.md`; GLaDOS, i5-3210M, Node 22): the full walk costs about 230 ns per plain
  object of 3 fields, so 12.5 ms for 50 000 plain objects against 1.8 ms for the recompute; an array of model nodes
  (compared by identity) costs 0.96 ms at 50 000; there is no measurable cost when the first element or the length
  differs (the walk stops at once). What the default buys is the wake-ups of the readers when the content is equal:
  in the `visibleEnemies` scene the step is 25 % faster at 2 000 enemies. These figures predate the accessor check of
  `02a307b` (a plain object with an accessor is a leaf); a new measure is running.
- **Compared by content** (the default; decided by Daniel, 2026-12-20, question 14; contract by the test author,
  confirmed unchanged by the design arbiter: choice 62, H18; tests: `test/named/computed-content.test.ts`,
  `test/types/computed-content.ts`).
  `container.computed(fn)` and `container.computed(fn, { compare: 'content' })` are the same; `{ compare: 'reference'
  }` compares with `Object.is` only (the same name and meaning as `frozen(initial, { compare: 'content' })`: choice
  12, whose default is the other one). The second argument is optional; `compare` is `'reference' | 'content'`
  (absent: `'content'`); any other value, or an options argument that is not a plain object, throws `INVALID_VALUE`
  at creation (test author's choice). Each rule below is for `'content'`; `'reference'` keeps the previous contract (a
  value is a change unless it is the same reference by `Object.is`: an equal copy wakes the readers, `-0` differs
  from `0`, nothing is walked). Each rule:
  - **Same reference stops at once**: if the new value is the same reference as the previous one (`Object.is`), they
    are equal and nothing is walked, whatever the size of the value (no getter, no element of it is read).
  - **When it runs**: the comparison happens only when `fn` has just run again and there is a previous value; the
    first run, and the first run after an error of `fn`, compare nothing. Its cost is O(size of the two values),
    nothing when nothing re-runs `fn`, and it runs no user code (so it cannot meet `TRANSACTION_IN_COMPUTED`),
    outside the two documented limits below (a user `Proxy`, an accessor on an array index).
  - **Same content** (test author's choice): both values are walked together. Arrays: same length and each element
    equal, in order. Plain objects (prototype `Object.prototype` or `null`): the same own enumerable string keys **in
    the same order** (as `frozen` and `custom`, choice 53: another key order is a change) and each value equal.
    Any other value is a leaf, compared with `Object.is`, except that `0` and `-0` are the same value (decision of Daniel, 2026-12-20; choice
    60): so `NaN` equals `NaN`, `0` and `-0` are equal. **Instances by identity**: a model
    node, a list or a map of a container, a `Date`, a `Map`, a `Set`, a class instance and a function are equal only
    if they are the same one (a node is compared by identity, not by id: two nodes with one id cannot exist at a
    time, and a removed node is not its replacement). **No user code runs in the walk** (arbiter, 2026-12-20, after
    the Opus review of `f17b3c8`, S2): a plain object that has an **accessor** (a getter or a setter) on an own
    enumerable string key is a leaf, compared by identity, and the accessor is never called (so it reads nothing,
    cannot meet `TRANSACTION_IN_COMPUTED`, and a fresh object with an accessor is a change). **An array is its
    length and its elements**: each element is read by an ordinary read (`a[i]`; a hole reads as `undefined`);
    its other own keys, data or accessor, are not part of the content and are never read. A **cyclic** value does
    not overflow the stack: the walk keeps the objects it has entered, and meeting one again counts as
    **different** (a fresh cyclic value is a change, never a `RangeError`). Two **documented limits** (arbiter,
    2026-12-21, narrowing the rule of 2026-12-20; a question to Daniel, this reading applies until he answers): a
    user `Proxy`, whose traps run in the walk, and an array with an **accessor on an index**
    (`Object.defineProperty(arr, i, { get })`), whose getter runs in the walk and may throw. The contract does not
    cover a value that holds either: telling such an array apart takes two descriptor reads per element on every
    walk of every array (about 25 times the walk's cost, indicative measure on the Mac).
  - **Same content keeps the previous object** (as MobX `struct`): `get()` goes on returning the object it returned
    before, the new object is dropped, so a reader that kept the reference still holds the current value; the
    previous object is not mutated.
  - **Readers**: when the content is the same the value counts as not changed: an autorun or a reaction that reads
    the computed is not woken, a computed that reads it does not re-run (the net value rule), whether the
    computed was read inside the step or only at the commit. When the content differs the new object is kept and
    the readers are woken once.
  - **Diamonds and chains** follow the net value rule: a content computed in the middle of a diamond that returns
    the same content stops the wake-up of what lies below it, and one that returns another content wakes the
    bottom once.
  - **Per computed**: the option belongs to one computed; a reader of a content computed that is itself by
    reference (`{ compare: 'reference' }`) compares by reference what it returns.
  - **Rollback**: a step or a transaction that is refused or abandoned gives back the cache of a content computed
    as for any computed (the previous object included, T17); the comparison made inside leaves nothing behind.
  - **Observable objects**: the module `computed(fn, options?)` of `observable()` takes the same option and has the
    same default (content), on the shared container.
  - Not compared deeper than the value: nothing inside the value is observed through the computed; what `fn`
    read is its sources, as ever.
- **Diamond**: with `A -> B, A -> C, B and C -> D`, one commit that writes `A` re-computes each of `B`, `C`, `D`
  once and runs an autorun that reads `D` once.
- **Rollback**: a refused step gives back the cache and the list of sources that each computed had before the step
  (even if a read inside the step changed its dependencies), so the next `get()` does not re-run `fn` and the old
  sources still wake it. A refused step runs no autorun and evaluates no computed on its own.
- **Dead nodes**: a computed that holds a node by closure (`computed(() => node.x)`) and whose node died at a commit
  throws `DEAD_INSTANCE` at its next `get()`, whether or not an autorun reads it; it never returns its cached value.
- **Reads inside a step never change the wake-up** (decision W2). What a commit wakes depends only on the state
  before the step and on the net state after it, never on whether, when or how often a computed was read inside the
  step. The rule is the plain one, applied to the sources each computed had **when the step began**: a reader of a
  computed is a candidate when one of those sources has a net change (a slot of a node still alive at the commit whose
  net value differs, or a computed that is itself in that case), and a candidate re-runs only if a value it read
  differs, net, or now fails. A read made inside the step leaves a trace only when it was made on the net state
  (nothing it read was written since, no node it read was removed): its value stays cached. Otherwise the computed
  is, after the commit, as if the step had not read it; only the number of runs of `fn` may differ (a computed read on
  an intermediate state runs again at its next read). It follows that:
  - the removal of a node wakes nobody, read or not in the step: a computed over the node throws `DEAD_INSTANCE` at
    its next `get()`, and its readers are woken only if one of its sources that is still alive changed too; they then
    re-run and meet `DEAD_INSTANCE`, or get the new value when the computation on the net state no longer goes
    through the removed node;
  - the commit evaluates a computed only for a candidate reader, so an error of `fn` on the net state, whatever it
    is, reaches that reader through `get()` (autorun errors, above); the commit swallows none and looks at no error
    code;
  - a change that is net empty wakes nobody, even when the computed was read in between and builds a new object at
    each run; nor does a `custom` object replaced by one of the same state ("Custom", above). As there, one corner
    is not specified, not tested: whether an autorun that is a candidate for another reason re-runs because a computed
    that returns another object for the same state was evaluated again.

  Tests: `test/named/computed-sources-in-step.test.ts`.
- A computed works the same on a replica (after `applyBatch`). Writing from inside `fn` is not specified.

**Dead instance**: reading or writing any member throws `DEAD_INSTANCE`; `isAlive` returns `false`.

### Assigning an entry: reconciliation (normative; choice 55)

Replacing a branch of the model by an identical content changes nothing (decision of Daniel, 2026-12-19, D7). A node
place that is given **plain data** keeps the node it holds and goes down into it: every node the entry matches stays
the same instance (same id, same observers, same referrers), and a write is made only where a value differs. Identical
content is an empty step: no batch, no batch number, no wake-up, nothing created, nothing dead.

**Instance or entry.** What is given at a node place is one or the other, and the two never mix their rules:
- an **instance** (a model instance of this container) is an identity. It is that very node, and its content is not
  looked at: the rules of section 4 stand unchanged (a move when it sat elsewhere, the occupant detached, `CYCLE`,
  `CROSS_CONTAINER_MOVE`, `ALREADY_IN_LIST`). So `root.a = c.create(Todo, x)` still replaces the occupant by the
  created instance, whatever `x` holds: the caller holds that instance, and it is the one the field holds afterwards;
- an **entry** is content: a plain object (prototype `Object.prototype` or `null`) or an array, read with the type of
  the place. Crafter keeps nothing of it and freezes nothing in it (the two exceptions are the values that are held by
  reference anyway: a `frozen` value, frozen in place as at any assignment, and an `opaque` value): changing the entry
  afterwards changes nothing.

**Places.** An entry is accepted wherever an instance is, and at a collection field:

| write | entry | what it is reconciled with |
|---|---|---|
| `node.f = e`, field of a model type (nullable or not) | a model entry | the node the field holds, if any |
| `node.f = e`, field of a list, map or set type | a collection entry | the collection of the field, which is never replaced: the same collection instance before and after |
| `list.set(i, e)`, list of models | a model entry | the occupant of position `i` |
| `map.set(k, e)`, map of models | a model entry | the occupant of key `k`, if any |
| `push`, `unshift`, `insert`, `splice` (the inserted items), `replaceAt` (choice 64), list of models | a model entry | nothing: the place is new |

A collection instance is not an entry: assigning to a collection field the collection it already holds is not a
change, and any other collection instance is `INVALID_VALUE` (give `other.toArray()`, whose elements are instances).
There is no assignment of the root: the root takes an entry by `container.reconcile(entry)` ("The root reconciled
with an entry, and the free container", below; choice 68).

**Forms of an entry.** An entry is read with the schema, node by node, and each node may come in either form:
- **model**: a plain object. Its keys are the props, read as an `Input` is (same required and optional keys, same
  defaults: an absent list, map or set is empty, an absent nullable is `null`, an absent `frozen` is its `initial`; a
  key given as `undefined` is absent). An entry is the **whole content** of the node, never a partial update. It may
  carry `$id`, a non-empty string. Keys that are not props are not read;
- **list**: an array of element entries, or the wire form `{ $list: [{ $id, value }, ...] }`;
- **map**: a record, or the wire form `{ $map: [{ $key, value }, ...] }`. An object whose `$map` key holds an array is
  the wire form (no value of a map is an array, so the two never collide);
- **set**: an array of values, or the wire form `{ $set: [...] }`;
- **where a model is expected inside an entry** (a prop, a list element, a map value), an **instance** may stand: it
  is that node as it is (moved here if it sat elsewhere), and its content is not touched.

So an Input, a user snapshot and a wire form (a hydration state or a part of one) are all entries, and
`list.toArray().filter(...)` is one too.

**Which node a model entry is for.** At a model place:

| the entry | the node at the place afterwards |
|---|---|
| an instance | that instance (section 4) |
| no `$id`, and the place holds a node that the entry names nowhere | the node in place, which takes the content of the entry |
| no `$id`, and the place is empty (a `null` field, a map key that does not exist, an insertion) or holds a node that the entry names elsewhere | a new node built from the entry, its id minted at that moment (the next rank of the step, section 6 "Ids") |
| the `$id` of the node in place | the node in place, which takes the content of the entry |
| the `$id` of another instance the container holds (attached anywhere, or detached earlier in the step and not yet dead), of the type of the place | that instance, moved here by the rules of section 4, which then takes the content of the entry |
| a `$id` that no instance of the container holds (never seen, or dead) | a new node born with that id, built from the entry; nothing is minted and no rank is used |
| the `$id` of an instance of another type; a `$id` that is not a non-empty string | `INVALID_VALUE` |

Whenever another node than the occupant ends at the place, the occupant is detached: dead at commit, unless the step
attaches it again, which the same entry does when it names it elsewhere. One entry names a node at most once: the
same node given twice in one assignment (two `$id`, twice the instance, or one of each) is `INVALID_VALUE`.

**A node that the entry names is never matched by place** (decided by the design arbiter, 2026-12-19; choice 55,
"Precision"). The nodes an entry **names** are the instances that stand in it and the nodes whose id one of its model
entries carries as `$id`, wherever they stand: at the top of the entry, under a node that is kept, under a node that is
new (a cell of the `$list` form and its value are one name). The names are those of the **whole** entry, and they are
known before any node is matched: the entry is first read once with the types of its places, its model entries only.
Nothing of a leaf is read, so a `$id` key inside a `frozen`, an `opaque` or a `custom` value names nothing, and
neither do the cell ids of a `$list` of primitives. That first reading writes nothing, creates nothing and mints no
id. Then:
- a named node goes to the place that names it and to no other. When the entry gives the place it held a model entry
  **without `$id`**, that place is read as **empty**: a new node is built there, with the next rank of the step at
  that point of the reading. The named node never receives the content given for its old place (no write, no
  `hydrate` of a `custom`, nothing created under it for that content);
- only the node is missing, the place stays: a field takes its new node, and a map key that the map held when the
  assignment began is still a key the map keeps, at its rank among the keys, whatever node its value gives and even
  if a name took its node away before the key was read (so a record never moves a key, see "A map"). A position in a
  list read by position is not a place of that kind: it is a rank among the occupants, counted once the named ones
  are set aside (see "A list of models");
- so the node in place, for an entry without `$id`, is the node the place held **when the assignment began**, unless
  the entry names it. What an entry gives therefore does not depend on the order in which it is read: a name that
  stands before the old place of its node (in the order of the props, of the elements or of the keys) and a name that
  stands after it give the same nodes, the same minted ids and the same batch;
- a required field is never left empty by a name of the same entry: the entry has to give that field a model entry (a
  missing key is `SCHEMA_ERROR`), and this entry puts a node there, a new one when the occupant is named elsewhere.
  `REQUIRED_SLOT_VACATED` stays for a name that takes a node out of a required field that the entry does not cover
  (elsewhere in the container) and that the step does not fill again;
- a node named twice is `INVALID_VALUE` wherever the two names stand (the same list, two lists, a list and a field, a
  map value, at any depth) and whatever their form, **and also when no instance holds the id**: two model entries
  with the same unknown `$id` would be born as one node;
- a name may stand below the old place of its node: `list.set(0, { name: 'w', kids: [{ $id: k, name: 'k' }] })`, where
  `k` is the occupant of position 0, puts a new node at position 0 and `k` under it. `CYCLE` is for a name of the node
  that holds the place of the assignment, or of a node above it;
- the items of one `push`, `unshift`, `insert` or `splice` are read together: one set of names for the call, the items
  that are instances included. What section 4 says of the items that are instances is unchanged.

**A list of models.** The elements of the entry decide between two readings:
- **by identity**, when at least one element is an instance or carries `$id` (always the case of the `$list` form,
  where `value.$id` must equal `$id`): each named element is its node (a resident, a node moved in from elsewhere, or
  a node born with that id), each element without `$id` is a **new** node, and the occupants that no element names
  leave. The list reads in the order of the entry;
- **by position**, when no element names a node (a user snapshot, an Input): element `i` goes to the occupant of
  position `i`, which stays and takes its content; the elements beyond the old length are new nodes, appended; the
  occupants beyond the new length leave. An entry without ids says nothing about identity, so the nodes in place are
  kept, position by position: after `[a, b, c]` is given the content of `[b, c]`, the instance `a` holds the content
  of `b`, and a reader of `todos.at(0).title` wakes if that title differs. The occupants that the entry names
  **elsewhere** (in a field, in another list, in a map) are set aside first, since they go to the place that names
  them: the positions are counted on the occupants that remain, in their order. After `[a, b, c]`, an entry that
  names `a` in a field and gives the list `[x, y]` keeps `b` for `x` and `c` for `y`; given `[x, y, z]`, it also
  appends a new node for `z`. The position `a` held is not kept as a hole: an entry that describes the wanted tree,
  with the moved node listed once at its new place, must leave the other elements where they are.

An empty array empties the list either way.

**A list of primitives.** (Decision of Daniel, 2026-12-20, D7, final; choice 60. It replaces the reading "by
position" of choice 55 for scalars.) An array, whose items have no id yet, is matched with the cells in place **by
value, with a Myers diff** (the shortest script of insertions and deletions between the old values and the new ones;
two values match when they are the same value, `NaN` being refused and `-0` being `0`). A cell that the diff keeps
keeps its id and has no patch; a cell the diff deletes leaves (`remove`); an item the diff inserts is a **new cell**,
its id minted in the order of the new array (left to right). So `[1, 2, 3]` given `[0, 1, 2, 3]` is one insertion
(`add` of `0` at the front) and the three other cells keep their ids. **A change of value is a deletion and an
insertion**, never a `replace`: `['x', 'y']` given `['x', 'z']` removes the cell of `y` and adds a new cell for `z`
(another id). **A move of a scalar is also a deletion and an insertion** (Myers knows no move): `[1, 2, 3]` given
`[2, 3, 1]` removes the cell of `1` and adds a new cell for `1` after the cell of `3`; the cells of `2` and `3` keep
their ids. **Duplicates** match in order, the earliest occurrences first: `[x, x]` given `[x]` removes the second
cell; `[x]` given `[x, x]` adds a cell after the first. The same array is an empty step (no batch). **The cost is
proportional to the number of differences** (`O((n + m) * d)` comparisons for `n` cells, `m` items and `d`
insertions plus deletions; an identical array is read once, `O(n + m)`). The patches are the removals and the
insertions of the differences and nothing else (an `add` carries `after`, the cell before it in the new array, as at
any insertion; the rule of "Emission rule" nets the step as usual). What a plain **object** without `$id` does in a
list of models is not changed: by position (see "A list of models"). In the model, **every item of a list always has
a stable id** from the deterministic generator (section 6, "Ids"). The `$list` form is read by cell id: a cell of the list with
that id is kept and takes the value, an unknown id is a new cell with that id, the cells not named leave, and the list
reads in the order of the entry (the same id twice: `INVALID_VALUE`).

**A map.** By key: each key of the entry is written as `map.set(key, value)` writes it (a primitive in place, a model
entry by the table above against the occupant of the key), and the keys the entry does not hold are deleted. **A
record carries no order**: the keys the map keeps stay where they are and the new keys are appended in the order of
`Object.keys` (a JavaScript record puts integer-like keys first, so it cannot say the order of a map; a map given its
own snapshot must not be reordered). The keys the map keeps are the keys it held when the assignment began and that
the entry gives: a key whose node is named elsewhere in the entry is one of them, and stays where it is with the node
its value gives. The `$map` form carries the order: the map reads in the order of its array.

**A set.** By value: the values of the entry the set lacks are added, the values the entry lacks are removed, a value
given twice counts once, and the set reads in the order of the entry.

**The leaves of a node.** Each leaf key of a model entry is written as the assignment of that field writes it. The
value is either one that assignment accepts, or the form the snapshot gives to the leaf:

| field | value in the entry | on a node that is kept |
|---|---|---|
| `str`, `num`, `bool` | the value | the same value (`Object.is`): nothing; another: a `replace` |
| `nullable(...)` | absent or `null` | `null` (a node that was there is detached) |
| `frozen` | a JSON value; absent: `initial` | compared as the field says: by reference by default (the same object is no change, an equal copy is a change), by content with `compare: 'content'` |
| `opaque` | absent, or the marker `{ $opaque: name }` | the field keeps its value (the same reference: no change; the factory is not called) |
| | `null` | the field becomes `null` |
| | any other value | assigned by reference (`Object.is`): the same object is no change |
| `custom` | `{ $custom: name, state }` | the texts are compared (choice 53). Equal: nothing, the object stays, `hydrate` is not called. Different: **the object held stays and receives `hydrate(state)`** (a copy, no signal back, as at a reception), the known state becomes the new text: a write of the step (`replace`, undone by a rollback with `hydrate(previous state)`). A field that was `null` builds its object as at creation |
| | an object of the class | the assignment of that object (section 5, "Custom") |
| `date` | a `Date`, a `CrafterDate`, or `{ $custom: 'Date', state }` | the same time: nothing, the object stays; another time: a new `CrafterDate` takes the place (section 5, "Date"; choice 56) |
| `reference` | `{ $ref: id }`, or the target instance | the same target: nothing; another: the assignment of that target |

On a node that is new the reading is the same, and what is absent takes the default of `create` (an `opaque` key
absent or given as its marker: the factory value, or `null`). A plain object whose only key is `$opaque` with the
name of the field is always the marker (to store such an object, assign the field).
A `$ref` is looked up **at the end of the assignment**, once the whole entry is read, so that it may name a node the
same entry creates with its `$id`, or moves; a `$ref` with no instance of the target type at that point is
`INVALID_VALUE`. Whether the target is published is judged at commit, as always.

**Kept, moved, removed.** A node that is kept is the same object, alive, with its id, its observers and its
referrers; a node that is moved (named from another place) too. A node that leaves is detached like any removed node:
alive until the commit, dead after it with its subtree unless the step attached it again. The commit checks are the
usual ones, on the net result: a required field emptied by a move out and not refilled is `REQUIRED_SLOT_VACATED`; a
node that leaves while a published plain reference points at it is `DANGLING_REFERENCE` (the step is refused, the
state unchanged), and a `nullify` reference to it becomes `null` (`replace <path> null`). A node that is kept keeps
its referrers, with no patch: this is what the replacement of a branch by a new instance cannot do.

**Batch, inverse, wake-ups.** A reconciliation is a sequence of ordinary writes of the step. Nothing is added to the
emission rule (section 6): the batch is the net change of the step, so the patches sit at the closest to what changed
(a `replace` at the path of the leaf, a `remove` or an `add` of the element, a `move`, and for a change of order the
moves or the `reorder` of choice 52, thresholds 3 and 16), the inverse is the same rule swapped, and a replica applies
them like any batch. Observers wake by the net rule: the readers of a leaf whose value changed, of a length that
changed, of an order that changed, and nobody else. With the fixture `Board` (`a`, `b`, `c` are the ids):

```
todos before:  a "t0", b "t1", c "t2"
root.todos = [{ title: 't0', done: false }, { title: 'T1', done: false }]      // no $id: by position

patches:  remove  /todos/c
          replace /todos/b/title  "T1"
inverse:  add     /todos/c  after: "b"   value: { $id: c, title: "t2", done: false }
          replace /todos/b/title  "t1"
```

`a` and `b` are the same instances; a reader of `a.title` is not woken, a reader of `b.title` and a reader of `length`
are; `c` is dead after the commit.

**Errors.** Outside a step the write is `WRITE_OUTSIDE_STEP`, whatever is given. Inside a step each of these is thrown
by the assignment and dooms the root step like any mutator error (section 4), so nothing of a refused entry remains:
- what is neither an instance nor plain data where a node is expected (a number, a string, a function, a class
  instance, a native `Map` or `Set`, a collection instance other than the one in place): `INVALID_VALUE`;
- a required key that is missing: `SCHEMA_ERROR`; a value the field does not accept: `INVALID_VALUE`, whether the node
  is kept or new, and the same at `create`: a value of the wrong type in its input is `INVALID_VALUE` (Daniel,
  2026-12-20: `SCHEMA_ERROR` is kept for an invalid declaration and a missing default; tests
  `test/named/create-wrong-type.test.ts`);
- a node named twice in one entry (wherever the two names stand, and also a `$id` that no instance holds given
  twice), a `$id` of another type or not a non-empty string, a `$ref` without instance:
  `INVALID_VALUE`; a `$id` or an instance that is an ancestor of the place: `CYCLE`; an instance of another container:
  `CROSS_CONTAINER_MOVE`; `push`, `unshift`, `insert`, `splice` of an entry whose `$id` names an element of the same
  list: `ALREADY_IN_LIST`.

**Cost.** The write of a leaf field and the assignment of an instance are untouched: an entry is looked at only on the
path where the core refused the value before this choice. A reconciliation is one walk of the entry, in time
proportional to its size; for a node that does not change it allocates no node, no cell and no id, and journals
nothing. By identity, a list costs one lookup in its key index per element, and one walk to see that its order did not
change. The reading of the names that comes first costs one read of `$id` per model entry and nothing per leaf. An
entry that names nothing pays only that: no set is built, no id is looked up, no place is checked against the names,
and its lists need no scan of their own to know that they are read by position. An entry that names nodes pays one
lookup in the id index and one insertion in a set per name (the set that refuses a node named twice), then one
lookup in that set per place read without `$id`. The judge is the `branch replace` cases of the bench (identical, one
field changed, all changed; n = 2 000 and 50 000; with and without readers; against MobX, which replaces the branch),
measured with the plain input assigned (`r.branch = input`): the identical case must emit nothing and wake nobody, the
one-field case must wake the readers of that field only, and no other case of the bench may lose more than the usual
5 %.

**`restore` (D4, to come).** `restore` reuses this reconciliation on the root, with a wire form as the entry: the
instances still present are kept, and one ordinary batch carries the differences. What `restore` adds (the root and
its id, the batch number, the reading of `opaque` markers on a state that comes back, `reset`) belongs to its own
contract; nothing here specifies it. **That contract is written (choice 68)**: "The root reconciled with an entry,
and the free container", below, rules RC1 to RC10. The entry of Crafter is `container.reconcile(entry)`; `restore`
and `reset` are names of Ravioli.

**Typing.** The types of section 8 do not change: the write type of a node field is its Value. An entry that has the
shape of the Value (a model of primitives) type-checks as it is; an entry that holds an array where the Value has a
`List`, or a marker, needs a cast in TypeScript, because a mapped type cannot give a property one type on read and
another on write. A typed way to pass an entry belongs to the typed layer (lot B2). `observable()` has the same
limit where its type holds a `List` ("Observable objects without schema", "Typing", below).

### Assigning an instance: replacement and the descent guided by readers (normative for the `instance assignment` lot; choice 62)

Status: decisions of Daniel of 2026-12-20, contract by the design arbiter. First the **hybrid** (`player.weapon =
sword`, `sword` from `create`: `sword` takes the place, so the references to it stay valid; the observers of the
field `weapon` are told of the replacement by one `replace` patch; the deeper readers wake only if their value
really changed). Then, the same day, on the four questions of choice 62, **decision B, which amends the hybrid**:
- **a reader that read a place wakes when the occupant of that place changes identity**, whatever it read through
  the place and even when every value is equal, as in MobX and as in today's core: it read the object of the slot
  and may have kept it. This holds for a model field, for a list position and for a map value read by its key;
- **the descent by value stays for the readers that hold the node directly** (a variable, a closure, a prop): they
  wake only if a value they read differs;
- **plain data or a snapshot given to the place is not concerned**: it is merged into the node in place (choice 55),
  the identity is unchanged, the readers of the place do not wake, only the readers of a value that changed do;
- **reading a dead instance always throws `DEAD_INSTANCE`**;
- a reference to the old node is never redirected (H3); the single `replace` patch is for a model field (H15); and
  the rule holds without an assignment (`todos.shift()`).

A point marked **(arbiter's choice)** was decided by the arbiter, not by Daniel; the ones a user sees are listed for
Daniel in choice 62. Until the code of this lot lands, the rest of the document describes today's core (an instance
that replaces an occupant wakes every reader that went through the place: **this lot does not change it**; a reader
that holds the old node is released and never wakes; the batch carries `remove` then `add`); this heading says what
replaces it, and everything it does not mention is unchanged. Fixture of the examples:
`Player { name: str, weapon: Weapon, spare: nullable(Weapon) }`,
`Weapon { name: str, damage: num, grip: Grip, runes: list(Rune), tags: list(str), stats: map(num) }`,
`Grip { color: str }`, `Rune { power: num }`; `p` is the root, `old` the weapon it holds, `sword` a created instance.

**Words.**

- A **place** holds a node: a field of a model whose type is a model, a list, a map or a set (nullable or not); a
  position of a list of models; a key of a map of models. Its **occupant** is the node it holds, if any.
- A **thing** of a node is anything a reader can read of it: a field, a `length` or a `size`, a position, a key, the
  presence of a key, the order (an iteration), `keys(obj)`, its id (`idOf`), its snapshot.
- A place **changes occupant** in a root transaction, or in a received batch, when it does not hold the same node
  before and after: another node, or a node one time and none the other. `p.weapon = sword`, `list.set(i, sword)`,
  `list.replaceAt(i, sword)`, `map.set(k, sword)`, an entry that puts at the place an instance or a node born with
  an unknown `$id` (choice 55), `todos.shift()` (every position that is left gets the next element), a move, and
  the patches of a batch whatever their form are one case. It is not a change of occupant when plain data is merged
  into the node in place (choice 55): the node is the same.
- A place is **replaced** when, besides, it holds a node before and **another node** after, **the node of before is
  dead after the commit**, and **the node of after was not, before the commit, an element of the same list or
  map**. The node of before is the **old node**, the other the **new node**; the two are a **pair**. Under a pair,
  the dead node that a place of the old node holds and the node that the same place of the new node holds (H7 says
  which place is the same) are a pair too, and so on down the tree. It is not a replacement when the place was
  empty or becomes empty, when the node of before is still alive after the commit (it moved: section 4, "Moves"),
  nor when the node of after only slid or moved inside its collection: after `todos.shift()` the first todo is
  removed, it is not replaced by the second. **(arbiter's choice,** on Daniel's "an element that was removed is
  dead": a removal makes no pair.**)**
- **In a list, a pair is named by the neighbours, not by the index (arbiter's choice, 2026-12-20; choice 62,
  "Arbitration of the review of the walker").** The index names the place for a reader that read it (H6:
  `todos.at(2)` reads index 2, whatever the transaction did before it). A reader that holds an element holds no
  index, and inside one transaction an index is shifted by writes that have nothing to do with the element (an
  `unshift`, a `shift`). So, for a list that is the same list before and after the commit:
  - an element **stays** when the list holds it before and after the commit, wherever it sits (it may have moved
    inside the list); any other element **left** (the list holds it before only) or **arrived** (after only:
    created, born from an entry, or moved in from elsewhere);
  - the **anchor** of an element that left or arrived is the nearest element before it, in the same state of the
    list, that stays (the head of the list when there is none); its **rank** is the number of elements between its
    anchor and it (in the state before they all left, in the state after they all arrived);
  - an element that left and is dead after the commit, and an element that arrived, are a **pair** when they have
    the same anchor and the same rank, the first in the state before, the second in the state after. An element
    that left and has no such counterpart was removed: it makes no pair.

  When nothing was inserted, removed or moved before them, the same anchor and rank are the same index:
  `set(i, x)`, `replaceAt(i, x)`, `splice(i, n, ...items)` (its first `min(n, items.length)` elements), a list
  cleared then filled, an array of instances assigned give the pairs an index would give. The two differ only when
  the transaction also shifts or reorders the list:
  - `[a, b, c]`, then `unshift(t)` and `replaceAt(3, s)` in one transaction, gives `[t, a, b, s]`: `c` and `s`
    (anchor `b`, rank 0, both) are a pair, as the call says, though index 2 now holds `b`;
  - `[a, b, c]`, with `b` and `c` removed, `t` inserted at the head and `s` after `a`, gives `[t, a, s]`: the pair
    is `b` and `s` (anchor `a`, rank 0); `c` (anchor `a`, rank 1) was removed, though `s` sits at the index it had;
  - `[a, b, c]`, then `shift()`, `shift()` and `push(x)`, gives `[c, x]`: no pair. `a` and `b` (head, ranks 0 and
    1) were removed and `x` (anchor `c`) was added, though `x` sits at the index `b` had;
  - a limit: an anchor is an element that stays, moved or not. `[a, b, c]` reversed, then `replaceAt(1, s)`, gives
    `[c, s, a]`: `b` has the anchor `a` and `s` the anchor `c`, so there is no pair and `b` was removed (a matching
    through the moves is not in this lot).

  This rule is for one list across a commit. The two lists of a pair (the same field of the old node and of the new
  one) are two different lists, matched position by position (H7). A map has no such question: the key names the
  place.
- Both are judged on the net result, like everything a commit does (decision W2): the writes that led there play no
  part. **(arbiter's choice:** a rule on the net result is the only one that a producer and its replica, which sees
  patches and no method, can both follow.**)**
- A reader **read a place** when its last run read it, whatever it did with the node it got: `() => p.weapon`,
  `() => p.weapon.damage`, `() => (p.weapon ? 1 : 0)`, `() => todos.at(0).title`, `() => todos[0]`,
  `() => byKey.get('k').title`, an iteration (it reads every position). A reader **holds a node** when its last run
  read things of that node without reading the place that holds it: the node came from a variable, a closure, a
  prop (`const w = p.weapon` outside, then `() => w.damage`). A **reader** is an autorun, the expression of a
  reaction, the function of a `track`, the function of a computed.

**The node after, the old node.**

- **H1. The instance given is the node of the place**: the same object, alive, with the id it got when it was created
  (`create`: the rank of its creation, section 6 "Ids"; the assignment mints nothing and uses no rank), whatever its
  content. A JavaScript reference to it and a `reference` field that names it are valid after the commit. Equal
  content does not make it the old node: it is another node with another id, and the step has a batch. To keep the
  node in place, give plain data (choice 55).
- **H2. The old node** is detached by the assignment, alive until the commit, and dead after it with its subtree
  unless the transaction attached it again (it then moved, and nothing here applies). A descendant of the old node
  that the transaction moved elsewhere is alive there, with its readers (section 4). **Nothing passes from the old
  node to the new one but the readers that hold it** (H8): not its id, not its referrers, not its `custom` objects
  (unsubscribed as at any death; those of the new instance were subscribed when it was created), not its `opaque`
  values. **(arbiter's choice)**
- **H3. References to the old node** follow the commit checks, unchanged: a published plain reference to it refuses
  the step (`DANGLING_REFERENCE`), a `nullify` reference becomes `null` (`replace <path> null`, a wake-up of its
  readers). They are never redirected to the new node: a reference names an identity. **(decision of Daniel,
  2026-12-20)**
- **H4. The same instance, a move.** Assigning to a place the instance it holds is not a change (section 4). An
  instance that sat elsewhere is moved (section 4): its old place is vacated, its own readers stay with it; when the
  occupant it displaces dies, the place is replaced like any other, with the moved instance as the new node. A
  `CYCLE`, a `CROSS_CONTAINER_MOVE`, an `ALREADY_IN_LIST` are what they were.

**Which readers wake.**

- **H5. The rule** (decision B of Daniel). A replacement wakes a reader **if and only if it read a place that
  changes occupant (H6), or it holds a node of a pair and a thing it read on that node differs from the same thing
  of the node that replaces it (H7, H9)**. For the second case the value of the old node is the one of before the
  root transaction, the value of the new node the one of after it (the net rule: a write made to either node inside
  the transaction counts only by what it leaves). A reader woken runs once, in the order of creation of the
  observers, as at any commit.
- **H6. A place, for a reader that read it** (decision B; this is today's core, which the lot leaves as it is). With
  `B` the occupant before the commit and `A` the occupant after:
  - the same node, or empty both times: this read wakes nobody (plain data merged into the node in place, choice 55,
    is this case: the reader wakes only by a value it read that changed);
  - anything else (empty one time and not the other; two nodes, whether `B` is dead or moved elsewhere): **the
    reader wakes, whatever it read through the place, and even when every value it read is equal**. It read the
    object of the slot and may have kept it; there is no descent for it.

  This is one rule for every kind of place:
  - a **model field** (`p.weapon`, `p.weapon.damage`), and a field or an added key of an object of `observable()`;
  - a **list position** (`todos.at(0)`, `todos[0]`, `todos.at(0).title`; an iteration, `toArray`, a spread, which
    read every position): after `todos.set(0, x)`, `todos.replaceAt(0, x)` or `todos.shift()` the reader of
    `todos.at(0).title` wakes even when the two titles are equal;
  - a **map value read by its key** (`byKey.get(k)`, `byKey.get(k).title`; `values`, `entries`, `forEach`, which
    read every value): `get(k)` gives the object of the slot, as `at(i)` does. **(arbiter's choice,** by the
    reasoning Daniel gave for the list.**)**

  `length`, `size`, `has(k)`, `keys()` and `getById(id)` read no occupant of a position or of a key: they wake by
  their own value, as before, **with one change, for `has(k)` of a map**: in the core before this lot its reader
  shared the subscription of `get(k)`, so it also woke when the value at a key that stays was replaced (a primitive
  or a node); it now reads the presence of the key and nothing else, and wakes only when the key arrives or leaves,
  as in MobX (a change of behaviour, with its line for the changelog of 2.0: choice 62, "Arbitration of the review
  of the walker", point 2). `keys()` of a map reads the sequence of its keys and none of its values (unchanged).
  `getSnapshot(node)` reads every slot under the node, hence every place under it
  (choice 31, unchanged): its reader wakes at every change of occupant under the node, equal content or not. A
  reader that wants to be woken by a value only, through a place, reads a computed
  (`computed(() => p.weapon.damage)`, H10); a writer that wants to change values without changing the node gives
  plain data (choice 55).
- **H7. The same thing, and when it differs** (the descent: for a reader that holds a node of a pair, H9, and for it
  only). The things of the old node are matched with those of the new one: a
  field by its name (the two nodes have the type of the place); in a list a position with the same position; in a
  map a key with the same key; in a set a value with the same value; in an object of `observable()` a field or an
  added key by its name. **A list under a replaced node is matched by position, never by element id** (the elements
  of the new instance are other nodes with other ids; an element that is the same instance at the same position is
  the same; no search is made for it at another position). **(arbiter's choice)** These are the two lists of a
  pair, two different lists; the pairs of one list across a commit are named by the neighbours ("Words").
  **The old list is taken as it was before the root transaction, the new one as it is after it (H5), for its
  elements as for everything else of the old node**: a write made under the old node inside the transaction (a
  `reverse`, a `pop`, a `push`) plays no part in the pairing. After `old.runes.reverse()` then `p.weapon = sword` in
  one transaction, the rune that sat at position 2 before it is paired with `sword.runes.at(2)`. **(arbiter's
  choice;** choice 62, "Arbitration of the review of the walker", point 4**)**

  | what the reader read on the node it holds | it differs when |
  |---|---|
  | a `str`, `num`, `bool` field, nullable or not | the values differ (`Object.is`; `-0` is `0`) |
  | a `frozen` field | as the field says: another reference by default, another content with `compare: 'content'` |
  | an `opaque` field | another reference |
  | a `custom` field; a `date` field | another state (the texts, choice 53); another time |
  | a `reference` field | another target id, or `null` on one side. **A reference is never crossed**: what the reader read of the target is not part of the descent |
  | a field, a position or a key that is a place (`w.grip`, `w.tags`, `runes.at(i)` in a list of models, `charms.get(k)` in a map of models) | by H6, the place of the old node against the same place of the new one: they do not hold the same node. Under a created instance that is always the case, unless both places are empty or the same instance was moved from the one to the other. **The holder read the object of that slot: it wakes**, and what it read through the slot is not compared |
  | `length`, `size` | the numbers differ |
  | `at(i)` of a list of primitives | the values differ, or one list has no position `i` |
  | the order of a list (`toArray`, `for...of`, spread) | the lengths differ; or, list of primitives, a position holds another value; or, list of models, a position holds another node (the line of the places: always, unless both lists are empty) |
  | `get(k)`, `has(k)` of a map; `has(v)` of a set | the presence differs; or, for `get(k)` present both times, the value differs (primitives) or the two keys do not hold the same node (models: the line of the places) |
  | `keys()` of a map | the sequences of keys differ: a count, a key, or the order. **The values are not read** (H6): two maps with the same keys in the same order do not differ for it, whatever they hold, primitives or nodes, as at a commit, where a value written at a key that stays does not wake the reader of `keys()` |
  | a map read with its values (`values`, `entries`, `forEach`, iteration); the iteration of a set | the sequences of keys (of values, for a set) differ: a count, a key, or the order; or a key holds another value (primitives) or another node (models: the line of the places) |
  | an absent key of an object of `observable()`; `keys(obj)` | the presence differs, or the value; the sequences of added keys differ |
  | `idOf(node)` (H11) | always: two nodes of one commit never share an id |
  | `getSnapshot(node)` | something under the node differs by this table, the places included: a snapshot read is the read of every slot under the node, one by one (section 5, "Snapshots read inside an observer"; choice 31), not the comparison of two snapshot values. So it differs as soon as the node holds a place that is not empty |

  The descent never goes down a place and never crosses a reference: a reader is compared on the things it read on
  the nodes it holds, and on nothing else. The pairs go down the tree (`old.grip` with `sword.grip`,
  `old.runes.at(i)` with `sword.runes.at(i)`, the list `old.tags` with the list `sword.tags`) only to give, to a
  reader that holds a node under the old one, the node that replaces it. **No user code runs in it**: no accessor,
  no `hydrate`, no factory, no comparator.
- **H8. The holders are handed over.** A reader that holds a node of a pair and that the commit does not wake is,
  from the commit on, a reader of the same things of the new node: a later write of `sword.damage` wakes the reader
  that read `w.damage` on the old weapon `w`. Only its registrations move, that is which writes wake it: nothing of
  what it holds is changed (H12). A reader that is woken runs again and reads what it reads. Either way no reader is
  left on a thing of a dead node, and nothing of the old node is retained because of a reader.
- **H9. The descent is for the readers that hold a node** (decision B of Daniel; it replaces the arbiter's first
  choice, by which such a reader was released). A reader that read things of a node of a pair without reading the
  place that holds it (the node came from a variable, a closure, a prop) is not woken by the change of occupant: it
  wakes if and only if one of those things differs (H7), and is handed over otherwise (H8). What is not a pair is
  unchanged:
  - **a node that dies and that no node replaces** (a removal: the place becomes empty, `pop`, `shift`, `delete`,
    an element that left a list and has no counterpart at its anchor and rank ("Words"), a position beyond the end
    of the new list under a pair) releases the readers that hold it, as at any death
    (section 4, "Death"): they never wake again, and nothing throws until somebody reads the node, which is
    `DEAD_INSTANCE`. After `todos.shift()` the reader that holds the first todo is not handed over to the second;
  - **a node that moved** keeps its readers where it went (section 4), and so does the element that slid;
  - **a reader that reached the old node through a `reference` field** read that field, and a reference is never
    redirected (H3): the commit is refused (`DANGLING_REFERENCE`), or it writes the field (`null` for a `nullify`
    reference, another target when the step wrote one), and that write wakes the reader by the ordinary rule of a
    reference field. The descent never decides for such a reader;
  - **a reader that got the node from a computed** (`cw.get().damage`, with `cw = computed(() => p.weapon)`) wakes
    because the computed has another value (H10).
- **H10. A computed never keeps a replaced node.** A computed that read a place that changes occupant is a reader
  that wakes: its cache is dropped, `fn` runs again (at its next `get()`, or at the commit for a dependent), and its
  dependents wake only if its value changed (the net-value rule, unchanged). So a computed never returns the old
  node nor a value read on it; one that returns the node has another value (H18) and its dependents wake; and
  **`computed(() => p.weapon.damage)` is the way to depend on a value through a place**: its dependents wake when
  the damage changes and at no other replacement, as in MobX. A computed that **holds** a node of a pair
  (`computed(() => w.damage)`) is a reader like another for H7 to H9: its dependents wake only if a thing it read
  differs, and it is handed over. The rule of the dead nodes stands (section 5, "Dead nodes"): it never returns its
  cached value, and its next `get()` runs `fn`, which throws `DEAD_INSTANCE` if it still reaches the old node (H12).
- **H11. `idOf(node)` read inside a reader is the read of a thing of that node: its id.** No write changes an id, so
  this read wakes nobody, except for a reader that holds a node of a pair, where it always differs: a holder that
  calls `idOf(w)` is woken by the replacement of `w` whatever the values (it says that it uses the very node). A
  reader that calls `idOf(p.weapon)` read the place and wakes by H6. Outside a reader `idOf` is unchanged.
  **(arbiter's choice)**
- **H12. No read is redirected: reading a dead instance always throws `DEAD_INSTANCE`** (decision of Daniel). The
  hand-over moves registrations; it changes nothing of what the code of a reader reaches. After the commit the old
  node is dead for everybody, the readers handed over included: **a read made on the old node object throws, a read
  made on the new node object reads the new node, and the old one never answers for the new one.** So, for a reader
  that holds a node of a pair:
  - **not woken** (every thing it read is equal): it reads nothing. What it computed or showed is true of the new
    node, and a later write of the new node wakes it;
  - **woken**, by the replacement because a thing differs, or later by a write to the new node: a tracker gets
    `onInvalidate` and reads nothing; an autorun, a reaction, a computed run their function again, and it reads
    **the node that its code reaches at that moment**. If the reader was given the new node in between (a prop
    passed again; a variable written by a reader that read the place, which woke at the replacement and ran before
    it when it was created before it), it reads the new node, and is from then on an ordinary reader of it. If it
    still reaches the old node, that read throws `DEAD_INSTANCE`: the error of an observer ("Autorun errors",
    above: to `onError`, or rethrown to the caller of the step once every observer has run; the commit stands). The
    reader keeps the sources of that run: none when the old node was its first read, so it never wakes again.

  A reader that holds a node therefore needs somebody to give it the new one, in practice a parent that read the
  place, which always wakes (H6). A holder that nobody refreshes ends with `DEAD_INSTANCE` the first time a value it
  shows changes, where today's core leaves it silent for ever. The way that needs no holder is to give the child the
  id or the key and let it read the place itself ("Passing an element to a child", above). **(the throw is the
  consequence of the two decisions together; listed for Daniel in choice 62)**
- **H12b. The message of `DEAD_INSTANCE` tells what happened (Daniel, 2026-12-20).** Daniel's reason for the throw is
  that code that still holds the old instance must be woken and get the error, to signal that it handles a stale
  object: the message is what lets its author find out why. When the instance was killed by the replacement of its
  occupant (a model field, a list position, a map value, a node moved in over it), the `message` of the error
  contains, as plain substrings, in no fixed order or wording:
  1. **the place**: the name of the field (`weapon`), or the field and the position or the key of the slot
     (`todos` and `0`, `charms` and `c1`), whose occupant was replaced. In a list the pair is named by the
     neighbours ("Words"), so **the position is the one of the new instance**, where the reader will find it: the
     same index as the old one had unless the transaction shifted the list. The message may be built when it is
     thrown (H21: the commit only records the pair): the position is then the one the new instance has at that
     moment, and when it is no longer an element of that list the message names the field and the two instances,
     says that the new one has left since, and gives no position;
  2. **the old instance**: its type name and its `$id` (`Weapon`, `w`);
  3. **the new instance, when known** (the place holds a node at that moment): its type name and its `$id`
     (`Weapon`, `o:1:0`); when the place is empty or holds a primitive the message says that the place is empty
     now and gives no new id;
  4. **the advice**: pass the id of the element (`idOf(node)`) to the code that needs it, not the object, and read it
     back with `list.getById(id)` (choice 63), so that the reader reads the place itself.
  A `DEAD_INSTANCE` that no replacement caused (a removal, a `destroy`, an instance created by a refused step) keeps
  its type name and `$id`, says that the instance was removed (or never published), and still gives the advice; it
  never invents a place or a new instance. The code stays `DEAD_INSTANCE` whatever the message. The message is not a
  contract of its wording: a test checks that it contains the strings above.

**Transactions.**

- **H13. Nothing happens before the root commit.** Inside a transaction the old node is detached and alive, the
  instance is in place, no reader wakes and none is handed over (T18). The replacement is judged once, on the net
  result of the root transaction: `p.weapon = a; p.weapon = b` pairs the old node with `b` (`a`, attached nowhere at
  the end, is dead); `p.weapon = a` followed by `p.weapon = old` is no change at all; a write to `old.damage` before
  the assignment and a write to `sword.damage` after it count, for a reader that holds the old node, by the net
  values only (H5). A computed read inside the transaction changes no wake-up (W2).
- **H14. An assignment that is undone never happened.** Inside a nested transaction that is abandoned, or a root
  transaction that is refused (T8, T10, T25): the old node is at its place, the same object, with its id, its
  referrers and its readers, which its later writes wake as before; the instance is what it was at the savepoint
  (dead if it was created inside the abandoned transaction, T20; detached, alive and assignable again if the
  enclosing transaction created it before); no `replace` is emitted for it, nobody wakes because of it, and the ids
  minted afterwards are those of the same root transaction without the nested one (T19). A nested transaction that
  is kept is its enclosing one (T7, T11).

**Batch and replica.**

- **H15. One `replace`.** A node born in the step that takes, in a **model field**, the place of a node that leaves
  for good is emitted as one patch, `replace <path of the field> <wire of the new node>`, in place of today's
  `remove` then `add`; the inverse is `replace <path> <wire of the old node>`. Section 6, "Replacing a node", says
  when exactly, and how it is applied. In a list and in a map the patches are `remove` and `add`, as today
  (**decision of Daniel, 2026-12-20:** whoever follows the composition of a collection must see it change); an
  instance that was moved in is `remove` and `move`, as today. The wake-ups do not depend on the form (H5 is a rule
  on the net result). Equal content is still a batch: one `replace`, one number.
- **H16. `applyBatch`.** A replica that receives the `replace` builds the new node from the wire as it builds the
  value of an `add` (the ids of the wire; a `custom` object built then hydrated with a copy; an `$opaque` marker by
  the rule of section 3), puts it in the field, and the old node is dead at the end of the batch. It wakes its
  readers by H5 to H12 on its own values, as the producer does for the same readers: every reader that read the
  field, the readers that hold the old node and read a thing that differs, and nobody else; the other holders are
  handed over. A batch that says the same replacement with other patches (`remove` then `add` at the same field,
  from an older producer) wakes the same readers.

**One rule, three walks** (what the "diff walker guided by readers" is, and is not).

A block is replaced at once, the old and the new are walked side by side, and only what differs is touched: this is
the frame of three mechanisms, which differ by what they walk and by what can prune the walk.

| | computed compared by content | an entry reconciled (D7; choices 55, 60) | an instance assigned (this heading) |
|---|---|---|---|
| what is walked | two free JavaScript values (arrays, plain objects) | plain data against the nodes in place | two nodes of the same type |
| matching | position in arrays, key in objects | `$id`, else the place; Myers for a list of scalars | field name, position, key |
| which one stays | the previous object when all is equal | the node in place, which takes the content | the new instance, which takes the readers that hold the old one |
| what comes out | equal or not | writes, hence patches and wake-ups per leaf | wake-ups per reader that holds a node, one `replace` |
| what prunes the walk | the first difference | nothing: every leaf of the entry may be a write | the readers that hold a node: only what they read is compared |

- **H17. The walk guided by readers is the one of the instance assignment, and of nothing else.** **(arbiter's
  choice)** It needs two things the other two do not have: readers registered inside the old block, and a new block
  whose state is already built. **Since decision B it serves the readers that hold a node, and them only**: a
  reader that read the place wakes without any walk, as in today's core.
- **H18. The content comparison of a computed stays what it is** ("Compared by content", above: the contract written
  by the test author is **confirmed by the design arbiter**, unchanged). It does not move onto the walk guided by
  readers: the value of a computed is free data, not nodes, nothing inside it is observed (its readers read the
  whole value: one channel), so nothing can guide the walk, and its guards (accessors, cycles, a `Proxy`) have no
  counterpart on nodes. The identity of the returned objects is unchanged: equal content keeps the previous object;
  when the content differs the new object is kept whole (no sharing of the equal parts). A node inside the value is
  compared by identity, so a computed that returns a replaced node has another value (H10).
- **H19. The reconciliation of an entry stays what it is** (choices 55 and 60, unchanged). Readers cannot prune it:
  it has to write every leaf that differs, read or not, so it reads the whole entry. It stays the cheapest way to
  replace a branch when the caller has plain data (no instance is built).
- **H20. What the three share is the equality of a leaf**, and it is normative: wherever two leaves of the same kind
  are compared, by any of the three, they are equal under the same rule (`-0` is `0`; instances by identity; a
  `custom` by its state text, a date by its time, a `frozen` as its field says, an `opaque` by reference); **the same
  reference stops the walk at once**, whatever is under it; and none of the three comparisons runs user code.

**Cost** (acceptance of the core lot, not of the tests). `S` is the number of leaves under the old node, `P` the
number of readers that read a place that changes occupant, `C` the number of things under the old node that have at
least one reader, `R` the number of readers registered on them (the `P` readers that read through the place are
among them).

- **H21. The readers of the place run again; the descent is proportional to what the holders read, not to the
  instance.** Beyond what the same assignment costs with no reader (the creation of the instance, paid by `create`;
  the death of the old node, proportional to its nodes; the `replace` patch, proportional to the wire and built only
  when a batch is built), a replacement costs:
  - **the runs of the `P` readers of the place, all of them, at every replacement, as in today's core** (decision
    B): the lot saves none of these runs, whatever the two contents;
  - `O(C + R)` for the things of the old subtree: for a registration whose reader is already woken, nothing more
    than its release, which the death pays today; for a registration of a reader that holds its node, one comparison
    and, if the reader is not woken, one hand-over;
  - the runs of the holders it wakes.

  It reads no slot that has no reader, enters no node of the old subtree that has no reader under it, and allocates
  nothing for a reader it does not wake. **With no reader that holds a node, a replacement costs what it costs in
  today's core.**

  **Finding the pairs of a list** ("Words": anchor and rank) costs `O(L + A)`, with `L` the elements that left the
  list in the commit and `A` those that arrived, **whatever the length of the list**: one pass over each run of
  elements that left or arrived, never one walk per element (a list cleared then filled with `N` created instances
  is `O(N)`, not `O(N²)`), and nothing for a list that lost no node or gained none. For the message of H12b the
  commit keeps, per pair, what names the place and the new instance (the list, the id and the type name of the new
  instance), `O(1)`, readers or not, and retains no node by it; it computes no index and builds no text: the
  message is built when it is thrown.
- **What decision B does to the measured gain.** The gain of the spike (`IVM-SPIKE.md`, section 2: large weapon,
  300 deep readers, 157 µs against 527, and 0, 1 or 300 readers woken instead of 300) was the gain of not running
  the readers again. Its readers were channels beside the core that stood for readers through the field
  (`weapon.g3.sub.f7`): by decision B those 300 readers wake at every assignment, in the three cases (equal
  content, one leaf, all different), and the assignment costs what today's core costs (the 527 µs of
  `crafter-instance`, not the 157 of `crafter-descent`). The 0, 1 or 300 and the floor of 157 µs remain only for
  readers that hold their node; and in a tree of React components a child that receives the node as a prop is
  rendered again by its parent, which read the place, so the renders saved there are few. What the lot still
  brings: the `replace` patch, the hand-over of the holders in place of their silent release, and the rule a
  replica follows.
- **H22. Nothing is paid without a replacement**: no case of the permanent bench loses more than 5 % with
  non-overlapping passes (the usual judge), the tracked reads included.
- The cases to add to the permanent bench before the code, and their criteria, are in choice 62 ("Bench").

**Not in this lot.** A wake-up by value for a reader that read a place (decision B: it wakes; a computed gives it,
H10); a hand-over of the readers that hold a removed element to the element that slid into its position, or to an
element that only lands on the index it had ("Words": a pair of a list is named by the neighbours); a pairing of the
elements of a list through its moves (a reverse or a sort, then a replacement, in one transaction); one
`replace` for a map key or a list position (decision of Daniel); a matching by id or by content of the lists under a
replaced node; the sharing of the equal parts of a computed value; incremental views and operators (after 2.0).

### Observable objects without schema (normative; choice 57)

`observable(value)` makes a plain JavaScript object observable without a schema (decisions of Daniel, Q1 to Q7,
2026-12-17 and 2026-12-19). The layout is deduced from the value, the TypeScript type is inferred, the ids come from
the deterministic generator, and every object lives in **one container shared by the whole process**, so that one
update writes several objects in one step, one batch and one wake-up. The names are those of MobX where their meaning
is right (`autorun`, `reaction`, `computed`, `untracked`); they are built on `transaction`. What this heading does not
say is the rule of the rest of the document: an observable object is a model instance (this section), its container
is a container (section 3), an update is a transaction (section 4).

> **`update`, not `action`** (Daniel, 2026-12-20). In this mode the function that reads the state, decides, writes
> and may refuse is named **`update`**. It plays the role of MobX's `action`, but the word `action` is kept for
> Ravioli, where it is the pure SAM action that computes a proposal and writes nothing. So no term is shared between
> Crafter and Ravioli. An update may return `refuse(reason)`: it is then undone, and when it is nested only its own
> writes are undone, the outer update goes on (rules T1 to T29: an update is a transaction, T28). Elsewhere in this
> document, "action" in the sense of this mode now reads "update"; where the word `action` remains in a record of
> decisions older than this note (choices 57 and the tests it names), it means `update`.

```ts
// bound to the shared container
observable<T extends object>(value: T): Observed<T>
update<F extends (...args: any[]) => any>(fn: F): F
autorun(fn: () => void): () => void
reaction<T>(expression: () => T, effect: (value: T, previous: T) => void): () => void
computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>   // section 5, "Compared by content" (the default)
untracked<R>(fn: () => R): R
tracker(onInvalidate: () => void): Tracker
interface Tracker { track<R>(fn: () => R): R; dispose(): void }

// on an observable object, whatever its container (with getSnapshot, idOf and isAlive of section 3)
keys(obj: object): string[]
remove<T extends object>(obj: T, key: OptionalKeyOf<T>): boolean   // OptionalKeyOf<T>: the keys T declares optional
destroy(obj: object): void

// containers
sharedContainer(): ObservableContainer
resetShared(options?: ObservableContainerOptions): ObservableContainer
createObservableContainer(options?: ObservableContainerOptions): ObservableContainer

interface ObservableContainerOptions {     // the options of section 3, without `input`
  origin?: string; hydration?: Hydration; inverse?: boolean; alwaysEmit?: boolean; onError?: (e: unknown) => void
}
interface ObservableContainer {
  readonly root: RootList                  // the top-level objects, in creation order
  readonly batchId: number
  readonly lastBatch: ReadonlyBatch | undefined
  observable: typeof observable            // the seven functions above, bound to this container
  update: typeof update
  autorun: typeof autorun
  reaction: typeof reaction
  computed: typeof computed
  untracked: typeof untracked
  tracker: typeof tracker
  step<R>(fn: () => R, options?: StepOptions): R
  getSnapshot(): unknown[]                 // the user snapshots of the top-level objects, in order
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  applyBatch(batch: ReadonlyBatch): void
}
interface RootList extends Iterable<object> {   // read-only, observed as a list is (length, position, order)
  readonly length: number
  at(index: number): object | undefined
  getById(id: string): object | undefined  // section 5, "Direct access by id" (choice 63): same contract as on a list
  indexOf(obj: object): number
  toArray(): object[]
}
```

`untracked` and `tracker` are also members of every `Container` of section 3 (same contract, bound to that container:
lot E7 and decision Q7); `update` and `reaction` exist on observable containers only.

**The shared container.** It is created at the first use of one of the functions above, with the default options
(origin `o`). `sharedContainer()` returns it: the same object until it is reset.
- `resetShared(options)` throws the shared container away and puts a fresh one in its place, built with `options`
  and returned (batch 0, or the batch of `options.hydration`). It is meant for the start of a program (to give an
  origin, a hydration, `inverse`) and for tests (`beforeEach`). The container thrown away is not destroyed: its
  objects stay readable and its observers stay attached to it, but the module-level functions no longer reach it, so
  a write to one of its objects is `WRITE_OUTSIDE_STEP` even inside an `update` (the transaction that `update` opens is
  one of the new container). Calling `resetShared` inside an update or while observers are waking is not specified.
- `createObservableContainer(options)` builds an independent container of the same kind: a replica, a private store
  (the representation of Ravioli was named here; since choice 68 it is a free container: "The root reconciled with
  an entry, and the free container", below), a test double. Its objects are made by `c.observable`, written in `c.update`
  or `c.step`, observed by `c.autorun`, `c.reaction`, `c.computed` and `c.tracker`.
- **A function is bound to one container.** A module-level function concerns the shared container: `update` opens a
  step there and nowhere else, and an observer made by `autorun`, `reaction`, `computed` or `tracker` records the
  reads of objects of its own container only (a read of an object of another container registers nothing). The
  module-level functions find the shared container when they are called, so they follow a reset. `keys`, `remove`,
  `destroy`, `getSnapshot`, `idOf` and `isAlive` take the object and work in whatever container holds it.
- A container made by `createContainer` is another container: an observable object assigned into one of its models
  (or the reverse) is `CROSS_CONTAINER_MOVE`, and `update` opens no step in it.
- **The root** is a list: the top-level objects (those `observable()` returned), in creation order. It is read
  through `root`, observed as any list is, and written by nothing but `observable()`, `destroy()` and the moves
  below. An object leaves the root when it is destroyed or when it is assigned into another object (a move: it then
  lives under that object, with the same id).
- **An object is held until it is destroyed.** The container holds every top-level object: none is freed because the
  program dropped its last reference (a state that replicas follow cannot depend on the garbage collector). A
  program that creates objects without bound destroys them. `destroy(obj)` is a write (inside an update;
  `WRITE_OUTSIDE_STEP` otherwise) that takes a top-level object out of the root, as `splice` takes an element out of
  a list: detached, alive until the commit, dead after it with its subtree (`DEAD_INSTANCE` on any access; its
  observers are released and never wake). On an object that is not at the top level it is `INVALID_VALUE` (a nested
  object leaves by the ordinary means: `null` in a nullable field, `splice`, `delete` of a Map key, `remove` of an
  added key).

**What `observable()` accepts: the layout.** `value` is a plain object (prototype `Object.prototype` or `null`); its
fields are its own enumerable string keys, in the order of `Object.keys`. Each field is typed by its value:

| value of the key | the field | reading it gives |
|---|---|---|
| a string, a finite number, a boolean | that primitive kind, not nullable | the value |
| a valid `Date`, a `CrafterDate` | a date (section 5, "Date"), not nullable | a `CrafterDate` |
| a plain object | an object of the layout of that value, not nullable | an observable object, with its own id |
| an array | a list. Its items are primitives of one kind, or plain objects: the layout is the one of the first, and each other item is read as an entry of that layout | a `List` |
| a `Map` | a map. Its keys are all strings or all finite numbers ("Map keys" below); its values follow the rule of list items | a `Map` |
| a `Set` | a set of primitives of one kind | a `Set` |
| `null` | pending and nullable ("Pending types" below) | `null` |
| `undefined` | no field: the key is absent, as in an Input | `undefined` (an absent key) |
| an observable object of the same container | that very node, moved here (section 4); the field has its layout | the same object |

- Anything else is `INVALID_VALUE`, and nothing is created: a function, a symbol, a bigint, a class instance, `NaN`
  or an infinity, an array inside an array, an item that is `null` or `undefined`, items of two kinds, an item that
  lacks a key of the first one, a date as an item of a collection (choice 56), a Map whose keys are of two kinds or
  of another type, a key that starts with `$` or is `__proto__`, an object of another container
  (`CROSS_CONTAINER_MOVE`, as everywhere), a `value` that is not a plain object (an array, a `Map`, a number,
  `null`). There is no schema, so
  **`observable()` and the writes to its objects never raise `SCHEMA_ERROR`**: where section 5 answers `SCHEMA_ERROR`
  to an entry (a key of the layout that is missing), an observable object answers `INVALID_VALUE`.
- The value is read once and copied: Crafter keeps nothing of it and freezes nothing in it, and changing it afterwards
  changes nothing. A getter is read once, like any key: its result is a plain field (there are no computed
  properties; use `computed`).
- `observable(obj)`, with `obj` an observable object of that container, returns `obj` and creates nothing.
- **A tree, not a graph**: an object has one place. Assigning an object that sits elsewhere moves it (section 4),
  where MobX would share it. A field created with an object is required: moving its object away without filling it
  again refuses the step (`REQUIRED_SLOT_VACATED`); a field created as `null` is left `null` by such a move.
- **Classes.** The layout of an object is its signature: the names of its fields in order and the kind of each
  (the layout of a nested object, the kind of the items of a collection; a pending field and the items of an empty
  collection are kinds of their own). One signature is one node class for the whole process: two values of the same
  signature share their class, another name, another order or another kind gives another class, and nothing that
  happens to an object afterwards (a pending type that is fixed, a key that is added) changes its class or the class
  of another object. There is no cap on the number of classes: an object whose keys are not known in advance is a
  `Map`.

**Creation is a write of the container.**
- Inside an update, `observable(value)` belongs to the step of that update: its ids are minted by that step (section
  6, "Ids"), the object is appended to the root, and it is part of the batch of the update. If the update is refused
  nothing was created (the object is dead, no id was used).
- Outside an update it is **a step of its own**, which Q4 does not refuse (as MobX strict mode lets observables be
  created anywhere): one root step with the default key, hence one batch that carries one `add`, and one batch
  number. A program that wants one batch for several creations makes them inside one update.
- While observers are waking (inside an autorun, a reaction, a batch listener, an `onInvalidate`) no step can run at
  once (section 4: it would be queued), and `observable()` has to return its object: outside a step it is refused
  there with `CREATE_WHILE_WAKING`. The object is created before, or in the update that the observer calls. Inside
  the `fn` of `tracker.track` the creation is allowed (a tracked function is not a wake phase). Inside the `fn` of a
  `computed`: outside any transaction the creation would be a root transaction opened from a computed, and it throws
  `TRANSACTION_IN_COMPUTED` (section 4, T27 with T28; choice 61; **validated by Daniel, 2026-12-20**; when observers
  are waking too, that code or `CREATE_WHILE_WAKING`);
  while a transaction is open it is not specified, like every write made from there.

**`update(fn)`** returns a function of the same signature that runs `fn`, with the `this` and the arguments of the
call, inside `step` of the shared container, and returns what `fn` returns. It is `step` and nothing more (today; it
becomes `transaction` and nothing more, T28):
- one root update is one step: one batch (none when the net change is empty), one wake-up; an update called inside
  an update runs inline in the same step;
- an error thrown by `fn` rolls everything back, on every object, and is rethrown as it is; a write that is refused
  (`INVALID_VALUE`, ...) dooms the root update, earlier writes included; an inner update that fails dooms the root
  update even when the outer function catches the error (`STEP_DOOMED`);
- **an update may refuse** (Daniel, 2026-12-20; T28): when `fn` returns `refuse(reason)`, the update is undone and
  returns that refusal; nested, only its own writes are undone and the outer update goes on;
- an update called while observers are waking is queued until the wake phase ends, runs as a root step of its own
  and returns `undefined` to its caller (section 4). MobX runs its `action` at once: code that reads the result of an
  update called from an autorun or from the effect of a reaction does not port as it is;
- the step ends when `fn` returns: a write made after an `await` is outside the update (`WRITE_OUTSIDE_STEP`);
- a step key is given through `container.step(fn, { key })`; `update` takes none. There is no `runInAction`
  (`update(fn)()`) and no MobX `transaction`.

**A write outside an update** (Q4) is refused: `WRITE_OUTSIDE_STEP`, the state unchanged, no batch, nobody woken.
This holds for a field, a list, a `Map`, a `Set`, an added key, `remove` and `destroy`. The one operation that opens
its own step is `observable()`, above. (The implicit step of a `custom` signal, section 5, cannot happen here: the
only `custom` an observable object holds is a date, which never signals.)

> **Where `transaction` will come** (section 4, note; the relation of `step`, `transaction` and `update` waited for
> Daniel). This contract is written with today's `step`. Three places will move with that decision, and no other:
> (1) the unit `update` opens: `container.step` today, the root `transaction` then (`container.step` itself is to be
> renamed); (2) the nested update: inline today, and its failure dooms the root (`STEP_DOOMED`); as a nested
> transaction it would be a savepoint, undone alone; (3) the form of a refusal: an exception today; a transaction
> reports it by its return value, and `update` would keep rethrowing what `fn` throws. The tests that pin (2) are
> named in choice 57. Note (Daniel, 2026-12-19): this `update` is the MobX-like one of `observable()`, which writes
> the state directly; it is not a SAM action (section 4, "Who refuses").
>
> **Decided (2026-12-20; section 4, "Transactions and nesting", rule T28; choice 58).** (1) `update` opens
> `container.transaction`, and `ObservableContainer.step` becomes `ObservableContainer.transaction`; (2) a nested
> update is a nested transaction: when it fails it is undone alone, and the outer update that catches the error goes
> on and commits; (3) an update whose function returns `refuse(reason)` is undone and returns that refusal, only its
> own writes when it is nested, and an error thrown by `fn` is still rethrown as it is. Until the code of that lot
> lands, the lines above ("It is `step` and nothing more") describe today's behaviour.

**`autorun` and `computed`** are `container.autorun` and `container.computed` of section 5 ("Autorun", "Computed"),
on the shared container, with every rule of that section (at most once per commit, only on a net change, never
during a step, errors, rollback of the caches). `fn` receives no argument.

**`reaction(expression, effect)`** is an autorun in two parts and returns its disposer.
- `expression` runs at once, tracked, and its result is kept; **`effect` is not run at creation**.
- After a commit that changes what `expression` read, `expression` runs again; if its result differs from the kept
  one (`Object.is`), the result is kept and `effect(value, previous)` is called. A source that changed without
  changing the result calls nothing.
- `effect` runs untracked: what it reads never wakes the reaction. It runs in the wake phase, so an update it calls
  is queued (above).
- Created inside an update, it first evaluates `expression` after the commit, and never if the update is refused
  (the rule of an autorun). An error of `expression` or of `effect` follows "Autorun errors"; the sources read
  before the error are kept.
- There is no option (`fireImmediately`, `equals`, `delay`) in this lot.

**`untracked(fn)`** runs `fn` with the recording of reads switched off and returns its result. What `fn` reads is
not registered for the observer that is running (an autorun, the `expression` of a reaction, a computed, a tracker).
It nests (the outer `untracked` stays untracked when an inner one ends), and an error thrown by `fn` restores the
recording before it propagates. A computed read inside is evaluated as usual and keeps its own sources: only the
registration of the running observer is switched off. `untracked` opens no step (a write inside it, outside an
update, is still `WRITE_OUTSIDE_STEP`), and inside an update it changes nothing (reads made in a step are not
recorded anyway).

**`tracker(onInvalidate)`** is an observer driven from outside: the piece a UI connector is built on (Q7: `observer`
of the React connector, a later lot, tracks each render with it). It is an autorun cut in two: the caller decides
when the tracked function runs, and Crafter only tells that its result is out of date.
- `track(fn)` runs `fn` at once with the recording of reads on, and returns its result. The sources of the tracker
  become the ones this run read (those of the previous `track` are released). If `fn` throws, the sources read
  before the error are kept and the error is rethrown once the recording has ended.
- After a commit (or an `applyBatch`) in which something the last `track` read has another net value, by the rule
  of an autorun (a leaf, a position, a length, an order, the presence of a key, the value of a computed),
  `onInvalidate()` is called: in the wake phase, after the batch listeners, in the order of creation of the
  observers (autoruns and trackers together). **`fn` is not run again**: `onInvalidate` only tells.
- **At most once per commit, and once per `track`**: once it has told, the tracker is silent until the next
  `track`, whatever changes (what it read is already known to be out of date, and it holds no source meanwhile).
  A refused step, a net-empty change and a write to something it did not read tell nothing.
- `onInvalidate` may call `track` at once (the tracker then behaves as an autorun) or only schedule it. An update
  it calls is queued, as from any observer. An error it throws follows "Autorun errors".
- `dispose()` releases the sources: `onInvalidate` is never called again. It is safe before the first `track` and
  safe twice. `track` on a disposed tracker runs `fn` without recording and returns its result. A connector that
  disposed too early makes a new tracker.
- `track` called while another observer runs (inside an autorun, or inside the `fn` of another `track`) records for
  its own tracker only, and the outer observer resumes afterwards. `untracked` inside `fn` works as everywhere.
- Creating a tracker registers nothing anywhere: it costs one small object, and a tracker that was never tracked,
  or that has told, holds nothing and is held by nothing.
- Not specified in this lot: `track` called inside a step (a render does not happen inside an update), and a write
  made by `fn` to something `fn` reads. A tracker belongs to one container; a component that reads objects of several
  containers needs one tracker for each, or a tracker that spans containers: to settle with the connector.

**Pending types (Q5).** What the value given does not type is pending, and is typed by the first value it gets,
without any hint:
- **a field created as `null`** takes any value of the table above (a primitive, a date, an object, an array, a
  `Map`, a `Set`). From then on it holds that kind, or `null`, and nothing else: **a field created as `null` stays
  nullable**. An object fixes its layout too (the fields of that first object);
- **the items of a list, the values of a `Map` and the members of a `Set` created empty** are typed by the first
  element; the keys of a `Map` created empty by the first key ("Map keys");
- **a field created with a value is not pending and not nullable**: `null` is `INVALID_VALUE` there, even when the
  type parameter says `T | null` (the runtime follows the value: a field that must take `null` is created as
  `null`). Question for Daniel in choice 57;
- once a type is fixed, a value of another kind (or an object that lacks a field of the fixed layout) is
  `INVALID_VALUE`: the write throws, the step is doomed, the state is unchanged;
- the type belongs to the instance: two objects of one class may fix two types, and the class does not change;
- **a type is fixed by what a commit keeps.** Inside the step that brings the first value, that value types the
  field for the rest of the step. At the commit the type is fixed for good if the field holds a value, or the
  collection an element; if the field is `null` again or the collection is empty again, or if the step is refused,
  it is pending as before the step. Afterwards nothing unfixes it: not `null`, not `clear()`, not an inverse batch.
  So a source and the replicas that receive its batches fix the same types at the same batches;
- the write that fixes a type is an ordinary write: a `replace` for a leaf; for an object or a collection the `add`
  of the node into the field, which was `null` (and its way back to `null` is a `remove`); it wakes the readers of
  the field. Nothing in the patch says that a type was fixed: the value says it.

**Added keys (Q6).** A key that the layout does not have may be added after creation; Daniel leaves that freedom to
the users of `observable()`, and its cost falls on the objects that use it.
- **Adding.** Inside an update, a write to an absent key adds it. The value is anything the table above accepts
  except `null` and `undefined`: **an added key always has a value**, so it always has a kind, the one of that
  value, for as long as the key exists; a value of another kind is then `INVALID_VALUE`, and so is `null` (the empty
  state of an added key is its absence: `remove` it).
- **Names.** A string that does not start with `$`, is not `__proto__`, and is not a name that `Object.prototype`
  defines (`toString`, `constructor`, `hasOwnProperty`, ...: those read what they read on any object). Such a name,
  and a symbol, are `INVALID_VALUE` on a write.
- **Reading an absent key** gives `undefined`, and registers the reader on the presence of that key in that
  object: adding it or removing it wakes the reader, and so do the writes of its value while it exists. Adding the
  key to another object wakes nobody.
- **`keys(obj)`** returns a new array: the fields of the layout in their order, then the added keys in insertion
  order. It registers the reader on the set and on the order of the added keys of that object (not on any value).
  On an instance of a declared model it gives the declared fields and registers nothing ("The public reading of a
  step", S9).
- **`remove(obj, key)`** removes an added key: a write, inside an update. It returns `true` when the key was there
  and `false` when it was absent (no change, no batch). The kind of the key goes with it at once: added again, in
  the same step or later, the key goes to the end and takes the kind of its new value. A field of the layout cannot
  be removed: `INVALID_VALUE` (a field created as `null` is emptied with `null`).
- **Per object.** Added keys and their kinds belong to one object; another object of the same class has none of
  them. The class and the fields of the layout are untouched, and so is their speed (to prove, "Cost").
- **Snapshot.** `getSnapshot(obj)` holds the fields then the added keys; read in an observer, it is woken by an
  added and by a removed key.
- **Entries.** An entry given to an open object (section 5, "Assigning an entry") is its whole content: the keys of
  the entry that the layout does not have become added keys (or rewrite the ones in place), and the added keys the
  entry lacks are removed.
- A refused step has neither added nor removed a key, nor changed a kind (the rollback is complete).

**What the language does not let Crafter see.** The layout Daniel chose keeps the fast path intact: the fields of
the layout are accessors of the shared class, and a Proxy sits **behind** the class in the prototype chain, so that
only a lookup that found nothing reaches it. ECMAScript sends a read (`obj.k`) and a write (`obj.k = v`) along that
chain with the object as receiver: both are seen. It sends nothing else there:
- **`delete obj.k` does nothing, silently.** `delete` is an operation on the object's own properties (`[[Delete]]`,
  `OrdinaryDelete`): it never consults the prototype chain, finds no own property, and answers `true`. This holds
  for an added key and for a field of the layout. The removal is `remove(obj, key)`; the plan's "`delete` reaches
  the trap" is corrected here.
- **`key in obj` is `false` for an added key**: the `has` trap receives no receiver, so it cannot know which object
  is asked. Test `obj.k !== undefined` (`undefined` is never a value).
- **`Object.keys(obj)`, spread, `JSON.stringify(obj)` and `hasOwnProperty` never list an added key**, and what they
  do list is not specified: they read the own properties of the engine's object, not the fields (true of every
  model instance of this document, whose fields are accessors of the class). The list of the keys is `keys(obj)`;
  a plain copy is `getSnapshot(obj)`.
- A full Proxy around the object would see all of these; it is rejected by Daniel's decision (it would slow every
  key of every object).

**Map keys (D8).** A `Map` holds keys of one kind, strings or finite numbers (section 5, "Number keys": `-0` is `0`,
a key of the other kind is `INVALID_VALUE` on `set` and simply absent on `get`, `has`, `delete`). Without a schema
the kind is taken from the keys: a `Map` given with entries takes the kind of its keys (two kinds, or another type
of key: `INVALID_VALUE`); a `Map` given empty has a pending kind, fixed for that `Map` instance by the first key it
keeps, under the rule of pending types (fixed by what a commit keeps, never unfixed afterwards, not by emptying the
map). When that kind is number, the `add` that brings the first key of the map carries `keys: 'number'` (that `add`
only), and from that batch on the wire form of the map carries `$keys: 'number'`, empty or not. Strings carry
nothing: a map without `$keys` has string keys, or no kind yet.

**Wire form and hydration.** The wire form is the one of section 6, read **without a schema**, with three additions.
- The root: `getHydration().state` is `{ "$list": [ { "$id": "<id>", "value": <object> }, ... ] }`, the top-level
  objects in order (the cell id is the id of the object).
- An object: `{ "$id": "<id>", "<field>": <wire>, ..., "$nullable": ["<field>", ...], "$added": [ { "$key": "<key>",
  "value": <wire> }, ... ] }`. `$nullable` names the fields created as `null`, in the order of the layout; it never
  changes during the life of the object and is absent when there is none. `$added` holds the added keys in
  insertion order and is absent when there is none. The user snapshot drops `$id` and `$nullable` and gives the
  added keys as plain members after the fields.
- A map whose keys are numbers carries `$keys: 'number'` (choice 56).
- **Reading it.** A string, a number, a boolean: that leaf. `null`: only in a field that `$nullable` names. `{
  $custom: 'Date', state: <ms> }`: a date. An object with `$id`: an observable object whose fields are its members
  without `$`, in their order. `$list`, `$map`, `$set`: the collection, its items typed by the first one. Anything
  else (`$ref`, `$opaque`, another `$custom`, a bare array or object, a `null` elsewhere, a name in `$nullable` that
  is not a field, a key of `$added` that is a field or comes twice, a root that is not a `$list` of objects) is
  `BAD_PATCH`, in a hydration as in a batch.
- **A hydration carries the values, not the memory of the types.** A container built from a hydration types every
  field and every collection by the value it finds; a field that is `null` and a collection that is empty are
  pending again, even if their source had fixed them (`$keys: 'number'` is the one memory that travels). Such a
  container therefore knows less than its source, never more: it accepts every batch the source can emit, and
  hydrations taken from both at the same batch are equal as JSON. Only its own local writes are checked against less
  (question for Daniel in choice 57).

**Batches.** The emission rule of section 6 applies as it is; the paths start at the top-level object
(`/<id>/<key>/...`, the id escaped as any segment).

| change | patches |
|---|---|
| `observable(v)` | `add /<id>`, `value`: the wire form of the object, `after`: the id of the top-level object at its left, or `null` |
| `destroy(obj)` | `remove /<id>` |
| a top-level object assigned into another | the moves of section 6: `move /<id>` to `/$limbo/<n>`, then to its new path |
| a leaf written (a field, an item, an added key) | `replace <path> <value>` |
| a pending field typed by a leaf | `replace <path> <value>` |
| a pending field typed by an object or a collection; back to `null` | `add <path> <wire>` (the field held `null`); `remove <path>` |
| a key added | `add <path of the object>/<key>`, `value`: the leaf or the wire form, `after`: the added key at its left, or `null` (fields of the layout never appear in `after`) |
| a key removed | `remove <path of the object>/<key>` |
| the first key of a map whose keys become numbers | that `add` carries `keys: 'number'` |

- The added keys of an object are emitted **as the keys of a map are**, at the path of the object: `add` with
  `after`, `remove`, `replace` of a leaf, `move` through the limbo, and `reorder <path of the object>` whose `order`
  holds the added keys (choice 52, same thresholds). This is the one exception to "`add` of a leaf into a model
  field is never emitted".
- A key removed and added again in one step is judged on the net result, like a map key (nothing when value and
  place are the same; else a `replace`, a move), **unless its kind changed**: then it is `remove` then `add`, never
  a `replace`, so that a replica forgets the kind as the source did.
- A key added then removed in one update, an object created then destroyed in one update, a value that comes and
  goes: no net change, no batch, no number.
- The inverse is the same rule swapped (an `add` of a key against a `remove`, with `after` so that the order of
  the added keys comes back). It gives back values, ids and positions; **it does not unfix a type**: after an
  inverse batch, a field typed by the step is `null` and still typed, and a map whose keys became numbers keeps
  `$keys`. Only the rollback of a refused step undoes a typing.

**Replica.** A replica is `createObservableContainer({ hydration, origin })` followed by `applyBatch`, or the shared
container of another process started with `resetShared({ hydration })`. It applies a batch as any container does
(section 3), reading values by the rule of "Wire form" and typing what was pending by the rule of "Pending types",
so it fixes the types its source fixed. `BAD_PATCH`, nothing changed: an `add` of a key the object already has (a
field or an added key), a `remove` or a `replace` of a key it does not have, a `remove` of a field that holds a
leaf, a value of another kind than the one the replica knows for that place, `null` where it is not allowed, an
`add` of an added key without `after`, `keys: 'number'` anywhere but on the `add` of a key into a map whose kind is
still pending. A replica may write locally, as any container (section 3).

**Ids.** The form and the rules are those of section 6 ("Ids"): `<origin>:<key>:<rank>`, the key of the root step
(`batchId + 1` by default) and the rank in creation order: the object first, then what is nested in it, in the
order of the layout, as for an entry. Outside an update each `observable()` is its own step, so two creations in
a row have two keys; inside an update they share the key of the update and its ranks. A refused update leaves no
trace, and the same creations replayed in a fresh container of the same origin give the same ids. A hydration
mints nothing.

**Errors.**

| code | raised when |
|---|---|
| `WRITE_OUTSIDE_STEP` | a write outside an update: a field, a collection, an added key, `remove`, `destroy` |
| `INVALID_VALUE` | a value `observable()` cannot hold; a value of another kind than the one fixed; `null` in a field created with a value or in an added key; `undefined`; a reserved name or a symbol as an added key; `remove` of a field of the layout; `destroy` of a nested object; `keys`, `remove` or `destroy` of what is not an observable object; an entry that lacks a field of the layout |
| `CREATE_WHILE_WAKING` | `observable()` outside a step while observers are waking |
| `REQUIRED_SLOT_VACATED` | commit: the object of a field created with an object was moved away and the field not filled again |
| `CROSS_CONTAINER_MOVE` | an object of another container (the container thrown away by a reset included) assigned or given to `observable()` |
| `STEP_DOOMED` | a root update whose inner update or mutator failed, although the outer function returned |
| `DEAD_INSTANCE` | any access to an object destroyed, or created by a refused update. The message of an instance killed by a replacement follows H12b (the place, the old and the new instance, the advice `getById`; Daniel, 2026-12-20) |
| `BAD_PATCH`, `BATCH_GAP` | `applyBatch` ("Replica"); a hydration that is not the wire form above |

**Typing.** The type is inferred from the value, by construction (no phantom type):

```ts
type Observed<T> =
  T extends string | number | boolean | null | undefined ? T
  : T extends Date ? CrafterDate
  : T extends ReadonlyArray<infer U> ? List<Observed<U>>
  : T extends Map<infer K, infer V> ? Map<K, Observed<V>>
  : T extends Set<infer V> ? Set<V>
  : T extends object ? { [K in keyof T]: Observed<T[K]> }
  : never
```

- A key that the type does not have does not compile, read or written. An added key is declared optional in the
  type parameter, as with MobX: `observable<{ a: number; k?: string }>({ a: 1 })`; `remove` takes the optional keys
  only. A pending field is declared with what it will hold: `observable<{ v: number | null; xs: number[] }>({ v:
  null, xs: [] })`; without a declaration, a field created as `null` is typed `null`.
- The types do not know how the object was created: `T | null` on a field created with a value compiles and is
  refused at run time ("Pending types").
- The write type is the read type (a mapped type cannot give two): a plain object type-checks where an object is
  expected, a plain array where a `List` is expected needs a cast, a native `Date` where a `CrafterDate` is
  expected too (the runtime accepts all three).
- `update` keeps the signature of its function; `reaction` gives `effect` the type of `expression`; `computed`,
  `untracked` and `track` return the type of their function; `autorun`, `reaction` return `() => void`.

**Cost.** The decision is that stable shapes pay nothing. To prove on the judge, before the code is accepted:
- **the spike of the layout** (GLaDOS, before any other code of the open shape): read and write of a field of the
  layout, with the Proxy behind the class against without it, x1 and x8 classes: no loss beyond the noise of the
  A/A pass; read and write of an added key: the estimate is 30 to 100 ns. If the fields lose, the layout goes back
  to the arbitration before anything is built on it;
- objects of K layouts in the shared container against the TYPES figures of the same K (x1 0.9 µs, x8 1.4 µs; read
  27 and 75 ns): no loss; an `update` around one write costs a root-field step within noise; a write among 10 000
  live objects costs what a write among 10 costs;
- a pending field costs a few ns on the writes of that field only; the other fields of its class pay nothing;
- a tracker created, tracked once and disposed: to measure against an autorun created and disposed; it must not
  cost more.

**The rule "declared models pay nothing for `observable()`" (decisions of Daniel, 2026-12-20; source
`~/dev/_perf-ravioli/MIXED-PROCESS-DESIGN.md`).**
1. The rule reads: **an `observable()` costs declared models no more than one more declared model does.** It no longer
   reads "the same speed as alone in the process", which does not hold even between two declared models.
2. A transient slowdown of about 10 ms, once, when a kind of object appears or disappears (V8 re-optimisation), is
   **accepted**.
3. The engine is **not duplicated** for `observable()`; the reorganisation of the node state (the same cost whatever
   the types) is in `ROADMAP.md` (commit `8d711b1`).

**Not in this lot.** The React connector (`observer`, `<Observer>`, `useLocalObservable`: Q7, a package of its own);
functions and getters turned into actions and computed properties; a top-level array, `Map`, `Set` or primitive
(wrap it in an object); a value held by reference (`observable.ref`, a `frozen` leaf); references between objects;
options of `reaction`; `when`; a way to move a nested object to the top level; the memory of types in a hydration.

### The root reconciled with an entry, and the free container: `reconcile`, `createFreeContainer` (normative for lots C68a and C68b; choice 68)

For a layer that puts a container back on a state it is given, and that keeps beside it a second tree made of plain
data computed again in full (Ravioli 2.0, lot R5: `restore` and `reset`, decision D4; the representation, decision of
Daniel of 2026-12-20). Two additions, both the reconciliation of "Assigning an entry" (choice 55) applied to a root:
**`container.reconcile(entry)`** on a container with a schema (rules RC1 to RC10; lot C68a), and **the free
container**, a container without schema whose root is one object, written whole and by its owner only (rules RC11
to RC30; lot C68b). **Not coded yet**: until the lots land, the rest of this document describes today's core. A
program that uses neither runs the code of today: the cost rules are in choice 68.

```ts
interface Container<M> {
  reconcile(entry: InputOf<M> | SnapshotOf<M>): void   // a write; a wire form (`getHydration().state`, typed `any`) is an entry too
}

createFreeContainer<T extends object = Record<string, unknown>>(options?: FreeContainerOptions<T>): FreeOwner<T>

interface FreeContainerOptions<T> {
  input?: T                    // the first content, an entry (RC14); default: an object without a key
  hydration?: Hydration        // or the hydration of a free container (ids kept); not both
  origin?: string; inverse?: boolean; alwaysEmit?: boolean; onError?: (e: unknown) => void   // as in section 3
}
interface FreeOwner<T> {       // what the creator keeps: the only way to write (RC12)
  readonly container: FreeContainer<T>
  reconcile(entry: T): void    // one root transaction: the root takes the content of the entry (RC13)
  applyBatch(batch: ReadonlyBatch): void
  writeStep(patches: ReadonlyBatch['patches'], entry: () => T): void  // one root transaction: patches, then the entry (RC31)
}
interface FreeContainer<T> {   // what the creator may hand out: no member writes
  readonly root: Free<T>
  readonly batchId: number
  readonly lastBatch: ReadonlyBatch | undefined
  readonly activity: 'rest' | 'computed' | 'waking' | 'transaction'   // as on `Container` (AC1 to AC4), of this container:
                                                                      // what `reconcile` or `writeStep` of the owner
                                                                      // called now would do (`'waking'`: queued, as
                                                                      // `applyBatch` is too). Since 2.0, provisional
  getSnapshot(): unknown
  getHydration(): Hydration
  subscribe(listener: (batch: ReadonlyBatch) => void): () => void
  autorun(fn: () => void): () => void
  computed<R>(fn: () => R, options?: { compare?: 'reference' | 'content' }): Computed<R>
  untracked<R>(fn: () => R): R
  tracker(onInvalidate: () => void): Tracker
}
type Free<T> =                 // `Observed<T>` (choice 57), read-only, without the keys that start with `$`
  T extends string | number | boolean | null | undefined ? T
  : T extends Date ? CrafterDate
  : T extends ReadonlyArray<infer U> ? List<Free<U>>
  : T extends Map<infer K, infer V> ? Map<K, Free<V>>
  : T extends Set<infer V> ? Set<V>
  : T extends object ? { readonly [K in keyof T as K extends `$${string}` ? never : K]: Free<T[K]> }
  : never
```

**Words.** A **free object** is an object of a free container: it has an id and keys, and no layout (nothing about
its keys is fixed by the value it was created with). The **kind** of what a key holds is one of: a string, a number,
a boolean, a date, `null`, an object, a list, a `Map`, a `Set`; and for a collection, the kind of its items (and of
the keys of a `Map`) once it has held one, as "Pending types" says of the collections of `observable()`. The
**owner** of a free container is whoever holds the `FreeOwner` that `createFreeContainer` returned.

**The root of a container with a schema: `container.reconcile(entry)`** (lot C68a).

- **RC1. The root takes the content of the entry**, by the rules of "Assigning an entry", the root being the node in
  place. The root is never replaced: `container.root` is the same object, with its id, its observers and its
  referrers, before and after, whatever the entry holds. It is the assignment the root lacked ("There is no
  assignment of the root"), and what that heading announced as "`restore` (D4, to come)"; the word `restore` stays
  Ravioli's, as `reset` (no term is shared between Crafter and Ravioli).
- **RC2. It is a write.** Inside a transaction of the container, at any depth (in `transaction`, in `hold`, in a
  queued one), it belongs to that transaction with the writes made before and after it: one commit, one batch, one
  wake phase; a nested transaction that is abandoned undoes it with the rest (T8, T10). Outside any transaction it
  throws `WRITE_OUTSIDE_STEP` and changes nothing. It returns nothing. Called twice in one transaction, the root
  holds the content of the last entry and the batch is the net of both.
- **RC3. The entry is a model entry of the type of the root**: an Input, a user snapshot (`getSnapshot()`), a wire
  form (`getHydration().state`, which carries the ids), or a mix of them. It is the **whole content**, read as an
  Input is: an absent list, map or set is empty, an absent nullable is `null`, an absent `frozen` is its `initial`,
  and a required key that is missing is `SCHEMA_ERROR`. Crafter keeps nothing of it and freezes nothing in it (the
  two exceptions of choice 55: a `frozen` value and an `opaque` value): changing it afterwards changes nothing.
- **RC4. The root in the entry.** The entry may carry `$id` at its top: the id of the root, and no other. Another
  `$id`, and one that is not a non-empty string, is `INVALID_VALUE` (the root is not replaced: an entry that names
  another node there is a state of another tree; the same content without that `$id` is accepted). The root named
  again below (by its `$id` or as an instance) is `INVALID_VALUE` when the top carries its `$id` too (a node named
  twice), `CYCLE` otherwise. The entry given as an instance: the root itself is no change, any other instance is
  `INVALID_VALUE`.
- **RC5. Below the root nothing is new.** Which node an entry is for (by `$id` wherever it stands, by place
  otherwise), the lists of models (by identity or by position), the lists of primitives (by value, Myers; by cell
  id in the `$list` form), the maps (by key), the sets (by value), the leaves (a `custom` object receives
  `hydrate(state)` when its text differs, an `opaque` marker keeps the value the field holds, a date of the same
  time keeps its object, a `$ref` is looked up at the end of the call) are those of choice 55, unchanged. So: an
  instance that the entry still names is the same object, with its id, its observers and its referrers; one that it
  no longer names leaves, dead at the commit; a `$id` that no instance holds is a node born with that id.
  **Given a wire form of the type of the root, the state afterwards is that wire form**: `getHydration().state`
  deeply equals the entry (ids, orders, `$keys` included). An entry without ids gives the content and not the ids:
  the snapshot is the one of a container created from it, the ids are those of the nodes that were kept and of
  the nodes the transaction minted.
- **RC6. Identical content is nothing**: no write, no batch, no number, no wake-up, nothing created, nothing dead
  (D7), and `hasNetChange()` is not moved by the call. One case to know, which is choice 55 and not this rule: a
  `frozen` field compared by reference (the default) is changed by an equal **copy**. A state that went through
  JSON is therefore a step for a model that has such a field, where the snapshot kept in memory, which holds the
  very values, is none; `compare: 'content'` on the field is the remedy (question 5 of choice 68).
- **RC7. What leaves.** The reconciliation is a sequence of ordinary writes of the transaction: its batch is the
  net change of the root transaction by the emission rule (section 6), the differences only, at the closest to
  what changed (a `replace` of a leaf, an `add`, a `remove`, a `move`, a `reorder`), numbered next, with its
  inverse when `inverse` is set. Nothing in a batch says that a root was reconciled. A replica applies it as any
  batch and keeps the instances the state still names. `hasNetChange()` read after the call answers for the
  transaction as it stands (NC1 to NC6). The commit checks are the usual ones, on the net result:
  `DANGLING_REFERENCE`, `REQUIRED_SLOT_VACATED`; a `nullify` reference to a node that leaves becomes `null` in the
  same batch.
- **RC8. Observers.** Nobody wakes before the commit of the root transaction; then one wake phase, by the net rule
  (the readers of a leaf, a length, an order, a place whose net value differs, and nobody else), with the observers
  of the atoms that the transaction reported changed (AT4): a reader of a field and of an atom runs once.
- **RC9. Errors.** Thrown by the call, and dooming the transaction like any write that fails (T13 to T16), so that
  nothing of a refused entry remains: `INVALID_VALUE` (what is not plain data, a value a field refuses, a node
  named twice, a `$id` of another type, a `$ref` without instance, RC4), `SCHEMA_ERROR` (a required key that is
  missing), `CYCLE`, `CROSS_CONTAINER_MOVE` (an instance of another container inside the entry), `DUPLICATE_ID`
  (under a key given by the caller: section 6, "Ids"). No new code.
- **RC10. Where it is not, and its type.** `reconcile(entry: InputOf<M> | SnapshotOf<M>): void` on `Container<M>`
  (a wire form passes as `any`). An `ObservableContainer` has no such member: its root is a list written by
  `observable()` and `destroy()`. The free container has its own, on its owner (RC13).

**The free container** (lot C68b).

- **RC11. `createFreeContainer(options)` returns the owner**, and `owner.container` is the container. The root is
  one free object, built from `input` (default: no key) as a container with a schema is built from its input: no
  batch, `batchId` 0, the ids minted with the key `0` (the root has rank 0, unless `input` carries `$id`); or from
  `hydration` (ids kept, `batchId` is its `batch`). Both given, or an `input` that is not a plain object, is
  `INVALID_VALUE`; a hydration that is not the wire form of RC23 is `BAD_PATCH`. `container.root` is the same
  object for the life of the container.
- **RC12. Written by its owner only** (the request K3 of Ravioli, for this container). `owner.reconcile`,
  `owner.applyBatch` and `owner.writeStep` (RC31) are the only writes. A `FreeContainer` has no `transaction`, `hold`,
  `held`, `create`, `applyBatch`, `update`, `observable`, `reconcile`, `hasNetChange` nor `createAtom`; nothing reaches
  the owner from the container or from one of its objects. So every write made otherwise throws `WRITE_OUTSIDE_STEP`
  and changes nothing: a key assigned (present or absent), `remove(obj, key)`, a mutator of a list, a `Map` or a
  `Set` (`destroy(obj)` is `INVALID_VALUE`: it takes a top-level object of an `observable()` container). The owner
  hands the container out and keeps itself. No check is made and no flag is read: there is no entry to refuse. **It is a
  rule of the API, not a wall** (ruled after the review of C68b, choice 68): the members of an object whose name
  starts with `$` (`$c`, `$id`, ...) and the private members of the container are the engine's, here as on every
  container of this document, and what is done through them is outside the contract.
- **RC13. `owner.reconcile(entry)` is one root transaction in which the root takes the content of the entry.** It is
  `transaction` in what this heading does not name: called while the observers of this container wake it is queued
  and runs after the phase (T26: the owner reads the result at `batchId` then); from the function of a computed it
  throws `TRANSACTION_IN_COMPUTED` (T27). It returns nothing. **The entry is read where it stands and nothing of it
  is kept**: Crafter keeps nothing of the entry and freezes nothing in it, and changing it afterwards changes
  nothing. It may be read more than once during the call, as an entry of a container with a schema is (choice 55:
  the names first, then the walk): a getter is read as a plain key at each read, and an entry whose getters do not
  answer the same at each read is not specified. (Until pass 1 of G6 this rule said "the entry is read once and
  copied: a getter is read once": that copy is part of what pass 1 measured above the bound. Provisional,
  question 8 of choice 68.)
  **A refused entry leaves nothing**: the transaction is undone whole (values, keys, kinds, ids, deaths), no batch,
  no number, nobody woken, and the `CrafterError` is thrown to the caller as it is. A call made from a getter of
  the entry is not specified.
- **RC14. What an entry holds.** The entry is a plain object (prototype `Object.prototype` or `null`): anything else
  (an array, a `Map`, a primitive, `null`) is `INVALID_VALUE`. Each of its own enumerable string keys holds:

  | value of the key | what the key holds | reading it gives |
  |---|---|---|
  | a string, a finite number, a boolean | that leaf | the value |
  | `null` | `null` (RC16) | `null` |
  | a valid `Date`, a `CrafterDate` | a date (section 5, "Date") | a `CrafterDate` |
  | a plain object | a free object, with its id (RC18) | that object |
  | an array | a list: its items are primitives of one kind, or plain objects (free objects, each with its own keys) | a `List` |
  | a `Map` | a map: its keys are all strings or all finite numbers, its values follow the rule of list items | a `Map` |
  | a `Set` | a set of primitives of one kind | a `Set` |
  | `undefined` | nothing: the key is absent | `undefined` |
  | a free object of this container (an instance) | that very node, moved here, its content not touched (choice 55) | the same object |

  Anything else is `INVALID_VALUE`: a function, a symbol, a bigint, a class instance, `NaN` or an infinity, an
  array inside an array, an item that is `null` or `undefined`, items of two kinds, a date as an item of a
  collection, a `Map` whose keys are of two kinds, a `List`, a `Map` or a `Set` instance of any container other
  than the one in place (the message says to give a copy: `getSnapshot(list)`), a key that starts with `$` other
  than `$id`, a key `__proto__`, and a key that `Object.prototype` defines (`toString`, `constructor`, ...: they
  read what they read on any object). A model instance or an observable object of another container is
  `CROSS_CONTAINER_MOVE`. There is no schema: never `SCHEMA_ERROR`. A wire form is not an entry here (a `$list`
  key is a key that starts with `$`): a hydration is given at creation.
- **RC15. Keys come and go.** The keys of a free object are those of the entry it last took. A key that the entry
  lacks (or gives as `undefined`) disappears; a key that the object lacked appears. Reading an absent key gives
  `undefined` and registers the reader on the presence of that key in that object: it wakes when the key appears,
  when it disappears, and at the writes of its value while it exists; a key that appears on another object wakes
  nobody. `keys(obj)` gives the keys: **those the object keeps stay where they are, the new ones go to the end in
  the order of `Object.keys` of the entry** (a record carries no order: the rule of a map, choice 55); the same
  keys given in another order are no change. It registers its reader on the set and on the order of the keys, not
  on a value. `getSnapshot(obj)` holds the keys in that order, without `$id`. `key in obj`, `Object.keys(obj)`,
  spread and `JSON.stringify(obj)` are not specified, as on every instance of this document: `obj.k !==
  undefined`, `keys(obj)` and `getSnapshot(obj)` are the reads.
- **RC16. `null` at any key.** A key may be `null` in any entry, whatever it held, and may take any value after
  it. A key that is `null` is present: `keys(obj)` lists it and the snapshot holds `k: null`.
- **RC17. A kind may change.** Nothing fixes the kind of a key. When an entry gives a key a value of the kind it
  holds, the value is reconciled in place: a leaf is written if it differs, an object by RC19, a collection by
  RC20 and RC21 (the same collection instance before and after). When the kind differs, **the key is replaced**:
  what it held leaves (an object or a collection is detached, dead at the commit, RC27; an object that the entry
  names elsewhere by its `$id` is moved there instead) and the new value arrives **at the same rank among the
  keys**. `null` is a kind (RC16). A collection whose entry holds items of another kind than its own (numbers then
  strings, primitives then objects, another kind of `Map` keys) is of another kind: it is replaced; a collection
  that never held an item takes the kind of the first one in place, and one that was emptied keeps its kind
  ("Pending types": nothing unfixes it). The readers of the key wake once; a reader of `keys(obj)` alone does not
  (the set and the order of the keys are the same).
- **RC18. `$id` is the identity of a free object.** A plain object of an entry, the top one included (RC19), may
  carry `$id`, a non-empty string (anything else there: `INVALID_VALUE`). The object born for it has **that id**:
  `idOf(obj)` gives it, `list.getById($id)` finds it in its list, and the paths of the patches carry it. It is not
  a key: neither `keys(obj)` nor the snapshot holds it, and `Free<T>` has no such member (RC28: `obj.$id` does not
  compile). **What `obj.$id` reads at run time is not specified**; `idOf(obj)` is the read. (Until the review of
  C68b this rule said "`obj.$id` reads `undefined`". The object a developer holds is the engine's node, and its
  id is one of the node's own members: provisional, question 7 of choice 68.) Without `$id` the object
  takes a minted id, `<origin>:<key>:<rank>` (section 6, "Ids"; the key is `batchId + 1`). Given and minted ids are
  one space, unique among the objects alive in the container: an id minted for a new object that meets one a live
  object holds takes the next free rank (section 6, "Ids"; `FREE-RANK.md`, FR7); the owner gives the container an
  origin that no `$id` it gives begins with.
- **RC19. Which object an entry is for** is the table of choice 55, "Which node a model entry is for", with one type
  for every object: without `$id`, the object in place when the entry names it nowhere (else a new object); the
  `$id` of the object in place: that object; the `$id` of another object of the container, **wherever it stands**
  (another list, a key, under another object): that object, moved here, which then takes the content; a `$id` that
  no live object holds: a new object born with that id. The names are those of the whole entry, read first
  (choice 55, "A node that the entry names is never matched by place"). **The same `$id` twice in one entry is
  `INVALID_VALUE`**, wherever the two stand and also when no object holds it; **its message gives the `$id` and the
  two places**, each as the path of keys from the top of the entry (a position in an array, the key in a `Map`:
  `/open/0` and `/done/2`). The root: the top of the entry may carry the `$id` of the root and no other
  (`INVALID_VALUE`); the root named below is `CYCLE` (`INVALID_VALUE` when the top names it too), as RC4.
- **RC20. Lists**, as choice 55. Of objects, **by identity** when at least one item carries `$id` or is an
  instance: each named item is its object, wherever it stood, in the order of the entry; an item without `$id` is
  a new object at every reconcile; the occupants that no item names leave. **By position** when no item names an
  object: item `i` goes to the occupant of position `i`, which stays and takes its content; the list grows and
  shrinks at its end. Of primitives, **by value** (Myers, choice 60). An empty array empties the list.
- **RC21. Maps and sets.** A `Map` by key: each key of the entry is set (a primitive in place, an object by RC19
  against the occupant of the key), the keys the entry lacks are deleted, and the map reads in the order of the
  entry (a `Map` carries its order, as the `$map` form does). A `Set` by value, in the order of the entry.
- **RC22. Only what differs is written, and only its readers wake** (D7, the net rule). An entry equal to the
  content is nothing: no batch, no number, no wake-up, nothing created, nothing dead. An item that only changes
  place wakes the readers of the places and of the order, not the readers of its keys; an object that is kept or
  moved keeps its readers, and wakes one only if a value it read differs.
- **RC23. Wire form and hydration.** `getHydration()` is `{ batch, state }`, `state` the wire form of the root. A
  free object is `{ "$id": "<id>", "$added": [ { "$key": "<key>", "value": <wire> }, ... ] }`: its keys in their
  order, `$added` absent when it has none (the form of the added keys of choice 57: a free object is an object
  whose layout is empty). `value` is the leaf as is, `null` for a key that is `null` (in a free container a `null`
  there is never a place that waits for a `move`: such a key is simply not in `$added`), `{ "$custom": "Date",
  "state": <ms> }` for a date, the wire form of the object, or `$list`, `$map` (with `$keys: 'number'` for number
  keys), `$set` (section 6). There is no `$nullable`. The user snapshot drops `$id` and gives the keys as plain
  members.
- **RC24. Patches: what a listener of `subscribe` receives.** One batch per reconcile that changed something, after
  the commit and before the observers wake, built only when a listener is subscribed or `alwaysEmit` is set (the
  number advances either way); none for a reconcile that changed nothing or was refused. The emission rule of
  section 6 applies as it is, the paths starting at the root (`pathOf(root)` is `''`): **the keys of a free object
  are emitted as the keys of a map are** (as the added keys of choice 57).

  | change | patches |
  |---|---|
  | a key appears | `add <path of the object>/<key>`, `value`: the leaf (`null` included) or the wire form, `after`: the key at its left, or `null` |
  | a key disappears | `remove <path of the object>/<key>` |
  | a leaf takes another value of its kind | `replace <path>/<key> <value>` |
  | a key takes a value of another kind (RC17), or another object than the one it held | `remove <path>/<key>`, then `add <path>/<key>` with `after` (the rank is kept); never a `replace`. An object that leaves the key for another place, or comes to it from one, has its `move` in place of that `remove` or of that `add` |
  | an object kept that changes place (RC19) | the `move` patches of section 6, through the limbo; a key it leaves empty has no `remove` of its own (choice 59, rule 8) |
  | the items of a list, the keys of a map, the members of a set | as in any container: `add` with `after`, `remove`, `move`, `reorder` (choice 52), `keys: 'number'` on the first key of a number map (choice 59, rule 6) |

  The inverse is the same rule swapped. A reconcile never emits a `reorder` at the path of an object (RC15 moves no
  key).
- **RC25. Replica.** `createFreeContainer({ hydration, origin })`, then `owner.applyBatch(batch)` (section 3: one
  root transaction that builds no batch of its own, the observers wake, then the listeners receive the batch as
  is). After each batch the hydrations of the source and of the replica are equal as JSON, ids included.
  `BATCH_GAP` as everywhere. `BAD_PATCH`, nothing changed: an `add` of a key the object has, a `remove` or a
  `replace` of a key it lacks, a `replace` whose value is of another kind than the key holds (a change of kind is
  `remove` then `add`), a node wire in a `replace`, and every form a free container never emits (`$nullable`,
  `$ref`, `$opaque`, another `$custom`, a member of an object beside `$id` and `$added`). The hydration of a free
  container given to `createObservableContainer`, and the reverse, is `BAD_PATCH`. A replica is a free container
  like another: its owner may reconcile it, which is a local step (section 3, "A replica").
- **RC26. Readers.** `autorun`, `computed`, `untracked` and `tracker` of a `FreeContainer` are those of section 5,
  bound to it. **An observer follows one container**: made with a free container it records the reads of that
  container only, and is woken by nothing else (not by the container with a schema that the same layer owns). What
  an observer throws when it wakes follows "Autorun errors": to `onError`, else rethrown to the caller of
  `reconcile` (or of `applyBatch`) once every observer ran; the content stands.
- **RC27. What leaves is dead.** An object that no entry names any more, an object or a collection replaced by a
  change of kind, a collection whose key disappears: detached in the transaction, dead at its commit with what it
  holds (`isAlive` is `false`, any access is `DEAD_INSTANCE`, its readers are released). A refused reconcile gives
  everything back. A `$id` that died may come back in a later entry: it is a new object with that id.
- **RC28. Typing.** `createFreeContainer<T>` types the root as `Free<T>` and the entries as `T`: a name that `T`
  lacks does not compile, read or reconciled; a key of `T` that starts with `$` (`$id`) is not a key of `Free<T>`;
  an optional key of `T` reads `| undefined`; every key is `readonly` (a write does not compile, and throws at run
  time: RC12). The types do not follow the content: when an entry of another shape than `T` is given through a
  cast, the runtime follows the entry (RC15 to RC17). A `List` of a free object is typed as any `List` (its
  mutators compile and throw).
- **RC29. With a held step** (choice 67). `container.reconcile` inside `hold` is a write of the held transaction:
  the step is held, released or undone by HS1 to HS17 as any step (undone, the instances it removed are alive
  again, the same objects, and those it created are dead). A `reconcile` made in another transaction while a step
  is held is a root transaction like another: it closes the undo (HS8). A free container has no `hold`: its
  `getHydration()` never throws `STEP_HELD`, and a step held, released or undone on another container neither
  delays nor moves anything of it (two containers share nothing).
- **RC30. Not in this lot.** For the root of a container with a schema: the epochs of D5 (Daniel, 2026-12-20), the
  buffer of recent steps of D4 and a way back by the inverse batches; `reconcile` on an `ObservableContainer`. For
  the free container: `hold`, `hasNetChange` and atoms; a transaction of the owner that holds more than one
  reconcile; a wire form as an entry; a write of one key by the owner; `reaction`; a free object inside an
  `observable()` container or a container with a schema, and the reverse; references between free objects;
  `frozen`, `opaque` and `custom` values. **A container with a schema whose transactions are opened by its owner
  only** (the other half of the request K3) is not in this choice: it keeps a choice of its own (choice 68, "K3").
  That choice is choice 74 (the option `owned`; coded in 86de1d1).

**The joint write** (asked by `SK37` of `packages/ravioli-next/spec/VIEWS.md`; the name is provisional).

- **RC31. `owner.writeStep(patches, entry)` is one root transaction: first the patches, then the root takes the
  content of what `entry()` answers**, as by `reconcile` (RC13 in all that this rule does not name; it returns
  nothing). The patches are judged in order as `applyBatch` judges those of a batch: the forms of RC25, and the
  applier-side rule of section 3: no node id is removed and added again, and no patch is placed at or under a node that
  a patch of the same call added. The limbo is empty at the end of the patches. `patches` that is not an array is
  `BAD_PATCH`. They carry no `id` and no `epoch`, the step takes the next number of the container. **An empty list is
  allowed**: the step is then the entry alone. `entry` is called once, inside the transaction, and reads the content as
  the patches left it. One batch, built by RC24 from the net change of the whole step (it is not the patches given),
  one wake phase; a net change of nothing gives no batch and no number. A node a patch adds has the ids of its wire; a
  node the entry makes is minted with the key of this step, `batchId + 1`, its ranks from 0. A kind of keys that the
  patches fix and that the entry empties in the same step is not fixed ("Pending types": fixed by what the commit
  keeps): the map carries no `$keys`, where `applyBatch` then `reconcile` would leave it; and the inverse of a joint
  step, as of any step, does not unfix a kind.
  **All or nothing.** A refused patch, an `entry` that throws, an entry that is refused: the step is undone whole, no
  batch, no number, nobody woken. A refused patch is `BAD_PATCH`, and `entry` is then not called. **What `entry` throws
  is thrown as it is**, whatever it is, a `CrafterError` of code `BAD_PATCH` included; the refusal of its content is
  thrown as by `reconcile`, never `BAD_PATCH`. So a patch was refused when the code is `BAD_PATCH` and `entry` was not
  called.
  **A queued call that is refused** (called while the observers wake) goes to `onError` (T26), with what a direct
  call would have thrown; its caller got `undefined`. A write of the owner made from inside `entry` (`reconcile`,
  `applyBatch`, `writeStep`) is not specified.

## 6. Wire form, patches, batches

### Wire form (the JSON with ids)

- leaf (`str`, `num`, `bool`, `null`, `frozen` value): as is;
- `opaque`: `{ "$opaque": "<name>" }` (or `null`); `custom`: `{ "$custom": "<name>", "state": {...} }` (key renamed from `etat`, Daniel 2026-12-17);
  `date`: `{ "$custom": "Date", "state": <milliseconds> }` (or `null`; choice 56);
  reference: `{ "$ref": "<id>" }` (or `null`);
- model: `{ "$id": "<id>", "<prop>": <wire>, ... }`;
- list: `{ "$list": [ { "$id": "<id>", "value": <wire> }, ... ] }` (for a model item `value.$id === $id`);
- map: `{ "$map": [ { "$key": "<key>", "value": <wire> }, ... ] }` in insertion order;
- map with number keys (choice 56): the same, with `"$keys": "number"` beside `$map` (the key is absent for text
  keys, the default; an empty number map carries it too), and each `$key` is **the text of its number**
  (`String(key)`): `{ "$map": [ { "$key": "1", "value": <wire> }, { "$key": "2.5", "value": <wire> } ], "$keys": "number" }`.
  So a key is written the same way wherever it appears (wire form, path segment, `after`, `order`), and `$keys` says
  that these texts are numbers. A wire form whose `$keys` disagrees with the schema, or a `$key` of a number map that
  is not the text of a finite number in its canonical form (`String(Number(k)) === k`), is `BAD_PATCH`;
- set: `{ "$set": [ <primitive>, ... ] }` in insertion order;
- in an observable container only (section 5, "Observable objects without schema", "Wire form and hydration";
  choice 57): the root is a `$list` of the top-level objects; an object may carry `"$nullable": [ "<field>", ... ]`
  (its fields created as `null`) and `"$added": [ { "$key": "<key>", "value": <wire> }, ... ]` (its added keys, in
  insertion order), each absent when empty; the wire form is then read without a schema.

`getHydration().state` is the wire form of the root. The user snapshot is the wire form with `$id` removed and
the collection wrappers unwrapped (the user snapshot of a number map is a record whose keys are the texts of the
numbers, without `$keys`; a JavaScript record lists integer-like keys first, so the snapshot of a map does not carry
the order of such keys: the wire form does). The core reads the wire form **with the schema** (so a `frozen` value that holds
`$id`, `$ref` or `$opaque` keys is plain data). The test tool `toUserSnapshot` in `test/replay/tools/applier.ts` is
normative only for the schemas the replay generates (no `$` key inside `frozen` values); it reads keys without a schema.
Ids are non-empty strings, unique among the instances alive in the container, and **deterministic** (decision (A) of
Daniel, 2026-12-17). Consumers never parse them; the exact form below is normative only so that the same step
recreates the same ids.

### Ids

- **Form**: `<origin>:<key>:<rank>`. `origin` is the container option (default `o`), `key` is the step key
  (`String(key)`, so `1` and `'1'` give the same id), `rank` is a decimal integer from 0 without leading zeros.
  In `origin` and in `key`, `\` is written `\\` and `:` is written `\:`, so two different triples never give the same
  id. Example: origin `a:b`, key `k\1`, rank 2 gives `a\:b:k\\1:2`.
- **Rank**: counter of the ids minted by one root step, restarting at 0 at each root step. A nested step shares the
  root step's key and counter. Every id the step mints takes the next rank in creation order: each `create` (the
  instance first, then the models nested in its input, so the ranks of one `create` are contiguous) and each cell
  of a primitive list item the step adds. The rank is not a count of live instances: a created instance that is
  never attached or that later dies still used its rank.
  In a root step opened with no key, a rank whose id is already held is passed over: the step takes the next rank,
  and the next, until the id is free (`FREE-RANK.md`, FR1 to FR4). "Held" means a live instance of the container
  for a node, a cell of that list for a list of primitives. A mint for an entry also passes over the ids the
  entry names (FR11). So ranks stay in creation order, with holes.
  An **entry** (section 5, "Assigning an entry"; choice 55) mints an id for each node and each primitive cell it
  makes Crafter create, in the order the entry is read: a node before the nodes nested in it, the props in the order
  of the type, the elements in the order of the entry (the first reading of an entry, which only collects its names,
  mints nothing). A node that an entry keeps or moves uses no rank, and a node
  born with the `$id` its entry carries uses none either (nothing is minted for it). Which nodes are kept depends on
  the state, so the ranks do too: the same step on the same state mints the same ids.
- **Key**: `step(fn, { key })`, else `batchId + 1` at the start of the root step. An empty step consumes no batch
  number, so two consecutive steps may share a default key; that is harmless, since with no key an id still held is
  passed over (**Rank**). Under a key given, it is harmless as long as the first left no live instance (a step that
  created something kept has a batch, so a default key moved on).
- **Construction**: the tree built by `createContainer` from an `input` (or from the defaults) is minted like a step
  with key `0` (the root has rank 0); a default key is never 0 (batch numbers start at 1), a caller may give 0 and
  take the consequence below. A hydration mints nothing.
- **No trace**: a refused step leaves nothing: no counter moves, no id is retired. The next step with the same key
  (a replay after a refusal, or a later step given the same key) mints the same ids again, without conflict. With no
  key, the same step on the same state finds the same ranks held and takes the same ids. In a nested step that fails
  the root step is doomed (section 4), so the ranks it used are gone with it.
- **Duplicate**: under a key given by the caller, `create` throws `DUPLICATE_ID` if the id it mints is the id of an
  instance still held by the container (attached, or detached earlier in the step and not yet dead). This dooms the
  step like any mutator error, so resending a step already accepted (same key, same creations) is refused, the state
  unchanged, no batch. With no key nothing fails: the step takes the next free rank (**Rank**). An id that is given
  (`$id`, a wire form, a patch) is never changed.
- **Replica**: a replica never mints (`step` is refused, `create` needs a step). Its ids are those of the wire
  forms and patches it receives, so they equal the source's, whatever its own origin.
- **Origins**: two containers with different origins never share an id. Two containers with the same origin mint the
  same ids for the same key, on the same state; that is wanted (replaying a proposal with the same key) and it is up
  to the caller to give one origin to one writer.

### Paths

JSON Pointer (RFC 6901 escaping `~0`, `~1`). A segment is the **key of the element**: the prop name in a model, the
element id in a list, the key in a map, `String(value)` in a set. In a map with number keys (choice 56) the segment
is `String(key)` and the receiver reads it back with `Number`, which is exact for every finite number; a segment that
is not the canonical text of a finite number (`01`, `1.0`, `-0`, `NaN`, `abc`, the empty segment) is `BAD_PATCH`, and
so is such a key in `after` or in an `order`. Positions never appear in a path. The temporary
holding zone is `/$limbo/<n>` (`n` any distinct non-negative integer within one batch); it exists only inside a batch
and is empty again at its end.

### Place of a node: `pathOf`, and the content equality `sameContent` (normative for lot P0 of the incremental views plan; choice 65)

Two additions to the public entry, outside the write path. Neither takes part in a step, emits a patch, wakes an
observer or changes a class of the engine. Ravioli 2.0 needs the first to know under which path the patches of a
collection arrive (and to name a read in its messages), and the second to share with Crafter one equality.

**`pathOf(node): string | undefined`** (a function exported by the package, as `idOf`).

- **What it returns.** The place of the node in its container, as the string that the patches of its container carry
  for it (section 6, "Paths"): JSON Pointer, each segment the **key of the element** (the prop name in a model, the
  **id** of the element in a list, the key in a map), `~` and `/` escaped as `~0` and `~1`. **Never a position**: the
  path of the third element of a list is `/todos/<its id>`, not `/todos/2`, and it does not change when an element
  before it is removed. So `pathOf(node)` is the `path` of an `add` or a `remove` of that node, and the prefix of the
  `path` of every patch about something under it. The root instance of a container is `''` (the empty string: the
  whole document, as in RFC 6901). A list, a map or a set that is the value of a field is `/<field>` (a list of a
  model nested in another: `/pinned/tags`), as the `path` of a `reorder` of that list.
- **Which nodes.** A model instance, a list, a map or a set of a container (including the instances of an
  `observable()` container, where the path starts at the top-level object: `/<id>` and `/<id>/<key>...`, as in the
  batches of section 5, "Observable objects without schema"). The number-key rule of section 6 applies to a map: the
  segment is `String(key)`.
- **Anything else** (a primitive, `null`, `undefined`, a plain object or array that is not a node, a `Date`, a
  `CrafterDate`, a function, a node of another library) throws `INVALID_VALUE`, as `idOf`.
- **A dead node throws `DEAD_INSTANCE`**, as `idOf` and every read of a dead instance: a removed node is dead from
  the commit, with its whole subtree (the descendants of a removed node too).
- **A detached node returns `undefined`**, and throws nothing: a node that is alive but sits nowhere in the tree
  of its container, which happens only inside a transaction (an instance made by `create` and not yet attached; a
  node removed from its place earlier in the same transaction, which is alive until the commit). It is never a path
  of a limbo, and never the place it had before. After the commit such a node is dead (`DEAD_INSTANCE`) or attached
  (its path).
- **Inside a transaction it reads the state of the transaction**, as every read does: a node moved in the
  transaction answers its new place at once; a nested transaction that is abandoned gives its place back (section 4,
  "Transactions and nesting"). The answer is the place **now**, not the one of the last batch.
- **It is not a tracked read.** Inside an autorun or a computed it subscribes to nothing and wakes nothing: it is a
  tool for routing and for messages, not a value to react to. (A reader that wants to be told when an element moves
  reads what it needs of the element.) It runs no user code and creates nothing.
- **Cost.** One walk from the node up to the root, `O(depth)`; no allocation other than the string.
- **Replica.** The same: a replica answers the paths of the wire forms and patches it received.
- **Typing.** `pathOf(node: unknown): string | undefined`. The `undefined` is typed, so that a caller must handle a
  detached node. (The parameter is `unknown`, as the check is made at run time and the node types of the Instance
  family have no common name.)

**`sameContent(a, b): boolean`** (a function exported by the package; the equality of "Compared by content", section 5,
exported as it is: **one function, one rule**, shared by `computed(fn)`'s default comparison, by the views of Ravioli
and by any caller).

- **The rule is the one already written, unchanged**, section 5 "Compared by content": the same reference stops at
  once (`Object.is`) and nothing is walked; arrays (same length, each element equal in order) and plain objects
  (same own enumerable string keys in the same order, each value equal) are walked; **any other value is a leaf**,
  compared by `Object.is` with `0` and `-0` equal; so `NaN` equals `NaN`; **instances by identity**: a model node, a
  list, a map or a set of a container, a `Date`, a `Map`, a `Set`, a class instance and a function are equal only
  if they are the same one; a plain object with an **accessor** on an own enumerable string key is a leaf, and the
  accessor is never called; an array is its length and its elements, read by an ordinary read (its other own keys
  are never read); a **cyclic** value does not overflow the stack and a revisit counts as **different**.
- **It is symmetric** for every value that holds no accessor, no cycle and no `Proxy` (`sameContent(a, b)` equals
  `sameContent(b, a)`), and **reflexive** (`sameContent(x, x)` is `true`, for every `x`, a cyclic or accessor
  one included, by the first rule).
- **It runs no user code** and writes nothing, outside the two documented limits of section 5 (a `Proxy`, an accessor
  on an array index): it may be called inside a step, a computed or a reader, and it is not a
  tracked read (it reads plain data, not nodes; the content of a model node is never walked).
- **Arguments of any kind**: it never throws on a value outside those two limits (a primitive, `null`, `undefined`, a node, a dead node:
  a dead node is a node, compared by identity, no `DEAD_INSTANCE`). It takes exactly two arguments; the third and the
  options of a later version do not exist.
- **It is the function the content computed calls**, not a copy: a test that changes what it answers changes what
  `computed(fn)` wakes (the same cases give the same answers in both: choice 65).
- **Typing.** `sameContent(a: unknown, b: unknown): boolean`. It is not a type guard.

### Patches

```ts
type Patch =
  | { op: 'add';     path: string; value: Wire; after?: string | null; keys?: 'number' }
  | { op: 'remove';  path: string }
  | { op: 'replace'; path: string; value: Wire }
  | { op: 'move';    from: string; path: string; after?: string | null }
  | { op: 'reorder'; path: string; order: string[] }
```

`reorder` is an operation of Crafter, outside RFC 6902 (plan, Q1: new operations are allowed); it is part of the
published `Patch` type (choice 52). `keys: 'number'` is carried by one `add` only, in an observable container: the
one that brings the first key of a map whose keys thereby become numbers (section 5, "Observable objects without
schema", "Map keys"; choice 57). A container with a schema never emits it and refuses it (`BAD_PATCH`).

- `after` is mandatory for `add` and `move` into a list, a map or a set (`null` = at the head, else the key/id of
  the left neighbour, which exists at that point of the batch); it is absent otherwise.
- `add` puts a **node** (model, list, map, set wire) or a collection element at `path`. The target model field must be
  empty (`null`) or the collection must not hold that key. `add` of a leaf into a model field is never emitted:
  leaves use `replace`. One exception, for the objects of `observable()` only (choice 57): a key added after creation
  is an `add` at `<path of the object>/<key>`, with `after`, whatever its value, and its removal is a `remove` that
  takes the key away (the added keys of an object are emitted as the keys of a map are).
- `remove` of a collection element deletes it; `remove` of a **model field** that holds a node leaves the field
  `null` (a transient state inside the batch; a later `add`/`move` refills it).
- `replace` sets a leaf (model field of a leaf type, or the `value` of a primitive list/map element). It is used on
  a node in one case only (choice 62, which amends choice 9): a **model field** whose node leaves for good and is
  replaced by a node born in the same step, `replace <path of the field> <wire of the new node>` ("Replacing a node",
  below). Never otherwise: not on a list element, not on a map value, not with `null`. A reference or custom or
  opaque change is a `replace`. A reference set to `null` by `nullify` is
  `replace <path> null`.
- `move` takes the node at `from` (or `/$limbo/n`) and puts it at `path` (or `/$limbo/n`), keeping its identity.
- A set element: `add /<set>/<String(value)>` with `value` the primitive, `after`; `remove`.
- `reorder` gives the collection at `path` (a list, a map or a set) a new order. `order` holds the keys of **all** the
  elements the collection holds at that point of the batch, each exactly once, in the new order: after the patch the
  collection reads exactly as `order` says. A key is what the path segment of the element would be, **before** the
  RFC 6901 escaping (as in `after`): the element id in a list (in a list of primitives, the id of the cell: the `$id`
  of its wire entry), the key in a map, `String(value)` in a set. Nothing else changes: same elements, same
  instances, same ids, same values, same length; nothing is created, nothing dies. It has no `from`, no `after`, no
  `value`. `order` is a plain array that belongs to the batch (never a live view of the collection: a later step
  does not change it).
- `reorder` on a JSON copy of the wire form: the array under `$list`, `$map` or `$set` is rearranged so that its entry
  number `i` is the entry whose key (`$id`, `$key`, `String(entry)`) is `order[i]`; the entries themselves are
  untouched. A consumer that keeps the order of a collection as an array of keys replaces that array by `order`.

### Emission rule (normative; from the plan)

For one sealed batch, with the "tree before" and the "tree after" (published nodes only):

1. **Detach**, from the deepest to the shallowest node of the tree before: a node that is moved gets
   `move <old path> -> /$limbo/<n>`; a node that leaves the tree for good gets `remove <old path>`, **unless its
   model field receives a node born in this step** ("Replacing a node", below; choice 62): it then gets nothing here.
2. **Attach**, from the shallowest to the deepest node of the tree after: a node held in the limbo gets
   `move /$limbo/<n> -> <final path>`; a node born in this step and published gets `add <final path>` with its final
   wire (nested ids included), **or `replace <final path>` with that same wire when it takes, in a model field, the
   place of a node that left for good** (choice 62); in a list, map or set, left to right with
   `after: <left neighbour key>` (`null` at the head).
3. **Order**: one `reorder <final path>` for each list, map or set whose change of order takes the `reorder` form
   (next heading), with the keys of **all** its elements in the order of the tree after (residents and arrivals
   alike). At that point every collection sits at its final path and holds exactly its final elements. These patches
   concern different collections and do not depend on one another; their order among themselves is not specified.
4. **Values**: `replace <final path> <value>` for each leaf whose net value changed (and was published before and after).
5. **Nothing** for what is published neither before nor after, nor for what lies under an `add` (the `add` carries the
   final state, **without the existing nodes that wait in the limbo**: those are placed by phase 2, one `move` each,
   after the `add` that holds their new parent, since the attach is top-down; a model field of the newborn that will
   receive a waiting node is `null` in the `add` value, and a list or map that will receive one simply lacks it). An empty result is no batch and no
   number.

A node that is only reordered inside the same collection is a move (via the limbo), unless its collection gets a
`reorder` (next heading): then it gets nothing of its own. A list element whose neighbours
changed but which did not move gets nothing. A reference value is sent as `replace` in phase 4 (after its target
is placed); moving a target emits nothing for its referrers.

The **inverse** (`batch.inverse`, only when `inverse: true`) is the same rule with "before" and "after" swapped:
applied to the state after the step, it gives back the state before, ids and positions included, on a JSON copy.
The choice between moves and `reorder` is the same in both directions (the residents are the same, and `r` and `m`
below do not change when the two orders are swapped), so the inverse carries a `reorder` for exactly the collections
for which `patches` carries one: at the path the collection has in the tree before, with the keys of all the elements
it held before the step, in the order before. It comes, as in phase 3, after the patches that take away what the step
had brought into the collection and bring back what it had taken out.

### Replacing a node: `replace` on a model field (normative for the `instance assignment` lot; choice 62)

Decision of Daniel (2026-12-20): the observers of a field whose node is replaced by an instance are told by **one**
`replace` patch. Contract by the design arbiter; until the code of the lot lands the emitter writes `remove` then
`add`. The rule for the readers is section 5, "Assigning an instance"; this heading is the patch.

**When.** For one sealed batch, a model field is **replaced on the wire** when all of these hold:
- its type is a model (nullable or not); a field of a list, map or set type is never concerned (its collection is
  never replaced), nor an added key of an object of `observable()`, which is emitted as the key of a map;
- in the tree before, it holds a published node that leaves the tree for good (dead after the commit);
- in the tree after, the same field of the same parent node holds a published node **born in this step** (the parent
  may have moved: the field is named by its final path).

Then phase 1 emits no `remove` for the old node, and phase 2 emits `replace <final path of the field> <value>` at
the point where it would have emitted the `add`, with the value that `add` would have carried: the final wire of the
new node, nested ids included, without the existing nodes that wait in the limbo (phase 2 places them afterwards, one
`move` each, as under an `add`). A node moved out of the old node gets its `move` to the limbo in phase 1, as
always; nothing else is emitted for what lies under the old node, nor under the new one. In every other case the
rule is the one of before: a node that was moved in (not born in the step) is `remove` then `move`; a field that was
`null` gets an `add`; a field that becomes `null` gets a `remove`; an element of a list and a value of a map that
are replaced get `remove` then `add` with `after` (`set`, `replaceAt`, `map.set`). **(decision of Daniel,
2026-12-20, on the arbiter's proposal:** the single `replace` is for a model field only; in a list and in a map,
replacing an element stays `remove` then `add`, so that whoever follows the composition of the collection (an
iteration, a `filter`, a `find`, a consumer of patches) always sees it change. Besides, the path of a model field
names the place, so one patch can say "another node here"; the path of a list element names the occupant by its id,
and in a map the `add` carries the rank of the key.**)**

The **inverse** is the same rule with before and after swapped: `replace <path of the field in the tree before>
<wire of the old node as it was before the step>`. With `p.weapon = c.create(Weapon, ...)` in the first step of a
container of origin `o` (the old weapon has the id `w`):

```
patches:  replace /weapon  { $id: "o:1:0", name: "sword", damage: 10, grip: { $id: "o:1:1", color: "red" }, ... }
inverse:  replace /weapon  { $id: "w",     name: "axe",   damage: 10, grip: { $id: "g",     color: "red" }, ... }
```

The patch is emitted whatever the two contents: equal content is still another node, with another id.

**Applying it** (`applyBatch`, and any applier on a JSON copy of the wire form). A `replace` whose value is the wire
of a node applies when all of these hold:
- `path` leads to a model field whose type is a model, and that field holds a node at that point of the batch (on an
  empty field the operation is `add`);
- `value` is a wire of the type of the field: a model wire with its `$id`, read with the schema as the value of an
  `add` is;
- no instance alive at that point of the batch holds an id that `value` carries, the node being replaced and its
  descendants included (an id never leaves and comes back in one batch; an id that died in an earlier batch is
  accepted, as for an `add`);
- `path` is not at or under a node that the same batch added or brought by a `replace` (section 3; under a node
  placed from the limbo it is legitimate). The node brought by a `replace` counts as a node added by the batch for
  every later patch.

Otherwise it is `BAD_PATCH` and the whole batch is refused, nothing changes. `replace <node field> null` stays
`BAD_PATCH` (a node leaves a nullable field by `remove`), and so does a `replace` with a node wire on a leaf field,
on a collection field, on a list element or on a map value. Applied: the node the field held is dead at the end of
the batch with what it still holds (what an earlier patch moved out of it is not concerned), and the field holds a
new instance built from `value`; a `$ref` inside `value` is resolved at the end of the batch. On a JSON copy, the
member of the field is replaced by `value`. An applier that knows `replace` only for leaves must refuse the batch,
never skip the patch. `remove` then `add` at the same field in one batch still applies, as before.

**Observers.** The form of a batch changes nothing but the batch: producer and replica wake by the net rule of
section 5 ("Assigning an instance", H5 to H12, H16), with one `replace` or with `remove` then `add`: every reader
that read the place wakes, and a reader that holds the old node wakes only if a thing it read differs.

### Reordering inside a collection: `move` or `reorder` (normative; choice 52)

The emitter, not the caller, chooses how a change of order is written. The choice is made for each collection (list,
map or set, published before and after) **from the tree before and the tree after only**. The methods called
(`reverse`, `sort`, `move`, `swap`, `splice`, a `clear` followed by insertions, ...) and the way the step went play no
part: two steps with the same net effect on a collection give it the same form and, when that form is `reorder`, the
same patch.

**Residents.** The residents of a collection are the elements it holds both before and after the step under the same
key:
- list: the same element id. A model that left the list and came back inside the step is a resident; a cell of a list
  of primitives is a resident whatever happened to its value (a changed value is a `replace` of phase 4);
- map: the same key and, when the values are models, the same instance. A key whose model was replaced by another
  one is not a resident: the old model is a leaver, the new one an arrival;
- set: the same value.

The other elements are **leavers** (in the collection before only: `remove`, or `move` out, in phase 1) and
**arrivals** (in it after only: `add`, or `move` in, in phase 2). `r` is the number of residents.

**Moves needed.** `k` is the length of the longest sequence of residents that read in the same relative order before
and after (a longest common subsequence of the two orders of the residents; equally, a longest increasing subsequence
of their ranks before, read in the order after). `m = r - k` is the smallest number of residents to take out and put
back to turn the order before into the order after. Neither `r` nor `m` changes when before and after are swapped.

**Choice.**
- `m = 0`: the residents kept their relative order. Nothing is emitted for the order (arrivals find their place by
  `after`).
- `m >= 3` **and** `16 * m > r` (at least 3 residents must move, and more than one resident in 16): the **`reorder`
  form**. No resident of this collection goes through the limbo, and phase 3 carries exactly one `reorder` for it.
  Leavers and arrivals keep their own patches, unchanged: an arrival's `after` is, as always, its left neighbour in
  the tree after, which is in the collection at that point (a resident, or an arrival placed before it); the place
  of the arrival is final once the `reorder` is applied.
- otherwise (`m` is 1 or 2, or `16 * m <= r`): the **moves form**, the one that existed before choice 52, with no
  `reorder` for this collection: `n` residents make a round trip through the limbo (`move` out in phase 1, `move`
  back with `after` in phase 2). `n >= m`, and `n` itself never meets the condition above (`n <= 2` or `16 * n <= r`).
  `n = m` when the order was changed by `reverse()` or `sort()` (section 5); when the step left part of the
  collection untouched, `n` may be larger than `m` (finding the minimum would mean reading the whole collection for a
  small change).

| residents `r` | net change | `m` | form |
|---|---|---|---|
| any | one `move(from, to)`, or the first element sent to the end | 1 | moves |
| any | one `swap` of two elements that are not neighbours | 2 | moves |
| 3 | reversed | 2 | moves |
| 4 | reversed | 3 | `reorder` (48 > 4) |
| 5 | `a b c d e` becomes `d e b c a` | 3 | `reorder` (48 > 5) |
| 16 | the two halves exchanged (`k` = 8) | 8 | `reorder` (128 > 16) |
| 24 | the last three put at the head in reverse order | 3 | `reorder` (48 > 24) |
| 47 | the last three put at the head in reverse order | 3 | `reorder` (48 > 47) |
| 48 | the last three put at the head in reverse order | 3 | moves (48 > 48 is false) |
| 48 | the last four put at the head in reverse order | 4 | `reorder` (64 > 48) |
| 6 250 | reversed | 6 249 | `reorder` |
| 6 250 | the last 390 put at the head in reverse order | 390 | moves (6 240 > 6 250 is false) |
| 6 250 | the last 391 put at the head in reverse order | 391 | `reorder` (6 256 > 6 250) |

So a step whose net effect on a collection is one `move`, one `swap`, or one `set(i, x)` with `x` taken from the same
list never produces a `reorder`, whatever the size; and no change of order ever costs more than `max(2, r / 16)` round
trips through the limbo.

**With arrivals and leavers.** A list of models holds `a b c d e f`; one step removes `b`, reverses the list, adds
`x` at the head and `y` at index 5. The list ends as `x f e d c y a`; the residents are `a c d e f` (`r` = 5, `m` =
4). The patches for this list, then the inverse, each applicable in this order on a JSON copy (the letters stand for
the element ids, the values of the `add` patches are left out, the right column is the list once the line is applied;
the two `remove` of the inverse may come in either order):

```
remove  /list/b                                 a c d e f
add     /list/x  after: null                    x a c d e f
add     /list/y  after: "c"                     x a c y d e f
reorder /list    order: [x, f, e, d, c, y, a]   x f e d c y a

remove  /list/x  and  remove /list/y            f e d c a
add     /list/b  after: "a"                     f e d c a b
reorder /list    order: [a, b, c, d, e, f]      a b c d e f
```

**Applying a `reorder`** (`applyBatch`, and any applier on a JSON copy of the wire form). The patch applies when all
of these hold:
- `path` leads to a list, a map or a set (not the root, not a model, not a leaf, not an element of a set, not
  `/$limbo/...`);
- `order` is an array of strings;
- `order` holds exactly the keys the collection holds at that point of the batch, each once: same count, no unknown
  key, no missing key, no key twice;
- `path` is not at or under a node added by the same batch (section 3; under a node placed from the limbo it is
  legitimate, like any other patch).

Otherwise it is `BAD_PATCH` (`PatchError` in the reference applier `test/replay/tools/applier.ts`) and the whole batch
is refused: state, order, `batchId`, subscribers and observers are as if nothing had been received. The applier
checks neither the threshold nor that the order really changes: a `reorder` of two elements applies, and an `order`
equal to the present order applies and changes nothing (the emitter produces neither). An applier that does not know
`reorder` must refuse the batch (unknown `op`), never skip the patch.

Applied, the collection reads in the order of `order`. Every element keeps its key, its value and, for a model, its
instance: on a replica the same object before and after the batch, alive, with the same id, the same descendants and
the same observers. The length does not change.

**Observers.** The form of a batch changes nothing but the batch. On the producer, the state, the batch number, the
snapshots and the wake-ups of a step are the same whichever form its batch takes. On a replica, `applyBatch` of a
batch that holds a `reorder` ends in the same state and wakes exactly what the moves form of the same change would
wake, by the net rule of section 5: the order channel of the collection (iteration, `toArray`, spread, `keys`,
`values`, `entries`) once if its net order changed; `length` and `size` never because of a `reorder`; `at(i)` only
where the occupant of position `i` is another instance (or another primitive value) than before the batch; a reader
of an element by its key (`get`, `has`), of a field of an element, or of a leaf reached through an element, is not
woken by the `reorder`.

## 7. Errors

`CrafterError` carries `code`:

| code | raised when |
|---|---|
| `WRITE_OUTSIDE_STEP` | a write or `create` outside a step; `atom.reportChanged()` outside a transaction of its container (choice 66); `container.reconcile(entry)` outside a transaction; any write to an object of a free container made otherwise than by its owner (RC2, RC12; choice 68); on a container created with `owned: true`, the signal of a `custom` object, of another state than the known one, outside a transaction (choice 74, OW4) |
| `DEAD_INSTANCE` | any access to a dead instance. When a replacement killed it, the message names the field (or field and position or key) whose occupant was replaced, the old and the new instance (type and `$id`, the new one when known) and advises passing the id and using `getById` (H12b; Daniel, 2026-12-20) |
| `INVALID_VALUE` | wrong runtime type, `undefined`, `null` in a non-nullable field, non-JSON in `frozen`, object in a `set`, index out of range, a step key that is neither a string nor a finite number, an entry that is not plain data, that names a node twice, or whose `$id` or `$ref` names no node of the right type (section 5, "Assigning an entry"), `NaN` or an infinity where a number goes, a map key of the wrong kind or not finite, what is not a date with a time for a `date` field or for `CrafterDate` (choice 56) |
| `DUPLICATE_ID` | under a key given by the caller, `create`, or an entry that makes a new node, mints an id that an instance still held by the container already has (a resent step); the step is refused. With no key the next free rank is taken |
| `ALREADY_IN_LIST` | `push`, `unshift`, `insert`, `splice`, `replaceAt` of an instance the same list already holds (`set` of it is a move; `replaceAt` of the occupant of the position is not a change) |
| `CYCLE` | moving a node into its own subtree; the root named below itself by the entry of a `reconcile` (RC4, RC19; choice 68) |
| `CROSS_CONTAINER_MOVE` | attaching an instance owned by another container |
| `REQUIRED_SLOT_VACATED` | commit: a non-nullable model field left empty by a move |
| `DANGLING_REFERENCE` | commit: a published reference without a published target (and no `nullify`) |
| `STEP_DOOMED` | a root step whose nested step or mutator failed, although the outer function returned. **Replaced by `TRANSACTION_DOOMED` with the `transaction` lot** (section 4, "Transactions and nesting", T14 to T16; choice 58) |
| `TRANSACTION_DOOMED` | (`transaction` lot) a transaction, root or nested, in which a write or `create` failed, and whose function caught the error and returned a value that is not a refusal: the transaction is undone and the call throws this code. Also a root transaction doomed by a `hydrate` that threw while a nested transaction was being undone |
| `TRANSACTION_IN_COMPUTED` | (`transaction` lot) `transaction` or `update` called from the function of a computed, inside a transaction or not: nothing is opened, nothing is written, nothing is doomed (T27, decided by Daniel). Also `observable(value)` creating an object from the function of a computed read outside any transaction: it would open a root transaction (T27 with T28; choice 61) |
| `BATCH_GAP` | `applyBatch` with an id other than `batchId + 1` |
| `BAD_PATCH` | `applyBatch` with a patch that does not apply (a `reorder` whose `order` is not exactly the keys of the collection, or whose `path` is not a list, a map or a set, included; a key of a number map that is not the canonical text of a finite number; a `$keys` that disagrees with the schema), or a batch that ends with a dangling reference |
| `CUSTOM_ALREADY_ATTACHED` | a `custom` object already attached to a field is attached to a field (provisional, section 5); the step is refused |
| `SCHEMA_ERROR` | invalid declaration (reserved prop name, fields that are not a plain object, bad item type, unusable custom class, a field without what its kind needs, a root or a `create` type that is not a shape: section 2, "Shape API"), missing default. Never raised by `observable()` nor by a write to one of its objects, which have no schema: `INVALID_VALUE` there (choice 57) |
| `CREATE_WHILE_WAKING` | `observable()` called outside a step while observers are waking: no step can run at once there, and the call has to return its object (section 5, "Observable objects without schema"; choice 57) |
| `STEP_HELD` | (lot C67a) `hold` called while a step is held; `getHydration()` while a step is held (section 3, "A held step", HS3, HS6; choice 67). Nothing changes |
| `HOLD_NOT_AT_REST` | (lots C67a, C67b) `hold` called while a transaction of the container is open; `release()` or `undo()` of a held step called while a transaction is open, while observers wake or from the function of a computed (HS2, HS15; choice 67). Nothing is opened, nothing changes, nothing is doomed |

A refused step leaves the container usable and unchanged.

Choice 68 adds no code. `INVALID_VALUE` is also: an entry of `reconcile` whose top `$id` is not the id of the root,
or that is an instance other than the root (RC4); in a free container, an entry that is not a plain object, a value
of RC14 that it cannot hold, a key that starts with `$` other than `$id`, and the same `$id` twice in one entry,
whose message gives the `$id` and the two places (RC19). A free container never raises `SCHEMA_ERROR`,
`REQUIRED_SLOT_VACATED` nor `DANGLING_REFERENCE`: it has no schema, no required place and no reference.

## 8. Types (typing by construction)

```ts
interface Type<Value, Snapshot, Input> { /* phantom */ }
type Instance<T>   // the Value of T
type SnapshotOf<T> // the Snapshot of T
type InputOf<T>    // the Input of T
interface List<T> { ... }    // exported (section 5)
```

| Type | Value | Snapshot | Input |
|---|---|---|---|
| `str` / `num` / `bool` | `string` / `number` / `boolean` | same | same |
| `model(n, props)` | `{ [K in keyof props]: Value<props[K]> }` | mapped Snapshot | mapped Input (optional keys, section 2) |
| `list(item)` | `List<Value<item>>` | `Snapshot<item>[]` | `Input<item>[]` |
| `map(item)` | `Map<string, Value<item>>` | `Record<string, Snapshot<item>>` | `Record<string, Input<item>>` |
| `map(item, { key: 'number' })` | `Map<number, Value<item>>` | `Record<number, Snapshot<item>>` | `Record<number, Input<item>>` |
| `set(p)` | `Set<P>` | `P[]` | `P[]` |
| `frozen(initial)` | `DeepReadonly<T>` | `T` | `T` |
| `opaque(name, create?)` | `T` | `{ $opaque: Name }` (`| null` if `null extends T`) | not present |
| `custom(name, Class)` | `InstanceType<Class>` | `{ $custom: Name; state: S }` | same as Snapshot |
| `date` | `CrafterDate` | `{ $custom: 'Date'; state: number }` | `Date \| CrafterDate \| { $custom: 'Date'; state: number }` |
| `reference(t)` | `Value<t>` | `{ $ref: string }` | `{ $ref: string }` |
| `reference(t, nullify)` | `Value<t> \| null` | `{ $ref: string } \| null` | same |
| `nullable(t)` | `Value<t> \| null` | `Snapshot<t> \| null` | `Input<t> \| null` |

`S` is `Parameters<InstanceType<Class>['hydrate']>[0]`. Compile-time rejections (negative type tests):
an object (model, frozen, ...) as a `set` item; a write into a `frozen` value; `reference` to a non-model type;
`null` into a non-nullable field; `undefined` anywhere (Value, Snapshot, Input property types), including an
`undefined` pushed into a list, set into a map or added to a set.

```ts
interface IdentifiedType<V, S, I> extends Type<V, S, I> { readonly identified: true /* the marker, see below */ }
// model(...) returns ModelType<N, P>, which is an IdentifiedType
```

`IdentifiedType` **carries a member that `Type` does not have** (here the marker `readonly identified: true`; the name
is the core's to choose, but it must exist as a type-level member, which `Type` lacks). Without it the two interfaces
would be structurally equal and `reference(PlainAnnotated)` could not be refused. Every `Type` that is not a `model`
(`str`, `list(...)`, `frozen(...)`, a bare `Type<V, S, I>` annotation, ...) is not assignable to `IdentifiedType`; every
`IdentifiedType` is assignable to `Type`. The member is phantom for the user: it never has to exist at runtime beyond
what the core needs.

A recursive model is annotated `IdentifiedType<V, S, I>` (not `Type<V, S, I>`) when a `reference` must point at it.
A plain `Type<V, S, I>` annotation is still enough for `lazy`, lists and nullable fields, but `reference` to it is a
compile-time error (it is not known to be identified).

Recursion: `lazy` needs an explicit annotation on the const, as in MobX State Tree:

```ts
interface TreeValue { name: string; children: List<TreeValue> }
interface TreeSnapshot { name: string; children: TreeSnapshot[] }
interface TreeInput { name: string; children?: TreeInput[] }
const Tree: IdentifiedType<TreeValue, TreeSnapshot, TreeInput> =
  model('Tree', { name: str, children: list(lazy((): typeof Tree => Tree)) })
```

## 9. Reserved for later (not tested in this first piece)

A step-scoped id generator, a retained carnet kept on request, and an inverse batch "on demand" per call are
prepared by the plan for the optimistic layer; this contract only offers `inverse: true` on the container.
(Since choice 67 the journal kept on request has a contract, for one step at a time: section 3, "A held step".
Several steps kept at once stay reserved.)
Also out of scope here, kept for later (plan): the **subtree channel** (an observer of a whole subtree) and the
option "always write the patches" (Ravioli / Jared side). Computed values are in scope since the review of phase 1
(section 5).

## 10. Choices made by the test author (for Daniel to validate)

A choice that opens with **Validated by Daniel (2026-12-17).** was approved by Daniel on the night of 2026-12-17 (fourth set of decisions of the plan); its content is unchanged. Validated: 1, 7, 8, 9, 12, 13, 16, 17, 18, 23, 24, 26, 29, 31, 35, 36, 37, 38; choice 51 (`lastBatch`) validated later the same day. The others are still to be validated; in particular the `replica: true` option (choice 20) and the refusal to attach one `custom` object to two fields (choice 48) are still under discussion.

1. **Validated by Daniel (2026-12-17).** **Primitive names**: `str`, `num`, `bool` (not `string`, `number`, `boolean`, which shadow type keywords in imports).
2. **Identified type** = `model`. Its instances (and only them) have ids. `reference` accepts only a `model`.
3. **Two JSON forms**: the user snapshot has no ids (as the plan says); the **wire form** (hydration, `add` values) carries
   them, with self-describing wrappers (`$id`, `$list`, `$map`, `$set`, `$key`) so the reference applier needs no schema.
   Prop names starting with `$` are reserved.
4. **List and map items** restricted to primitive or model, checked at runtime (`SCHEMA_ERROR`) so that `lazy` annotations
   work; **set items** primitive, checked by the compiler and at runtime.
5. **Move API in a list**: `move(from, to)` and `swap(i, j)`; `push`/`unshift`/`insert`/`splice` of an instance the same
   list already holds throws `ALREADY_IN_LIST`, which removes any ambiguity of index arithmetic. **Revised after the
   review (plan, Q3, validated):** `list[0] = list[2]`, that is `list.set(0, list.at(2))`, is a move inside the same
   list (the occupant dies, the old slot of the source disappears, see section 4 for the final index).
6. **`step(fn)` rethrows**; refusal is an exception, not a result object. A mutator error dooms the root step.
7. **Validated by Daniel (2026-12-17).** **Batch**: `{ id, origin, patches, inverse? }`; `inverse` present only when the container was created with
   `inverse: true`. The batch number advances even when nobody subscribes.
8. **Validated by Daniel (2026-12-17).** **Hydration** is `{ batch, state }`; a replica is `createContainer(schema, { hydration, origin })` then
   `applyBatch` (no read-only flag: choice 20 is superseded).
9. **Validated by Daniel (2026-12-17).** **Model field `remove`**: removing a node held by a model field sets the field to `null` in the applier; a node field
   is refilled by `add` or `move`. `replace` is for leaves only. **Amended by choice 62 (decision of Daniel,
   2026-12-20, the hybrid assignment):** one exception, a model field whose node leaves for good and is replaced by a
   node born in the same step is one `replace` carrying the wire of the new node (section 6, "Replacing a node").
10. **`opaque(name, create)`** required the factory. **Removed by decision of Daniel (2026-12-17), see choice 39**: the
    factory is optional.
11. **`custom` signal**: superseded by choice 48 (no `onChange`; `subscribe`). Outside a step the signal opens an implicit
    root step. `custom` Input is required (`{ $custom, state }`) because Crafter cannot know the default state of a bare object.
    The marker key is spelled `state` (renamed from `etat`, Daniel 2026-12-17; the plan spelled it `etat`).
12. **Validated by Daniel (2026-12-17).** **`frozen(initial)`** takes a required initial value (type inferred from it); option `compare: 'content'`.
13. **Validated by Daniel (2026-12-17).** **`reference` option** spelled `{ onDelete: 'nullify' }` as in the typing table of the plan.
14. **Nested step failure** dooms the root step (`STEP_DOOMED`), the plan's "an internal failure condemns the root step".
15. **Queued steps** return `undefined` and report failures to `onError`.
16. **Validated by Daniel (2026-12-17).** **Created but never attached** instances are dead after the commit.
17. **Validated by Daniel (2026-12-17).** **Autorun created in a refused step** never runs and is disposed.
18. **Validated by Daniel (2026-12-17).** Set patches use `after` like a map (insertion order preserved).

### Added in the correction pass (after the Opus review of phase 1)

19. **`set(i, x)` from the same list is a move** (review point 1, plan Q3 validated). Final index: `i` if `x` was after
    `i`, `i - 1` if before; the occupant dies; `set(i, at(i))` is no change. Reason: the plan says `list[0] = list[2]` is
    a move; the first draft contradicted it.
20. **SUPERSEDED by Daniel's decision (fifth set, 2026-12-17): no read-only replica, no `replica` option, no
    `REPLICA_READ_ONLY`; any container may step locally; `BATCH_GAP` is only a check of the batch number, the
    divergence being handled by the optimistic layer (section 3; tests:
    `steps.test.ts` "no read-only replica", "BATCH_GAP").** Former text: **A replica is read-only** through an explicit option `replica: true` (error `REPLICA_READ_ONLY`), not guessed from
    `hydration`: a server restarted from a snapshot must stay writable. Reason: single writer (plan); the
    previous `batchId === 1` assertion on a local step of a replica contradicted "batch number = clock of the server".
21. **A `custom` signal wakes the readers of the field** and what a reader sees is the known state (deep JSON
    equality), not the object identity. Reason: the plan says the signal is a write of the step, and emission already
    compares states; one rule for emission and wake-up (a replacement by an object of equal state emits nothing and
    wakes nobody). A signal of a replaced object is ignored; a signal during the wake phase is queued.
22. **`applyBatch` resolves references at the end of the batch** and judges dangling ones then (`BAD_PATCH`).
    Reason: the emission order puts a reference after its target, but a producer may place the target later in the same
    batch; a patch-by-patch check would depend on field declaration order.
23. **Validated by Daniel (2026-12-17).** **Stricter applier**: an id removed then added in one batch, and any patch placed at or under a node added by the same
    batch, are rejected (`BAD_PATCH` for the core, `PatchError` for the test applier). Reason: the emission rule never
    produces them, so a core that does is losing an identity (remove + add instead of move) or emitting redundant
    patches. **Exception (second Opus check)**: a `move` out of `/$limbo/<n>` may land under a node added by the same
    batch, because an existing node moved under a newborn one has no other valid batch: the `add` of the newborn carries
    its final state without the waiting nodes (plan, emission rule), then the node leaves the limbo by a `move` under
    it. Patches about the node so placed (its values at its final path, a newborn under it, a deeper waiting node) are
    legitimate; patches about the newborn host itself or what its `add` carries stay refused. Named test: case 8 of
    `test/named/emission.test.ts`; applier tests in `test/replay/tools/applier.test.ts`.
24. **Validated by Daniel (2026-12-17).** **Computed values** (review point 9): `container.computed(fn)` returns `{ get() }`; lazy, cached, revalidated by
    stamp, net-value compared with `Object.is`, readable inside a step, rolled back with the step. Reason: the plan puts
    them in the kernel, the review found no test for them. API shape chosen as the smallest one that fits the
    container (`autorun` is already a container method). `Computed<R>` is `{ get(): R }` only: no `dispose`, no `set`.
25. **Order channel**: iteration subscribes to order and membership (and to the values of a list of primitives), not to
    the leaves of the elements; `length` and `at(i)` as before (plan, "channels").
26. **Validated by Daniel (2026-12-17).** **`IdentifiedType<V, S, I>`** is exported and is what `reference` accepts; a recursive model that a reference points
    at must be annotated with it (a bare `Type<V, S, I>` annotation makes `reference` a compile error). Reason: review
    point on `reference` to a recursive model; the alternative (accept any `Type`) would drop the negative test on
    non-identified types.
27. **(Withdrawn by choice 42.)** Was: ids are never reused, even after a rollback.
28. **`add` carrying the id of a dead instance** is accepted by a replica (plan, open point 3); within one batch an id that
    is removed and added again is not (choice 23).
29. **Validated by Daniel (2026-12-17).** **The replay checks every operation against its expected effect** (postconditions evaluated inside the step) and
    the replica's id-to-instance table before and after every batch. A core that ignores an operation, or loses an
    identity, fails the replay. Reason: review point 3 and 4 (a core whose mutators do nothing used to pass).
30. **Out of scope, confirmed**: the subtree channel as a public observer API and the option "always write the patches"
    (section 9). (Choice 10, the mandatory `opaque` factory, is withdrawn: choice 39.)
31. **Validated by Daniel (2026-12-17).** **A snapshot read inside an observer subscribes to the whole subtree it covers** (section 5, "Snapshots read inside an
    observer"). Reason: the simplest rule, the snapshot is a read of everything it contains (no dedicated channel needed,
    so choice 30 still holds); the alternative (forbidding it) would make a legal-looking read fail at run time. The test
    that used the snapshot as a "light" read in an autorun (`values.test.ts`, queued signal) now reads `container.batchId`.
32. **Refusal is "if and only if"** (section 4): the replay predicts, from the live state at the end of the step function,
    the refusal that the commit owes (empty required field, published non-nullify reference without a published target),
    plus the thrown error and `STEP_DOOMED`, and demands a refusal exactly then, with that code; it also demands a minimal
    share of accepted steps (30%) and of steps that emit a batch (15%) over a large run (thresholds not yet calibrated
    on a running core). A required field vacated by a move reads as `null` in the step. When the outer function throws
    after a failed nested step, its own error is the one rethrown.
33. **`IdentifiedType` carries a member that distinguishes it from `Type`** (section 8). Reason: with an empty body it is
    structurally equal to `Type`, and the `@ts-expect-error` lines of `test/types/recursion.ts` (a `reference` to a bare
    `Type` annotation is refused) could only pass if the core adds a mark.
34. **A computed whose function throws** (tests in `test/named/computed.test.ts`, "a function that throws"). `get()`
    rethrows the error of the function; the computed keeps no value (the previous good value is not returned and no
    error is cached): every `get()` re-runs `fn` while it still throws; once the cause is fixed the next `get()`
    recomputes and returns the right value. A computed that reads a failing computed fails the same way and recovers
    with it. An autorun that reads it and throws reports its error to `onError` (default `console.error`), does not
    undo the commit, does not stop the other observers, and **keeps the sources it read before throwing**, so it
    runs again when they change. Reason: a computed is a pure read of the state, so the faithful result is the
    error itself, not a stale value; caching the error would hide the correction of its cause; and an observer
    that fails must not silence itself for good, nor harm its neighbours.
    **Completed by decision of Daniel (2026-12-17)**: the error of an autorun stays visible. With an `onError` it goes
    there, one call per error. Without one it is **rethrown to the caller of the step once every observer has run**
    (the commit standing); one error as is, several as one `AggregateError`. This replaces "default `console.error`"
    for observers (it stays so for queued steps). "Does not undo the commit" above is unchanged. Tests:
    `test/named/decisions-dec17.test.ts`, "decision 3"; the test of `computed.test.ts` that ran a throwing autorun
    with no `onError` now expects the rethrow.

### Added with lot T2 (native `reverse` and `sort`, decisions of the technical director)

35. **Validated by Daniel (2026-12-17).** **`reverse(): void` and `sort(compare): void` on lists only** (not on Map or Set), the comparator mandatory (no
    default ordering, no implicit string comparison), `sort` stable. Tests: `test/named/reorder.test.ts`,
    `test/types/reorder.ts`, `test/replay/reorder-replay.test.ts` (generator option `reorder`, off by default).
36. **Validated by Daniel (2026-12-17).** **They are moves, not rewrites**: same instances, same ids, no death; the id of a primitive cell follows its value.
    Patches are the existing `move` through `/$limbo/<n>` with the minimum number of moves, no new operation.
    **Revised by choice 52 (Daniel's go-ahead for a new operation, 2026-12-17)**: "moves, not rewrites" stands (same
    instances, same ids, no death); beyond a threshold the patches are one `reorder` instead of the `move` round trips.
37. **Validated by Daniel (2026-12-17).** **A comparator error leaves the list intact and does not doom the step**; a comparator that writes to the model is
    unsupported (not guaranteed, not tested). Reason: the sort is computed on a copy and applied at once, so a throw has
    nothing to undo; and a read-only helper failing is not a model failure.
38. **Validated by Daniel (2026-12-17).** **Net-order rule**: a reorder that leaves the net order of ids unchanged at commit (sorted list sorted again, two
    `reverse()` in one step) is no change: no batch, no batch number, no wake-up. The tests do not rely on how the wake of
    an `at(i)` reader behaves when two equal primitives swap places (ids moved, value at `i` the same): not specified.

### Added with the decisions of Daniel of 2026-12-17 (tests: `test/named/decisions-dec17.test.ts`, `test/types/opaque-optional.ts`)

39. **`opaque(name, create?)`: the factory is optional** (withdraws choice 10). On a received marker (patch or
    hydration): the declared factory if any; else `null` if the field is nullable; else the field keeps its local
    value, which may differ between instances, no error. A factory wins over `nullable`. Without a factory `T` is not
    inferable, so it is given explicitly (`opaque<'Socket', Socket>('Socket')`); Value, Snapshot and Input types are
    unchanged. Test-author reading, to validate: a non-nullable factory-less field nobody assigned has no readable
    value (untested); a hydration is a reception like a patch; a replica obeys the same rule.
40. **`custom` replaced by an object of the same state is not a change** (confirms the spec): the state is compared, no
    batch, no number, no wake-up. Existing tests already covered the single case; new ones cover the number, a
    mixed step, a double replacement, stays-wired, and the contrast with a different state. Completed (arbitration of
    the technical director, after an Opus escalation): **a computed never keeps a replaced object** (section 5): it
    returns the object now held, nobody is woken, no batch; a rollback leaves the first object. Tests: "decision 1".
41. **A throwing autorun: the error stays visible** (choice 34 completed). `onError` if present (one call per error);
    else rethrown to the caller of the step after all observers ran, commit standing, one error as is, several as an
    `AggregateError`. Test-author readings, to validate: this is the container's `onError` (not a per-autorun option);
    errors of queued steps keep going to `onError`/`console.error`; the rule on the
    first run of an autorun created outside a step, and on an autorun created in a step are not specified nor tested.
    Completed (Opus review R2, defect 1; tests: `test/named/review-r2.test.ts`): **on a replica, an observer error of
    `applyBatch` follows the same rule**: the batch is acquired (`batchId` advanced, state applied, subscribers
    called), the error is rethrown as is (several: `AggregateError`) once every observer has run, never as
    `BAD_PATCH`; with `onError` it goes there and `applyBatch` does not throw; the next batch is accepted.

### Added with decision (A) of Daniel, 2026-12-17: deterministic ids (tests: `test/named/deterministic-ids.test.ts`, `test/types/step-key.ts`)

42. **Id = origin + step key + creation rank in the root step; no counter, no "never reused"** (withdraws choice 27).
    A refused step leaves no trace; a replay or a later step of the same key mints the same ids. Section 6 "Ids".
43. **Exact form `<origin>:<key>:<rank>`, `\` and `:` escaped by a backslash** in origin and key (rank is digits only).
    Reason: a separator inside a client key (`c1:7`) must not make two triples collide; the backslash escape is
    injective and keeps the id a plain string for JSON Pointer (`/` is escaped as `~1` there anyway). The form is
    normative so that two writers replaying one proposal agree; consumers still never parse it.
44. **`key` is `string | number`** (finite), `String(key)` goes in the id, so `1` and `'1'` collide: pick one type.
    Anything else is `INVALID_VALUE` before `fn` runs. The default is `batchId + 1`; construction uses key `0`.
    A key on a nested step is ignored (nested steps share the root's key and rank), not an error.
45. **Duplicate id under a key given: `DUPLICATE_ID`, raised by `create`** (not at commit), against any instance
    still held by the container, including one removed earlier in the same step but not yet dead. It dooms the step
    like any mutator error. Reason: the earliest moment the clash is known, and it refuses a resent accepted step
    without a batch. With no key the next free rank is taken instead (choice 75).
46. **Nested steps and refusals**: one rank counter for the root step. A failing nested step dooms the root step
    (section 4), so nothing it minted survives; the rule "a refused nested step consumes no rank" cannot be observed
    and is not specified. Ranks of an outer function that catches the failure are unobservable too (root refused).
47. **Tests that assumed the counter without rollback are rewritten**: `steps.test.ts` ("ids are never reused":
    two tests turn into "the same ids again after a refusal"), and the replay checker `test/replay/tools/exec.ts`
    (it failed on an id minted twice across refused steps; now only a repeat inside one root step is a fault, the
    live-id scan already catches a clash with a live node). The `reserveIds` after hydration goes with the counter.
    Test-author readings to validate: construction key `0`; hydrated container of the same origin continues at
    `batchId + 1`; empty steps share a default key; one origin per writer (two writers of one origin and key collide).
75. **Contract by the design arbiter (Fable 5.2), 2026-12-28: under the default key, an id already held takes the
    next free rank** (`FREE-RANK.md`; code `f63dc8f`). It holds for every container and for a fork given no key. A
    key given by the caller stays loud (`DUPLICATE_ID`), and an id that is given is never changed. Where the id is
    free, it is the same as before, to the character. Reason: a state saved with its ids, restored in a new life,
    made every later creation fail.

### Added with the third decision of Daniel, 2026-12-17 (`custom` by `subscribe`; tests: `test/named/custom-subscribe.test.ts`, `test/types/custom-subscribe.ts`)

48. **`custom` objects implement `hydrate(state)` and `subscribe(listener) => unsubscribe`; no `onChange`** (supersedes
    choice 11). Lifecycle in section 5: subscribe at attachment (construction, assignment, reception), unsubscribe
    once at replacement, death at commit, and rollback of the step that attached the object; a rollback that restores
    the previous object resubscribes to it. Test-author readings, to validate: the unsubscribe function is called
    exactly once per subscription; a listener call during Crafter's own `hydrate` is ignored; the unsubscribe of
    an object replaced inside a step that later commits happens at the commit (not before) or at the assignment, both
    are accepted by the tests (they check the count after the step); an object attached to two fields is refused with
    **`CUSTOM_ALREADY_ATTACHED`** (provisional code, chosen by the test author: Daniel asked for a code to be chosen
    and noted); a third-party class goes through a wrapper. Completed (Opus review R2, defect 2; tests:
    `test/named/review-r2.test.ts`): an object that signals its state synchronously inside `subscribe` is tracked
    like any signal. At assignment and at construction the state it signals is the known state (assignment: one
    `replace` in the batch); at reception the same, with no outgoing patch; at a rollback that resubscribes the
    previous object, a state signalled during that `subscribe` writes nothing (known state = the old state,
    `hydrate(old state)` called last, no batch).
49. **`__proto__` is a reserved prop name** (`SCHEMA_ERROR` at `model()`), next to the `$` prefix. Provisional choice
    of the technical director, to be validated by Daniel. Test: `test/named/decisions-dec17.test.ts`, "decision 4".
50. **A computed that holds a dead node by closure throws `DEAD_INSTANCE`** instead of returning its cached value
    (section 5, "Dead nodes"). Test: `test/named/decisions-dec17.test.ts`, "decision 5".

### Added with the request for Jared, 2026-12-17 (tests: `test/named/always-emit.test.ts`, `test/types/always-emit.ts`)

51. **Validated by Daniel (2026-12-17)**, both readings: `lastBatch` always exists and is `undefined` without the
    option; a batch received through `applyBatch` never enters `lastBatch`. **Creation option `alwaysEmit: true` and read-only `container.lastBatch`**
    (section 3). With the option, every step that changes something builds its batch even with no subscriber, and
    `lastBatch` holds the last one (`undefined` before the first; same shape as a batch received by a subscriber,
    `inverse` included when `inverse: true`; the subscriber, if any, receives the same object). Without the option
    `lastBatch` exists and is always `undefined` (simplest: one type, no conditional property). `applyBatch` does not
    set `lastBatch` (the container built nothing). Test-author reading: the option changes no number, no state, no
    wake-up.

### Added with the `reorder` patch (profile: `bench/results/glados/REORDER-SUB-PROFILE.md`)

52. **Decided by the design arbiter (Fable), Daniel's go-ahead 2026-12-17.** **A fifth operation,
    `{ op: 'reorder'; path: string; order: string[] }`, writes a bulk change of order as one patch** (section 6:
    `Patch` type, "Patches", phase 3 of the emission rule, "Reordering inside a collection"; section 3; section 7).
    Revises choice 36 ("no new operation"); choices 35, 37 and 38 stand. Reason: with a subscriber, `reverse` or
    `sort` of 6 250 elements gave 12 498 `move` patches (868 KB of JSON; `emit` 93 % of the step, 7.7 and 8.3 ms
    against 1.1 and 4.5 ms for MobX, 18 ms with `inverse`); the order as one array is 69 KB and about 0.1 ms.
    - **Form**: `path` is the collection, `order` the keys of all its elements in the new order (keys as in `after`,
      not escaped: element id in a list, cell id in a list of primitives, key in a map, `String(value)` in a set).
      On the wire form the array under `$list` / `$map` / `$set` is rearranged; nothing else moves.
    - **For lists, maps and sets alike.** `reverse` and `sort` exist on lists only, but the emitter judges the net
      change, and a map or a set that is cleared then filled again in another order has the same round trips
      through the limbo.
    - **The emitter chooses, from before and after only**: `reorder` when `m >= 3` and `16 * m > r` (`r` residents,
      `m` the smallest number of them to move), `move` round trips otherwise. So one `move` or one `swap` stays one
      or two readable moves whatever the size of the list, a change of order never costs more than `max(2, r / 16)`
      round trips (the first version of this choice had the ratio 8, hence `r / 8`; see the thresholds note below).
      At the switch point the `reorder` is no more than about a third larger in bytes than the moves it replaces
      for a list (equal for a map, smaller for a set); it is about 11 bytes per list key against about 140 per round
      trip. **The two constants (3 and 16) are provisional**:
      changing them changes which form is emitted, never the format nor what an applier must accept.
    - **Thresholds decided by Daniel, 2026-12-19, from the benchmark.** The rule above (minimum 3 kept, ratio 16
      instead of 8, the same for lists, maps and sets) is fixed by the spike of
      [`packages/crafter/bench/results/glados/REORDER-PATCH.md`](../bench/results/glados/REORDER-PATCH.md)
      (commit `0b042d3`, section 6 and 7).
      - Machine and protocol: GLaDOS (4 cores, i5-3210M, Node v22.23.4), everything under `flock ~/crafter.lock nice -n 10`,
        `node --expose-gc`. The spike forces each form without touching the source (the constants of the rule are
        rewritten in memory, once with every change in the `move` form, once with every change in the `reorder`
        form), on build `5c3458d` (builds compared in the same file: `9872212` before the patch, `ea840a6`,
        `bd584ed`, `f7aae63`, `5c3458d` after). Per point (kind, `r`, `m`): a fresh container, one subscriber, 12
        warm steps, 7 windows of about 30 ms, median of the windows; step with subscriber, size of the batch in
        bytes, `applyBatch` of the same batch on a twin. Grid: `r` = 4, 8, ..., 2 048, 6 250 and `m` from 1 to `r`
        (list) or to `r / 2` (map, set), 11 to 29 values per `r`, about 550 points, **one pass per point**: a single
        reading is good to 10 to 20 %, the crossovers to about a factor 1.5 (other jobs ran on the machine).
      - Break-even (collections of more than about 100 residents): the `reorder` form wins on the step alone from
        `m` of about `r / 128` to `r / 64`, on the step plus `applyBatch` from `r / 64` to `r / 32`, and on the size
        of the batch from `r / 16` (map, set) to `r / 11` (list). The ratio 8 sat above the size optimum and 8 to 16
        times above the time optimum. For `r` up to about 64 the `reorder` form is faster even for `m` = 1, which
        the minimum 3 does not use (a single `move` or `swap` stays readable; at most 22 microseconds and 70 bytes
        are at stake).
      - Figures at `r` = 6 250, list, `m` = 384 (`r / 16`, the move form against the reorder form): step with
        subscriber 5.48 to 3.82 ms (-30 %), `applyBatch` 4.44 to 2.57 ms (-42 %), batch 52 506 to 69 488 bytes
        (+32 %). Map: step 3.50 to 1.95 ms, `applyBatch` 3.67 to 2.21 ms, bytes 48 729 to 48 933 (equal). Set: step
        2.93 to 1.89 ms, `applyBatch` 3.50 to 2.69 ms, bytes 48 345 to 42 684 (-12 %). At `m` = 768 (`r / 8`, the
        old boundary) the list was already 29 % faster on the step and 78 % on `applyBatch`, 34 % smaller.
      - Why 16 and not more: at 32 the batch is 2.5 to 2.7 times larger than the moves form at the boundary; 16 is
        the largest ratio at which no measured axis gets worse than about a third. Ratio 16 gives a `reorder` from
        `m` = 391 at `r` = 6 250 (782 before), from 65 at `r` = 1 024 (129 before), from 17 at `r` = 256 (33 before).
      - Map and set, cleared and refilled in the reverse order (`m = r - 1`): the batch is 16 to 21 times smaller
        (6 250 residents: map 806 824 to 48 933 bytes, set 800 575 to 42 684) and `applyBatch` 48 to 53 times faster
        (map 58.9 to 1.11 ms, set 57.1 to 1.18 ms); the step is dominated by the mutation itself, so 2 to 2.3 times.
    - **Place**: its own phase, after the attach and before the values, at the final path, with the complete final
      order. Arrivals keep `after` = their left neighbour in the tree after.
    - **Inverse**: the same rule with before and after swapped; the choice is symmetric, so the inverse has a
      `reorder` (carrying the order before) exactly where the batch has one. Exact with arrivals and leavers mixed
      in (worked example in section 6).
    - **Applying**: `order` must be exactly the keys present, else `BAD_PATCH`, batch refused with no effect. No new
      error code. The applier checks neither the threshold nor that the order changes.
    - **Observers**: nothing changes (same state, same wake-ups, by the net rule); a `reorder` keeps every instance.
    - **Tests concerned**: `test/named/reorder.test.ts` (its helper demands moves only and counts them),
      `test/replay/reorder-replay.test.ts`, `test/replay/parity.test.ts` and `test/named/reorder-parity.test.ts`
      (through the applier), the reference applier `test/replay/tools/applier.ts` and its tests (the `Patch` type and
      the `reorder` case are to be added there), and any named test whose step moves 3 elements or more inside one
      collection.

    Variants set aside:
    - always a `reorder` as soon as one resident moved: a whole-list patch for a one-element move (69 KB for one drag
      in a list of 6 250), and the batch no longer says what moved;
    - `reorder` only for `reverse()` and `sort()`: the batch would depend on the calls, against the net rule (choice
      38), and a `splice` or a `clear` then refill in another order would keep the 12 498 patches;
    - a threshold on the cells the step touched: depends on the calls too (two `reverse()` then one `move`);
    - a threshold on the number of elements whose left neighbour changed: cheap, but blind to block moves (a rotation
      changes 2 neighbours and needs up to `r / 2` moves);
    - an absolute threshold alone (`m > k`): a handful of moves in a huge list would send its whole order;
    - a fraction of one half: a rotation never reaches it (`m <= r / 2`), which leaves up to `r` patches;
    - a threshold relative to the length of the list instead of `r`: not symmetric, the inverse could take another
      form than the batch;
    - `order` holding the residents only, placed before the arrivals: every patch would be exact when applied, but
      `order` would no longer be the order of the collection and a consumer would have to merge;
    - lists only: maps and sets would keep the round trips, and extending later would change the batches again;
    - positions or a permutation of indexes instead of keys: positions never appear in a patch (plan, Q1);
    - the old order carried in the patch (self-inverse): twice the size; the inverse batch is there for that;
    - an applier that checks the threshold or refuses an unchanged order: it would need the longest-subsequence
      computation on the receiving side, for a patch that is harmless;
    - a container option to keep the moves form: two formats to test and to read;
    - a new error code: `BAD_PATCH` already means "a patch that does not apply".

    Cost notes for the core author (not normative). The choice must stay O(cells touched) for a small change: the
    number of round trips the present code finds (untouched cells kept in place) is at least `m`, so when it is
    below the threshold the moves form is right without more work. Only when it reaches the threshold is the exact
    `m` needed, over all the residents (then the work is paid for: more than one resident in 16 was touched); if the
    exact `m` is below the threshold, the moves come from that exact computation. A cheap proof that the threshold is
    met: `m` is at least the number of descents (a resident whose rank before is lower than that of its left
    neighbour after), which settles `reverse` and nearly every `sort` in one walk, without sorting and without the
    longest-subsequence computation. Nothing may change on the path without subscriber, nor for a step that touches
    no collection.

### Added with the ownership of the `custom` state (profile: `bench/results/glados/CUSTOM-SIGNAL-PROFILE.md`; guard tests: `test/named/custom-state-text.test.ts`)

53. **Decided by the design arbiter (Fable), 2026-12-19.** **Crafter owns the known state of a `custom` field as its
    JSON text; what comes in is turned into text at once, `hydrate` gets a copy of its own, what goes out is
    deep-frozen** (section 5, "Ownership of the state"; section 3, `applyBatch`). The frozen published `state` was
    **validated by Daniel on 2026-12-20** (a write in it throws; a change goes through the object and its signal);
    the key order that counts was **validated by Daniel on 2026-12-20** too: the same values in another key order
    are a change, as for `frozen`.
    Reason: the guard tests (`98dec57`) showed that the core kept the objects it was given. The input state object
    was the known state, so writing in it changed the snapshot with no batch and made the baseline stale; a class that
    keeps what `hydrate` gives it shared its state with Crafter, so an in-place change then a signal gave no batch; on a
    replica the object held the `state` of the received batch; and the `state` of a snapshot was the known state
    itself. Rule of the core: every published change goes through a batch, and a batch that was emitted never changes.
    - **Owner**: Crafter, and what it owns is a string. The text is taken at creation (input, `create`, hydration,
      `add` received), at reception (`replace` received) and at the signal (during the listener call, and during
      `subscribe`). An assignment takes nothing: the known state stays the same text until the new object signals.
      No object given to Crafter is kept, and none is frozen.
    - **`hydrate`**: a copy parsed from the text for that call, not frozen, held by nobody else (construction,
      reception, rollback).
    - **Snapshot, `getHydration`, batch (`patches`, `inverse`, `lastBatch`)**: a deep-frozen value parsed from the
      text, built at most once per known state; the same frozen object may serve several places (not specified, not
      to be tested either way). Same rule as `frozen` ("the value itself, shared, frozen").
    - **Equality**: equality of the texts. Key order counts; `undefined` members do not exist. A state with no JSON
      text: `INVALID_VALUE` (input, signal), `BAD_PATCH` (received batch, hydration).
    - **Cost on the signal**, the path to optimise (state `{ n }`; micro figures of the profile on GLaDOS: one
      `JSON.stringify` 237 ns, one `JSON.parse` 291 ns; trial builds of the profile, on which jest was not run):

      | path | before (`3f5d88b`) | with this choice |
      |---|---|---|
      | signal that changes the state, no subscriber, no `alwaysEmit` (the bench case) | 5 stringify + 1 parse; 3.4 us | **1 stringify**, then two comparisons of strings (at the signal, at commit); no parse, no freeze. Trial `cs-fix2`: median 1.5 us, worst run 2.9 us (MobX 1.1 us, limit 3.1 us) |
      | signal of the known state | 2 stringify | 1 stringify |
      | k signals in one step | 3k + 2 stringify, k parse | k stringify; a state that is not the final one is never parsed |
      | a reader of the field (autorun) | 2 more stringify at commit | a comparison of strings |
      | signal with a subscriber or `alwaysEmit` | 5 stringify + 1 parse; 4.1 to 4.3 us | 1 stringify + 1 parse + 1 deep freeze, at emission. Trial `cs-fix2`, three runs: 3.3, 3.5 and 4.5 us without the freeze; the freeze is one `Object.freeze` per object or array of the state, **not measured** (no target on this column) |
      | the same with `inverse: true` | the same | nothing more when the previous state was already published; else one more parse and freeze, once |

      So the target is met by the text alone, and neither the copy for `hydrate` nor the freeze is on the path of a
      signal without subscriber: a `hydrate` copy is made only when `hydrate` is called, a frozen value only when a
      state is published.
    - **Cost elsewhere** (not measured; to measure with the code, no case may lose more than the usual 5 %):
      creation of a `custom` field (input, `create`, hydration, `add` received) 1 stringify + 1 parse where there was
      none (about 0.5 us for `{ n }`); `replace` received 1 stringify + 1 parse instead of 2 stringify; rollback one
      parse per `custom` field written by the refused step; first snapshot or hydration that reads a state one parse
      and one freeze, the next ones nothing (as today).
    - **Tests of `test/named/custom-state-text.test.ts` that become false** (to be rewritten by a test author before
      the code; the 24 others stand, `toEqual` on states and batches unchanged):
      1. "the input state object of the creation is kept as the known state: a later mutation of it shows in the
         snapshot, and nothing is emitted". New: `hydrateCalls[0]` is not the input state object and equals
         `{ n: 1 }`; the snapshot `state` is not that object either; after `given.n = 99` the snapshot and the
         hydration still show `{ n: 1 }`, the object state is `{ n: 1 }`, no batch, `lastBatch` undefined,
         `batchId` 0.
      2. "then the object signals its own state, equal to the original one: it is a change against the mutated known
         state". New: after `input.c.state.n = 99`, `root.c.signal()` gives no batch (`lastBatch` undefined,
         `batchId` 0, snapshot `{ n: 1 }`).
      3. "then the object signals the mutated state: no change". New: `root.c.put({ n: 99 })` gives one batch,
         `replace /c` with `{ n: 99 }`, inverse `{ n: 1 }`.
      4. "an object that keeps the state it is hydrated with (Alias) shares one object with the known state: an
         in-place change then a signal is no change". New: `obj.state` is not `input.c.state`, and the snapshot
         `state` is not `obj.state`; after `obj.state.n = 2` the snapshot still shows `{ n: 1 }` and there is no
         batch; `obj.signal()` then gives one batch, `replace /c` with `{ n: 2 }`, inverse `{ n: 1 }`, and the snapshot
         shows `{ n: 2 }`.
      5. "a rollback gives back to hydrate the known state object itself: the snapshot and the object share it
         afterwards (Alias)". New: the last `hydrate` argument equals `{ n: 1 }`, is not frozen, is not the snapshot
         `state`; `root.c.state` is that argument; after `root.c.state.n = 7` the snapshot still shows `{ n: 1 }`;
         `root.c.signal()` then gives one batch, `replace /c` with `{ n: 7 }`, inverse `{ n: 1 }`.
      6. "the state received by hydrate is the one of the batch (current core): mutating that object later changes the
         replica snapshot (Alias)". New: the argument of `hydrate` equals `{ n: 2 }` and is not
         `wire.patches[0].value.state`; `replica.root.c.state` is that argument; after `received.n = 77` the replica
         snapshot still shows `{ n: 2 }` and `wire.patches[0].value.state` still equals `{ n: 2 }`; a signal of the
         replica object then gives a batch of the replica, `replace /c` with `{ n: 77 }`, inverse `{ n: 2 }`.
      7. "current core: the state in a snapshot is the known state itself, so writing into it writes the known state
         (not a contract)". New: the `state` of the snapshot, of `getHydration()`, of `batches[0].patches[0].value`
         and of `batches[0].inverse[0].value` are deep-frozen (`Object.isFrozen`, nested objects and arrays too);
         `snap.c.state.n = 50` throws a `TypeError`; afterwards snapshot and hydration show `{ n: 2 }`,
         `root.c.state.n` is 2, one batch. No `toBe` between these places.

      Wording only (expectations unchanged): the title of the `describe` "the caller mutates the state it handed over
      (current core)" and the header of the file lose "current core"; "the same content with the keys in another
      order is a change today ..." loses "today" (it is the contract).
      To add: the object passed to the listener is not frozen by Crafter after the signal (`Object.isFrozen` false,
      the class still writes in it); the argument of `hydrate` is not frozen at construction, at reception and at
      rollback; two containers built from one input object, with a class that keeps what `hydrate` gives it, do not
      share a state object; the `state` inside the value of an emitted `add` is frozen and the one inside a received
      `add` is not kept; a published `state` given back as an input is accepted; a state with no JSON text
      (`INVALID_VALUE` in an input and in a signal, the step refused; `BAD_PATCH` in a received batch).
      The other suites compare `hydrate` arguments and states with `toEqual` only (`custom-subscribe.test.ts`,
      `values.test.ts`, `review-r2.test.ts`, read on 2026-12-19, not run): none is expected to change.

    Variants set aside:
    - the given object kept as the known state (the core of `3f5d88b`): the four holes above;
    - an object copy at the entry (`JSON.parse`) compared by stringifying it at every signal: one parse and one
      stringify more per signal than the text, which is the copy and the comparison at once;
    - a new copy at every exit (a parse for each snapshot, hydration and patch): as safe, but every `getSnapshot`
      would parse every `custom` state again (nothing today), and `inverse` would cost a second parse per signal;
    - one shared object at the exits, not frozen (immutable by contract only): a write in a snapshot would change the
      later snapshots, the hydration and the inverse of the next batch, while the equality goes on with the text;
    - `hydrate` given the frozen published value (one parse less at creation, reception and rollback): a class that
      keeps what it receives and writes in it would throw far from the cause, or fail silently in sloppy code;
    - `hydrate` given the object of the input or of the received batch (no copy): two containers built from one input
      would share a state through their objects, and a replica object could change a batch already received;
    - freezing in place the object that was given (as `frozen` does at assignment): it would freeze the live state of
      the `custom` object, or the caller's input;
    - the text taken at commit instead of at the signal: one stringify per step whatever the number of signals, but
      the state published would be the one of commit time, not the one that was signalled (a later in-place change
      would be published without a signal);
    - an equality blind to key order (a canonical text with sorted keys, or a structural comparison): no native
      canonical stringify, so a walk written in JavaScript on the very path to optimise, or the known state kept as an
      object; and the order is visible to whoever reads the state;
    - `structuredClone` for the copies: it keeps what does not cross the wire (`undefined`, `Date`, `Map`), so a
      producer and its replicas would not hold the same state, and it gives no text to compare;
    - a hash of the text instead of the text: the same stringify to pay, and collisions;
    - a container option to turn the freeze off: two contracts to test; to reconsider only if the measure of the
      subscriber column shows the freeze to matter.

### Added with the contract of the Shape API (lot E1; tests: `test/named/shape.test.ts`, `test/named/shape-equivalence.test.ts`)

54. **Decided by the design arbiter (Fable), 2026-12-19.** **The Shape API raises `SCHEMA_ERROR` at two moments only,
    `shape()` and the seal; in `create` the step is checked before the seal and a schema error dooms the step; the
    entries of the engine take a shape and nothing else** (section 2: "Shape API", `Props`, `custom`, `lazy`; section
    4; section 7). The section was first written by the author of the code of lot E1 (`9d9ae66`), where the plan
    wanted the contract before the tests. The Opus review found nothing blocking and left six points, settled here.
    **Point 2 narrows what worked before the lot: decided by Daniel, 2026-12-20 (functional question 6; the type is
    named `lazy`, refused at the root).** The five others keep or restore the
    behaviour of before the lot, or turn a `TypeError` or a silence into `SCHEMA_ERROR`.
    1. **`nullify: true` without `nullable: true` is refused**, at the seal. `nullable` alone says whether `null` is a
       value of a field; `nullify` only says what the deletion of the target does. On another kind than `REF`,
       `nullify` is not read. Set aside: `nullify` implies `nullable` (two ways to say that a field takes `null`, and
       every reader of a `FieldSpec` would have to compute `nullable || nullify`); the check at `shape()` (a thunk
       field cannot be read there, and the content of the fields has one moment, the seal).
    2. **A `lazy` type is for fields; as a root it is not a shape** (decided by Daniel, 2026-12-20, functional
       question 6, with the name `lazy`). `createContainer(lazy(() => M))` and
       `create(lazy(() => M), input)` are `SCHEMA_ERROR`, at the moment and with the effect of any value that is not
       a shape (point 3). Before lot E1 both worked, with no test and no line of this contract; since the lot the
       first is `SCHEMA_ERROR` and the second a `TypeError` that does not doom the step. Reason: `lazy` exists for
       recursion, and at the call of `createContainer` or `create` the model is at hand; the thunk is a field of the
       Shape API, called once by the seal, so that no code of the typed layer runs between the start and the commit
       of a step (`CRAFTER-RAVIOLI-SPLIT.md` 4.4); and after lot B2 `container.create` is the engine's own method,
       which would have to know an object of the typed layer to unwrap it. The compiler does not catch it (`lazy`
       returns `T`). Set aside: the entries accept a lazy root, a thunk that returns a shape (code of the typed layer
       inside a step, at every `create`, for a call that never needs it); `createContainer` alone unwraps it in the
       typed layer (one entry accepts what the other refuses); a type marker that removes `lazy` types from the roots
       (it would also remove `reference(lazy(...))`, which section 8 allows).
    3. **In `create`: the step, then the seal; an error of the seal dooms the step.** Outside a step `create` is
       `WRITE_OUTSIDE_STEP` whatever the type, and seals nothing. Inside a step a type that is not a shape, or a
       shape that fails its seal, is `SCHEMA_ERROR` out of `create`, and the root step is doomed: caught by the
       function, the step is `STEP_DOOMED`. This is the behaviour of before the lot (`create` checked the step first,
       and a schema error met while building doomed the step). Set aside: the seal before the step and without doom,
       the code of the lot (`try { c.create(Bad, {}) } catch {}` made a valid step where it was `STEP_DOOMED`, and a
       `CrafterError` raised inside a step that refuses nothing is a second kind of error, against section 4); the
       seal before the step but with doom (outside a step two errors would compete, section 7 gives
       `WRITE_OUTSIDE_STEP` without condition, and a refused call would have called thunks).
    4. **The arity rule of `EXTERN` stays in the seal of the engine**: not nullable, no `create`, `cls.length > 0` is
       `SCHEMA_ERROR` at the seal. The engine is the caller of `new cls()`, and only the sealed field knows
       `nullable`. It stays in Crafter after lot B2; `custom()` checks nothing. This replaces the line of
       `SPLIT-LOTS.md` (lot E1) that put the rule in `dsl.ts`. Set aside: the check in `custom()` or in `model()` (the
       typed layer cannot tell at `custom()` whether the field will be nullable, and a check in `model()` would move
       the error from the first container to the declaration, against `test/named/values.test.ts`); a thunk made by
       `model()` that throws at the seal (the moment kept, but an engine rule hidden in a trick of the typed layer,
       and nothing for another producer of shapes).
    5. **What a kind needs is checked at the seal, `SCHEMA_ERROR`**: `EXTERN` needs `cls`, a function; `LOCAL` and
       `EXTERN` need `name`, a string; `create` is absent or a function. Today the first is a `TypeError` at the
       seal (or nothing when the field is nullable), the others a marker without a name or a `TypeError` at the first
       use. Set aside: `cls` alone (the same hole one key further); the checks at `shape()` (thunk fields, as in
       point 1); `EXTERN` without `cls` accepted, with no class check on write (without `create` the engine could
       build no object for a state it receives).
    6. **`fields` must be a plain object** (prototype `Object.prototype` or `null`), checked at `shape()`; the same
       for the `props` of `model()`, checked by `model()`, which builds its own `fields`. A literal `__proto__: value`
       key sets the prototype whenever `value` is an object or a function, which every valid field is, so the rule
       catches every field lost that way; an own key named `__proto__` is still refused by its name (choice 49).
       Set aside: leaving it silent (a field vanishes, nothing says so); walking the prototype chain for inherited
       fields (they would become fields, or the error would depend on what the prototype holds); refusing only a
       prototype that looks like a field (a guess).

    **Tests** (test author, before the code; status against the code of `9d9ae66` by reading, not run). Helpers of
    `test/named/fixtures.ts` (`expectCode`, `rigOf`). `Good = shape('G', { n: num() })`, `c` a container of `Good`
    with the input `{ n: 1 }` and one subscriber.
    - `test/named/shape.test.ts`, **to change**: "create() seals too: a bad shape given to create is refused, the
      container stays usable" becomes "create() outside a step is WRITE_OUTSIDE_STEP whatever the shape, and seals
      nothing". With `Bad = shape('CreateBad', { x: () => { calls++; return { slot: 99 } } })`: `c.create(Bad, {})`
      outside a step is `WRITE_OUTSIDE_STEP`, `calls` is 0, and the container still steps. Red (`SCHEMA_ERROR`,
      `calls` 1). The header of the file loses "Assumed contract (to be confirmed ...)" for a reference to this
      choice, and gives the order of `create`.
    - `test/named/shape.test.ts`, **to add** in "shape(): the declaration":
      - "fields written with a literal __proto__ key are refused at once: SCHEMA_ERROR". `shape('P', { __proto__:
        { slot: STR } } as any)` and `shape('P', { a: str(), __proto__: () => num() } as any)`, written as literals
        (not a computed key, not `defineProperty`). Red (no error, the field is lost).
      - "fields that are not a plain object are refused at once: SCHEMA_ERROR". `[str()]`, `new Map()`,
        `Object.create({ a: str() })`, an instance of a class, `null`, `undefined`. Red (accepted, or `TypeError`).
      - "control: fields with a null prototype are accepted". An `Object.create(null)` given `a: str()`, then a
        container whose snapshot is `{ a: 'x' }`. Green.
    - `test/named/shape.test.ts`, **to add** in "shape(): errors raised at the seal, not at the declaration" (each
      one: `shape()` does not throw, the first `createContainer` is `SCHEMA_ERROR`):
      - "a nullify REF that is not nullable is refused at the seal; nullify is not read on another kind".
        `{ slot: REF, shape: P, nullify: true }` and the same with `nullable: false`; `{ slot: STR, nullify: true }`
        is a plain string field. Green (pin).
      - "an EXTERN class that declares constructor parameters needs create, or a nullable field". `NeedsArg` with
        `constructor(public x: number)`: refused as a plain field and as a thunk field; with `create: () => new
        NeedsArg(0)` the container builds and hydrates the state; with `nullable: true` and no `create` it builds
        and the field is `null`. Green (pin).
      - "an EXTERN without cls, or with a cls that is not a function, is refused at the seal". `{ slot: EXTERN, name:
        'C' }` with the input `{ x: { $custom: 'C', state: {} } }`; the same field with `nullable: true` and the
        input `{}`; `cls: {}`. Red (`TypeError`, or a container that builds).
      - "a LOCAL or an EXTERN without a name string is refused at the seal". `{ slot: LOCAL }`, `{ slot: LOCAL, name:
        5 }`, `{ slot: EXTERN, cls: Counter, nullable: true }`, each with the input `{}`. Red (the container builds).
      - "a create that is not a function is refused at the seal". `{ slot: LOCAL, name: 'S', create: 5 }`, the same
        with `nullable: true`, `{ slot: EXTERN, name: 'Counter', cls: Counter, create: 'x', nullable: true }`, each
        with the input `{}`. Red (`TypeError`, or a container that builds).
      - "a field that is not a FieldSpec is refused at the seal". `shape('U', { a: undefined as any })`, and `null`.
        Green (pin).
      - "the root of a container must be a shape: anything else is SCHEMA_ERROR" (existing, **to extend**): also
        `null`, `undefined`, `'Good'`, `{ slot: NODE, shape: Good }`, `() => Good`. Red for `null` and `undefined`
        (`TypeError`).
    - `test/named/shape.test.ts`, **to add**, new group "shape(): create(), the step and the seal":
      - "a bad shape given to create inside a step is SCHEMA_ERROR, and the step is refused with it".
        `c.step(() => { c.root.n = 2; c.create(Bad, {}) })` is `SCHEMA_ERROR`, twice in a row (not marked sealed);
        the snapshot is `{ n: 1 }`, no batch, `batchId` 0. Green (pin).
      - "a seal error caught inside the step dooms it: STEP_DOOMED". `c.step(() => { c.root.n = 2; try {
        c.create(Bad, {}) } catch {} })` is `STEP_DOOMED`; the snapshot is `{ n: 1 }`, no batch, `batchId` 0; the
        next step, `c.root.n = 3`, is accepted with batch 1. Red (the step is accepted).
      - "the type given to create must be a shape: SCHEMA_ERROR inside a step, which dooms it". For `{ name: 'x' }`,
        `{ slot: NODE, shape: Good }`, `() => Good`, `'Good'`, `null`, `undefined`: `c.step(() => c.create(v, {}))` is
        `SCHEMA_ERROR`, the same call caught inside the step gives `STEP_DOOMED`, and outside a step it is
        `WRITE_OUTSIDE_STEP`. Red (`TypeError`).
      - "a shape sealed by a create stays sealed when the step is refused". A shape with a counting thunk, created
        in a step whose function then throws: the thunk was called once; a second step creates it again: still
        once. Green (pin).
    - `test/named/shape-equivalence.test.ts`, **to add**, new group "shape() against the typed constructors: the
      entries take a model", with `M = model('M', { n: num })` and a container of it:
      - "a lazy type is not a root: createContainer(lazy(() => M)) is SCHEMA_ERROR". Green (pin).
      - "create() of a lazy type, or of a type that is not a model, is SCHEMA_ERROR and dooms the step". For
        `lazy(() => M)`, `str`, `list(M)`, `nullable(M)`: `c.step(() => c.create(t, { n: 1 }))` is `SCHEMA_ERROR`,
        caught inside the step it is `STEP_DOOMED`; control in the same test: `c.create(M, { n: 1 })` works. Red
        (`TypeError`).
      - "model() refuses props written with a literal __proto__ key: SCHEMA_ERROR". `model('P', { a: str,
        __proto__: num } as any)`, written as a literal. Red (no error, the prop is lost).

    No other existing test changes: the old suites never call `create` with a bad shape outside a step, never give a
    `lazy` type as a root, and always give `name` and `cls`.

    **Code** (core author, after the tests; none of the eleven engine files):
    - `src/index.ts`: `ContainerImpl.create` checks the step first, then refuses what is not a shape, then seals; a
      `CrafterError` of these two dooms the root step before it is rethrown (`core.assertStep()` and `core.doomed`
      are enough). All of it sits in the branch of a type that is not yet sealed: the path of a sealed shape reads
      `$sealed` as today, with at most the test that the type is not `null` or `undefined` before it. The constructor
      refuses `null` and `undefined` with `SCHEMA_ERROR` instead of a `TypeError`. The comment "before the step is
      looked at" goes.
    - `src/shape.ts`: `shape()` refuses `fields` that are not a plain object, before it reads the keys; the
      conversion of a field gives an invalid descriptor for an `EXTERN` whose `cls` is not a function, a `LOCAL` or
      `EXTERN` whose `name` is not a string, a `create` that is neither `undefined` nor a function (so that the arity
      test never reads `cls.length` of a missing class); `seal()` no longer returns in silence for what is not a
      shape (or `index.ts` refuses it before the call). The arity test stays where it is.
    - `src/dsl.ts`: `model()` refuses `props` that are not a plain object. No arity check, nothing for `lazy`.
    - Measure: reduced, TYPES create only (the one path touched, `create` of a sealed shape); no case may lose.

### Added with decision D7 of Daniel, 2026-12-19: an assignment reconciles (tests: `test/named/reconcile.test.ts`, `test/replay/reconcile-replay.test.ts`)

55. **Decided by Daniel, contract by the design arbiter (Fable), 2026-12-19.** **An entry (plain data) given where a
    node is expected is reconciled with the node in place: matched by id when it carries one, by place when it does
    not; only what differs is written; identical content is an empty step. An instance given at the same place stays
    a move** (section 1 "Entry"; section 4 "Moves"; section 5 "Model instance" and "Assigning an entry"; section 6
    "Ids"; section 7). Daniel's decision (D7): replacing a branch by an identical content changes nothing, the
    assignment goes down into the branch and reconciles it by id, only the fields whose value changes wake and emit;
    `custom` compares the state, `opaque` the reference, `frozen` the reference unless it says content. This contract
    settles the rest.
    - **Instance against entry.** An instance is an identity, an entry is content. `x.f = instance` is the move of
      section 4, unchanged, a created instance included (the caller holds it, so it must be the node the field
      holds). **Completed by choice 62 (the hybrid and decision B, Daniel, 2026-12-20):** the instance still takes
      the place and every reader of the place wakes, as before; a reader that holds the old node wakes only if a
      value it read differs, and a model field emits one `replace` (tests 6 and 7 below then expect `['replace']`). `x.f = plain data` is new: before this choice it
      was `INVALID_VALUE` on a model field and on a collection field, so nothing that worked changes meaning.
    - **Matching.** With `$id`: the node of that id (the occupant: kept; held elsewhere in the container: moved in;
      held by no instance: born with that id; of another type: `INVALID_VALUE`). Without `$id`: the node in place
      (a field, a map key, a list position), or a new node with a minted id when the place is empty or when its
      occupant is named elsewhere in the entry (precision at the end of this choice).
    - **Lists of models**: by identity as soon as one element is an instance or carries `$id` (an element without
      `$id` is then a new node), by position otherwise (the rule of Ravioli 1.9's `reconcile`). **Lists of
      primitives**: by position (array) or by cell id (`$list`). **Maps**: by key; a record carries no order, `$map`
      does. **Sets**: by value, in the order of the entry.
    - **Leaves**: written as the assignment of the field writes them, from a value or from the snapshot form;
      `custom` with another state keeps its object and hydrates it; `opaque` absent or as a marker keeps its value.
    - **Nothing new in the batch**: the net rule and the five operations; patches at the closest to the change;
      inverse by the same rule; a change of order by choice 52. No new error code.
    - **Ids**: a new node without `$id` takes the next rank of the step; kept, moved and `$id`-born nodes use none.
    - **`restore` (D4)** reuses it on the root; its own contract is still to write.
    - **Cost**: leaf writes and instance assignments untouched; one walk of the entry; judged by the `branch replace`
      cases of the bench (`788008c`), whose Crafter side must assign the plain input for the measure after.

    **Existing tests.** None becomes false: every existing test that replaces a node gives an instance (`c.create`),
    and no test pins the refusal of plain data at a node place (read on 2026-12-19, not run). Two change their
    wording, and one bench case changes its code:
    - `test/named/lifecycle.test.ts`, "an element replaced by an equal copy: the old one dies, the copy has a new id,
      patches are remove then add": expectations unchanged (an instance is given); the title becomes "an element
      replaced by a created instance of equal content: the old one dies, the instance has a new id, patches are
      remove then add", since an equal copy given as plain data is now the opposite case.
    - `test/named/shape-equivalence.test.ts`, "the error codes of the same mistakes are the same": the last mistake,
      `s.c.root.todos = []`, is no longer one (it empties the list on both sides; the test stays green because both
      sides answer `none`). It becomes `s.c.root.todos = 5` (`INVALID_VALUE`), and `todos = []` joins the scripted
      sequence of the same file as an ordinary write compared on both sides.
    - `bench/bench.js`, Crafter side of `branch replace`: `r.branch = c.create(Branch, branchInput(mode, s))` becomes
      `r.branch = branchInput(mode, s)`; the `c.create` form is kept under another case name as the comparison point.
    - `test/named/values.test.ts`, "compare by reference (default): the same reference is no change, an equal copy is
      a change" stays true as it is: that is the rule of `frozen` inside an entry too.

    **Tests to write** (test author, before the code; status against the core of `c88b841` by reading, not run:
    every test is red with `INVALID_VALUE` unless marked pin). New file `test/named/reconcile.test.ts`, helpers of
    `test/named/fixtures.ts` (`Todo`, `Board`, `Pair`, `Tree`, `todo`, `boardRig`, `rigOf`, `expectCode`, `idsOf`,
    `wireOf`, `copyOf`, `replicaOf`, `feed`, `byPath`, `normalizeLimbo`, `expectBatchReplays`). Local models: `Outer`
    (`n: num`, `inner: Pair`); `Leafy` (`cfg: frozen({ a: 1 })`, `cfgC: frozen({ a: 1 }, { compare: 'content' })`,
    `sock: opaque('Socket', () => new Socket())`, `gauge: custom('Gauge', Gauge)` with a `Gauge` that records its
    `hydrate` calls, `lead: reference(Todo, { onDelete: 'nullify' })`); `Holder` (`leafy: Leafy`, `todos: list(Todo)`,
    `who: reference(Todo)`, `outer: Outer`, `team: Team`); `Team` (`lead: reference(Todo, { onDelete: 'nullify' })`
    declared first, then `members: list(Todo)`). Default origin `o`; the first step has key 1, so its first minted
    id is `o:1:0`.
    - Group "a model field given an entry" (rig `Pair` with `{ a: todo('A'), b: todo('B') }`, unless said):
      1. "identical content is an empty step: no batch, no number, the same instance, nobody woken". An autorun
         reads `root.a.title`; `root.a = { title: 'A', done: false }`: no batch, `batchId` 0, `root.a` is the same
         object with the same id, the autorun ran once.
      2. "one leaf differs: one replace at the path of the leaf, only its readers wake". `root.a = { title: 'A2',
         done: false }` with `inverse: true`: patches `[replace /a/title 'A2']`, inverse `[replace /a/title 'A']`,
         same instance; an autorun on `root.a.title` ran twice, one on `root.a.done` and one on `root.b.title` once.
      3. "its own snapshot and its own wire form change nothing". `root.a = getSnapshot(root.a)`, then `root.a =
         copyOf(c.getHydration().state.a)` (it carries `$id`): no batch either time.
      4. "an empty nullable field: the entry builds a node with the next id of the step, one add". `Board`:
         `root.pinned = todo('P')`: one `add /pinned` whose value is `{ $id: 'o:1:0', title: 'P', done: false }`.
      5. "an entry with the $id of a node that sits elsewhere moves it in, then gives it the content". `Board`, `t1 =
         root.todos.at(1)`: `root.pinned = { $id: idOf(t1), title: 'moved', done: true }`: `root.pinned` is `t1`,
         `todos` has 2 elements, `t1.title` is `'moved'`; no `add` and no `remove` in the patches; the batch replays
         on the wire before.
      6. "an entry with an unknown $id: the occupant dies, a node is born with that id, no rank is used".
         `root.a = { $id: 'ext:9:9', title: 'N', done: false }` then, in the same step, `c.create(Todo, todo('z'))`:
         the old `a` is dead, `idOf(root.a)` is `'ext:9:9'`, the operations are `['remove', 'add']`, and the created
         instance has the id `o:1:0`.
      7. "a created instance still replaces the occupant, whatever its content (control)". `root.a = c.create(Todo,
         getSnapshot(root.a))`: the old one is dead, the id is new, operations `['remove', 'add']`. Pin (green).
      8. "nested models are reconciled too: a deep leaf is one replace at its deep path". `Holder`: `root.outer = {
         n: 1, inner: { a: todo('A'), b: todo('B2') } }`: patches `[replace /outer/inner/b/title 'B2']`, `outer`,
         `inner`, `a`, `b` the same instances.
      9. "a refused step gives everything back". `Board`: a step gives `todos` an entry that changes a title, drops
         an element and adds one, then throws: the snapshot and the hydration are those of before, the three todos
         are alive and are the same objects, no batch; the same step without the throw then mints `o:1:0`.
    - Group "a list of models given an array without ids: by position" (`boardRig`, todos `t0 t1 t2`):
      10. "the same content: an empty step". `root.todos = [todo('t0'), todo('t1'), todo('t2')]`: no batch, same
          three instances.
      11. "the instance at a position stays and takes the content given for that position". `root.todos =
          [todo('t1'), todo('t2')]`: the first two instances stay (titles `t1`, `t2`), the third is dead; patches
          by path: `remove /todos/<c>`, `replace /todos/<a>/title 't1'`, `replace /todos/<b>/title 't2'`; the batch
          replays on the wire before and its inverse gives it back.
      12. "a longer array appends new nodes with the next ranks, in order". Five elements: two `add`, ids `o:1:0`
          then `o:1:1`, `after` the previous last id then `o:1:0`.
      13. "an empty array empties the list". Three `remove`, the three instances dead, the list object the same.
      14. "wake-ups: length, at(i).title and the order channel each wake for their own change only". Three autoruns;
          a same-length entry that changes one title wakes only the reader of that title; a shorter entry wakes
          `length` and the iteration.
    - Group "a list of models given instances or $id: by identity":
      15. "the instances filtered: the others leave, the kept ones are the same instances". `root.todos =
          root.todos.toArray().filter(t => t.title !== 't1')`: one `remove`, nothing else.
      16. "the instances in another order: moves below the threshold, one reorder above it". Three todos reversed:
          only `move` operations; a rig of four todos reversed: exactly one `reorder` whose `order` is the reversed
          ids.
      17. "entries with $id keep their node and take the content; an element without $id is a new node".
          `root.todos = [{ $id: c, title: 't2x', done: false }, todo('new'), { $id: a, title: 't0', done: false }]`:
          `b` is dead, the instance `c` has the title `t2x`, the new node has the id `o:1:0`, the order is `c, new,
          a`; the batch replays on the wire before.
      18. "the wire form of the list is an entry: given back it changes nothing; with a cell taken out it removes
          that element". `copyOf(c.getHydration().state.todos)`, then the same with its second cell spliced out.
      19. "an instance from another list is moved in". `root.todos = [...root.todos.toArray(), root.archive.at(0)]`:
          `archive` is empty, the instance is the same, the patches are moves only.
      20. "the same node named twice is INVALID_VALUE". Twice the instance; twice the `$id`; the instance and its
          `$id`. The step is refused, the state unchanged.
      21. "a node the entry drops while a plain reference points at it: DANGLING_REFERENCE; with nullify the
          reference becomes null". `Holder` with `who` and `leafy.lead` on two todos.
      22. "a kept node keeps its referrers: no patch for the reference". `Holder`: the todo `who` points at is kept
          by a by-position entry that changes its title: one `replace` of the title, `root.who` is the same instance.
    - Group "lists of primitives, maps, sets" (`boardRig`):
      23. "a list of primitives given an array: by position, the cells keep their ids". `root.tags = ['x', 'z',
          'w']`: `replace /tags/<id of y> 'z'`, `add /tags/o:1:0` with `value: 'w'` and `after` the id of `y`.
      24. "the same array is an empty step; a shorter one removes cells from the end".
      25. "a map given a record: by key; absent keys deleted, new keys appended, kept keys stay in place". `scores`
          `a 1, b 2, c 3` given `{ c: 3, a: 10, d: 4 }`: keys `a, c, d`; patches by path `replace /scores/a 10`,
          `remove /scores/b`, `add /scores/d` with `after: 'c'`.
      26. "a map of models given a record: the model under a key is kept and takes the content". `byKey`.
      27. "a map given its wire form takes its order too". The `$map` of the hydration with its entries reversed
          (four keys): one `reorder`.
      28. "a set given an array: added, removed, in the order of the array; the same array is an empty step".
      29. "a collection is never replaced: the same collection instance before and after".
      30. "a collection instance of another field is not an entry: INVALID_VALUE; the collection it holds is no
          change". `root.todos = root.archive`; `root.todos = root.todos`. Pin for the first (green).
    - Group "the leaves of a kept node" (`Holder`, the entry is the snapshot of `leafy` with one key changed):
      31. "frozen by reference: the same object is no change, an equal copy is a replace; by content an equal copy
          is no change".
      32. "opaque: an absent key or the marker keeps the value and does not call the factory; null empties the
          field; another object is a replace with the marker".
      33. "custom: a state of the same text changes nothing and hydrate is not called".
      34. "custom: another state goes to the object held through hydrate, one replace, no signal back; a refused
          step hydrates the previous state back". The object is the same before and after; the argument of `hydrate`
          is a copy (not the `state` object of the entry).
      35. "reference: the same $ref is no change; another one is one replace; the instance is accepted in place of
          the marker".
      36. "a $ref to a node that the same entry creates with its $id is resolved at the end; a $ref with no
          instance is INVALID_VALUE". `root.team = { lead: { $ref: 'n:1' }, members: [{ $id: 'n:1', title: 'n',
          done: false }] }` (the reference is declared, and read, before the list): `root.team.lead` is
          `root.team.members.at(0)`, whose id is `'n:1'`; with `lead: { $ref: 'nope' }` the step is refused.
    - Group "set, map.set and the insertions":
      37. "list.set(i, entry) reconciles the occupant of the position".
      38. "map.set(key, entry): the occupant of the key is kept; a new key builds a node".
      39. "push, unshift, insert and splice build a node from an entry, ids in order; an entry with the $id of an
          element of the same list is ALREADY_IN_LIST".
    - Group "errors":
      40. "what is neither an instance nor plain data is INVALID_VALUE". A number, a string, a function, a class
          instance, `new Map()`, `new Set()`, given to a model field and to a list field. Pin (green).
      41. "a missing required key is SCHEMA_ERROR, a value of the wrong type INVALID_VALUE; the step is refused and
          nothing changed".
      42. "a $id of another model, or that is not a non-empty string, is INVALID_VALUE; of an ancestor, CYCLE".
          `Tree`: `kid.kids.push({ $id: idOf(root), name: 'x' })` is `CYCLE`.
      43. "an error caught inside the step dooms it: STEP_DOOMED; outside a step: WRITE_OUTSIDE_STEP".
    - Group "replica, inverse, ids":
      44. "every batch of a reconciliation replays on the wire before, applies on a replica that keeps its
          identities, and its inverse gives the wire before back". A table of ten entries over `Board` (the cases
          above), `inverse: true`, `expectBatchReplays` both ways, `expectSameIdentities` on the replica.
      45. "the same step on the same state mints the same ids; a refused step leaves no trace". Two containers of
          one origin, one entry that creates three nodes.
      46. "identical content with alwaysEmit: lastBatch stays undefined".
    - `test/replay/tools/ops.ts`, `exec.ts`, `generator.test.ts` and a new `test/replay/reconcile-replay.test.ts`: a
      generator option `reconcile`, off by default (as `reorder` was): an operation "assign an entry" on a random
      node place, the entry drawn from the snapshot or the wire form of the place with random edits (a leaf changed,
      an element dropped, added, reordered, a `$id` kept or stripped). Postconditions, checked inside the step: the
      user snapshot of the place equals the user snapshot the entry stands for; every node the rule keeps is the
      same instance; an unedited entry produces no batch.
    - `test/types/`: nothing to add (the types do not change).

    **Code** (core author, after the tests):
    - a new `src/reconcile.ts` (methods of the kernel, assigned to its prototype in `src/core.ts`): the walk of an
      entry for a model, a list, a map and a set; the table of leaves; the set of the nodes named by one assignment;
      the `$ref` of the entry resolved at its end;
    - `src/slots.ts`, `writeSlot`: the two refusals ("expects a model instance", "is a collection: it cannot be
      assigned") become the call of the reconciliation when the value is plain data; nothing before them moves;
    - `src/nodes.ts`: `ListNode.prep`, `place`, `set`, `splice` and `MapNode.set` accept a model entry;
    - `src/build.ts`: a node built from an entry (a given `$id`, an `opaque` value, nested entries and instances);
    - `src/emit.ts`, `src/apply.ts`, `src/snapshot.ts`, `src/types.ts`, `src/dsl.ts`, `src/shape.ts`: not expected
      to change (the net rule does the rest);
    - `bench/bench.js`: the `branch replace` cases, as said above.

    Variants set aside:
    - an entry always builds new instances (the core before this choice, and the first recommendation): refused by
      Daniel, D7;
    - a created instance reconciled too when its content equals the occupant's: the caller holds the instance, and
      `root.a === created` would be false with the created one dead at commit;
    - matching by position only, `$id` ignored: no keyed reconciliation, and `restore` could not keep the identities
      of a list whose order changed;
    - matching by id only, an entry without ids being all new: a snapshot given back would replace everything, the
      very case D7 wants empty;
    - matching the elements of a list without ids by their content (longest common subsequence, deep equality): a
      cost in the product of the lengths or a hash of whole subtrees, ambiguous with equal elements, and an identity
      that would depend on values;
    - in a list that mixes both, the elements without `$id` matched by position among the named ones: two readings
      of `[{ $id: a }, { title: 'new' }]` (the second element edits `b`, or replaces it);
    - a list that mixes both refused: it forbids the common entry "the known elements with their ids, the new ones
      without";
    - an unknown `$id` refused, or given a minted id instead: `restore` must bring a removed node back with its id,
      and one rule serves both;
    - a `$id` held elsewhere in the container refused instead of moved: an instance at the same place is a move, and
      `restore` needs moves;
    - an absent key meaning "leave as it is" (a merge): an entry is the whole content; a partial update is a write
      of the fields, and a merge could not say that a key is emptied;
    - the order of a record taken as the order of the map: JavaScript puts integer-like keys first, so a map given
      its own snapshot would be reordered;
    - a `custom` state that differs builds a new object: the object held is alive and has listeners; a reception
      already hydrates it in place;
    - a function (`reconcile(node, entry)`, `applySnapshot`) instead of the assignment: the decision is about the
      assignment, and the MobX-like use writes `o.branch = {...}`;
    - a new patch operation for a replaced branch: the net rule already gives the patches closest to the change;
    - the whole entry validated before the first write: the rollback of the step already makes the assignment
      atomic, and the valid case would be walked twice;
    - a typed write of entries in the typed constructors: a mapped type cannot give a property two types; left to
      the typed layer (lot B2).

    **Precision, decided by the design arbiter (Fable), 2026-12-19: a node that the entry names is never matched by
    place** (section 5, "Which node a model entry is for", "A list of models", "Errors", "Cost"; section 6 "Ids").

    The question. The contract above matched each place on its own: with `$id` by id, without `$id` by the node in
    place. It did not say what the node in place is when the same entry names that node somewhere else. The first
    core (one descent, each place matched as it comes) then depends on the order of reading. With `Row` (`cell:
    Todo`, required) and a list of rows read by position:

    ```
    rows before:  r0 { cell: c0 }, r1 { cell: c1 }
    root.rows = [{ cell: X }, { cell: Y }, { cell: { $id: c1, ...Z } }]
    ```

    Read in order, `r1.cell` keeps `c1` and gives it `Y`; the third row, a new node, then takes `c1` away and gives
    it `Z`: `r1.cell` is left empty (`REQUIRED_SLOT_VACATED`; with a nullable field, a `null` that the entry does not
    say), and `c1` was written twice. With the name read before the place, the same entry gives a new node in
    `r1.cell`. This is the failure of `test/replay/reconcile-replay.test.ts` at seed 1337.

    The rule (the core author's proposal, kept and completed; normative text in section 5):
    - **Two readings.** The names of the whole entry are collected first (instances and `$id`, read with the types
      of the places, model entries only); nothing is written, created or minted by that reading. Then the entry is
      reconciled as before, with one change: **a place read without `$id` whose occupant is named elsewhere in the
      entry is read as empty**, so a new node is built there with the next rank of the step.
    - **Independent of the order.** The node in place is the one the place held when the assignment began, unless
      the entry names it; a named node is written once, with the content of the entry that names it. Names before
      and names after the place give the same nodes, the same minted ids, the same batch.
    - **A node named twice**: `INVALID_VALUE`, wherever the two names stand (the same list, two lists, a list and a
      field, a map value) and whatever their form; also the same `$id` twice when no instance holds it.
    - **A node named in a field (or in another list) that is an element of a list.** The list read by identity: the
      node is an occupant that no element names, it leaves the list and goes to its name (unchanged). The list read
      by position: the named occupants are set aside first and the positions are counted on the occupants that
      remain.
    - **A required field.** Never left empty by a name of the same entry (the entry must give the field a model
      entry, which puts a new node there). `REQUIRED_SLOT_VACATED` stays for a required field that the entry does
      not cover.
    - **A map key.** The key stays at its rank when a name takes its node away, whether the name is read before or
      after the key: given as a record, a key that the map held when the assignment began is never a new key.
    - **A name below the old place of its node** wraps it under a new node; `CYCLE` is for a name of the node that
      holds the place of the assignment, or of one above.
    - **One call, one set of names**: the items of one `push`, `unshift`, `insert` or `splice` are read together.
    - **Cost**: one read of `$id` per model entry for the first reading. An entry without names builds no set and
      skips the scan each list made to choose between identity and position; an entry with names fills, in the
      first reading, the set that the walk kept anyway to refuse a node named twice.

    **Who changes: both.** The core, because its result depends on the order of reading. The generator, because its
    oracle in `test/replay/tools/entries.ts` holds the same gap: `walkModel` takes for an entry without `$id` the
    occupant of before the assignment, also when the entry names that node elsewhere, so at seed 1337 it asks for
    `c1` at two places, which no core can give.

    **Existing tests.** None of the tests 1 to 46 above gives an entry that names the occupant of a place it reads
    without `$id` (read in the list above, not run): their expectations stand.

    **Code** (core author):
    - `src/reconcile.ts`: a first reading from each entry point (`assignEntry`, `assignColl`, and once for all the
      items of a call in `ListNode.place`, `set`, `splice` and `MapNode.set`), guided by the type (the node props of a
      model type, computed once per type: model, nullable model, list of models, map of models), which fills
      `ctx.named` and the set of the `$id` seen (those that no instance holds too), and refuses a second name. Both
      stay `null` when the reading met no instance and no `$id`: the entry names nothing;
    - `rcMatch`: without `$id`, an occupant that `ctx.named` holds counts as no occupant (the caller detaches it as
      it detaches any occupant that is replaced; its name attaches it again, "detached earlier in the step and not
      yet dead"); `rcName` leaves the walk;
    - `rcModelList`: no scan for `$id` when the entry names nothing; by position, the cells whose node `ctx.named`
      holds are detached before the pairing;
    - `rcMap`, record form: a key of before keeps its rank. A name read earlier removes the cell of its node (a move
      out of a map removes the slot), and `rcMapPut` then appends the key: so the first reading notes the key order
      of each map that holds a named node, and `rcMap` puts that order back (the keys of before that are kept, then
      the new ones) when a cell was put again. Nothing of this runs for an entry without names;
    - no repair after the fact: a node that has taken the content of its old place cannot be put right (see the
      variants).

    **Generator** (test author, `test/replay/tools/entries.ts`, `exec.ts`, `reconcile-replay.test.ts`):
    - `planEntry` collects the named instances of the drawn entry before the walks (every instance given in it, and
      `pre.byId.get($id)` for every model entry with `$id`), with the same descent as `walkModel`, `walkList` and
      `walkMap`;
    - `walkModel`: for an entry without `$id`, `base` is `null` when the occupant is named, the occupant otherwise;
    - `walkList`, by position: element `i` is walked against the `i`-th element of `preItems` that is not named;
    - `check`: where `base` is `null` and the entry has no `$id`, the node of the place must be a node that was not
      alive before the assignment;
    - `ctx.edited` is true as soon as a place is read as empty because its occupant is named;
    - the check of the key order of a map place stays as it is: it already compares with the keys of before the
      assignment, which is the rule;
    - the case must be drawn on purpose, since the default 200 seeds never meet it (first seen at seed 1337): a new
      edit of a list of models, "by position with named children" (the `$id` of every element stripped, the nested
      entries keeping theirs, together with the existing drop, add and reverse), and a count
      `EntryPlan.displaced` / `stats.displacedEntries` that `reconcile-replay.test.ts` requires to be above zero
      when it runs at least 100 seeds.

    **Tests to write** (test author; `test/named/reconcile.test.ts`, new group "a node named elsewhere in the entry
    is never matched by place"; status against the uncommitted core by reading, not run). Local models: `Row`
    (`cell: Todo`), `Grid` (`rows: list(Row)`, `spare: list(Row)`), `Shelf` (`first: nullable(Todo)`, `items:
    list(Todo)`, `last: nullable(Todo)`, in that order), `Room` (`shelf: Shelf`), `Box` (`cfg: frozen({})`, `item:
    Todo`), `Crate` (`box: Box`); `Outer` and `Tree` as above.
    - 47. "a field whose occupant is named later in the entry takes a new node; the occupant moves and is written
      once". Rig `Outer` (`inner: { a: 'A', b: 'B' }`, instances `a0`, `b0`): `root.inner = { a: todo('N'), b: {
      $id: idOf(a0), title: 'A', done: false } }`. The step is accepted; `inner.b` is `a0`, title `'A'`; `inner.a`
      is a new node of id `o:1:0`, title `'N'`; `b0` is dead; the batch replays on the wire before and its inverse
      gives it back. Red (`REQUIRED_SLOT_VACATED`).
    - 48. "the same with the name read before the place: the same result". `root.inner = { a: { $id: idOf(b0),
      title: 'B', done: false }, b: todo('N') }`: `inner.a` is `b0`, `inner.b` is new with id `o:1:0`, `a0` is dead.
      Pin (green).
    - 49. "a list read by position sets aside the occupants named elsewhere: the others keep their node, whether the
      name is read before or after the list". Rig `Room`, `items` `t0 t1 t2`. First `root.shelf = { first: { $id:
      idOf(t0), title: 't0', done: false }, items: [todo('t1'), todo('t2')], last: null }`: `first` is `t0`, `items`
      is `[t1, t2]` (same instances), the batch holds no `add`, no `remove` and no `replace`. Then, on a fresh rig,
      `root.shelf = { first: null, items: [todo('t0'), todo('t2')], last: { $id: idOf(t1), title: 't1', done: false
      } }`: `items` is `[t0, t2]`, `last` is `t1`, no `add`, no `remove`, no `replace`, nothing is dead. First half
      pin (green), second half red (`t2` dies, `t1` takes the title `t2` then `t1`).
    - 50. "by position, with an occupant named elsewhere and as many elements as before: the last element is a new
      node". `root.shelf = { first: null, items: [todo('x'), todo('y'), todo('z')], last: { $id: idOf(t0), title:
      't0', done: false } }`: `items` is `[t1, t2, n]` with titles `x y z`, `idOf(n)` is `o:1:0`, `last` is `t0`.
      Red.
    - 51. "a map key whose occupant is named under another key takes a new node and keeps its rank". Rig `Board`
      whose input holds `byKey: { k1: todo('v1'), k2: todo('v2'), k3: todo('v3') }` (instances `v1 v2 v3`).
      `root.byKey = { k1: todo('n'), k2: { $id: idOf(v1), title: 'v1', done: false }, k3: todo('v3') }`: `get('k2')`
      is `v1`, `get('k1')` is new with id `o:1:0`, `v2` is dead, `v3` is kept, the keys read `k1, k2, k3`. Then, on a
      fresh rig, the name read first: `root.byKey = { k1: { $id: idOf(v2), title: 'v2', done: false }, k2:
      todo('n'), k3: todo('v3') }`: `get('k1')` is `v2`, `get('k2')` is new with id `o:1:0`, `v1` is dead, the keys
      read `k1, k2, k3`. Both red (the first loses the key `k1`, the second reads `k1, k3, k2`).
    - 52. "a node named twice is INVALID_VALUE wherever the two names stand, known or not". `Room`: the same `$id`
      in `first` and in an element of `items`; the three instances in `items` and the `$id` of one of them in
      `last`. `Tree` with two kids `k0`, `k1` and a node `g` under `k0`: `root.kids = [{ $id: idOf(k0), name: 'k0',
      kids: [G] }, { $id: idOf(k1), name: 'k1', kids: [G] }]` where `G` is `{ $id: idOf(g), name: 'g', kids: [] }`
      (two lists). An unknown `$id` (`'ext:1:1'`): twice in `items`, then once in `first` and once in `items`. Each
      step is refused, the state unchanged, the instances the same and alive, no batch. The known cases pin
      (green), the unknown ones red (the second name takes the node born by the first).
    - 53. "a name that empties a required field outside the entry is still REQUIRED_SLOT_VACATED; filled again in
      the same step it passes". `Holder`: `root.todos = [...root.todos.toArray(), { $id: idOf(root.outer.inner.a),
      title: 'A', done: false }]` alone is refused; followed in the same step by `root.outer.inner.a = todo('f')`
      it is accepted, and `outer.inner.a` is a new node. Pin (green).
    - 54. "a node named under a new node while its old place is read by position (replay seed 1337)". Rig `Grid`,
      rows `r0 { cell: c0 }`, `r1 { cell: c1 }`: `root.rows = [{ cell: todo('n') }, { cell: todo('c0') }, { cell: {
      $id: idOf(c1), title: 'c1', done: false } }]`. Accepted; `r0`, `r1` and `c0` are the same instances, `c0` has
      the title `'n'`; `r1.cell` is a new node of id `o:1:0`, title `'c0'`; `rows.at(2)` is a new row of id `o:1:1`
      whose `cell` is `c1`, title `'c1'`; the batch replays and its inverse gives the wire before back. Then, on a
      fresh rig, the name first: `root.rows = [{ cell: { $id: idOf(c1), title: 'c1', done: false } }, { cell:
      todo('x') }]`: `r0.cell` is `c1`, `c0` is dead, `r1.cell` is new with id `o:1:0`. First half red, second pin.
    - 55. "a name below the old place of its node wraps it under a new node: no CYCLE". `Tree`, `k =
      root.kids.at(0)`: `root.kids.set(0, { name: 'w', kids: [{ $id: idOf(k), name: 'k', kids: [] }] })`:
      `root.kids.at(0)` is a new node of id `o:1:0`, name `'w'`, and its `kids.at(0)` is `k`, alive. Red (`CYCLE`).
    - 56. "the names are read with the types: a $id key inside a frozen value names nothing". Rig `Crate` (`box: {
      cfg: {}, item: todo('I') }`), `it = root.box.item`: `root.box = { cfg: { $id: idOf(it) }, item: todo('I') }`:
      `root.box.item` is `it` (kept by place), `cfg` holds the object given, the only patch is `replace /box/cfg`.
      Pin (green).
    - 57. "the items of one push share their names". Rig `Grid`, `rows` `[r0]`, `spare` `[s0 { cell: d0 }]`:
      `root.rows.push({ $id: idOf(s0), cell: todo('n') }, { cell: { $id: idOf(d0), title: 'd0', done: false } })`:
      accepted; `rows` is `[r0, s0, n]`, `spare` is empty, `s0.cell` is a new node of title `'n'`, `n.cell` is `d0`.
      The minted ids are not asserted here. Red (`REQUIRED_SLOT_VACATED`: `d0` is kept in `s0.cell`, then taken).
    - Replay: `reconcile-replay.test.ts` green on its default seeds and at `CRAFTER_SEED=1337`, with
      `stats.displacedEntries` above zero.

    Variants set aside:
    - the place matched on the state the walk finds (no first reading): the result changes with the order of the
      props in the type and of the elements in the entry, one order leaves a required field empty, and the node
      takes two contents (two `hydrate` of a `custom`, nodes created for the first content and dropped, their ranks
      used);
    - the first walk kept, with a repair when a node already matched by place is named ("stolen"): the node has
      taken the content of its old place by then, and what that content created under it has used ranks, so the
      minted ids and the calls of `hydrate` would still tell the order; an exact repair is a rollback of part of
      the assignment;
    - such an entry refused (`INVALID_VALUE`): nothing in it is ambiguous, and it is the plain way to say "this node
      goes there, and here comes new content" (a snapshot of the wanted tree where only the moved nodes carry their
      id);
    - by position, the place of a named occupant kept as a hole (element `i` against the position `i` of before,
      new when that occupant is named): the entry that lists the remaining elements, the moved one taken out, would
      rewrite every element after the hole and drop the last one;
    - the names collected without the types (every `$id` key found in the entry): a `frozen` or an `opaque` value
      may hold such a key, and the cells of a `$list` of primitives carry one;
    - one set of names per item of a `push` or a `splice`: the result would depend on whether the core matches all
      the items before it fills them;
    - the first reading skipped when the entry "has no `$id`": knowing it is that reading. It is not the validation
      set aside above either: it reads `$id` and the node props only, and no leaf.

### Added with decision D8 of Daniel, 2026-12-19: refused values, dates, number keys (tests: `test/named/refused-values.test.ts`, `test/named/dates.test.ts`, `test/named/map-number-keys.test.ts`, `test/types/dates.ts`, `test/types/map-number-keys.ts`)

56. **Decided by Daniel, contract by the design arbiter (Fable), 2026-12-19.** **`undefined` and `NaN` stay refused
    and the empty value stays `null`; a date is the first `custom` type built into Crafter, an immutable
    `CrafterDate` declared with `date`; a map may declare number keys, `map(V, { key: 'number' })`** (section 2:
    constructors, rules, "Shape API"; section 3 `applyBatch`; section 5: "Values the model refuses", "Map", "Date",
    the table of leaves of "Assigning an entry"; section 6: "Wire form", "Paths"; sections 7 and 8).
    1. **Refused values.** Daniel's decision confirms the core: `undefined` and `NaN` are never in the model (neither
       exists in JSON, `NaN` breaks comparison), the infinities go with `NaN` (a number is finite), and the empty
       value is `null` where the type allows it. Nothing changes in the code; the tests below pin it. `-0` in a
       `num` field was left as it was (accepted, distinct from `0`) with a question for Daniel; **answered
       2026-12-20 (choice 60): `-0` is stored as `0`.**
    2. **Date.** Daniel's decision: dates go through `custom`, the first custom type built in; immutable, replaced
       and not modified, compared on the value, rebuilt by `hydrate`. Settled here:
       - **the class**: `CrafterDate`, a wrapper that keeps the milliseconds out of reach, with `getTime`, `valueOf`,
         `toISOString`, `toJSON`, `toDate` (a new native `Date` each call), no setter. It implements
         `CustomObject<number>`: `subscribe` never signals; `hydrate` gives its time, once, to a date built without
         one, and throws on a date that has a time. So "rebuilt by `hydrate`" is literal (`new CrafterDate()` then
         `hydrate(ms)`, the way of every `custom`), and immutability holds for every date a reader can meet;
       - **the declaration**: the constant `date` (no parameter, like `str`), `DATE = 12` in the Shape API;
       - **the wire name**: `{ $custom: 'Date', state: <ms> }`, in snapshots, hydrations, inputs and patches. The
         state is the time in milliseconds (exact and short; the ISO text is `toISOString()`);
       - **what immutability changes against the other `custom` types**, and nothing else does: a state that
         arrives builds a new object instead of hydrating the one held; a rollback gives the previous object back
         without `hydrate`; Crafter does not subscribe; one `CrafterDate` may sit in several fields; a date of the
         same time is not a change and the field keeps the object it held (choice 40 lets the new object in; for an
         immutable value the one in place can stay, and no computed has to be invalidated);
       - **the write**: a `CrafterDate` as it is, a native `Date` copied; an invalid date is `INVALID_VALUE`.
    3. **Number keys.** Daniel's decision (corrected the same day): number keys are accepted now, the kind of the
       keys is declared for each map, a map that mixes both is refused, other keys stay refused; for `observable()`
       the kind is fixed by the first insertion. Settled here, for the schema: `map(V, { key: 'number' })` (default
       `'string'`), `key: NUM` on a `MAP` field of the Shape API; a finite number, `-0` being `0`; the path segment
       is `String(key)`, read back with `Number` and refused when it is not canonical; in the wire form `$key` is
       that same text and the map carries `$keys: 'number'`; a key of the other kind is `INVALID_VALUE` on `set`
       and simply absent on `get`, `has`, `delete`. **The part of `observable()` is not written here** (a pending
       kind fixed by the first `set`, carried by the first `add` as `keys: 'number'`): it comes with its lot.

    **Existing tests.** None becomes false. To reword: the headers of `test/named/shape.test.ts`,
    `test/named/shape-equivalence.test.ts` and `test/types/shape.ts` say "the eleven slot constants": twelve, with
    `DATE`. `test/named/values.test.ts`, "refuses what is not pure JSON with INVALID_VALUE" (a `Date` in a `frozen`
    field) stays true.

    **Tests to write** (test author, before the code; status against the core of `c88b841` by reading, not run).
    - New file `test/named/refused-values.test.ts` (all pins, expected green), with `M = model('M', { n: num, t:
      nullable(str), xs: list(num), m: map(num), s: set(num), cfg: frozen({ a: 1 }) })`:
      1. "undefined is never a value: a field, a list item, a map value, a set member". `root.n = undefined`,
         `xs.push(undefined)`, `xs.set(0, undefined)`, `m.set('k', undefined)`, `s.add(undefined)`: each
         `INVALID_VALUE`, the state unchanged, no batch.
      2. "NaN and the infinities are refused wherever a number goes". `NaN`, `Infinity`, `-Infinity` in `root.n`,
         `xs.push`, `m.set('k', v)`, `s.add`, and `root.cfg = { a: NaN }`: each `INVALID_VALUE`.
      3. "in an input, a key given as undefined is an absent key; NaN is refused". `{ n: 1, t: undefined }` builds
         with `t` `null`; `{ n: undefined }` and `{ n: NaN }` throw a `CrafterError` (the code is not pinned);
         `{ n: 1, xs: [NaN] }` is `INVALID_VALUE`.
      4. "null is the empty value, where the type allows it". With `t` holding `'x'`, `root.t = null` is accepted
         (`replace /t null`); `root.n = null` is `INVALID_VALUE`.
    - New file `test/named/dates.test.ts` (red: no `date`, no `CrafterDate`), with `Ev = model('Ev', { name: str,
      due: date, end: nullable(date) })`, `T0 = 1766102400000`, `T1 = T0 + 1000`:
      5. "CrafterDate: built from milliseconds, from a Date, from a CrafterDate; getTime, valueOf, toISOString,
         toJSON". `new CrafterDate(T0)`: `getTime()` and `valueOf()` are `T0`, `toISOString()` and `toJSON()` are
         `new Date(T0).toISOString()`, `a < b` and `b - a === 1000` for `T0` and `T1`.
      6. "toDate gives a new Date at each call, and changing it changes nothing". Two calls are two objects;
         `toDate().setTime(0)` leaves `getTime()` at `T0`.
      7. "the Date given to the constructor is copied". `setTime` on it afterwards changes nothing.
      8. "the time is the one Date keeps: -0 is 0, 1.9 is 1, beyond 8.64e15 there is none". `Object.is(new
         CrafterDate(-0).getTime(), 0)`; `new CrafterDate(8.64e15 + 1)` is `INVALID_VALUE`.
      9. "what has no time, or is neither a number nor a date, is INVALID_VALUE". `NaN`, `Infinity`, `new
         Date(NaN)`, `'2026-01-01'`, `true`, `{}`, `null`: the constructor throws; nothing is parsed.
      10. "a date built without argument has no time until hydrate, which works once". `new CrafterDate()`:
          `getTime()` is `NaN`, `toJSON()` is `null`; after `hydrate(T0)` it is `T0`; a second `hydrate(T1)` is
          `INVALID_VALUE` and the time is still `T0`; `hydrate(NaN)` on a new one is `INVALID_VALUE`.
      11. "subscribe never calls its listener and returns a function".
      12. "a date field reads a CrafterDate; snapshot and hydration carry { $custom: 'Date', state }". Input `{
          name: 'e', due: new Date(T0) }`: `root.due` is a `CrafterDate` of time `T0`, twice the same object; the
          snapshot is `{ name: 'e', due: { $custom: 'Date', state: T0 }, end: null }`.
      13. "the input takes a Date, a CrafterDate or the marker; a missing date is SCHEMA_ERROR; a nullable date
          defaults to null".
      14. "assigning a native Date stores a copy: one replace with the marker, the inverse with the previous time".
          `d = new Date(T1)`; `root.due = d`: patches `[replace /due { $custom: 'Date', state: T1 }]`, inverse with
          `T0`; `d.setTime(0)` afterwards leaves `root.due.getTime()` at `T1` and makes no batch.
      15. "assigning a CrafterDate holds that very object". `root.due = x` then `root.due` is `x`.
      16. "the same time is not a change: no batch, nobody woken, the field keeps the object it held". With a `Date`
          and with another `CrafterDate` of time `T0`, alone and in a step that also writes `name` (one `replace
          /name`, nothing for `/due`).
      17. "an invalid Date, a number, a string, the marker, undefined: INVALID_VALUE; null only in a nullable
          field". `root.due = null` is `INVALID_VALUE`, `root.end = null` is accepted.
      18. "one CrafterDate in two fields, and in two containers, is allowed". `root.end = root.due`: accepted, both
          fields read the same object, one `replace /end`.
      19. "a refused step gives the previous object back". The object read after the refusal is the one read before.
      20. "a reader of the field wakes when the time changes, and not for the same time".
      21. "replica: a received time builds a new CrafterDate and the one held before keeps its time". `before =
          replica.root.due`; after the batch `replica.root.due` is another object of time `T1` and
          `before.getTime()` is `T0`; a hydrated container gives the same snapshot as its source.
      22. "the batch replays on the wire before (reference applier), and its inverse gives it back".
      23. "a date is not an item of a list or of a map: SCHEMA_ERROR at the first container". `list(date as any)`,
          `map(date as any)`.
      24. "in an entry (choice 55): the same time changes nothing, another time puts a new object". To write with
          the reconcile lot, not before.
    - New file `test/named/map-number-keys.test.ts` (red: `map` has no option), with `N = model('N', { m: map(str,
      { key: 'number' }), byId: map(Todo, { key: 'number' }), t: map(str) })` and one subscriber:
      25. "set, get, has, delete, size; keys, entries and forEach give numbers, in insertion order". Keys `2`, `1`,
          `10`: `Array.from(root.m.keys())` is `[2, 1, 10]`.
      26. "-0 is the key 0". `m.set(-0, 'z')` then `m.get(0)` is `'z'`, `Object.is(Array.from(m.keys())[0], 0)`.
      27. "NaN and the infinities are refused as keys: INVALID_VALUE, the step refused".
      28. "a text key in a number map and a number key in a text map: INVALID_VALUE on set; absent on get, has,
          delete". After `m.set(1, 'a')`: `m.get('1')` is `undefined`, `m.has('1')` and `m.delete('1')` are `false`,
          `m.set('1', 'b')` is `INVALID_VALUE`; `t.set(1, 'b')` is `INVALID_VALUE` (pin for the text map).
      29. "other keys are refused in both: a boolean, an object, a symbol, a bigint, null, undefined".
      30. "paths: the segment is String(key)". Keys `1`, `2.5`, `-3`, `1e21`: `add /m/1` (`after: null`), `add
          /m/2.5` (`after: '1'`), `add /m/-3`, `add /m/1e+21`; then `replace /m/2.5`, `remove /m/-3`.
      31. "wire form: $keys: 'number' and each $key the text of its number; the user snapshot is a record". The
          hydration state of `m` is `{ $map: [{ $key: '1', value: 'a' }], $keys: 'number' }`; an empty number map is
          `{ $map: [], $keys: 'number' }`; the snapshot is `{ '1': 'a' }`; the text map `t` has no `$keys` (pin).
      32. "hydration round trip: the keys come back as numbers, in order". Keys set as `10`, `2`, `1`.
      33. "replica: the batches apply; get(1) finds, get('1') does not".
      34. "a received key that is not the canonical text of a finite number is BAD_PATCH, nothing changes". Paths
          `/m/01`, `/m/1.0`, `/m/abc`, `/m/NaN`, `/m/-0`, `/m/`; an `after` of `'01'`; a hydration whose `$key` is
          `'01'`; a hydration of `m` without `$keys`, and one of `t` with `$keys: 'number'`.
      35. "input: a record whose keys are the texts of numbers; another key is INVALID_VALUE". `{ m: { 1: 'a',
          2.5: 'b' } }` builds; `{ m: { a: 'x' } }` and `{ m: { '01': 'x' } }` are refused.
      36. "a map of models with number keys: the path of a leaf goes through the key". `byId.set(7, c.create(Todo,
          todo('x')))` then `byId.get(7).title = 'y'`: `replace /byId/7/title 'y'`.
      37. "a change of order above the threshold is one reorder whose order holds the texts of the keys". Four keys
          cleared and set again in the reverse order.
      38. "observers by key: a reader of get(1) wakes on set(1), not on set(2)".
      39. "the key option: 'string' is the default; anything else is SCHEMA_ERROR at the first container".
          `map(str, { key: 'string' })` behaves as `map(str)`; `map(str, { key: 'boolean' } as any)` declares, and
          the first `createContainer` throws.
      40. "in an entry (choice 55): a record of number texts reconciles by key". To write with the reconcile lot.
    - `test/named/shape.test.ts`, **to add**: "DATE declares a date field, nullable or not" (`{ slot: DATE }`, `{
      slot: DATE, nullable: true }`: create, write, snapshot, twin replay, as the other kinds of the file); "a MAP
      key that is neither STR nor NUM is refused at the seal" (`{ slot: MAP, item: STR, key: BOOL }`, `key: 'number'`
      as a text); "a MAP with key: NUM has number keys". `test/named/shape-equivalence.test.ts`, **to add**: `date`
      and `map(V, { key: 'number' })` declared both ways give the same snapshots, hydrations and batches.
      `test/types/shape.ts`: `DATE` is a number, `key` is an optional number of `FieldSpec`.
    - New file `test/types/dates.ts`: `Instance` of a date field is `CrafterDate`; `SnapshotOf` is `{ $custom:
      'Date'; state: number }`; `InputOf` accepts a `Date`, a `CrafterDate` and the marker, the key is required, and
      optional under `nullable`; `CrafterDate` is assignable to `CustomObject<number>`; negative: `set(date)`,
      `reference(date)`, a `string` assigned to a date field, `new CrafterDate('x')`.
    - New file `test/types/map-number-keys.ts`: Value `Map<number, V>`, Snapshot `Record<number, S>`, Input
      `Record<number, I>`; `map(V)` and `map(V, { key: 'string' })` stay `Map<string, V>`; negative: `m.set('a',
      v)` on a number map, `map(V, { key: 'boolean' })`.
    - `test/replay/tools/applier.ts` and `applier.test.ts`: the reference applier keeps `$keys` beside `$map`
      through `add`, `remove`, `move` and `reorder`, and `toUserSnapshot` ignores it; one test, "a map wire form with
      $keys keeps it".

    That is 40 named tests (4 pins, 20 for dates, 16 for number keys, two of them waiting for the reconcile lot),
    the additions to the shape suites and to the applier, and two files of type tests.

    **Code** (core author, after the tests):
    - a new `src/date.ts`: `CrafterDate`;
    - `src/dsl.ts`: the constant `date`, the option of `map`; `src/types.ts`: their types;
    - `src/shape.ts`: `DATE`, the `key` of a `MAP` field, their checks at the seal; `src/index.ts`: the exports
      (`date`, `CrafterDate`, `DATE`);
    - `src/slots.ts`, `writeSlot`: the branch of a date field (a `CrafterDate`, a `Date`, the same time);
      `src/leaf.ts`: equality and wire form of a date;
    - `src/build.ts`: a date from an input and from a wire form; the keys of a number map from a record and from
      `$map`, with `$keys` checked; `src/snapshot.ts` and `src/emit.ts`: `$keys` in the wire form of a number map
      (hydration, and the value of an `add` that carries one);
    - `src/nodes.ts`, `MapNode`: the kind of the keys on `set`, `get`, `has`, `delete`, numbers given back by
      `keys`, `entries`, `forEach`;
    - `src/apply.ts`: a segment, an `after` and an `order` read with the kind of the keys; a received date state
      builds a new object; `src/core.ts`: the rollback of a date slot calls no `hydrate`;
    - `test/replay/tools/applier.ts`, as said above.
    - Measure: the write of a primitive field, the `map value` and `types` cases and `custom signal` must not lose
      (a text map must pay nothing for the option beyond one test of the kind on `set`).

    Variants set aside:
    - a frozen native `Date`: `Object.freeze` does not protect its time, `setTime` still works;
    - a class that extends `Date`: it inherits every setter;
    - the time kept in a `num` field, or the ISO text in a `str` field: the model no longer says it is a date, and
      Ravioli 1.9 held dates (parity);
    - a new primitive kind whose wire form is a bare number or an ISO text: Daniel's decision puts dates in the
      `custom` family, and a bare value does not say what it is;
    - the generic rules of `custom` kept for dates (a received state hydrates the object held): the reader who kept
      the object would see it change, against "replaced, not modified";
    - a general `immutable` option of `custom` (for a `Decimal`, a `Money`) now: it needs a way to read the state of
      an object that is assigned, which the `custom` protocol does not have; the rules of the date are written so
      that they can become that option later;
    - `CrafterDate` without `hydrate` nor `subscribe` (the engine building it with `new CrafterDate(ms)`): simpler,
      but it would no longer be a `custom` object, against the decision;
    - `new CrafterDate()` meaning now, as `new Date()` does: the form without argument is the one `hydrate`
      completes; now is `new CrafterDate(Date.now())`;
    - the ISO text as the state: longer, and compared as a text where the time is one number;
    - a copy of every `CrafterDate` assigned: nothing to protect, it cannot change;
    - a date of the same time taking the place of the one held (the rule of choice 40): nothing to gain for an
      immutable value, and a computed to invalidate;
    - `date()` as a call: there is no parameter;
    - `$key` as a JSON number in the wire form: a key would have two writings (a number here, a text in the path,
      in `after`, in `order`), and the reference applier would have to convert;
    - no `$keys`, the kind read from the schema only: a reader without a schema (`observable()`, a tool) could not
      read an empty map, and Daniel's decision names the marker;
    - the kind of the keys taken from the first key in a schema map: it is declared (Daniel), and an empty map
      would have none;
    - a map that mixes texts and numbers, as a native `Map` allows: `/m/1` would name two keys;
    - number keys turned into texts (`Map<string, V>` with `String(key)`): `get(1)` would not be the key the caller
      wrote, and the decision is number keys;
    - texts that are not canonical accepted (`'01'`, `'1.0'`): two texts for one key;
    - a wrong-kind key throwing on `get`, `has`, `delete`: a native `Map` answers "absent", and a read never throws
      but on a dead instance;
    - other kinds of keys (booleans, dates, objects): refused by the decision.

### Added with decisions Q1 to Q7 of Daniel, 2026-12-17 and 2026-12-19: `observable()` and the MobX-like interface (tests: `test/named/observable-infer.test.ts`, `test/named/observable-updates.test.ts`, `test/named/observable-open-shape.test.ts`, `test/named/tracker.test.ts`, `test/types/observable-open.ts`)

57. **Decided by Daniel, contract by the design arbiter (Fable), 2026-12-19.** **`observable(value)` makes a plain
    object observable without a schema, in one container shared by the process; `update`, `autorun`, `reaction`,
    `computed` and `untracked` are built on `step`; a write outside an update is refused; the shape is open (pending
    types, added keys); `tracker` is the observer a UI connector drives** (section 5, "Observable objects without
    schema"; section 3, `Container`; section 6, "Wire form" and "Patches"; section 7).

    **Renamed by Daniel, 2026-12-20: `action` becomes `update`** in this mode, so that no term is shared between
    Crafter (simple mode, outside SAM) and Ravioli, where `action` stays the pure SAM action. It plays the role of
    MobX's `action`; it may return `refuse(reason)`, which undoes its writes, only its own when it is nested (T28,
    choice 58). The record below was written with the old name and is kept as it was decided: read "update" for
    "action" wherever it speaks of this mode, `observable-actions.test.ts` is now `observable-updates.test.ts` and the
    titles of its tests say "update". The wording "action" in the listed tests titles below is the old one.

    **What Daniel decided** (plan, "Reprise samedi"): Q1 `observable()` lives in Crafter, a plain object, layout
    deduced on the fly, type inferred, ids of the deterministic generator; Q2 one container for every `observable()`;
    Q3 the MobX names, on `step`; Q4 a write outside an action throws, the state unchanged; Q5 a pending type is
    fixed by the first value, another type is then refused, a field created as `null` stays nullable; Q6 a key added
    after creation is accepted, through a Proxy behind the class, `keys(obj)` observed, `add` and `remove` of the
    key in the batch, stable shapes paying nothing; Q7 the React connector later, the core giving now
    `tracker(onInvalidate)` with `track` and `dispose`; D8 the kind of the keys of a `Map` fixed by the first
    insertion, the first `add` carrying `keys: 'number'`.

    **What this contract settles** (design, not functional):
    1. **Creation is a write of the container, so it has a batch.** `observable()` inside an action belongs to that
       step; outside an action it is a step of its own, with one `add` under the root and one batch number. A state
       that changed without a batch could not be followed by a replica, and ids need a step key: two creations
       outside an action would otherwise mint the same ids.
    2. **The root is a list of the top-level objects**, wire form `$list`, paths `/<id>/...`; it is read through
       `container.root` and written only by `observable()`, `destroy()` and moves.
    3. **An object is held until `destroy(obj)`**: no weak link, since the state of a replicable container cannot
       depend on the garbage collector. (Question for Daniel below, because a program must know it.)
    4. **Three functions for containers**, as the test author assumed: `sharedContainer()`, `resetShared(options)`,
       `createObservableContainer(options)`; the options are those of section 3 without `input`, and
       `ObservableContainer` carries the bound functions, so a replica and a private store are usable.
    5. **`delete` cannot be seen**, nor `in`, nor `Object.keys`: the language sends only reads and writes along the
       prototype chain. The removal of an added key is `remove(obj, key)` (MobX's name in its API without proxies,
       like `keys`). `delete obj.k` does nothing and says nothing; this corrects one line of the plan's method.
    6. **The added keys of an object are emitted as the keys of a map**: `add` with `after`, `remove`, `replace`,
       moves, `reorder` at the path of the object; wire form `$added`, an ordered array, absent when empty. A direct
       member would lose the insertion order (a JavaScript record lists integer-like keys first) and would not let a
       reader without schema tell a field from an added key.
    7. **An added key always has a value**: `null` is refused there, its empty state is its absence. So an added
       key needs no nullable mark and no pending state.
    8. **`$nullable`**, in the wire form of an object, names the fields created as `null`: without it a container
       built from a hydration could not know that a field holding `5` accepts `null`.
    9. **A type is fixed by what a commit keeps, and never unfixed afterwards** (not by `null`, not by emptying,
       not by an inverse batch); a value that comes and goes inside one step fixes nothing. So a source and its
       replicas hold the same types at every batch, with nothing added to the patches.
    10. **A hydration carries no memory of types** where no value shows it (a `null` field, an empty collection):
        the container built from it knows less than its source, never more, and accepts all its batches.
    11. **Codes**: everything `observable()` and its objects refuse about a value is `INVALID_VALUE`, never
        `SCHEMA_ERROR`; one new code, `CREATE_WHILE_WAKING`.
    12. **`reaction`**: `effect(value, previous)`, not run at creation, untracked, compared with `Object.is`; no
        option in this lot. **`action`** takes no key and passes `this`. **`untracked`** and **`tracker`** are on
        every container.
    13. **`tracker`**: `onInvalidate` at most once per commit and once per `track` (MobX's rule for a reaction that
        is tracked from outside); `track` on a disposed tracker runs `fn` unrecorded; a tracker belongs to one
        container.
    14. **Classes**: one per signature (names in order, kinds, recursively); no cap.

    **The assumptions of the tests written first (`798be84`)**, one by one:

    | assumption | verdict |
    |---|---|
    | `sharedContainer()` returns the one container, a `Container`-like object | confirmed (`ObservableContainer`) |
    | `resetShared({ origin, inverse })` makes a fresh one, batch 0 | confirmed; it also takes `hydration`, `alwaysEmit`, `onError`, and returns the container |
    | `createObservableContainer({ origin, hydration, inverse })` | confirmed |
    | a value of another type is `INVALID_VALUE`; a write outside an action is `WRITE_OUTSIDE_STEP` | confirmed |
    | `undefined` written to a key is `INVALID_VALUE` | confirmed |
    | `reaction(expr, effect)` does not run the effect at creation | confirmed |
    | a field created with a value refuses `null` | confirmed, and a question for Daniel (below) |
    | `null` does not unfix a type; an emptied list keeps its type | confirmed (point 9) |
    | a key added then removed in one action is nothing | confirmed, with `remove` |
    | the same layout shares its class, the order of the names counts, an added key changes no class | confirmed |
    | ids are deterministic and carry the origin; a refused action leaves no trace | confirmed |
    | an inner action that fails dooms the root action (`STEP_DOOMED`) | confirmed for today's `step`; it is the place `transaction` will change (section 5, "Where `transaction` will come") |
    | an action called from an autorun is queued | confirmed (the core's rule, which differs from MobX) |
    | the replica refusals (`BAD_PATCH`) and the equality of the hydrations | confirmed |
    | creating an observable makes no batch (the counts of `rig.batches`, the batch numbers) | **corrected**: one batch per creation outside an action (point 1) |
    | `delete obj.k` removes the key | **corrected**: it does nothing; `remove(obj, 'k')` (point 5) |
    | deleting a declared key is an error, code left open | **corrected**: `delete` is not seen; `remove(obj, field)` is `INVALID_VALUE` |
    | `Object.keys(obj)` and spread give the declared keys | **corrected**: they never give an added key, and what they give is not specified (the fields are accessors of the class) |
    | `b.child = a.child` moves the nested object without error | **corrected**: `a.child` was created with an object, the field is required: `REQUIRED_SLOT_VACATED`; a top-level object is what moves freely |
    | the `add` of a key has `op`, `path`, `value` | completed: it has `after` too |
    | the reference applier replays the batches | confirmed once the applier knows `$added` (below) |

    **Tests to change** (test author, before the code). Rule for the counts: every `observable()` called outside an
    action is one batch and one batch number, so with `c` such creations before an assertion, a length of
    `rig.batches` grows by `c`, `rig.batches[i]` becomes `rig.batches[i + c]`, and a `batchId` grows by `c`. Applied
    to each test (file, title, new expectation):
    - `test/named/observable-rig.ts`: no code to change; the header says that `rig.batches` also receives the batch
      of each creation, that `resetShared` returns the container and takes the options of section 5.
    - `test/named/observable-infer.test.ts`: nothing changes.
    - `test/named/observable-updates.test.ts` (was `observable-actions.test.ts`), 14 tests:
      1. "two writes in one action make one batch, numbered 1": title "... one batch, numbered after the creation";
         `rig.batches` has length 2, the batch of the action is `rig.batches[1]` and its `id` is 2, `batchId` is 2.
      2. "actions nested in an action run inline in the same step: one batch": length 2.
      3. "an action that changes nothing makes no batch": length 1 (the creation), `batchId` 1.
      4. "two observables touched in one action make ONE batch (the shared container) and one wake-up of a reader
         of both": length 3.
      5. "an error rolls every object back, is rethrown as is, and makes no batch": length 2, `batchId` 2.
      6. "an invalid write in the middle refuses the whole action, earlier writes included": length 2.
      7. "an inner action that fails dooms the root action even if the outer function catches the error": length 1.
      8. "an observable assigned into another is moved, not refused": rewritten with a top-level object. `c =
         observable({ x: 1 })`, `b = observable({ child: { x: 2 } })`, `action(() => { b.child = c })()`: `b.child`
         is `c` (the same object, the same id), `b.child.x` is 1, `sharedContainer().root.toArray()` is `[b]`.
      9. "a leaf write throws WRITE_OUTSIDE_STEP and the old value is read afterwards": length 1, `batchId` 1.
      10. "nested object, list, Map and Set writes throw too": length 1.
      11. "creating an observable is not a write of the shared state that needs an action": title "creating an
          observable outside an action is a step of its own"; it does not throw, `rig.batches` has length 1,
          `batchId` is 1.
      12. "an action that was refused leaves the next action working": length 2.
      13. "inside an action, it neither breaks the step nor the batch" (`untracked`): length 2.
      14. "sharedContainer() is the same object until it is reset, and a reset starts at batch 0": `batchId` is 2
          before the reset (creation, action), 0 after.
    - `test/named/observable-open-shape.test.ts`, 28 tests; in all of them `delete o.x` becomes `remove(o, 'x')`
      (imported from `'../../src'`), and the header of the file says so:
      15. "null is accepted while the type is still pending (null to null is no change, no batch)": length 1.
      16. "fixing a type is a write: it makes one replace, and wakes a reader of the field": length 2; the one
          `replace` is `rig.batches[1].patches`.
      17. "a pending type that is refused is not fixed: a rollback leaves it pending": final length 2.
      18. "an added key is accepted, read back, rewritten and deleted": `remove(o, 'k')`, which returns `true`.
      19. "adding, writing or deleting an added key outside an action throws WRITE_OUTSIDE_STEP, state unchanged":
          `remove(o, 'k')` outside an action is `WRITE_OUTSIDE_STEP`; final length 2.
      20. "a declared key cannot be deleted (an error, code left open), and writing undefined to a key is refused
          (use delete)": title "a field of the layout cannot be removed (INVALID_VALUE), and writing undefined to a
          key is refused (use remove)"; `write(() => { remove(o, 'a') })` is `INVALID_VALUE`; the rest unchanged.
      21. "deleting a key that is absent is not a change and makes no batch": `remove(o, 'nope')` returns `false`;
          length 1.
      22. "an add then a delete of the same key in one action is no change: no batch": `remove`; length 1.
      23. "Object.keys and spread give the declared keys only, keys(obj) gives all, in insertion order": title
          "keys(obj) gives the fields then the added keys; Object.keys, spread and `in` do not see an added key";
          `keys(o)` is `['a', 'b', 'k', 'j']` (unchanged); `Object.keys(o)` holds neither `'k'` nor `'j'`; `({
          ...o }).k` is `undefined`; `'k' in o` is `false`. Nothing else is asserted on `Object.keys` and spread.
      24. "keys(obj) follows deletions and a re-add goes to the end": `remove`.
      25. "a reader of keys(obj) is woken by an add and by a delete, once per action, not by a value write":
          `remove`.
      26. "an absent key reads undefined, and the reader is woken at the add and at the delete": `remove`.
      27. "a computed that reads an absent key is invalidated by its add": `remove`.
      28. "adding a key emits add /path/k with its value; the inverse is a remove of the same path": length 2; the
          batch is `rig.batches[1]`; the `add` also has `after: null`.
      29. "deleting a key emits remove /path/k; the inverse is an add of the value it had": `remove`; the removal
          is `rig.batches[2]`, the addition `rig.batches[1]`; the inverse `add` has `after: null`.
      30. "rewriting an added key emits a replace, not an add": `rig.batches[2]` against `rig.batches[1]`.
      31. "an added key that holds a list or a Map emits an add of its wire form": `rig.batches[1]`.
      32. "the batch replays on the hydration taken before (reference applier), and its inverse gives it back":
          `b = rig.batches[1]`; `remove`; the second batch is `rig.batches[2]`.
      33. "a replica that applies the batches adds and removes the same key, and ends in the same state":
          `rig.batches[1]` then `rig.batches[2]`; `remove`.
      34. "on a replica the type of the added key is the one of its first value: a replace of another type is
          BAD_PATCH": `rig.batches[1]`.
      35. "on a replica an add of a key already present is BAD_PATCH, a remove of an absent key is BAD_PATCH,
          nothing changes": `rig.batches[1]`; the forged `add` carries `after: null`, so that the key already
          present is its only fault.
      36. "the snapshot of the object holds the added keys, and no deleted one": `remove`.
      37. "a key added to a nested object has its path under it": `rig.batches[1]`.
      38. "a refused action adds no key: reading undefined, keys unchanged, no batch": length 1, `batchId` 1.
      39. "a refused action does not delete a key": `remove`.
      40. "a refused action does not change the fixed type of a key": `remove`.
      41. "a doomed root action (an inner action failed, the outer caught it) adds no key": length 1.
      42. "the shared container stays usable after refusals: batch numbers go on from the last accepted one": the
          ids are `[1, 2, 3]` (the creation is 1), `batchId` is 3.
    - `test/types/observable-open.ts`, 2 lines: the control `action(() => { delete d.k })` becomes `action(() => {
      remove(d, 'k') })`; the negative `delete d.a` becomes `// @ts-expect-error: a required key is not removable`
      over `action(() => { remove(d, 'a') })`.
    - Tests that pin today's nested action and will change with `transaction`, not now: "an inner action that
      fails dooms the root action even if the outer function catches the error" (actions) and "a doomed root action
      (an inner action failed, the outer caught it) adds no key" (open shape).

    **Tests to add** (test author, before the code; all red until the code exists).
    - `test/named/observable-infer.test.ts`:
      1. "a Date becomes a CrafterDate field; a native Date assigned is copied". `observable({ d: new Date(T0)
         })`: `o.d` is a `CrafterDate` of time `T0`; the snapshot is `{ d: { $custom: 'Date', state: T0 } }`;
         `o.d = new Date(T1)` in an action is one `replace`.
      2. "what observable() cannot hold is INVALID_VALUE, never SCHEMA_ERROR, and nothing is created". A function,
         a class instance, a symbol, a bigint, `NaN`, `[[1]]`, `[1, 'a']`, `[null]`, `[{ a: 1 }, { b: 2 }]`,
         `[new Date()]`, a `Map` with keys `'a'` and `1`, a `Map` with a boolean key, a key `$x`, an own key
         `__proto__`: each is `INVALID_VALUE`, the root keeps its length, `batchId` does not move.
      3. "the value given is a plain object; an observable of the container is returned as it is". `observable([1])`,
         `observable(new Map())`, `observable(5 as any)`, `observable(null as any)`: `INVALID_VALUE`;
         `observable(o)` is `o`, and no batch.
      4. "a key given as undefined is absent; a getter is read once". `observable({ a: 1, b: undefined })`:
         `keys(o)` is `['a']`, and `o.b = 2` in an action adds a key; `observable({ get t() { return n++ } })`:
         `o.t` reads the same number twice.
      5. "the kinds are part of the layout". `{ x: 1 }` and `{ x: 'a' }` have two classes; `{ v: null }` twice has
         one; `{ xs: [] }` and `{ xs: [1] }` have two.
      6. "a list of objects takes the layout of its first element; a key the first lacks is an added key of its
         element". `observable({ todos: [{ t: 'a' }, { t: 'b', extra: 1 }] })`: both items share their class,
         `keys(o.todos.at(1))` is `['t', 'extra']`, `Object.keys(o.todos.at(1))` does not hold `'extra'`.
      7. "an observable given inside the value is moved under the new object". `c = observable({ x: 1 })`, `p =
         observable({ child: c })`: `p.child` is `c`, the root is `[p]`.
      8. "the value is copied: changing it afterwards changes nothing". The object and a nested array given are
         changed after the call; the observable and its snapshot are not, and no batch is made.
    - `test/named/observable-updates.test.ts`:
      9. "creation outside an action is one batch: an add under the root, after the previous top-level object".
         Two creations: `rig.batches[0].patches` is `[{ op: 'add', path: '/' + idOf(a), value: { $id: idOf(a), v:
         1 }, after: null }]`, its inverse `[{ op: 'remove', path: '/' + idOf(a) }]`; the second `add` has `after:
         idOf(a)`; `batchId` is 2.
      10. "created inside an action, an observable is part of that batch; in a refused action nothing is created".
          Two creations and a write in one action: one batch, two `add`; an action that creates then throws: the
          root keeps its length, no batch, `isAlive` of the object is `false`.
      11. "the root lists the top-level objects in creation order, and its readers wake on a creation and on a
          destroy". `root.toArray()` is `[a, b]` (the same objects); an autorun reading `root.length` sees 2, 3, 2.
      12. "destroy: a remove at the root, the object dead after the commit". One patch `remove /<id>` (inverse: the
          `add` with its `after`); `isAlive(o)` is `false`, `o.n` is `DEAD_INSTANCE`; outside an action
          `WRITE_OUTSIDE_STEP`; `destroy(o.child)` and `destroy({})` are `INVALID_VALUE`.
      13. "created and destroyed in one action: no batch, no batch number".
      14. "a nested object moved out of a field created with a value refuses the action: REQUIRED_SLOT_VACATED".
          The code of the old test 8 (`b.child = a.child`): the code is `REQUIRED_SLOT_VACATED`, `a.child.x` is
          still 1, `b.child.x` still 2, no batch. With `a = observable({ child: null })` filled in an action
          first, the same move is accepted and leaves `a.child` `null`.
      15. "observable() while observers are waking is CREATE_WHILE_WAKING". `autorun(() => { observable({ n: 1 })
          })` throws that code and the root keeps its length; inside the `fn` of `tracker.track` the creation is
          accepted.
      16. "isolation from other containers". Inside `action`, a write to a model of a `createContainer` is
          `WRITE_OUTSIDE_STEP`; an observable assigned into such a model, inside a step of that container, is
          `CROSS_CONTAINER_MOVE`; an object of `createObservableContainer()` is written by `c.action`, woken in
          `c.autorun`, listed in `c.root`, and not written by the module-level `action` (`WRITE_OUTSIDE_STEP`).
      17. "after resetShared the objects of the old container are readable and no longer written by action()".
          `o.n` still reads; `action(() => { o.n = 2 })()` is `WRITE_OUTSIDE_STEP`; `observable({ child: o })` is
          `CROSS_CONTAINER_MOVE`.
      18. "reaction: the effect receives the previous value; an action it calls is queued and has its own batch".
          Values `[[2, 1], [3, 2]]`; the echo written by the effect is seen after the outer action returns.
      19. "a reaction created inside an action first evaluates after the commit; in a refused action it never
          runs, and its disposer is harmless".
      20. "action passes this and the arguments; a write after an await is WRITE_OUTSIDE_STEP".
      21. "untracked: a computed read inside keeps its own sources". An autorun reading `untracked(() => c.get())`
          is not woken by the source of `c`; `c.get()` then gives the new value.
    - New file `test/named/tracker.test.ts` (module-level `tracker` on observables, unless said):
      22. "track runs fn at once and returns its result; nothing is told before a source changes".
      23. "onInvalidate is called once after the commit that changes a source, after the batch is heard, and fn is
          not run again".
      24. "at most once per track: further changes tell nothing until the next track, which arms it again".
      25. "the sources are those of the last track". A branch no longer read no longer tells.
      26. "a refused action, a net-empty change and a write to what was not read tell nothing".
      27. "track rethrows the error of fn and keeps the sources read before it".
      28. "dispose: nothing is told afterwards; it is safe before the first track and twice; track on a disposed
          tracker runs fn and records nothing".
      29. "a track inside an autorun, and inside another track, records for its own tracker only".
      30. "untracked inside track records nothing; a computed read in track tells only when its value changes".
      31. "an absent key and keys(obj) read in track: an added key tells".
      32. "onInvalidate may track again at once; an action it calls is queued".
      33. "an error of onInvalidate follows the rule of observers (onError, or rethrown after the others ran)".
      34. "container.tracker on a container of createContainer; on a replica it is told after applyBatch".
          `container.untracked` on the same container: a read through it does not register an autorun.
      35. "a thousand trackers created, tracked and disposed: a later change calls none of them".
    - `test/named/observable-open-shape.test.ts`:
      36. "a key cannot be added with null, and an added key never takes null". Both `INVALID_VALUE`; `keys(o)`
          unchanged.
      37. "delete does nothing (the language gives no hook): the key stays, no batch". For an added key and for a
          field; pinned so that the trap is documented.
      38. "remove: true when the key was there, false when absent; a field, a symbol and what is not an observable
          are INVALID_VALUE".
      39. "names: $x, __proto__, toString and a symbol cannot be added; o.toString still reads the function".
      40. "a key removed and added again in one action with another kind: remove then add, and the replica
          follows". Patches `[remove <path>, add <path> 'x' after ...]`; the replica then refuses a number there.
      41. "the order of the added keys travels". Keys `k` then `j`: the `add` of `j` has `after: 'k'`; after
          `remove(o, 'k')` the inverse is `add` with `after: null`, and the reference applier gives back the
          hydration before, `$added` in the same order.
      42. "four added keys removed and added again in the reverse order: one reorder at the path of the object".
      43. "wire form: $added in order and absent when there is none; $nullable names the fields created as null".
          `observable({ a: 1, v: null })` with `k` added: the hydration cell value is `{ $id, a: 1, v: null,
          $nullable: ['v'], $added: [{ $key: 'k', value: 'x' }] }`; after the removal of `k` there is no `$added`;
          an object without such fields has neither member.
      44. "an entry is the whole content of an open object". `o.child = { x: 2, extra: 1 }` adds `extra` to the
          node in place (same instance); `o.child = { x: 2 }` removes it; `o.child = { extra: 1 }` is
          `INVALID_VALUE` (the field `x` is missing).
      45. "a type is fixed by what a commit keeps". `o.v = 5; o.v = null` in one action: no batch, and `'x'` is
          accepted afterwards; `xs.push(1); xs.clear()` in one action, then `push('a')` accepted; inside one
          action `o.v = 5; o.v = 'x'` is `INVALID_VALUE`.
      46. "a field created as null typed by an object: add of the node, remove back to null, another layout
          refused". Patches `add <path>/v { $id, x: 1 }` then `remove <path>/v`; `o.v = { y: 1 }` is
          `INVALID_VALUE`.
      47. "a replica fixes the same types as its source". After the batches, a local step of the replica that
          writes another kind is `INVALID_VALUE`, for a field, a list and an added key.
      48. "a hydration carries no type where no value shows it". Source: `v` typed by `'a'` then `null`, a list
          typed then emptied; a container hydrated then accepts a number in both, where the source refuses;
          source: `v` created as `null` and holding 5: the hydrated replica applies `replace <path>/v null`.
      49. "Map keys: fixed by the first key, or by the keys given at creation". `new Map()` then `set(1, 'a')`:
          `set('b', 'x')` is `INVALID_VALUE`, `get('1')` is `undefined`; `new Map([[1, 'a']])` has number keys
          from the start.
      50. "the add that fixes number keys carries keys: 'number', and only that one". The first `add` is `{ op:
          'add', path: <path>/m/1, value: 'a', after: null, keys: 'number' }`; the next has no `keys`; the
          hydration of the map carries `$keys: 'number'`; on the replica `get(1)` finds and `get('1')` does not;
          a map with string keys carries neither `keys` nor `$keys`.
      51. "a Map emptied keeps the kind of its keys, also after the inverse batch; a key set and deleted in one
          action fixes nothing".
      52. "a hydration that is not the wire form of an observable container is BAD_PATCH". A state that is a
          model, a `$ref`, a `null` in a field that `$nullable` does not name, an `$added` cell whose key is a
          field.
    - `test/types/observable-open.ts`, to add: `Observed` of a `Date` field is `CrafterDate`; `tracker` returns `{
      track, dispose }`, `track` returns the type of its function and `onInvalidate` takes no argument; the
      `effect` of `reaction` gets `(value, previous)` of the type of `expression`; `remove` takes the optional keys
      only and returns `boolean`; `destroy` takes an object and returns `void`; `sharedContainer()`, `resetShared()`
      and `createObservableContainer()` return an `ObservableContainer`, whose `root.at(0)` is `object |
      undefined`; negative: `resetShared({ input: {} })`, `tracker()`, `observable(5)`.
    - `test/replay/tools/applier.ts` and `applier.test.ts`: on a model wire, a segment that is not a member is
      looked up in `$added`; `add` of an absent key (leaf or node, `after` required, `$added` created when
      absent), `replace` and `remove` of an added key (`$added` deleted when it empties), `move` through the limbo,
      `reorder` at the path of the object; `add` with `keys: 'number'` puts `$keys: 'number'` on a map that has
      neither element nor `$keys`, and fails otherwise; `toUserSnapshot` drops `$nullable` and gives the added keys
      as members after the fields. One test for each.

    That is 42 tests to change (14 in the actions file, 28 in the open-shape file), 2 lines of type tests, 52 named
    tests to add (8, 13, 14 and 17 by file), the additions to the type tests and to the reference applier.

    **Code** (core authors, after the tests; the spike first):
    - the spike of section 5, "Cost", on GLaDOS, before anything else of the open shape;
    - `src/observe.ts`: `untracked`, `Tracker`; `src/core.ts`: the tracker in the wake phase, in creation order
      with the autoruns;
    - a new `src/observable.ts`: the inference of a layout and the cache of the signatures, the container (root
      list, creation as a step, `destroy`, reset, hydration without a schema), `action`, `reaction`, `keys`,
      `remove`, `Observed`;
    - the engine, for the open shape only: a field kind "pending" with its type per instance (journaled, fixed at
      the commit), collections whose item kind and key kind are per instance, the table of added keys per instance
      and its channels (presence by key, set and order), the class of an inferred layout with the Proxy behind it
      (`instanceof` and the engine's own methods must not go through the traps);
    - `src/emit.ts` and `src/snapshot.ts`: the added keys as map keys, `$added`, `$nullable`, `keys: 'number'`;
      `src/apply.ts`: the same on reception, values read without a schema; `src/reconcile.ts`: an entry on an open
      object; `src/schema.ts`: `CREATE_WHILE_WAKING`; `src/index.ts`: the exports;
    - a declared model must pay nothing for any of it: the judge compares the existing cases before and after.

    **Questions for Daniel** (functional; the contract above is written with the recommended answer):
    - **Null in a field created with a value.** Such a field refuses `null` for good, even when the type parameter
      says `T | null`; only a field created as `null` is nullable. Recommended: yes (the runtime follows the value,
      and a field typed without `null` never reads `null`); the other answer is "every field of an observable
      accepts `null`".
    - **Lifetime.** An object lives in the shared container until `destroy(obj)`; dropping the last reference frees
      nothing. Recommended: yes (a state that replicas follow cannot depend on the garbage collector).
    - **`delete`.** `delete obj.k` does nothing and cannot be made to throw; the removal is `remove(obj, 'k')`, and
      `Object.keys`, spread and `in` do not show an added key. Recommended: accept it (the only way to see `delete`
      is the full Proxy that Daniel rejected for its cost).
    - **Data only.** A function or a class instance in the value is refused, a getter is read once, and the value
      given to `observable()` is a plain object (no top-level array, `Map` or primitive). Recommended: yes for this
      lot; MobX's actions and computed properties on the object can come later without breaking anything.
    - **Types and hydration.** A container built from a hydration has forgotten the type of a `null` field and of
      an empty collection. Recommended: accept it for now (carrying it needs a description of types in the wire
      form, for a freedom Daniel calls bad practice).
    - Already with Daniel: the relation of `step`, `transaction` and `update` (section 4, note).

    Variants set aside:
    - creation without a batch (the tests' assumption): a replica could not follow a creation, the hydration would
      change without a batch number, and two creations outside an action would mint the same ids;
    - the creation published by the next batch: a hydration taken in between would already hold the object;
    - a creation that runs inside a wake phase: it needs a root step nested in the wake of another, which the core
      does not have; refused with its own code until the connector shows the need;
    - a root that holds its objects weakly: the snapshot, the hydration and the replicas would depend on the
      garbage collector;
    - the root as a map keyed by id: a list of identified nodes says the same with one key less;
    - one container per `observable()`: refused by Q2;
    - added keys as direct members of the wire form: no order for integer-like keys, and a field cannot be told
      from an added key without a schema;
    - a `has(obj, key)` function: `obj.k !== undefined` says it;
    - an added key that may hold `null`: a nullable mark and a pending state per key, for what absence already says;
    - `null` unfixing a type (the type being the one of the value present): it needs no memory at all and survives a
      hydration, but it is not "fixed", and Daniel's "a field created as `null` stays nullable" says the type stays;
    - a type fixed inside a step even when the value does not survive it: the source would know a type that no
      batch told its replicas, and `$keys` would differ between two hydrations of the same batch;
    - the fixed types written in the wire form and in the patches: a language of types in the format;
    - `SCHEMA_ERROR` for what inference cannot type (lot O2 as first written): there is no schema to be wrong;
    - `onInvalidate` at every commit until the next `track`: a second call tells nothing new, and a tracker that
      has told would keep its sources for nothing;
    - `runInAction`, MobX's `transaction`, `autorun` receiving `{ isFirstRun, dispose }` (the old Crafter): not
      asked; `update(fn)()` and the disposer returned cover them;
    - a cap on the number of classes: the megamorphic figures are the reference of the bench, and the rule "keys
      not known in advance are a `Map`" is the remedy.

### Added with the nesting rule of Daniel, 2026-12-20: `transaction` (tests: `test/named/transaction.test.ts`, `test/named/transaction-observers.test.ts`, `test/named/transaction-custom.test.ts`, `test/named/transaction-observable.test.ts`, `test/replay/transaction-replay.test.ts`, `test/types/transaction.ts`)

58. **Decided by Daniel, contract by the design arbiter (Fable), 2026-12-20.** **`transaction` is the one atomic unit;
    a nested transaction is a savepoint, undone alone when it is refused or fails; a refusal is a returned value,
    never an exception; one step, checked at the root** (section 4, "Transactions and nesting", rules T1 to T29;
    section 7). Ravioli's side (the proposal tree, the acceptors, the outcome record) is in `RAVIOLI-NEXT.md`.

    **What Daniel decided** (plan, "Reprise samedi" and "Provisional decisions"): one function name, `transaction`,
    the root and the nested one differing by a comment only; `step` is the clock unit; SQL savepoints, the enclosing
    work goes on; a nested transaction reports its refusal by its return value; MobX's `transaction` is not exposed;
    every nested transaction is atomic by default (functional 1); one step, end-of-step checks at the root only
    (functional 3); `refuse()` serves the acceptors and the mutators of the model, never a SAM action; the `update()`
    of `observable()` (named `action()` until 2026-12-20) writes directly, may refuse, and is not a SAM action. Decided inside the work, under the standing
    instruction (plan, atomic zones, decisions 1, 4, 6, 7, 8): undo logs with one mark per level, ranks given back
    after an abandon, a `hydrate` that throws during an abandon goes to `onError` and dooms the root, user code runs
    last, rule B1 for computed values.

    **What this contract settles** (each is an arbiter's choice):
    1. **`transaction` returns what its function returns; a refusal is that value made by `refuse(reason)`, read with
       `isRefusal`** (T2 to T6). No `{ ok, value }` wrapper: a kept transaction allocates nothing for its result,
       every value `step` returned is unchanged, and `update` stays "`transaction` and nothing more". A refusal goes
       up when it is returned, which is how a group of Ravioli is refused whole.
    2. **An exception is not a refusal** (T13): the transaction is undone and the error is rethrown as it is; caught
       by the enclosing function, the enclosing work goes on. This is the only change of behaviour for code that
       never calls `refuse`: a failure caught by the outer function no longer refuses the root.
    3. **Doom is per transaction** (T14, T15): a failed write dooms the innermost open transaction; caught there and
       followed by a normal return, that transaction is undone and throws; followed by a returned refusal, it is a
       plain refusal (the level is undone either way, so nothing unsafe is kept).
    4. **Codes** (T16, T27): `TRANSACTION_DOOMED` replaces `STEP_DOOMED`; `WRITE_OUTSIDE_STEP` keeps its name; one new
       code, `TRANSACTION_IN_COMPUTED` (widened by Daniel, 2026-12-20: raised outside any transaction too, T27).
    5. **A queued transaction that refuses is silent** (T26); **no module-level `transaction`** in this lot (T29).
    6. **Sequencing.** The tests to add are written now, in new files, and are red until the code. The tests to
       change (below) are changed by the test author in the lot of the rename, right before the core author starts:
       until then the existing files keep `step` and stay green for the open-shape lot, which shares `src/` and
       `test/`.

    Supersedes: choice 6 for its second half (a refusal may now be a returned value; a failed write dooms its
    transaction, not always the root), choice 14 (a nested failure no longer dooms the root when it is caught),
    choice 46 (the ranks of a refused nested transaction are observable, and given back), and the three places named
    in choice 57 ("Where `transaction` will come").

    **Tests to add** (test author, before the code; all red until the code exists). Rigs: `boardRig()` of
    `test/named/fixtures.ts` unless said (`name` is `'b'`, `todos` holds `t0`, `t1`, `t2`, `tags` is `['x', 'y']`);
    `Pair` for the required fields; a `Purse` model `{ gold: num, price: num }` created with `{ gold: 100, price: 60 }`
    for the computed probes. `c.transaction` everywhere.
    - `test/named/transaction.test.ts`:
      1. "transaction returns what the function returns, root and nested; step no longer exists". `c.transaction(r =>
         r.todos.length)` is 3; a nested call returns the very object its function returns; `c.step` is `undefined`.
      2. "a root transaction whose function returns refuse(reason) is undone, returns that refusal and throws
         nothing". Function: `root.name = 'x'`, `root.tags.push('t')`, `root.todos.shift()`, `return refuse('no')`.
         The result is the object the function returned, `isRefusal` of it is `true`, its `reason` is `'no'`;
         `name` is `'b'`, the ids and the first instance of `todos` are those of before, `batches` is empty,
         `batchId` is 0, an autorun reading `name` ran once in all; the next transaction makes batch 1.
      3. "refuse is a value: not returned, or returned inside an array, it refuses nothing". `c.transaction(() => {
         root.name = 'x'; refuse('ignored') })` commits one batch; a function that returns `[refuse('a')]` commits
         and gets its array back; `refuse().reason` is `undefined`; `isRefusal` is `false` for `{ reason: 'x' }`,
         `null`, `undefined`, `true`; `refuse('a')` called outside any transaction throws nothing.
      4. "a refused nested transaction is undone alone; the enclosing work goes on and commits". Root: `name = 'a'`;
         nested: `tags.push('t')`, `todos.pop()`, `return refuse({ code: 'FULL' })`; read right after, inside the
         root: `tags` is `['x', 'y']` and `todos` has its three instances (the same objects); then `tags.push('n')`.
         After: one batch, numbered 1, whose patches are exactly `replace /name 'a'` and the `add` of `'n'` (compare
         by path: `byPath`); the nested call returned the refusal, `reason` equal to `{ code: 'FULL' }`.
      5. "the oracle: same batch, inverse, hydration and ids as the same root transaction without the refused one".
         Two rigs, `inverse: true`, same origin and key. A: writes, a nested transaction that creates two todos,
         moves one, swaps, sets a map key and returns a refusal, then creates one todo. B: the same without the
         nested call. `batches` are equal (`toEqual`), hydrations equal, the id of the last todo equal.
      6. "a kept nested transaction is undone with the enclosing one when that one is refused". Root > outer >
         inner (kept: `name = 'in'`); outer then returns a refusal; inside the root `name` is `'b'`; no batch.
      7. "returning the refusal of an inner transaction refuses the outer one too". `c.transaction(() => {
         root.name = 'a'; return c.transaction(() => refuse('deep')) })` is that refusal; `name` is `'b'`; no batch.
      8. "depth: a refusal three levels down undoes its own level only". Each of three levels writes one field of its
         own before opening the next; the deepest returns a refusal that the level above does not return: the two
         outer writes are in the batch, the deepest is not.
      9. "an error thrown in a nested transaction undoes it and is rethrown as it is; caught, the root commits the
         rest". Root: `name = 'a'`; nested: `tags.push('t')`, `throw boom`; the caught error is `boom` itself; one
         batch, `name` is `'a'`, `tags` is `['x', 'y']`.
      10. "uncaught, the error undoes every level and the root transaction rethrows it". Two levels; `toThrow(boom)`;
          state, `batchId` (0) and `batches` (empty) untouched; the next transaction makes batch 1.
      11. "an invalid write left uncaught in a nested transaction and caught by the enclosing one: the enclosing one
          goes on". Nested: `tags.push('t')`, `root.name = 5`; the error caught outside has code `INVALID_VALUE`;
          the root commits `name = 'a'` alone.
      12. "an invalid write caught inside the root transaction dooms it: TRANSACTION_DOOMED, nothing kept". `try {
          root.name = 5 } catch {}` then `tags.push('t')`: the root call throws `TRANSACTION_DOOMED`; `tags` is
          `['x', 'y']`; no batch.
      13. "an invalid write caught inside a nested transaction dooms that one only". Root: `name = 'a'`; nested:
          `tags.push('t')`, `try { root.name = 5 } catch {}`, `tags.push('u')`, returns normally: the nested call
          throws `TRANSACTION_DOOMED` to the root function, which catches it, then `tags.push('n')`. One batch:
          `name` is `'a'`, `tags` is `['x', 'y', 'n']`.
      14. "TRANSACTION_DOOMED left uncaught by the enclosing function refuses the root with that code". Same as 13
          without the catch: the root call throws `TRANSACTION_DOOMED`, nothing kept.
      15. "a doomed transaction whose function returns a refusal is refused as any other". Nested, then root:
          `try { root.name = 5 } catch {}`, `return refuse('bad')`: the call returns the refusal, throws nothing.
      16. "a doomed transaction whose function throws rethrows that error, not TRANSACTION_DOOMED".
      17. "create() of what is not a shape, caught in a nested transaction, dooms that one only". `SCHEMA_ERROR`
          caught inside, normal return: `TRANSACTION_DOOMED` from the nested call; the root commits its own write.
      18. "a nested transaction may leave a required field empty: the check is made once, at the end of the root".
          `Pair`: nested `root.a = root.b` returns without throwing and `root.b` reads `null` in the root; the root
          then fills `root.b` with a created todo and commits.
      19. "left empty until the end: REQUIRED_SLOT_VACATED, thrown by the root call, not by the nested one".
      20. "a vacancy made in a refused nested transaction is undone: the root commits, and b is the same instance".
      21. "a reference whose target a nested transaction removed is judged at the end of the root". A model with a
          plain reference: the nested call returns normally; the root call throws `DANGLING_REFERENCE`; when the
          root puts the target back before its end, it commits.
      22. "an instance created in an abandoned transaction is dead at once, inside the root". Right after the nested
          call: `isAlive` is `false`, reading a field is `DEAD_INSTANCE`, `todos` does not hold it.
      23. "an instance removed in an abandoned transaction is alive and in place, the same object".
      24. "the ranks of an abandoned transaction are given back". Origin `p`, key `k`: the root creates one todo
          (`p:k:0`), a nested transaction creates two (`p:k:1`, `p:k:2`) and returns a refusal, the root creates one:
          its id is `p:k:1`; no `DUPLICATE_ID`; `idOf` of a todo of the refused transaction is `DEAD_INSTANCE`.
      25. "the same ranks come back after a throw that is caught and after a doom".
      26. "a move, a swap and a move across lists made in an abandoned transaction: every node is back at its place
          with its id and its descendants". The hydration read inside the root, after the abandon, equals the one
          read before the nested call.
      27. "map and set keys set and deleted in an abandoned transaction are back, in their order".
      28. "an entry assigned in an abandoned transaction (choice 55) leaves the nodes in place as they were". An
          entry that keeps one node, removes one and creates one: after the abandon the three are as before, same
          instances, and the created one is dead.
      29. "a queued transaction that returns a refusal is undone and silent". Called from an autorun: it returns
          `undefined`, `onError` is not called, the state is unchanged, no batch; one that throws goes to `onError`.
      30. "transaction called from the function of a computed read inside a transaction: TRANSACTION_IN_COMPUTED".
          `get()` throws that code; the enclosing transaction commits its own writes (it is not doomed). Since
          Daniel's decision of 2026-12-20 (T27) the same holds for a computed read outside any transaction: see
          `test/named/observable-updates.test.ts` for `update`.
    - `test/named/transaction-observers.test.ts`:
      31. "nothing wakes at the close of a nested transaction, kept or abandoned; one wake-up after the root commit".
          A counter of autorun runs and of batches read inside the root after each nested call does not move.
      32. "a slot written only in abandoned transactions wakes nobody and emits nothing". The root commits another
          field: the autorun of the first slot did not run, and the batch holds no patch for it.
      33. "B1: a computed first read in an abandoned transaction gives the value of the restored state". `Purse`,
          `canAfford = computed(() => gold >= 50)`, never read. Root: `gold = 90`; nested: `gold = 40`,
          `canAfford.get()` is `false`, refusal; then `canAfford.get()` is `true` inside the root, and after the
          commit.
      34. "B1: the sources of before the transaction still wake the readers". An autorun reads `worth = computed(()
          => gold >= 50 ? price : 0)` (60). Root: nested: `gold = 40`, `worth.get()` (0), refusal; then `price = 70`.
          After the commit the autorun has seen 70.
      35. "a branch that changes inside an abandoned transaction: the value and the wake-ups are those of the
          restored branch". As 34 with the read made twice, before and after the write of the nested transaction.
      36. "a computed created in an abandoned transaction over a node born in it: DEAD_INSTANCE at the next get()".
      37. "a computed recomputed in a kept inner transaction, the outer one abandoned: the value of before the outer
          one".
      38. "a root refusal after abandons gives every computed its cache of before the root". The computed is warm
          before; nested transactions abandon after reading it; the root then throws: the next `get()` returns the
          value of before and does not run `fn`.
      39. "a map key and a list position first read inside an abandoned transaction: their readers wake on a later
          change". A computed over `scores.get('k')` and one over `todos.at(0)`, first read in the abandoned
          transaction; an autorun over each; a later root transaction changes them: both autoruns run.
      40. "the value is exact, the number of runs is not pinned". After an abandon, `get()` equals the function
          applied to the state, and the count of runs of `fn` is the count without the nested transaction, or one
          more.
      41. "an autorun created in an abandoned transaction never runs, and its disposer is harmless". Three variants:
          refusal, throw caught, doom. The root commits a change of what the autorun reads: zero run.
      42. "an autorun created in a kept nested transaction first runs after the root commit, once".
      43. "getSnapshot() read in an autorun: a root with an abandoned transaction wakes it once, on the net change".
    - `test/named/transaction-custom.test.ts` (a `custom` class that records its `hydrate` calls):
      44. "a signal received in an abandoned transaction: the object is given its previous state by hydrate, after
          the transaction is undone". `hydrate` is called once with the state of the savepoint; when it is called the
          other fields the transaction wrote already read their value of before; no patch for the field.
      45. "an object replaced in an abandoned transaction: the previous one is back and signals again, the new one is
          released". A signal of the previous object afterwards is a write; the new object can be attached again
          (no `CUSTOM_ALREADY_ATTACHED`).
      46. "hydrate throwing during an abandon goes to onError and dooms the root". `onError` gets the error once; the
          root call throws `TRANSACTION_DOOMED`; the state is the one of before the root.
      47. "what hydrate writes during an abandon is a write of the enclosing transaction". The `hydrate` of the probe
          writes a field of the model: the root commits that write.
      48. "a date written in an abandoned transaction: the field holds its previous CrafterDate object, and no
          hydrate is called".
    - `test/named/transaction-observable.test.ts` (the rig of `test/named/observable-rig.ts`):
      (Written with `action`; since the decision of 2026-12-20 read `update` for `action` in the titles below.)
      49. "an inner update that throws is undone alone; the outer update that catches the error goes on and
          commits". `a = observable({ v: 1 })`; inner: `a.v = 2`, throw; outer: `a.v = 5`, then the inner call in a
          `try`: no throw outside, `a.v` is 5, `rig.batches` has length 2 (the creation, the update).
      50. "an update whose function returns refuse(reason) is undone and returns the refusal". At the root: no batch,
          nothing thrown, `isRefusal` of the result.
      51. "an inner update that returns a refusal is undone alone; the outer one reads the refusal and goes on".
      52. "an invalid write caught in an inner update dooms that update only: TRANSACTION_DOOMED to the outer one".
      53. "observable() inside an abandoned inner update creates nothing". The object is dead, `root.length` is as
          before, and the next `observable()` of the same root update has the id the dead one had.
      54. "destroy() in an abandoned inner update: the object is back in the root at its place, alive".
      55. "a key added, removed or given another kind in an abandoned inner update is as before". `keys(o)`, the
          values and the kinds (a value of the old kind is accepted, of the other kind refused); a reader of
          `keys(o)` is not woken by the root commit.
      56. "a pending type fixed in an abandoned inner update is pending again". `o = observable({ v: null })`; inner:
          `o.v = 5`, refusal; then `o.v = 'x'` is accepted in the same root update.
      57. "a Map created empty whose first key is set in an abandoned inner update keeps a pending kind of keys".
          After `set(1, 'a')` abandoned, `set('b', 'x')` is accepted; the batch carries no `keys: 'number'`.
      58. "a reaction created in an abandoned inner update never evaluates its expression".
      59. "container.transaction on an observable container is what update opens". `c.transaction(() => { o.n = 2 },
          { key: 'k' })` makes one batch; `c.step` is `undefined`.
    - `test/types/transaction.ts`: `c.transaction(() => 5)` is `number`; with a branch that returns `refuse('no')`
      it is `number | Refusal<string>`, and `isRefusal` narrows it to `Refusal<string>` and to `number`; `refuse()`
      is `Refusal<undefined>`; `refuse({ code: 'X' }).reason.code` is `string`; `{ key: 'k' }` and `{ key: 1 }` are
      accepted, `{ key: true }` is not; `update(() => refuse('x'))` returns `() => Refusal<string>`;
      `ObservableContainer` has `transaction`; negative: `c.step(() => 1)`, `isRefusal()`, a write to
      `refusal.reason`.
    - `test/replay/tools/ops.ts`, `exec.ts`, `generator.test.ts`, and a new `test/replay/transaction-replay.test.ts`:
      a generator option `transactions` (off by default; its entries are added at the end of the table of weights,
      so the stream of a seed without the option does not change). With it the `nested` operation carries its end,
      `keep`, `refuse`, `throw` or `doom` (an invalid write caught inside), whether the enclosing function catches
      it, and nests to depth 3; computed values are read inside nested transactions. The executor keeps a reference
      copy of the state at each open and takes it back at each abandon. Checks: after each nested call, the state
      read inside the root equals the reference; a root transaction is refused if and only if its function threw at
      the root, an error left a nested transaction uncaught, the root itself is doomed, or its net result breaks a
      commit check; the oracle T10, by running each case a second time with the abandoned nested operations taken
      out and comparing state, batch, inverse, ids and wake-ups (never the number of runs of a computed).

    That is 59 named tests to add (30, 13, 5 and 11 by file), one file of type tests and the replay.

    **Tests to change** (test author, in the lot of the rename; file, title, new expectation). Everywhere:
    `.step(` becomes `.transaction(`, `StepOptions` becomes `TransactionOptions` (`test/types/step-key.ts`), and
    "step" in a title becomes "transaction" where it names the function. Beyond the rename:

    | file | test | change |
    |---|---|---|
    | `test/named/steps.test.ts` | "a nested step runs inline: one root step, one batch" | title "a kept nested transaction: one root transaction, one batch"; assertions unchanged |
    | `test/named/steps.test.ts` | "a failing nested step dooms the root step even if the outer function swallows the error" | title "a failing nested transaction is undone alone when the outer function catches the error"; no throw; one batch whose patches are `[replace /name 'a']`; `name` is `'a'`; `tags` is `['x', 'y']` |
    | `test/named/steps.test.ts` | "a mutator error swallowed by the function dooms the root step; unswallowed it propagates as is" | the code is `TRANSACTION_DOOMED`; the rest unchanged |
    | `test/named/lazy-batch.test.ts` | "a doomed step (inner step failed, outer caught it): STEP_DOOMED, nothing kept" | title "an inner transaction failed and the outer caught it: the root commits the rest, in both twins"; the outcome is `'ok'`; `batchId` is 1 on both; `name` is `'kept?'`; `todos` has length 3 |
    | `test/named/reconcile.test.ts` | 43, "an error caught inside the step dooms it: STEP_DOOMED; outside a step: WRITE_OUTSIDE_STEP" | both codes become `TRANSACTION_DOOMED`; the rest unchanged |
    | `test/named/shape.test.ts` | "a seal error caught inside the step dooms it: STEP_DOOMED"; "the type given to create must be a shape: SCHEMA_ERROR inside a step, which dooms it" | `TRANSACTION_DOOMED` |
    | `test/named/shape-equivalence.test.ts` | "create() of a lazy type, or of a type that is not a model, is SCHEMA_ERROR and dooms the step" | `TRANSACTION_DOOMED` |
    | `test/named/shared-classes.test.ts` | "a commit-check refusal in A (dangling reference, nested doom) leaves B intact, ids included" | the refusal of A is made by an invalid write caught at the root (`try { r.count = 'x' } catch {}` then `r.count = 5`): `TRANSACTION_DOOMED`; the rest unchanged |
    | `test/named/deterministic-ids.test.ts` | "a step doomed by a failed nested step leaves no trace either" | title "a nested transaction that failed and was caught gives its ranks back"; the root commits; `first` is `['p:k:0', 'p:k:1']`; one more todo created by the root after the catch has the id `p:k:2`; the last line (the same key replayed) goes: the todos are now live, it would be `DUPLICATE_ID` |
    | `test/named/deterministic-ids.test.ts` | "a failed nested step dooms the root step and consumes nothing for good: the next step starts again at rank 0" | title "an uncaught failure of a nested transaction refuses the root, which consumes nothing for good"; assertions unchanged |
    | `test/named/computed.test.ts` | "a refused step that reads the computed in a nested step that fails: same result, cache given back" | title "a computed read in a nested transaction that fails and is caught: the value of the restored state"; the root call does not throw; `runs()` is 2 right after it; `comp.get()` is `'b/2'`; `runs()` is then 2 or 3 (T17) |
    | `test/named/snapshot-observed.test.ts` | "a failed nested step dooms the root step: refused as a whole, the autorun does not run" | title "a failed nested transaction caught by the root: the autorun runs once, on the net change"; no throw; `seen` has length 2; `seen[1].name` is `'kept'`; `seen[1].tags` is `['x', 'y']` |
    | `test/named/observers.test.ts` | "created in a nested step of a doomed root step: it never runs either" | title "created in a nested transaction that fails and is caught: it never runs, although the root is accepted"; the root call does not throw; `runs` is 0 after the later change of `name` |
    | `test/named/observable-updates.test.ts` | "an inner update that fails dooms the root update even if the outer function catches the error" | title "an inner update that fails is undone alone when the outer function catches the error"; no throw; `a.v` is 5; `rig.batches` has length 2 |
    | `test/named/observable-open-shape.test.ts` | "a doomed root action (an inner action failed, the outer caught it) adds no key" | title "an inner action that failed and was caught adds no key"; no throw; `o.k` is `undefined`; `rig.batches` has length 1 |
    | `test/named/custom-state-text.test.ts` | "RED: a later signal of that object, valid or not, has no effect on the container (no STEP_DOOMED on an unrelated step)" | the title names `TRANSACTION_DOOMED`; assertions unchanged |
    | `test/named/computed-sources-in-step.test.ts` | the four tests of "the sources change in a nested step" | rename only (their nested transactions are kept) |
    | `test/replay/parity.test.ts` | the operation `nestedBad` | its comment: the push is undone, the root goes on; A, B and C must still agree, on an accepted outcome when nothing else refuses |
    | `test/replay/tools/exec.ts` | header, `case 'nested'`, `expectRefuse`, `wanted` | a nested failure that is caught no longer calls for a refusal: `expectRefuse` and the branch `wanted = 'STEP_DOOMED'` go; the reference state is taken back at the abandon; the header says so |
    | `test/replay/tools/generator.test.ts`, `shrink.ts` | titles and comments | rename only |

    That is 14 named tests whose expectation changes (5 by the code alone: one in `steps`, one in `reconcile`, two
    in `shape`, one in `shape-equivalence`; 9 by behaviour), 3 whose title alone changes, the replay executor, and
    the rename everywhere. The bench (`bench/`) follows the rename in the same lot.

    **Code** (core authors, after the tests and after the open shape):
    - the bench cases of the arbitration (section 3.5) first: an update of 5 writes in a nested transaction, kept,
      refused by return and failed by exception, at 1 and 8 model types; a level of 100 first writes; an empty
      nested transaction; the same for list operations;
    - `src/core.ts`: the levels (logs per kind of slot with one mark per level, no flag on the model nodes, a flag
      on cells and collection headers), `open`, `keep`, `abandon`, doom per level, the ranks and the births above the
      mark, the autoruns above the mark; `src/slots.ts`, `src/colls.ts`: logging inside a level, the fix-up of the
      key index at an abandon, the `custom` hand-over shared with the rollback; `src/observe.ts`: the level log of
      computed values (T17), `TRANSACTION_IN_COMPUTED`; `src/observable.ts`: `update` (was `action`) on `transaction`, the pending
      types and added keys in the logs; `src/schema.ts`, `src/index.ts`: `refuse`, `isRefusal`, `Refusal`, the
      codes, the rename;
    - the spec: sections 1, 3, 4, 5, 6 and 7 are rewritten with `transaction` in the same lot (today's `step` text
      goes), and choices 6, 14 and 46 are marked superseded;
    - acceptance: the cost paragraph of section 4, by the method of the arbitration (section 6.3).

    **Questions for Daniel** (functional; the contract is written with the recommended answer):
    - **The form of the result.** `transaction(fn)` returns what `fn` returns, and a refused transaction returns
      the refusal itself, tested with `isRefusal(result)`, where the plan proposed `{ ok: true, value }` or
      `{ ok: false, reason }`. Recommended: yes (nothing to unwrap when a transaction never refuses, and `update`
      keeps returning the value of its function).
    - **A refusal must be returned.** `refuse(reason)` only makes the value: the transaction is refused when its
      function returns it (`return refuse(reason)`); called and not returned, it does nothing. Recommended: accept
      it (it is the price of a refusal that is not an exception).
    - **A refused write caught inside a transaction** undoes that transaction only, and the call throws
      `TRANSACTION_DOOMED` to the enclosing function, which may go on. Recommended: yes (already asked as "a mutator
      error caught inside a sub-step drops that sub-step only").
    - **The names of the codes.** `TRANSACTION_DOOMED` replaces `STEP_DOOMED`; `WRITE_OUTSIDE_STEP` keeps its name.
      Recommended: yes.
    - **A transaction or an update opened from the function of a computed** is an error
      (`TRANSACTION_IN_COMPUTED`), inside a transaction or not. **Answered by Daniel, 2026-12-20: yes**, at least in
      the first version (T27).
    - **No module-level `transaction(fn)`** beside `update` for `observable()`: `sharedContainer().transaction(fn)`
      and `update(fn)()` say it. Recommended: yes for this lot.

    Variants set aside:
    - a verdict object `{ ok, value }` or `{ ok, reason }` for every transaction: one allocation per transaction,
      root included, every result of today's `step` to unwrap, and `update` could no longer be `transaction`;
    - a refusal by exception (`refuse()` that throws): 5.5 to 7 µs against 0.1 µs, and Daniel's decision;
    - an exception turned into a returned refusal: it would hide programming errors in a value nobody has to read;
    - a failed write that still dooms the root: it contradicts "only its own changes are undone";
    - a doomed transaction that throws even when its function returns a refusal: the level is undone either way;
    - ranks burnt by an abandoned transaction: the ids of a root transaction would depend on what failed inside it;
    - commit checks at the close of each nested transaction: Daniel's functional answer 3, and a cost per close;
    - `STEP_DOOMED` kept: a nested transaction is not a step;
    - `step` kept as an alias: D12.

### Added with the arbitration of the review of `c2f15bd`, 2026-12-20: the open shape of `observable()` on a replica (tests to add: `test/named/observable-open-shape.test.ts`, `test/named/observable-infer.test.ts`, `test/replay/tools/applier.test.ts`)

59. **Decided by the design arbiter (Fable), 2026-12-20, after the two reviews of `c2f15bd`** (Opus, then Fable:
    `OPEN-SHAPE-REVIEW-OPUS.md` and `OPEN-SHAPE-REVIEW-FABLE.md`, beside the plan). **The class of an observable
    object holds only what every wire form of it shows; what a value fixes belongs to one object or to one
    collection. So a source and its replicas have the same class for every object, and a replica knows the types of
    its source or less, never more.** This choice corrects section 5, "Observable objects without schema", and
    section 6, "Patches", where they say otherwise (each point names the sentence); those sections are rewritten with
    it when its code lands.

    **Why.** Choice 57 put the kind of the items of a collection and the pending state in the signature of a class,
    and let a container built from a hydration read them from the values. The values do not show them: a field
    created as `null` that holds `5` read as "a number" where the source has "created as `null`", and a list given
    empty that holds `1` read as "a list of numbers". The replica then had another class than its source for the
    same object, knew more than it, and refused batches the source could emit (a row `{ v: 'x' }` pushed beside a
    row whose `v` holds `5`; an object moved into a list). The two sentences of choice 57 that collided are "its
    items typed by the first one" and "knows less than its source, never more": the first now speaks of the
    collection, not of the class.

    **What this contract settles** (design; the functional points are the questions below):
    1. **Classes.** The signature of an object is the names of its fields in order and, for each field, one of:
       string, number, boolean, date; created as `null`; an object, with the signature of that object; a list; a
       `Map`; a `Set`. Nothing else is in it: not the type a field created as `null` took, not the kind of the
       items of a collection, not the kind of the keys of a `Map`, not whether a collection was given empty. `{ xs:
       [] }` and `{ xs: [1] }` share their class, and so do `{ m: new Map() }` and `{ m: new Map([[1, 'a']]) }`.
       (Replaces, in "Classes", "the kind of the items of a collection; a pending field and the items of an empty
       collection are kinds of their own".)
    2. **What belongs to the instance.** The type of a field created as `null` belongs to its object; the kind of
       the items of a list, a `Map` or a `Set` (for objects: the class of the first one) and the kind of the keys
       of a `Map` belong to that collection. A collection given with elements is typed by its first element when
       it is created: it never was pending, and emptying it does not unfix it. Given empty, it is pending ("Pending
       types"). In a list of objects the rows therefore have the same fields, the same kinds of leaves and the same
       nested objects, and each collection inside a row is typed on its own: `[{ tags: [1] }, { tags: ['a'] }]` is
       accepted, at creation and by `push`, and each `tags` then refuses the other kind. `[1, 'a']` and `[{ a: 1 },
       { a: 'x' }]` stay `INVALID_VALUE`.
    3. **Reading a wire form** (a hydration, the value of an `add`). The class is read by rule 1: a field that
       `$nullable` names is "created as `null`" whatever it holds, and the value it holds types it for that object;
       `$list`, `$map` and `$set` give the kind of collection to the class, and the collection is typed by its
       first element, or pending when it is empty (`$keys: 'number'` gives the kind of the keys, empty or not).
       Both sides read the same class from the same object: a place that takes an object on the source takes it on
       the replica. The types of the instances are those of the source, or pending where no value shows them: this
       is all that "knows less than its source" means.
    4. **A field that waits for its object.** In the value of an `add`, never in a hydration, a field that is
       `null` and that `$nullable` does not name is a field created with an object that was in the tree before the
       batch: a `move` out of the limbo, later in the same batch, puts that object there (section 6). The class of
       the added object holds the class of that object at this field, as on the source: the receiver reads it from
       the object the `move` brings. A batch without that `move` is `BAD_PATCH`. (Completes, in "Reading it",
       "`null`: only in a field that `$nullable` names".)
    5. **A first value that arrives by a `move`** types what was pending, as an `add` or a `replace` does: a field
       created as `null` takes the class of the object; a list or a `Map` whose items are pending takes it as the
       class of its items; the kind of the keys of a `Map` is fixed by the same patch (rule 6). Fixed by what the
       commit keeps, as everywhere.
    6. **`keys: 'number'` is carried by the first patch of the batch that brings a key into the map**: an `add`, or
       a `move` out of the limbo (`{ op: 'move'; from; path; after; keys?: 'number' }` in the `Patch` type). It is
       there when the kind of the keys of that map was pending and becomes number; without it that first patch
       fixes string keys. Anywhere else it is `BAD_PATCH`: on a later patch into the same map, on a map whose kind
       is fixed, on a list, a set or a field, in a container with a schema. The reference applier reads it on a
       `move` as on an `add`. (Replaces "that `add` only" in "Map keys", in "Batches", in "Replica" and in section
       6, "Patches".)
    7. **A collection that left its place is dead after the commit.** A `List`, a `Map` or a `Set` leaves when the
       field that held it is set to `null`, when its added key is removed, or when its object dies. Inside the step
       it is detached and still readable and writable, as a detached object is, and what is written to it is not
       published. After the commit any access is `DEAD_INSTANCE`, `isAlive` is `false`, and its observers are
       released. A refused step gives it back as it was.
    8. **Moving the object of an added key away removes the key**, as it removes the key of a `Map`: the readers of
       `keys(obj)` and of that key wake, the step is not refused (`REQUIRED_SLOT_VACATED` is for a field of the
       layout created with an object), and the `move` of the object is the only patch: no `remove` of the key. The
       inverse `move` brings the key back at its place, with `after`. Written again in the same step, the key goes
       to the end. (Completes "A tree, not a graph".)
    9. **A collection that comes or goes is one patch.** A list or a `Map` of objects put into a field created as
       `null`, or into an added key, is one `add` whose wire form holds its objects: they have no `add` of their
       own. Its way out is one `remove`: no `remove` for each object. An object that was in the tree before the
       batch is not in that wire form: its `move` follows, as for any waiting node.
    10. **The items given at creation are entries at every depth.** "Each other item is read as an entry of that
        layout" holds for the objects nested in an item: `observable({ rows: [{ c: { v: null } }, { c: { v: 1 } }]
        })` is accepted and gives what creating the first row and pushing the second gives; a key that a nested
        object of the first item lacks is an added key of that nested object.
    11. **The wire form in an inverse patch is the object before the step**, its added keys and their order
        included: an object that gained or lost a key in the step that removed it comes back, by the inverse, with
        the keys it had before that step.

    **Cost.** (Decisions of Daniel, 2026-12-20: "declared models pay nothing" means that an `observable()` costs
    declared models no more than one more declared model does, not the speed of a process where they are alone; a
    transient slowdown of about 10 ms, once, when a kind of object appears or disappears (V8 re-optimisation), is
    accepted; the engine is not duplicated for `observable()`, and the reorganisation of the node state is in
    `ROADMAP.md`, commit `8d711b1`; see the cost notes of the open shape, "Observable objects without schema".) A declared model pays
    nothing in that sense: rules 1 to 4 and 9 to 11 live in the inference and in the code of the
    open objects; on a replica, rules 5 and 6 sit on the branch that refuses a value today (a pending type is met
    where a typed collection answers "invalid value"), plus one read of `keys` on a `move`, as there is one on an
    `add`; rule 7 is one write at the commit for each collection an open object dropped; rule 8 is one test of an
    own flag of the node on the way out of a field. The judge proves it on the declared cases, and on a process
    that runs declared models and observable objects together (a case to add: Ravioli runs both). For
    `observable()`: nothing on a read or a write, fewer classes, the type of a collection given with elements is
    set on the collection when it is built, and an object hydrated with a value in a `$nullable` field gets the
    private layout its source has.

    **Tests to change** (test author, before the code): `test/named/observable-infer.test.ts`, "the kinds are part
    of the layout": `{ xs: [] }` and `{ xs: [1] }` now have one class (`{ x: 1 }` and `{ x: 'a' }` two, `{ v: null
    }` twice one).

    **Tests to add** (test author, before the code; all red until the code exists; each replica is hydrated from
    the source and then applies its batches, and ends with hydrations equal as JSON):
    1. "a row of another type is followed after a hydration": `{ rows: [{ v: null }] }`, `rows.at(0).v = 5`,
       replica, then `rows.push({ v: 'x' })`; the same `push` is accepted locally by a container built from the
       hydration.
    2. "a list given empty and filled is still open to another kind in the next row": `{ rows: [{ xs: [] }] }`,
       `xs.push(1)`, replica, then `rows.push({ xs: ['a'] })`.
    3. "an object hydrated at the top level moves into a hydrated list of its layout": `a = { v: null }` typed by
       `5`, `r = { rows: [{ v: null }] }`, replica, then `r.rows.push(a)`.
    4. "each collection of a row is typed on its own": `{ rows: [{ tags: [1] }, { tags: ['a'] }] }` is accepted;
       `rows.at(0).tags.push('b')` and `rows.at(1).tags.push(2)` are `INVALID_VALUE`; `[1, 'a']` and `[{ a: 1 }, {
       a: 'x' }]` are `INVALID_VALUE`; a list given with elements, emptied, still refuses the other kind.
    5. "a field created as null typed by a moved object is followed": `a = { slot: null }`, `b = { x: 1 }`,
       replica, `a.slot = b`; after `a.slot = null`, the replica refuses a number there in a local update.
    6. "an empty list typed by a moved object is followed": `{ a: [], b: [{ x: 1 }] }`, replica,
       `a.push(b.at(0))`.
    7. "the move that brings the first number key carries keys: 'number'": `{ m: new Map(), kid: null }`, `kid =
       { x: 1 }`, replica, `m.set(1, kid)`: the `move` to `<path>/m/1` has `keys: 'number'`; on the replica
       `get(1)` finds and `get('1')` does not; `$keys: 'number'` on both; with a string key the `move` has no
       `keys`.
    8. "a move and an add into a pending map in one batch: only the first patch carries keys".
    9. "keys on a move is BAD_PATCH anywhere else": into a map already typed, into a list, in a container with a
       schema; `test/replay/tools/applier.test.ts`: a `move` with `keys: 'number'` puts `$keys` on the empty map.
    10. "an observable given inside a new value is followed": `c = { x: 1 }`, replica, `p = observable({ child: c
        })`; then `q = { rows: [{ child: { x: 2 } }] }` and `q.rows.push(p)` are followed too. A forged `add` with
        that `null` and no `move` is `BAD_PATCH`; the same `null` in a hydration is `BAD_PATCH`.
    11. "a collection that left its field is dead": `{ xs: null }`, `xs = [1]`, `old = o.xs`, `xs = null`:
        `isAlive(old)` is `false`, `old.length` and `old.push(2)` in an update are `DEAD_INSTANCE`, no batch; the
        same after `xs = [5]` (which stays `[5]`), after `remove(o, 'k')` of a key holding a list, and on a replica
        that applied the `remove`.
    12. "inside the step the dropped collection is detached, and a refused step gives it back": `old = o.xs; o.xs =
        null; old.push(2)` in one update: one `remove <path>/xs`, nothing else; the same update refused: `old` is
        alive and holds what it held.
    13. "moving the object of an added key away removes the key": `a.k = { y: 1 }`, `b = { slot: null }`, `b.slot
        = a.k`: accepted, `keys(a)` lost `k`, its reader woke once, the patches are the two moves through the
        limbo and no `remove`; the replica follows; the reference applier replays the batch and its inverse.
    14. "a list of objects put into a field created as null, and into an added key, is one add": `o.v = [{ t: 'x'
        }]`, `o.k = new Map([['a', { x: 1 }]])`: one `add` each, the replica follows, the reference applier
        replays the batch and its inverse; back to `null` and `remove(o, 'k')`: one `remove` each.
    15. "the items given at creation are entries at every depth": the example of rule 10; `[{ c: { v: 1 } }, { c:
        { v: null } }]` is `INVALID_VALUE`; `[{ c: { a: 1 } }, { c: { a: 1, extra: 2 } }]` gives `keys(rows.at(1).c)`
        `['a', 'extra']`.
    16. "the inverse of a removal gives back the keys the object had before the step" (`inverse: true`): `o.k =
        'x'`, then `remove(o, 'k'); destroy(o)` in one update: the inverse `add` holds `$added: [{ $key: 'k',
        value: 'x' }]`; `o.j = 1; destroy(o)` in one update: the inverse `add` has no `j`.

    **Questions for Daniel** (functional; the contract is written with the recommended answer):
    - **The collections inside the rows of a list.** `[{ tags: [1] }, { tags: ['a'] }]` is accepted: each `tags`
      is typed by its own first element, as a field created as `null` is typed per object. Recommended: yes (the
      other answer needs a description of types in the saved state, the question "Types and hydration" of choice
      57).
    - **Moving the object of an added key elsewhere removes the key**, instead of refusing the update.
      Recommended: yes (an added key behaves as the key of a `Map`).
    - **A list, a `Map` or a `Set` taken out of its field is dead**: a reference kept to it throws on any use
      after the update. Recommended: yes (the rule of an object taken out of the tree).
    - **After a restart from a saved state**, the program has forgotten the type of its empty collections and of
      its `null` fields, while the replicas that were connected before the restart still know them: such a replica
      may refuse a later batch, and must load the state again. Recommended: accept it for now and say so in the
      documentation (the cure is the memory of types in the saved state, "Not in this lot").

    Variants set aside:
    - the wire form carrying the layout of creation (which collections were given empty, the type of the items of
      a collection emptied since): a language of types in the format, set aside by choice 57 and by Daniel's
      pending answer on "Types and hydration";
    - classes compared "pending slots ignored" on a replica: the relation is not transitive, a list would hold
      objects of several classes, and a container restarted from a hydration would check its local writes against
      more than its source did;
    - exact classes on the source and weaker ones on a replica: two classes for one layout in a program that
      starts from a hydration and then creates objects;
    - a replica that compares no class at all: the same program, after a restart, would refuse local writes its
      first run accepted;
    - the kind of the keys read from the path segment: `1` and `'1'` have the same segment;
    - an `add` in place of the `move` that brings the first key: the object would be removed and added in one
      batch, which the applier refuses (choice 23);
    - a placeholder that names the waiting object in the value of an `add`: a new member of the format for what the
      batch already says;
    - refusing the move out of an added key: the replica already removes the key when it applies that `move`, and
      the empty state of an added key is its absence;
    - a dropped collection that stays writable: its writes were published at a path that no longer holds it.

### Added with the four final decisions of Daniel, 2026-12-20, D7 and D8 (tests: `test/named/d7-d8-final.test.ts`, plus `test/named/reconcile.test.ts` and `test/named/computed-content.test.ts` changed)

60. **Decided by Daniel, 2026-12-20.** Four decisions, written into section 5 (the paragraphs "A list of
    primitives", "Values the model refuses", "Compared by content" and the "Date" section):
    1. **A plain array without ids given to a list field is matched by value for scalars, with a Myers diff; plain
       objects without `$id` stay matched by position.** Kept cells keep their id and have no patch; a changed or
       moved scalar is a removal plus an insertion (a new id, no `replace`, no `move`); duplicates match in order,
       the earliest first; an identical array is no batch; the cost is `O((n + m) * d)`. Every item of a list always
       has a stable id from the generator. This replaces the provisional reading "a list without ids is read by
       position" for scalars (choice 55, "A list of primitives"; test 23 of `reconcile.test.ts` changed).
    2. **`-0` is stored as `0`**, with no difference in the model, the patches, the snapshot and every comparison:
       `num` fields, items of lists, values of maps, members of sets, numbers inside a `frozen` value (compared by
       content or not), `Input`s, entries, patches received by `applyBatch`, the content comparison of a computed
       (the default of `computed(fn)`, and `{ compare: 'content' }`: `0` and `-0` are equal there, which changes choice 69eda45 where
       they differed), the text of a `custom` state (JSON already writes `0`), number map keys and `CrafterDate`
       (which already said so).
    3. **A date has no time zone.** A `Date` built from a text with an offset gives the UTC instant, and the
       snapshot is the same under every `TZ` of the process (already in section 5, "Date", `b786b18`; tested under
       `TZ=UTC` and `TZ=Pacific/Auckland` in two child processes).
    4. **`new CrafterDate()` is an empty date, never the present moment** (already in section 5, `0cb3535`). Nothing
       in Crafter reads the clock: neither `Date.now()` nor `new Date()` without argument, in any step, replay,
       rollback, reception or snapshot; tested with both stubbed to throw.

    Tests for the four, in `d7-d8-final.test.ts` (names are the rules). Item 3 and item 4 are expected green from the
    start (the code already follows the documentation); items 1 and 2 are red.
    5. **Amended the same day (Daniel, 2026-12-20): computed values compare by content by default.**
       `computed(fn)` is `computed(fn, { compare: 'content' })`; comparison by reference is the option,
       `computed(fn, { compare: 'reference' })`. Rules: the same reference stops at once, with no walk; model
       instances inside the result are compared by identity; `-0` equals `0`. This is the reverse of MobX, whose
       default is the reference (`computed.struct` is its content option); the documentation says so (section 5,
       "Difference with MobX"). It replaces the first answer of question 14 (reference by default) in choices 57
       (the module `computed` of `observable()` has the same default) and 58 (the net-value rule of a computed read
       in a transaction is the same, whichever comparison). Tests: `test/named/computed-content.test.ts` (default and
       option swap roles), `test/types/computed-content.ts`; the tests elsewhere that need a wake on an equal copy
       pass `{ compare: 'reference' }`.

### Added with the arbitration of the review of `1ce82c9`, 2026-12-20: the `transaction` lot (tests to add: `test/named/transaction.test.ts`, `test/named/transaction-custom.test.ts`, `test/named/observable-updates.test.ts`, `test/replay/transaction-replay.test.ts`)

61. **Decided by the design arbiter (Fable), 2026-12-20, after the two reviews of `1ce82c9` and `6d3ed3e`** (Opus,
    then Fable: `TRANSACTION-REVIEW-OPUS.md` and `TRANSACTION-REVIEW-FABLE.md`, beside the plan; the second holds the
    ordered list of fixes with their lines). Three points of contract and the criterion of cost; none is a
    functional question: each follows from a rule Daniel decided (T10, T25, T27, T28) or cannot be seen by a program
    that uses one copy of the package.

    1. **Validated by Daniel (2026-12-20).** **The order of the `nullify` writes is fixed by the ids** (section 4,
       commit checks; T10, T25): referrers by
       id, then by field name, as strings compared by code units. Before, the order was the one of the index of the
       referrers, a set kept in the order of the writes: an undo puts a referrer back at the end, so the batch of a
       later step depended on what had been undone. The core of `1ce82c9` kept a copy of the index per nested
       transaction and per target to give the order back (O(referrers) at the first reference written to a target in
       each nested transaction, and nothing for a refused root transaction, whose trace stayed). With the rule the
       index is a set and nothing more: a reference write costs what it cost before the lot, at any depth, and the
       sort is paid at the commit that removes a target with two `nullify` referrers or more (cold path; the wire
       does not change for a replica, which applies these `replace` patches in any order).
       Set aside: the copy of the index per level (its cost, and the root); a copy taken only when a reference is
       removed (retargeting a reference still copies the referrers of the old target, and the root stays); the order
       of the tree (a path per referrer at each commit); the order of the writes specified as it was (it makes every
       undo a part of the state).
       **Cost, restated (session decision, 2026-12-20; performance lot, behaviour unchanged).** Writing or
       retargeting a reference costs O(1) amortised whatever the number of referrers of the old and of the new target
       (section 4, "cost of a reference write"); an undo of such a write is as cheap and leaves the same state. The
       order, the errors and the wire do not change. Tests: `test/named/reference-index.test.ts`; the timing is the
       bench's.
    2. **The mark of a refusal is `Symbol.for('crafter.refusal')`, and `isRefusal` never throws** (T3). With an
       `instanceof`, a refusal made by another copy of the package was a plain value: the transaction was kept and
       its writes committed, while the caller read a refusal. Set aside: `instanceof` kept (silent, and the two
       copies are a common packaging accident); an own property (a refusal would show two keys); a refusal test that
       may throw (a proxy returned by the function would leave a nested transaction open).
    3. **Validated by Daniel (2026-12-20).** **`observable(value)` creating an object from a computed read outside
       any transaction throws
       `TRANSACTION_IN_COMPUTED`** (T27 with T28; section 5, "Creation is a write of the container"; section 7). It
       is what the core does since `1ce82c9`, and what "a root transaction of its own" means under T27; it was "not
       specified" before. A creation from a computed while a transaction is open stays not specified, like every
       write made from a computed.
    4. **Cost** (section 4, "Cost"). "Equal bytes per step" of the arbitration (6.3, point 2) is restated: equal,
       plus 8 bytes for each cell, collection and computed value the step creates. The nested cases to add to the
       bench before the measure (driver `bench/nested.js`, from `atomic/arbiter/real.js`, public API only, with
       `c.transaction ?? c.step` so that the build of before runs the kept cases inline), at 1 and 8 model types:
       - fields (targets of section 4): 100 first writes of own slots and of slots the root wrote, kept, refused by
         return, failed by exception; 200 writes of one slot; two fields in turn; an update of 5 writes kept,
         refused, failed; an empty nested transaction, kept and refused;
       - lists, maps and sets: 5 pushes, a move, an insertion at the head, 64 insertions at one place (the labels
         are redone), a reverse of 500 items, 5 keys of a map, a member of a set, each kept and refused;
       - links: a node moved to another list and back, once and 100 times, kept and refused;
       - references: a reference written to a target that has 10 and 10 000 referrers, kept and refused (the same
         cost at both sizes); with no nesting, a target removed with 1, 1 000 and 10 000 `nullify` referrers;
       - computed values: 100 warm computed values recomputed in a nested transaction, kept and refused;
       - a proposal of Ravioli: a root, a kept group, 10 acceptors of 5 writes of which 3 refuse, with and without a
         subscriber;
       - the guard of the log: 500 000 times two fields in turn in one nested transaction, and 10 000 kept nested
         transactions of two writes inside one; the bytes allocated per nested transaction.
       Criteria: the targets of section 4 for the fields; elsewhere at most twice the figure of a field per cell,
       header or link first touched in the level, a cost per element that does not grow with the number of
       elements, a cost that does not depend on the number of referrers; the removal of a target with 1 000 or
       10 000 `nullify` referrers at most 20 % slower than before the lot.
    5. **Amended after the measure (design arbiter, Fable, 2026-12-20).** The cases of point 4 were measured on PC2
       (`bench/results/pc2/NESTED.md`) and the criterion was not met; the arbitration (`NESTED-ARBITRATION.md`, beside
       the plan) measured fix prototypes and builds commit by commit, and rules as follows. None of it is functional.
       - Two budgets were wrong and change: an empty nested transaction, at most +90 ns (was 60: a level takes 17
         marks, the spike that gave 60 took 3); the bytes of a created cell, collection or computed value, 8 bytes at
         rest plus 56 bytes of garbage at creation (was 8: one more class field is one more property descriptor
         under the build of the package). With it `branch replace` (10 cells, 1 list) is +616 bytes per step, the
         cases that create one cell every other step +28.
       - The other budgets stay, each reached by a prototype: first write of a slot 35 / 60 ns, an update of 5
         writes 300 ns, a later write of one slot 20 ns, a refusal by return value 0.2 µs over the same transaction
         kept (now for every case, creations included: it replaces "refused at most three times kept"), 120 ns per
         cell, header or link first touched in the level (a cell or a header counts once per level; the counts of
         each case are written in the bench; 70 ns of level are taken off first), the removal of a target with
         1 000 or 10 000 `nullify` referrers 20 %, the proposal of Ravioli as its formula.
       - "A cost that does not depend on the number of referrers" reads: the extra cost of the level for a reference
         written to a target is the same with 10 and with 10 000 referrers. The write itself costs more on the
         larger target in every build, the one of before the lot included (the inverse index, outside this lot).
       - **The order of the `nullify` writes (point 1) is unchanged where it shows: in the patches.** A commit that
         writes no patch (no subscriber and no `alwaysEmit`) may write these fields in any order: no order exists to
         observe there (stamps are compared to clocks, observers wake by their sequence number), and a later commit
         depends on the state alone, as before. When a referrer is not `nullify`, the code `DANGLING_REFERENCE` is
         the contract; the field named in its message is not.
       - The fixes these budgets ask of the core, with their lines and the bench case that proves each: section 4
         of the arbitration (the truncations of an abandon, the making of a refusal, the entry of the field log
         written in line, the logs keeping their stores, the id index keeping a removed id under a marker, no sort
         of the referrers when no patch is written). The cost of the lot is accepted after them and one measure,
         not before. The bytes of `computed chain` and those of the steps that kill a node belong to the computed
         lots (`0283ffa`, `02a307b`), not to this one.
    6. **Amended after the measure of the fixes (design arbiter, Fable, 2026-12-20).** The fixes of point 5 landed
       (`efe9d0d`) and were measured on PC2 (`bench/results/pc2/NESTED-FIXES.md`); the second arbitration
       (`NESTED-ARBITRATION-2.md`, beside the plan) measured what stayed open, with two copies of the build of before
       the lot, and rules as follows. None of it is functional.
       - **The id index keeps a marker only for an id that may come back**: a birth of an abandoned nested
         transaction or of a rolled-back root transaction (the next attempt gives the same ids). The id of a node
         that dies in a commit leaves the index for good. Point 5 asked for a marker on every removed id: it made
         every death of a node cost a later rebuild of the index with no nested transaction at all (more bytes on
         every creating step, and the replacement of a branch 5 to 6 % slower in a world of 50 000 nodes, a loss by
         the rule of section 4). A creation and a death with no nested transaction allocate what they allocated
         before the lot, plus the 56 bytes of point 5 per created cell.
       - A refusal by return value costs at most 0.2 µs over the same transaction kept, plus 15 ns per cell, header
         or link the level touched, plus 60 ns per cell it created or removed (was a flat 0.2 µs for every case,
         which no undo can meet for a level of 500 cells: giving back 500 cells is at least 2 500 field writes and
         4 000 words read, while keeping costs nothing per cell; the two figures come from the prototype of the
         fix, and the code as measured misses them on a reversal and on a map). **Validated by Daniel
         (2026-12-20)**: a refusal costs in proportion to the cells it undoes; refusals are rare and about 5 µs in
         the worst measured case is acceptable; the two per-cell figures stand once the confirmation measure finds
         them. An abandon moves the indexes of a cell only when the cell changes sides, and does not keep a cell
         the level created. A reference retargeted away from a target with 10 000 referrers is judged by the
         criterion like every case: the exemption first written here is withdrawn (Daniel, 2026-12-20), the inverse
         index being fixed (`454ff1c`, writing a reference O(1) amortised whatever the number of referrers).
       - An empty nested transaction stays at +90 ns at most (measured 85 to 88: met, at its limit; raising it
         would only give room to the measured figure, so it is not raised).
       - A kept nested transaction that creates is compared with the same body at the root of the same build (was:
         run in line in the build of before the lot, which charged the level with what a creation costs more at
         any depth). 120 ns per cell, header or link stays.
       - With no nested transaction, a root transaction costs at most 25 ns more than a step of before the lot
         (measured: 2 to 19 ns, the refusal test and the level tests, the same in every build since the lot). It is
         read on windows of 20 000 steps against two copies of the build of before, not on the 1 000 steps that
         follow a forced gc in a world of 50 000 nodes, which cost 1.5 times more in every build.
       - The bytecode of the function that writes a slot stays under what the optimizing compiler inlines (460
         bytes; 389 after the fixes): it is inlined in the write of a field before and after the lot, with the
         same inline caches.
       - Bytes are measured with the young generation really at its size (`--max-semi-space-size` with
         `--min-semi-space-size`) and on warm code: `branch replace` allocates 39 KB per step, and the 6.7 KB read
         until now held a scavenge.
       - Memory: a container keeps the stores of its four hot logs, at most 4 096 words each after the root
         transaction closes (about 200 KB at most; none for a container that never nests).
       - The fixes these rulings ask of the core (the id of a dead node, the indexes of an abandon, the logs a level
         did not write) and of the bench, with their lines and proofs: section 4 of the second arbitration. The
         cost of the lot is not accepted as measured, under the criterion of point 5 or under this one; it is
         accepted after these fixes and one short measure (its sections 6 and 9, which give the verdict under both
         criteria, case by case).
    7. **Acceptance measure (design arbiter, Fable, 2026-12-21).** The lot was measured at `5e4bcf4` on PC2
       (`~/dev/_perf-ravioli/bench/results/pc2/TRANSACTION-ACCEPT.md`) and what stayed missed was bisected
       (`WALKER-TX-LOSSES.md`, same folder); the rulings are in `~/dev/_perf-ravioli/WALKER-TX-ACCEPTANCE.md`. None
       of it is functional. No budget of points 5 and 6 changes. **The first ruling below accepts a figure that the
       reading used until now refuses: by Daniel's rule it was a proposal; he said yes on 2026-12-21, so it is in
       force.**
       - **"Before the lot", once other lots are interleaved with this one (proposed; accepted by Daniel on
         2026-12-21, in force: the lot is judged on its own commits, and `list splice` is still to be fixed before
         the lot is accepted).** Section 4 says that with no
         nested transaction no case of the main bench loses more than 5 % against the build of before the lot. Was
         read: the tip against `c0d72c8`. Proposed: **the lot answers for its own commits, each against its parent
         in one series of 14 passes alone, the ratios multiplied; and the tip against `c0d72c8` is still reported at
         every acceptance, with the lot that owns each share**, so that a loss cut into shares that each pass stays
         in view. Reason: between `c0d72c8` and any tip sit the computed review fixes (`02a307b`, between two commits
         of this lot), `getById` and `replaceAt` (`6882cbe`) and the walker (`513bbca` and its fixes); no commit is
         "this lot and nothing else", and the walker is judged against its own parent by choice 62, so its cost
         would be counted twice. It is the rule point 5 already applies to the bytes of the computed lots and point 6
         to a kept transaction that creates. Under the old reading, at `5e4bcf4`: `list splice` 1.161 and `branch
         replace identical` 1.079 at 2 000 nodes, both a LOSS, `types x1 create` 1.100. Under the proposed one, the
         lot's own commits (`c0d72c8` to `714e414`, then `efe9d0d` against `02a307b`): `branch replace identical`
         1.013 × 1.026 = 1.039, met; `types x1 create` 0.996 × 0.964 = 0.960, met; **`list splice` 1.020 × 1.042 =
         1.063, not met**: the +4 % of `efe9d0d` on that case is to be profiled and fixed before the lot is accepted.
       - **`refx10` is judged in the whole-list process, as every case of `bench/nested.js`.** Refused minus kept is
         +1.33 µs at `5e4bcf4` for 0.245 allowed; over the builds it takes two values with no relation to what the
         commits change (`1ce82c9` +1.37, `714e414` +0.42, `02a307b` +0.38, `efe9d0d` +1.48), and +0.19 µs when the
         case runs alone in its process; `refx10000`, the same code, is +0.10 µs in the whole-list process. The
         cause is a state of the process and is not found. The case is not moved to a process of its own (that would
         only accept the figure, and an application is nearer the whole-list process), and the formula of point 6
         does not change: `refx10` is a miss of it, and by Daniel's condition for this lot (2026-12-20) the figures
         go back to him, with the question of accepting the lot with this one case recorded as a known exception.
         **Decided by Daniel (2026-12-21): the bench is corrected, the criterion is unchanged.** The excess depends
         on the place of the case in the bench, not on the code (alone, or run a second time in the same process,
         it falls to +0.03 to +0.2 µs): the refusal path is not warmed before it is measured. `bench/nested.js`
         warms every refused case and its kept twin (the same warm-up for both) before the measured windows, in the
         whole-list process; the formula of point 6 (0.2 µs + 15 ns per unit touched, 0.245 µs for `refx10`) judges
         the corrected bench, and no case is moved to a process of its own.
       - The cost of the lot is not accepted as measured. Every other criterion of points 5 and 6 is met at
         `5e4bcf4`: an empty nested transaction, an update of 5 writes, the first and the later writes of a slot,
         the bytes of the creating cases, every refusal against its kept twin (`refx10` apart), `refx10000` under
         the flat 0.2 µs.
       - **`list splice`: what enters the chain of the lot (design arbiter, Fable, 2026-12-21 by the dates of the
         commits, after Daniel's two decisions above; report `~/dev/_perf-ravioli/bench/results/mac/LIST-SPLICE.md`).**
         The cause of the +4.2 % of `efe9d0d` is read: the ids kept in a generic `Idx` (a marker for every removed
         id, a rebuild of the Map, `has` then `set` at each creation) where `02a307b` had a plain `Map`. The rulings
         move neither the threshold nor the reading Daniel accepted.
         - **The chain written above was incomplete.** "Its own commits" are all the commits made under this choice:
           after `efe9d0d`, also `ed2a2a5` (fixes 9, 10 and 11 of point 6; fix 9 is the id of a dead node leaving
           the index for good, ordered against that very marker) and `454ff1c` (the inverse index of point 6).
           Neither was measured against its parent: the bisect had no build of them, and their effect sat in the
           walker's range, `6882cbe` to `5e4bcf4`. They enter the chain, each against its parent (`513bbca` has the
           `src/` of `07ee613`, the parent of `ed2a2a5`; `ed2a2a5` has that of `157bc00`, the parent of `454ff1c`).
         - **A commit of another lot is counted for one thing only: the repair of code this lot introduced.** Four
           conditions, all required. An arbitration ordered it as the repair of this lot's share before it was
           measured (lot Q: `WALKER-TX-ACCEPTANCE.md`, sections 3 and 5, the text Daniel's yes was given on). It
           changes the code the lot's commit introduced, on the cause a profile named. Only that part is counted: a
           commit that mixes it with anything else is split by a build that holds that part alone, measured against
           the parent of the commit in the same series. The share is counted once, for the lot whose code is
           repaired, and in no other verdict. **A gain made elsewhere pays for nothing**: a faster walk or a faster
           computed value does not pay for the id index. Reason: the rule exists so that a loss cut into shares stays
           in view; a repair credited to two lots, or the gain of one lot set against the loss of another, is the
           same cut the other way round. And "to be fixed before the lot is accepted" means a later commit: the name
           of the lot on it changes nothing to what a developer pays.
         - **Applied to `5903dbb`** (lot Q). fixA (`SlotIdx.add`, one look-up at a creation instead of `has` then
           `set`; owner `efe9d0d`, written in `LOT-Q-M1-M2.md` before the commit) is counted. fixC (`toRelease` only
           for what has channels; owner `02a307b`, the deferred release of the computed review fixes) is **not**.
           The ×0.978 of the whole commit therefore does not enter the chain, and 1.040 is not a figure of this lot;
           on PC2 copies fixA alone read 0.986 and fixC alone 0.979. `f8db3da` (ids by slot, F3), `5e4bcf4` (the
           marker put back for a refused birth after F3) and `18a878b` (lot P) are the walker's and stay in its
           verdict.
         - **No verdict on the figures in hand.** The Mac is not the judging machine (two copies of one build differ
           by 0.6 to 1.2 % there, and one pair read 1.015, 1.033 and 1.048), and the chain has factors nobody
           measured: 1.020 × 1.042 × 0.986 = 1.048 without `ed2a2a5` and `454ff1c`; lower is **expected, not
           measured** (the rebuild of the index that fix 9 removes was 166 of the +375 ns of `efe9d0d`). **Verdict
           series**: PC2, `list splice`, 2 000 nodes, 14 passes alone under the lock, order rotated (`wf-sw.sh` then
           `bi.js`, section 6 of the report), builds `c0d72c8`, `714e414`, `02a307b`, `efe9d0d`, `513bbca`,
           `ed2a2a5`, `454ff1c`, `18a878b`, `18a878b` with the `build.ts` and `nodes.ts` hunks of `5903dbb` (fixA
           alone), `5903dbb`, the tip, and a second copy of the tip. The verdict is the product `714e414 / c0d72c8`
           × `efe9d0d / 02a307b` × `ed2a2a5 / 513bbca` × `454ff1c / ed2a2a5` × `fixA alone / 18a878b`: at most
           1.05, met; above, a MISS with no rounding and no margin, and the figures go to Daniel with the tip
           against `c0d72c8` and its owners: nothing is reworded here to pass it. Reported beside: the tip against
           `c0d72c8` with the owner of each share, `5903dbb / fixA alone` as what is given back to `02a307b`, the
           gap of the two copies of the tip. `SlotIdx.dropIf`, the optional fix of the report (0.997 for a gap of
           1.011 between two copies), is not a condition: a gain no series shows is not committed in the name of
           this criterion.
         - **For another lot.** These four rulings are the method wherever a lot is judged on its own commits. They
           give the walker nothing by themselves: choice 62 reads its criteria at the tip against `crafter-before`,
           and reading one of them on the walker's own commits would be a new reading that accepts a figure, which
           is Daniel's to decide. What is counted here for `transaction` (`ed2a2a5`, `454ff1c`, fixA) cannot be
           counted for the walker as well.
       - **`refuseSame` minus `keepSame`: a real cost, on a unit the formula never priced (same arbiter, same date;
         `~/dev/_perf-ravioli/bench/results/pc2/REFX10-WARM.md`, both sections).** With the corrected bench, alone,
         14 passes: +3.68 µs [+1.79, +5.22] for 1.7 µs if a field slot counts as a unit (100 slots the parent had
         written, undone). It is not the bench: the undo of a field costs 30 to 38 ns per entry over the kept case
         once the loop of `Core.abandon` has run on more than one shape (8 model types with no warm-up at all: +2.2
         to +3.0 µs), and nothing over it when it has seen one shape only, which is what the old bench measured
         (−318 ns) and what an application is not. Skipping the `instanceof` tests changes nothing; the cost is the
         keyed read and write of `n.$v[prop]`.
         - **It is a MISS of the criterion as the bench reads it; the refusal side of the lot is not accepted until
           it is settled.** `refuseOwn` (100 slots the parent had not written) is +0.04 µs, and every other refused
           case holds its limit under the corrected bench (K = 1; K = 8 is not in the report).
         - **It is not ruled a defect to fix now.** The loop does the least an undo by a log can do per entry (one
           read, one write, two tests, one flag); what costs is one loop shared by every model of the application,
           which the engine cannot specialise, where the forward write is specialised at each accessor. Reducing it
           needs another journal: an entry that carries an accessor of the field made once per type (or the store
           and a slot number) in place of the node and the name. That changes what `putSlot` writes in line (389
           bytes of bytecode for a limit of 460), `keepLevel`, `compactFields`, `rollback` and the notebook, that is
           the path whose budgets matter (35 / 60 ns per first write). No prototype exists, so the gain is unknown.
           Estimate: one day for a prototype on a copy with its measure, then three to four days (tests first by
           another author, review, the nested matrix and the main bench again). **Not in the alpha**, and not
           started before Daniel's answer.
         - **It is a question for Daniel**: the other way out is a price, and a price that turns a MISS into a pass
           is his. The 15 ns of the formula were measured on the cells of a collection (the prototype of fix 10: 10
           ns per cell), which all have one shape; point 6 names "cell, header or link" and no field; the bench took
           15 ns for a field by analogy. **Proposed, not in force without his yes: 60 ns per field slot the level
           wrote**; the 15 ns stay for a cell, a header or a link, and the 0.2 µs stay. Reason that holds without
           the figures: 60 ns is what section 4 already allows for the first write of a slot with several model
           types, and nothing grounds an undo that must cost a quarter of the write it undoes. Under it `refuseSame`
           is allowed 6.2 µs, met by every series (+3.0 to +3.9 µs). What a developer pays: about 0.04 µs per field
           undone, 3.7 µs on a refusal that undoes 100 fields the parent had written. If he says no: the journal
           above, after a measured prototype, and the lot waits for it.
         - **Accepted by Daniel, 2026-12-21 (question 1.5): 60 ns per field slot written in the refused
           transaction.** The 0.2 µs of a refusal and the 15 ns per cell, header or link (an element of a list
           or of a map) are unchanged. `refuseSame` is allowed 6.2 µs and meets it; the journal by accessor is
           not made, and stands in the list "After the alpha" at the head of this file.
       - **Where the acceptance stands after these rulings.** Accepted for the alpha by the rule of Daniel of
         2026-12-21 ("Acceptance for the alpha 2.0", at the head of this file): the tests pass and the blocking
         review is done. The verdict series of `list splice` (1.05) is not run; the figure is in the same list.

    **Tests to add** (test author, before the code; numbered after the 59 of choice 58):
    - `test/named/transaction.test.ts`:
      60. "nullify sets the referrers of a removed target to null in the order of their ids, then of their fields,
          whatever the order in which the references were written". Origin `p`; referrers created under the keys
          `b` then `a` (`p:b:0`, `p:a:0`), and eleven under the key `k`; the references are written in the reverse
          order of the ids; the target is removed: the `replace <path> null` patches come as `p:a:0`, `p:b:0`,
          then `p:k:10` before `p:k:9`; two `nullify` fields of one referrer come by field name.
      61. "a refused root transaction that removes and writes back a reference leaves no trace in the order of a
          later nullify". Two rigs; in one, a root transaction retargets the first referrer away and back and
          returns a refusal (and the same with a throw); then the target is removed in both: equal batches.
      62. "the oracle with references: an abandoned transaction that removes and writes back references gives the
          same batch as the root without it". As test 5 of choice 58, with the target removed by the root after the
          nested call.
      63. "a container built from the hydration of another gives the same batch for the removal of a target".
      64. "a refusal made by another copy of the package refuses the transaction". The module of `refuse` loaded
          twice (`jest.isolateModules`): the refusal of one copy, returned from a root and from a nested
          transaction of a container of the other, undoes it and is returned; `isRefusal` of each copy is `true`
          for the refusal of the other; `Object.keys` of a refusal is `['reason']`.
      65. "isRefusal never throws: a transaction that returns a revoked proxy, or a proxy whose get trap throws, is
          kept and returns that value". Root and nested; a nested transaction opened afterwards in the same root
          and refused is undone alone (the level was closed).
    - `test/named/observable-updates.test.ts`:
      66. "observable(value) from a computed read outside any transaction: TRANSACTION_IN_COMPUTED, nothing
          created". `root.length` and `batchId` unchanged; `observable(obj)` of an observable object, from the same
          computed, returns it.
    - `test/replay/transaction-replay.test.ts`: the generator gives `nullify` references two referrers or more for
      one target, and the nested operations retarget them, so that the oracle T10 covers the order of test 62.

    The guard tests of the review that change no contract (an object of an instance born in an abandoned
    transaction that signalled there, the bound of the log, the cases the 59 tests left out) are listed in
    `TRANSACTION-REVIEW-FABLE.md`.

### Added with the hybrid assignment of Daniel, 2026-12-20, amended the same day by his decision B: an instance takes the place, the readers of the place wake, the readers that hold the old node wake by value (tests written at `739dead` on the first contract, to amend: `test/named/instance-assign.test.ts`, `test/named/instance-assign-collections.test.ts`, `test/named/instance-assign-patch.test.ts`, `test/named/instance-assign-transaction.test.ts`, `test/replay/instance-assign-replay.test.ts`)

62. **Decided by Daniel (2026-12-20), contract by the design arbiter (Fable), 2026-12-20.** Daniel's decisions: the
    **hybrid** (`player.weapon = sword`, `sword` from `create`: `sword` takes the place and the references to it stay
    valid; the observers of the field are told by one `replace` patch; the deeper readers wake only if their value
    really changed: the descent of the old Crafter into the children of a replaced node); and the diff walker guided
    by readers is unfrozen (plan, 2026-12-20; figures and reserves: `~/dev/_perf-ravioli/IVM-SPIKE.md`, prototype
    `ivm/descent.js`). The contract is section 5, "Assigning an instance" (rules H1 to H22), and section 6,
    "Replacing a node"; sections 1, 3, 4, 5 and 6 point to them, and choices 9 and 55 are amended. **Amended the
    same day by Daniel's answers to the four questions the first contract asked** (below, "Decisions of Daniel on
    the four questions"): the first of them, **decision B**, turns the rule of the readers round. In short, as
    amended:
    - **The node.** The instance given is the node of the place, with the id of its creation; the old node dies at
      the commit with its subtree; nothing passes from it to the new one but the readers that hold it (H1, H2).
    - **The readers of the place** (decision B). A reader that read a place wakes when the occupant of that place
      changes identity, whatever it read through it and even when every value is equal: a model field, a list
      position, a map value read by its key (H5, H6). This is today's core and MobX; the lot does not change it.
    - **The readers that hold the node** (a variable, a closure, a prop) keep the descent: they wake if and only if
      a thing they read on the old node differs from the same thing of the new one (H7, H9), and are handed over to
      the new node otherwise (H8). Things are matched by field name, position and key; a reference is a leaf and is
      never crossed; a place read on the held node wakes (the object of the slot is another); no user code runs.
    - **No read is redirected**: reading a dead instance always throws `DEAD_INSTANCE`; a holder that is woken reads
      the node its code reaches at that moment (H12).
    - **Plain data** given to the place is merged into the node in place (choice 55): no change of occupant.
    - **The patch.** One `replace` carrying the wire of the new node, for a model field only; its inverse carries
      the wire of the old one (H15; section 6). Lists and maps keep `remove` then `add`.
    - **The walker.** Guided by readers, for the readers that hold a node of an instance assignment and for nothing
      else; the content comparison of computed values and the reconciliation of entries keep their contract and
      their walk, and share the equality of a leaf (H17 to H20).
    - **Cost.** The readers of the place all run again, as today; `O(C + R)` for the things of the old subtree,
      independent of the size of the instance; the gain the spike measured is kept for holders only (H21).

    **Decisions of Daniel on the four questions (2026-12-20).** Nothing of this choice is pending.
    1. *A reader that reads through the weapon and also keeps the weapon itself is not told when the values are
       equal* (the first contract, H12; the arbiter recommended to accept it, with `idOf` as the way out).
       **Decision B: no.** When the instance of a field changes identity, every reader that read the field wakes,
       as in MobX, the reader of `player.weapon.damage` included. The readers that hold the weapon without going
       through the field keep the descent: they wake only if a value they read changes. Plain data or a snapshot
       assigned to the field is merged into the instance in place: the identity is unchanged and the readers of the
       field do not wake. Reading a dead instance always throws `DEAD_INSTANCE`.
    2. *A reference that names the old weapon is not redirected to the new one.* **Yes**: the step is refused
       (`DANGLING_REFERENCE`), or the reference becomes `null` when it allows it (H3).
    3. *The single `replace` patch is for a model field only.* **Yes**: in a list and in a map, replacing an element
       stays `remove` then `add`, so that the readers that iterate the collection (a `filter`, a `find`) and the
       consumers of patches always see the change of composition (H15; section 6). A consumer of patches must
       accept a `replace` whose value is a node (choice 9 is amended). No `replace(all)` alias on a list: assigning
       an array is that operation; `replaceAt(index, value)` replaces one element (choice 64).
    4. *The same rule without an assignment, after `todos.shift()`.* **Yes, and the rule is decision B**: a reader
       that read the position (`todos[0].title`, `todos.at(0)`) wakes when the occupant of the slot changes
       identity, even if the title is the same, since it read the object of the slot and may have kept it. A reader
       that holds the element wakes only if a value it reads changes; an element that was removed is dead after the
       commit, and reading it throws `DEAD_INSTANCE`. (A first answer, by which the reader of a list position kept
       the descent, was replaced by this one the same day.)

    5. *What the `DEAD_INSTANCE` message says* (Daniel, 2026-12-20). The throw exists so that code holding a stale
       object is told; the message must say why. When a replacement killed the instance, the message contains the
       field (or field and position or key) whose occupant was replaced, the old instance and the new one when
       known (type name and `$id` of each), and the advice to pass the id and use `getById` (choice 63); the rule
       is H12b, tested by tests 66 to 68.

    Daniel also decided, with these: the advice to pass the id of an element to a child, and the direct access by id
    (choice 63); `replaceAt` (choice 64).

    **Choices of the arbiter** (each is marked in the text):
    - A change of occupant and a replacement are judged on the **net result** of the root transaction, whatever the
      writes (an assignment, a `set`, a `replaceAt`, an entry, a `shift()`, a received batch): the only rule a
      replica can follow too, and the one of W2.
    - **A map value read by its key is a place like a list position** (H6): `get(k)` gives the object of the slot.
      So are a field and an added key of an object of `observable()`.
    - **A removal makes no pair** (the words; H9): a place is replaced only when the node that takes it was not in
      the same list or map before the commit. After `shift()`, or `set(i, x)` with `x` from the same list, the
      readers that hold the removed element are released as at any death; they are not handed over to the element
      that slid into its position. This is the reading of Daniel's "an element that was removed is dead".
    - **A place read on the held node wakes the holder** (H7): decision B applied inside the descent, a collection
      field included (`w.tags`, `w.grip`, `runes.at(i)`). A holder is spared only for the leaves, the lengths and the
      collections of primitives of the very node it holds.
    - **A snapshot read is the read of every slot** (H6, H7; choice 31): it wakes at every change of occupant under
      the node.
    - **A reader through a reference, or through a computed that returns the node, is never a holder** (H9): it
      wakes by the write of the reference, or by the value of the computed.
    - **A holder that still reaches the old node when it is woken throws `DEAD_INSTANCE` as the error of an
      observer** (H12), and a computed that holds a dead node keeps the rule of the dead nodes (H10).
    - **`idOf` is tracked inside a reader** (H11): kept, for a holder that wants to wake at every replacement.
    - **Lists under a replaced node are matched by position** (H7), maps by key, sets by value: to pair the nodes
      that holders hold.
    - **A computed that read the place runs again, and its dependents wake by value** (H10): the way to depend on a
      value through a place.
    - **Three walks, one equality** (H17 to H20): asked by the brief of the lot ("say clearly if one of them should
      stay separate"). The content comparison of a computed has no reader inside its value and walks free data; the
      reconciliation of an entry must write every difference, read or not. Neither can be pruned by readers, and
      both are coded, reviewed and measured.
    - The thresholds of "Bench", below.

    **Set aside.** The wake-up by value of a reader that read the place (the first contract of this choice: set
    aside by decision B, the reader may have kept the object of the slot). Releasing the readers that hold the old
    node (the first contract, and today's core: set aside by decision B). Keeping the old node and giving it the
    content (that is choice 55: the instance the caller holds would not be in the tree). A dead node that forwards
    its reads to the node that replaced it (two objects for one node; and Daniel: reading a dead instance always
    throws). A descent made at the assignment instead of on the net result (it would depend on the order of the
    writes: W2). One `replace` for a list position or a map key (decision of Daniel). A matching of the elements of
    a list under the instance by id or by Myers (the ids of a created instance are new; a search costs more than the
    readers read). A `replace(all)` alias on a list (decision of Daniel).

    **For Daniel** (what the decisions give together; the contract above is consistent, these are its edges):
    1. **A reader that holds the old node and that nobody refreshes ends with `DEAD_INSTANCE`**, where today's core
       leaves it silent. Woken (by the replacement if a value differs, or later by a write to the new node), an
       autorun runs again and reads the dead node: the error goes to `onError`, or is rethrown to the caller of the
       step that made the write, whose commit stands. It follows from "a holder wakes if a value changes" and
       "reading a dead instance always throws". The closest rule without this edge would be to release such a
       reader as today, which is what decision B set aside. Documented way: the child receives the id or the key,
       not the object (choice 63).
    2. **"Through a reference" never keeps the descent**: with answer 2 (never redirected) a reader that reached the
       old weapon through a reference always wakes, because the reference becomes `null`, or the step is refused.
       Daniel's wording listed the reference among the readers that keep the descent; only the variable, the
       closure and the prop do.
    3. **After `shift()` the reader that holds the removed element is not handed over** to the element that took its
       position (arbiter's reading of "an element that was removed is dead").
    4. **The gain of the walker is small after decision B** (section 5, "Cost"): every reader through a place runs
       again as today, and in React a child that receives a node as a prop is rendered again by its parent. Whether
       the walk for the holders is still worth its code is a question for the plan, not for this contract.
    5. **In a list, an element is replaced by the new element that takes its place between the same neighbours,
       not by whatever lands on the index it had** (arbiter's choice, "Arbitration of the review of the walker",
       point 1). It shows only in a transaction that replaces an element and also shifts or reorders the same list, and only
       for code that holds the old element: which stale holder gets `DEAD_INSTANCE`, and whether its message says
       "replaced by" or "removed".
    6. **A reader of `map.has(k)` no longer wakes when the value at `k` changes while the key stays** (point 2 of
       the same arbitration): fewer runs, as in MobX; a line of the changelog of 2.0.

    **Existing tests that change** (read on 2026-12-20, not run; with decision B the tests of today's core that pin
    the wake-up of a reader through a place for equal values stay as they are):
    - `test/named/lifecycle.test.ts`, "replacing the content of a required field with a new node kills the old one":
      the operations become `['replace']`. "an element replaced by a created instance of equal content..." is
      unchanged (a list: `remove` then `add`).
    - `test/named/reconcile.test.ts`, tests 6 and 7 of choice 55 (an entry with an unknown `$id`; a created instance
      still replaces the occupant): the operations become `['replace']`; the rest of each test stands.
    - `test/replay/tools/applier.ts` (the reference applier refuses `replace` on a node: it must apply it on a model
      field by section 6, "Applying it") and `test/replay/tools/applier.test.ts` (new cases; `replace /opt null`
      stays refused); `test/replay/tools/exec.ts`: the generator assigns created instances to model fields that hold
      a node, with equal content, one leaf changed and all changed.
    - `bench/bench.js`: the `branch replace` cases (a created instance assigned) keep their names and code. Their
      readers read through the field: after decision B the lot does not speed them up, and must not slow them down
      ("Bench", criterion 2).

    **Tests written at `739dead` on the first contract** (the list is kept as it was written; **"Tests that change
    after decision B", after test 55, says which of them change and which are added**; a number that is not named
    there stands). Local models:
    `Rune` (`power: num`), `Grip` (`color: str`), `Weapon` (`name: str`, `damage: num`, `grip: Grip`, `runes:
    list(Rune)`, `tags: list(str)`, `stats: map(num)`, `marks: set(str)`, `charms: map(Rune)`), `Player` (`name:
    str`, `weapon: Weapon`, `spare: nullable(Weapon)`, `fav: reference(Weapon, { onDelete: 'nullify' })`), and
    `Leafy` of `reconcile.test.ts` under a field for the kinds of leaves; `weaponInput(overrides)` builds an input;
    each reader is an autorun with a counter. Default origin `o`, first step key 1.
    - `test/named/instance-assign.test.ts`:
      1. "the instance given is the node of the field: the same object, the id of its creation, alive; the old node
         and its subtree are dead". `s = c.create(Weapon, ...)` first in the step: `root.weapon === s`, `idOf(s)` is
         `o:1:0`, `old`, `old.grip`, `old.runes.at(0)` are `DEAD_INSTANCE`.
      2. "equal content still replaces: another id, one batch, one batch number". Pin for the id and the batch.
      3. "the same instance assigned again is not a change". No batch. Pin.
      4. "an instance that sat elsewhere is moved in: its old place is vacated, its own readers stay with it, the
         occupant dies". `root.weapon = root.spare`; a reader by closure of that instance's `damage` is not woken
         by the move and wakes on a later write.
      5. "references: a plain reference to the old node refuses the step, a nullify reference becomes null and
         wakes its reader, a reference to the new node written in the same step is kept".
      6. "nothing passes from the old node but readers: its custom objects are unsubscribed, those of the instance
         were subscribed once, the opaque value is the one of the instance".
      7. "the old node attached again in the same step moved: it is alive, and a reader through the field wakes
         even with equal values". `root.weapon = s; root.spare = old`.
      8. "equal content: the reader of the field wakes once, no deeper reader wakes". Readers of `root.weapon`,
         `root.weapon.damage`, `.name`, `.grip.color`, `.runes.at(0).power`: runs `2, 1, 1, 1, 1`.
      9. "one leaf differs: its readers wake once, the other deep readers do not".
      10. "everything differs: every reader wakes once, in the order of creation of the observers".
      11. "a reader that only tests the field (root.weapon ? 1 : 0) read the node itself: it wakes".
      12. "a reader that was not woken is a reader of the new node: a later write of sword.damage wakes it; a
          reader that was woken reads the new value".
      13. "written before and after the assignment in one step: the net values decide". `old.damage = 50` then an
          instance with the damage of before the step: not woken; `s.damage = 99` after the assignment: woken once.
      14. "two assignments in one step: the old node is compared with the last instance; the first one is dead".
      15. "assigned, then the old node put back: no batch, nobody woken, the instance is dead".
      16. "a reader that holds the old node by closure is released: not woken by the replacement, nor by a later
          write of the new node, and nothing throws"; "a computed over the old node by closure throws DEAD_INSTANCE
          at its next get()". Pins.
      17. "a nullable field: a node to null and null to a node wake the readers through it; a node to a node of
          equal values does not". Field `spare`.
      18. "a nested node: equal grip.color does not wake; the reader of root.weapon.grip itself wakes; a grip moved
          out of the old weapon in the same step is alive with its readers, and the reader through it wakes".
      19. "the kinds of leaves: frozen by reference (the same object: no; an equal copy: yes), frozen by content (an
          equal copy: no), opaque by reference, custom by state, date by time, reference by target". One deep
          reader per field, one assignment per row.
      20. "a reference is not crossed: with the same target the reader of root.weapon.maker.name is not woken, with
          another target it is". Local models `Smith` (`name: str`), `Forged` (`maker: reference(Smith)`), `Forge`
          (`smiths: list(Smith)`, `weapon: Forged`).
      21. "idOf read in a reader: woken at every replacement, even with equal content; no other write wakes it".
      22. "getSnapshot read in a reader (of the root, of the weapon): equal content does not wake, one leaf does".
      23. "reaction: the expression runs again only when a value it read differs; an expression that returns the
          node calls effect(new, old)". "tracker: onInvalidate follows the rule of an autorun".
      24. "a computed through the field: its reader is not woken when the values are equal, its next get() runs fn
          once, and a later write of the new node wakes the reader".
      25. "a computed never keeps a replaced node: computed(() => root.weapon).get() is the new instance and its
          reader wakes; computed(() => ({ w: root.weapon, d: root.weapon.damage })) gives the new instance at its
          next get() though its reader was not woken".
      26. "a refused root transaction: the old node is the same object, alive, with its readers (a later write of
          old.damage wakes them); the instance is dead; no batch; the same step again mints the same ids".
    - `test/named/instance-assign-collections.test.ts`:
      27. "a list of primitives under the instance: at(i) wakes when the value at i differs or the position is
          gone, length when the lengths differ, the iteration when the sequence differs; equal arrays wake nobody".
      28. "a list of models under the instance, by position: at(i).power wakes only where the value differs; a
          reader of at(i) itself wakes; an iteration that reads a field of each element wakes only for a value or
          a length; an iteration that reads the ids, or nothing of the elements, wakes".
      29. "a longer and a shorter list: the readers of the positions beyond the shorter one wake, length wakes".
      30. "a map under the instance, by key: get(k) wakes when the value differs or the key is gone, has(k) when
          the presence differs, size when it differs, keys() when the sequence of keys differs (another order is a
          difference); in a map of models get(k).power is read through".
      31. "a set under the instance: has(v), size and the iteration, each for its own difference".
      32. "handed over in the collections: after an equal replacement, a write of sword.runes.at(0).power, a push
          to sword.tags, a set of sword.stats and an add to sword.marks each wake the readers of the same thing".
      33. "list.set(i, instance): the reader of at(i).title wakes only if the title differs, the reader of at(i)
          and the iteration of the ids wake; the patches are remove then add". `Board`.
      34. "map.set(k, instance) of an existing key: the same, remove then add".
      35. "shift(): the element that comes to position 0 takes the readers of the dead one: at(0).title wakes only
          if the title differs; at(1).title, whose old occupant is alive, wakes".
      36. "an entry that gives a field a node born with an unknown $id, and an entry in which an instance stands:
          the occupant is replaced by the same rule (deep readers by value)".
    - `test/named/observable-updates.test.ts` (added):
      37. "an observable object replaced in a field by another: the reader of o.weapon.damage wakes only if it
          differs; a read of an added key (present, absent) and keys(obj) are compared by key".
    - `test/named/instance-assign-patch.test.ts` (rigs with `inverse: true`):
      38. "one replace at the path of the field with the wire of the instance; the inverse is one replace with the
          wire of the old node; both replay on a JSON copy". Exact patches, ids `o:1:0`, `o:1:1`, ...
      39. "equal content: still one replace". "lastBatch (alwaysEmit) is that batch; with no subscriber batchId
          advances".
      40. "the parent moved in the same step: the replace is at the final path of the field, after the moves".
      41. "a child of the old node moved out: its move to the limbo, then the replace, then its move to its place;
          an existing node moved under the instance: the value of the replace lacks it and a move places it after".
      42. "an instance that was moved in: remove then moves, no replace". "the field was null: add; the field
          becomes null: remove". Pins.
      43. "replica: the replace gives the wire of the source; the new instance has the id of the wire, the old one
          is dead; the readers of the replica wake as on the source (0, 1 or all the deep ones, the reader of the
          field once), and those not woken are handed over (a later batch that writes a leaf of the new node wakes
          its reader)".
      44. "replica: remove then add at the same field in one batch wakes the same readers as the replace".
      45. "BAD_PATCH, nothing changes: a node wire on a null field, on a leaf field, on a collection field, on a
          list element, on a map value; a value that is not a wire of the type (no $id, another kind); an id that
          a live instance holds (the node replaced, one of its descendants, a node elsewhere); null on a node
          field; a later patch at or under the node the replace brought".
      46. "in the value of a replace: a $ref is resolved at the end of the batch, a custom object is built then
          hydrated with a copy, an opaque marker follows the rule of an add".
    - `test/named/instance-assign-transaction.test.ts`:
      47. "assigned inside a nested transaction that is refused: the old node is in place, the same object, alive;
          an instance created inside is dead, one created before is alive and can be assigned afterwards; nobody
          wakes; no replace in the batch of the root".
      48. "the same when the nested function throws and the enclosing one catches the error".
      49. "the oracle (T10): a root transaction that holds an abandoned assignment gives the same batch, inverse,
          ids and wake-ups as the same root transaction without it". Two rigs.
      50. "after an abandon the deep readers are still readers of the old node (its later write wakes them) and are
          not readers of the abandoned instance".
      51. "a kept nested transaction: one replace at the root commit and the wake-ups of the rule; kept, then its
          enclosing transaction abandoned: nothing".
      52. "assigned in the root, replaced again inside a kept nested transaction: the old node against the last
          instance".
      53. "a computed read inside the step, before and after the assignment, changes no wake-up (W2)".
    - `test/replay/instance-assign-replay.test.ts` (200 seeds, with the tools of `test/replay/tools`):
      54. "the wake oracle": a random tree, random readers that each read one fixed path (ending at a leaf, at a
          node, at `idOf`, at a length, a position, a key or an iteration), a random root transaction that holds
          replacements (created instances, moved instances, `set`, `shift`, entries, some inside abandoned nested
          transactions). A reader must have run if and only if the rule says so from the two states (H5 to H7,
          with `isAlive` of the old occupants), and a replica fed with the batch wakes the same readers.
      55. "the hand-over oracle": after that transaction, a second one writes random leaves and collections; a
          reader must run if and only if what it reads at the end of its path differs.

    **Tests that change after decision B, and tests to add** (test author, before the code; read against the files
    of `739dead`, not run). A **holder** in these tests is a reader whose node comes from a plain variable that a
    parent autorun, created before it, writes each time it runs (`parent: () => { held = root.weapon }`, `reader:
    () => held.damage`): the parent read the place, so it wakes at every replacement and gives the new node; the
    rig gets one helper for it. A reader **through** is one of the files as they are (`() => root.weapon.damage`).
    - **Unchanged** (23 of the 55; the 32 others change): 1, 2, 3, 5, 6, 7, 10, 11, 15, 21, 24, 25, 26
      (`instance-assign.test.ts`); 38 to 42, 45, 46 (`instance-assign-patch.test.ts`: 38 to 42 lose "(pending
      Daniel)" in their titles, the patch is decided); 47, 48, 50 (`instance-assign-transaction.test.ts`). 5b loses
      "(pending Daniel)". 7, 11 and 21 become pins of the general rule (a reader of the place wakes). The two
      controls of the replay stand.
    - **`instance-assign.test.ts`, changed** (13 of 26, and the unnumbered one):
      - 4, last part: the occupant dies and the moved instance has equal values: the reader of `root.weapon.damage`
        wakes (`w2.runs` 2, was 1). Added there: a holder of the old weapon is not woken and is handed over to the
        moved instance, whose own holders stay with it.
      - 8: equal content: every reader that read the field wakes once, `[2, 2, 2, 2, 2]` (was `[2, 1, 1, 1, 1]`). It
        holds in today's core: a pin.
      - 9: rewritten on holders (one holder per node held: the weapon for `damage` and `name`, the grip for
        `color`, the rune at position 0 for `power`): one leaf differs, its holder wakes once, the others do not.
      - 12: rewritten on holders: the one not woken is a reader of the new node (a later write of `sword.damage`
        wakes it, and it reads 99 through the variable its parent refreshed); the one woken reads the new value.
      - 13: rewritten on holders (the net values decide for them); the readers through wake in the three cases.
      - 14: the reader of `root.weapon.damage` wakes (2, was 1); a holder of the old weapon is compared with the
        last instance (not woken: 10 and 10).
      - 16: **reversed**, in three tests. (a) a holder whose values are equal is not woken, and a later write of the
        new node wakes it. (b) a reader that still holds the old node when it is woken (a closure that nobody
        refreshes) throws `DEAD_INSTANCE`: at the replacement when `damage` differs, at the later write of
        `sword.damage` when it was equal; the error goes to `onError`, or is rethrown to the caller of the step,
        whose commit stands (the new weapon is in place, the batch was emitted); the reader never wakes again. (c)
        pin: a computed over the old node by closure throws `DEAD_INSTANCE` at its next `get()`, equal values or
        not.
      - 17: a node to a node of equal values wakes the reader through the nullable field (`w1.runs` 2, was 1).
      - 18: `[color.runs, grip.runs]` is `[2, 2]` (was `[1, 2]`). Added: a holder of the old grip is paired with
        the new grip: equal colour, not woken, then woken by a write of the new grip's colour.
      - 19, 20: rewritten on a holder of the node (`held.cfg`, ..., `held.maker.name`): the rows and their answers
        are those of today's file; through the field every row wakes.
      - 22: `getSnapshot` of the root and of the weapon wake at every replacement, equal content included (`[2,
        2]`, then `[3, 3]`, `[4, 4]`): a pin of choice 31.
      - 23: the expression of the reaction over `root.weapon.damage` runs again at every replacement (`exprRuns` 2
        after the equal one, then 3) and `effect` is called only when the value differs (`[[12, 10]]`: unchanged);
        the tracker that read `root.weapon.damage` gets `onInvalidate` at the equal replacement (`told` 1, was 0).
        Added: a tracker that holds the node gets `onInvalidate` only when a value differs, and nothing throws.
      - the test of H12 ("a reader that reads through a node and keeps the node itself is not told"): **reversed**:
        `keeper.runs` is 2 and what it kept is the new node, alive.
    - **`instance-assign-collections.test.ts`, changed** (all 10):
      - 27, 30 (primitives), 31: rewritten on a holder of the collection (`held = root.weapon.tags`, `.stats`,
        `.marks`): the rows and their answers are those of today's file. Through the field every reader wakes.
      - 28, 29, 30 (map of models): for a holder of the list `runes` or of the map `charms`, every reader of a
        position or of `get(k)` wakes when the two slots do not hold the same node, that is always here, equal
        content included (`power0`, `power1`, `node0`, `eachPower`, `ids`, `toArray().length`: 2; `length`, `size`,
        `has(k)`: by value; two empty lists: nobody). The comparison by position is pinned on **holders of the
        elements**: the holder of the rune at position `i` wakes only if the power at position `i` differs; the
        holder of a rune beyond the end of the new list is released (no pair) and reading its rune throws.
      - 32: rewritten on holders of each collection and of the element (the same writes wake the same things).
      - 33, 34: the reader of `at(1).title` and of `get('k1').title` wakes for both titles (`[2, 2, 2, 1, 1]` and
        `[2, 2, 1, 1]`, was `wakes` in first place). Added: a holder of the old element is not woken when the
        title is equal, and is handed over. The patches are unchanged.
      - 35: **reversed**, and no longer pending: after `shift()` the reader of `at(0).title` wakes with equal titles
        (`[2, 2, 2]`, was `[1, 2, 2]`): today's core, a pin. Added: the reader that holds the removed todo is
        released (a later write of the todo now at position 0 does not wake it, nothing throws), reading the
        removed todo is `DEAD_INSTANCE`, and the holders of the todo that slid stay with it; the same after
        `set(0, todos.at(2))`.
      - 36: the entry with an unknown `$id`: `[damage.runs, node.runs]` is `[2, 2]` (was `[1, 2]`), then 3; the
        instance inside an entry: `[color.runs, grip.runs, dmg.runs]` is `[2, 2, 1]` (was `[1, 2, 1]`).
    - **`observable-updates.test.ts`, 37, changed**: the five readers read the field `o.weapon`, so they all wake
      at each of the four replacements (`[2, 2, 2, 2, 2]`); the second test becomes "after a replacement and a
      write, each reader ran once more for what it reads" (`[3, 3, 2, 2, 2]`). The comparison by key (a key present
      or absent, `keys(obj)`) is kept on holders of the object, with the four rows of today's file.
    - **`instance-assign-patch.test.ts`, changed**: 43 and 44: the three cases give `[2, 2, 2, 2, 2]` on the source
      and on the replica (were `[2, 1, 1, 1, 1]` and `[2, 2, 1, 1, 1]` for equal content and one leaf); the
      hand-over part of 43 is rewritten on holders created on the replica. Added in 44: holders wake the same with
      `remove` then `add` as with the `replace`.
    - **`instance-assign-transaction.test.ts`, changed**: 49: `a.runs` is `[2, 2, 2, 2, 2, 2]` (the equality of
      the two rigs stands); 51: `[2, 2, 2, 2, 2]` twice, and the later write of `old.damage` gives 3; 52:
      `damage.runs` is 2 (a holder of the old weapon is added for "the old node against the last instance"); 53:
      the direct reader of `root.weapon.damage` runs twice in both cases, the reader of the computed once or twice
      (unchanged). Added in 50: a holder is, after an abandon, still a reader of the old node.
    - **`instance-assign-replay.test.ts`, changed**: 54: in the oracle, a place that holds two different nodes
      wakes its reader (`wakeNode` no longer looks at `itself`, at `isAlive` nor at what was read through); a new
      kind of reader, the holder (a variable refreshed by a parent reader; and trackers that hold a node, never
      refreshed), follows the table of H7 on the pairs, a removal making no pair; the replica wakes the same
      readers. 55: the oracle is unchanged for the readers through a path; the holders handed over follow the new
      node, the holders of a removed element are never woken. The header comment loses "pending Daniel".
    - **Added** (numbers after 55; `instance-assign-holders.test.ts`, unless a file is named):
      56. "plain data and a snapshot assigned to the field are merged in place: the same node, the readers of the
          field do not wake, the reader of a changed leaf does, a holder keeps a live node". Pin (choice 55).
      57. "a holder that reads a place of the node it holds wakes at every replacement": `held.grip.color`,
          `held.grip`, `held.tags.length`, `held.runes.at(0).power`, `held.charms.get('c1').power`,
          `getSnapshot(held)`, `idOf(held)`; `held.damage` and `held.name` do not.
      58. "the parent runs before the holder it feeds: at a replacement that changes a leaf, the holder created
          after its parent reads the new node and nothing throws"; "created before its parent, it reads the dead
          node: `DEAD_INSTANCE` to `onError`".
      59. "through a reference: the reader of `root.fav.damage` wakes because the reference becomes null, a plain
          reference refuses the step, a reference written to the new node in the same step wakes its reader with
          the new value; the descent is never asked".
      60. "through a computed that returns the node: the reader of `cw.get().damage` wakes at every replacement".
      61. "a computed that holds the node: its dependents wake only if a thing it read differs; its next `get()`
          throws `DEAD_INSTANCE` while its closure is the old node, and gives the new value once the variable it
          reads was refreshed".
      62. "a map value read by its key is a place: after `map.set(k, instance)` of equal content the reader of
          `get(k).title` wakes, `has(k)` and `size` do not" (with 34).
      63. "a model field under a list element: `todos.at(0).author.name` wakes when `todos.at(0).author` is
          assigned an instance of equal name, and when position 0 gets another todo".
      64. "replica: the holders of the replica wake as those of the source, and are handed over" (with 43, 44).
      65. "refused and abandoned: a holder is still a reader of the old node, which is alive; nothing was handed
          over" (with 26, 47, 50).
      Added with the rule H12b (Daniel, 2026-12-20; `test/named/instance-assign-dead-message.test.ts`):
      66. "a holder woken after a model field was replaced reads the old node: `DEAD_INSTANCE`, and the message
          contains the field `weapon`, the type `Weapon`, the old `$id` and the new `$id`, and `getById`" (reaching
          the error through `onError`, and by the rethrow to the caller of the step).
      67. "the same for a list position (`set(i, instance)`) and for a map value (`set(k, instance)`): the message
          names the field and the position or the key, and both ids".
      68. "a removal that no replacement caused: the message gives the type and the `$id` and the advice, and names
          neither a place nor a new instance".

    **Bench** (cases to add to the permanent bench before the code: the two measures the spike could not make, and
    its own cases; driver `bench/assign.js`, from `~/dev/_perf-ravioli/ivm/assign-bench.js`, public API only, one
    variant and one configuration per process, 5 passes, median and range, under the lock of the judge). The deep
    readers are autoruns of the core, never channels kept beside the core as in the spike, **of two kinds, each
    case being run with the one and with the other**:
    - `through`: each reads one leaf through the root (`() => root.weapon.g3.sub.f7`). By decision B they all run
      again at every assignment;
    - `holders`: each reads one leaf on a node it holds (`() => held[3].f7`). One parent autorun, created first,
      reads the field and the places that lead to the nodes held, and writes them into a plain array at each of its
      runs: it stands for the component that receives the node and passes it on.

    One more autorun reads the field itself. Variants: `crafter` (the build measured), `crafter-before` (the build
    before the lot: every reader through the field runs again, every holder is released), `crafter-entry` (the plain
    input assigned, choice 55: a reference point, not the same semantics), `mobx-replace`, `mobx-select`. Figures:
    µs per assignment, deep readers woken per assignment, wake-ups of the reader of the field and of the parent,
    patches per assignment, heap retained after `gc`.
    - **A. The cases of the spike.** Small weapon (5 fields, 4 deep readers) and large weapon (410 leaves, 21
      nodes, 300 deep readers); equal content, one leaf, all different; with and without a batch subscriber.
    - **B. The real hand-over** (time and memory). Large weapon, 300 holders: an assignment of equal content
      followed by a step that writes one leaf of the instance in place, read by one reader (the pair is timed); the
      heap after `gc` at 1 000 and at 11 000 assignments; and 3 000 holders on the same 300 leaves (10 per leaf).
      The same pair with 300 readers `through` is the reference.
    - **C. Few readers on a large instance** (`C` far below `S`). The large shape widened to `S` = 1 000 and
      10 000 leaves (25 and 250 groups of 20 fields, each with a nested node of 20 fields), with `C` = 0, 10, 100
      and 1 000 holders, one leaf each, spread evenly (the parent reads only the places that lead to a node held);
      equal content and one leaf. Two protocols: `create` (the instance is created in the timed step: Daniel's
      case) and `moved in` (the instances are built beforehand in a list of the root and the timed step assigns
      one: no creation in the timed part).

    Criteria (acceptance of the core lot; `t(S, C)` is the median time of a case, `d(S, C) = t(S, C) - t(S, 0)`):
    1. **Counts**, on every case: `through`, all the deep readers woken at every assignment, whatever the content;
       `holders`, 0, 1 or all of them; the reader of the field and the parent once; one patch per assignment with a
       subscriber; in B, one reader woken per leaf write.
    2. **A, `through`, against `crafter-before`**: at most 1.10 times its time, on both sizes and for the three
       contents (decision B: there is nothing to gain there, and nothing may be lost). **A, `holders`, against the
       `through` case of the same build, size and content**: equal content and one leaf on the large weapon take at
       most 0.6 times its time (the spike's floor is 0.30: 157 against 527 µs, with readers beside the core); on
       the small weapon they are not slower (lower, or overlapping ranges); all different takes at most 1.10 times
       its time on both sizes, **the `through` reference run with the same parent autorun as `holders`** (decided
       by Daniel, 2026-12-21; point 2 of the acceptance arbitration below). **A, `holders`, against
       `crafter-before` with the same holders** (which releases
       them and wakes none: the cheapest there is): equal content at most 1.5 times its time; this threshold has no
       measure of the spike behind it, the first measure confirms it or sends it back. Against `mobx-replace`:
       faster on every case of A (today's core already is).
    3. **B**: the pair with holders takes no more than the pair with readers `through`; the heap at 11 000
       assignments is within 1 % (or 100 kB) of the heap at 1 000 (no reader retains anything of a dead node); the
       assignment with 3 000 holders on 300 leaves takes at most 1.5 times the one with 300.
    4. **C, independence from the size of the instance**: for `C` = 10, 100 and 1 000 and in both protocols,
       `d(10 000, C)` is at most 1.5 times `d(1 000, C)`, or the ranges of the two overlap (a walk of the instance
       would give 10 times); and in the `create` protocol `t(10 000, 10)` is within 3 % of `t(10 000, 0)`, or their
       ranges overlap.
    5. **Nothing elsewhere** (H22): the judge on every set of the permanent bench, no loss above 5 % with
       non-overlapping passes; the `branch replace` cases of `bench/bench.js` included.

    These thresholds are the arbiter's; a measure that shows one of them wrong goes back to the arbiter with its
    figures, it is not adjusted by the measure. Until the lot is measured, the figures of the spike stay the
    baseline: for readers through the field, the 527 µs of `crafter-instance` (large weapon; 11.8 µs on the small
    one), which the lot must not exceed; for readers that hold their node, the 157 µs of `crafter-descent`, a floor
    and not a promise.

    **Arbitration of the cost of the walker (design arbiter, Fable, 2026-12-20).** The first measure (`513bbca`
    against `e9598d3` on PC2, `bench/results/pc2/WALKER.md`) missed most of these thresholds and came back here;
    the causes, the fixes in their order, the prototypes and every figure are in
    `~/dev/_perf-ravioli/WALKER-COST-ARBITRATION.md`. Three thresholds are revised and one case is corrected, each
    for a reason that holds without the figures; **every other threshold above stands as written** and is met by
    fixing the code. "Now" is that first measure; "prototype" is the build with the fixes of the arbitration
    against the build of before, both with plain class fields, on PC2.
    1. **Criterion 2, `holders` against `crafter-before` with the same holders.** Was: equal content at most 1.5
       times its time. **Now: on both sizes, `holders` with equal content takes no more than `holders` with all
       different content of the same build** (a reader handed over costs no more than the same reader woken).
       Reason: the build of before registers nothing, the lot must register each of the `R` holders on a channel of
       the new node; the ratio is `1 + R × h / T` with `T` the creation and the death of the instance, so it has no
       bound in the number of holders, and at the shapes of the bench it asks a hand-over to cost less than the
       registration it contains. The hand-over exists to save the wake-up: the wake-up is its bound. Under the old
       wording: missed now (3.16 and 5.80) and on the prototype (1.6 to 1.7 and 2.6 to 2.7). Under the new: met now
       (25.1 against 30.2 µs, 1 345 against 1 469) and on the prototype (5.0 to 5.2 against 6.8 to 7.3, 193 to 194
       against 301 to 308).
    2. **Criterion 3, the heap of B.** Was: the heap at 11 000 assignments within 1 % (or 100 kB) of the heap at
       1 000. **Now: of the heap at 6 000** (a checkpoint the driver already takes). Reason: a reader that retains
       something of a dead node makes the heap grow at every assignment, which shows between any two checkpoints;
       the first 1 000 assignments of a process also hold what a process gains once (optimised code, feedback),
       and the readers `through`, which the lot does not change, show the same step. Under the old wording: missed
       (+1.03 MB `through`, +1.20 `holders`, +0.81 with 3 000 holders). Under the new: met (7.74 and 7.74, 7.89 and
       7.89, 9.15 and 9.15 MB).
    3. **Criterion 3, 3 000 holders on 300 leaves.** Was: at most 1.5 times the assignment with 300. **Now: a
       holder added on a leaf that already has one costs no more than a holder of case A:
       `(t(3 000) - t(300)) / 2 700` is at most `(t(A, holders, equal content) - t(A, crafter-before, holders)) / 300`**
       on the large weapon. Reason: H21 gives the walk `O(C + R)`, one hand-over per registration; ten times the
       registrations on the same things is ten times the `R` term by the contract, and a ratio of 1.5 holds only
       while the cost per thing hides the cost per reader: it gets worse when the cost per thing gets better, with
       no reader paying more. Under the old wording: missed now (1.56) and further on the prototype (3.3 to 3.5),
       though the case went from 2 067 to 750 µs. Under the new: met now (0.27 µs per added holder against 3.7) and
       on the prototype (0.20 against 0.40).
    4. **Case C, the placing of the holders** (the threshold of criterion 4 stands). The holders were spread over
       every leaf, so at 10 000 leaves 100 holders sat on 100 nodes and 1 000 on 501, against 51 nodes at 1 000
       leaves: the walk entered more nodes for a reason that is the placing of the readers, not the size of what
       nobody reads. **The holders are spread over the first 1 010 leaves at both sizes** (`readerLeaf` of
       `bench/assign.js`), so that the two sizes carry the same readers on the same nodes. With that placing the
       prototype gives `d(10 000, C) / d(1 000, C)` = 2.8 for `C` = 10 (inside the noise of `t(10 000, 0)`: met by
       the overlap), 2.7 for `C` = 100 (missed) and 1.6 for `C` = 1 000 (missed): the criterion is not met and is
       not adjusted.

    **Arbitration of the review of the walker (design arbiter, Fable, 2026-12-20).** The Opus review of the walker
    before its commit (`~/dev/_perf-ravioli/WALKER-REVIEW-OPUS.md`) sent three points of contract to the arbiter;
    its other findings are for the core author and change nothing here.
    1. **The pairs of a list: by anchor and rank, not by index** (blocking 4 of the review; section 5, "Words",
       H9, H12b, H21). The first text of this choice said "position", and the code pairs by the neighbours. The
       two differ only when one transaction replaces an element and also shifts or reorders the same list (`[a, b, c]` to
       `[t, a, s]`: `c` and `s` by index, `b` and `s` by the neighbours). **The contract is amended to the
       neighbours**:
       - a reader that holds an element holds no index. The index pairs by accident (`shift()`, `shift()`,
         `push(x)` on `[a, b, c]`: `b` "replaced by" `x`, which was appended after `c`) and misses the replacement
         the code wrote (`unshift(t)` then `replaceAt(3, s)`: `c` "removed"); the hand-over, the `DEAD_INSTANCE` of
         a stale holder and the message of H12b would then tell something the transaction did not do. It is the
         reading of Daniel's "an element that was removed is dead" carried one step on: a removed element is
         handed neither to the element that slid into its position nor to one that only lands on its index;
       - it is the language of the batch: `remove`, and `add` with `after`, name the left neighbour and never an
         index; a replica, which applies them, has the neighbours at hand as the producer does, and finds the same
         pairs;
       - it costs `O(L + A)` whatever the length of the list (H21). The index of an element is not known without
         reading the list, or without keeping its position index up to date at every write, which H21 and H22
         exclude for a list that nobody reads by position;
       - nothing changes for a reader of a position: H6 is by index, as decided (decision B). The two lists of a
         pair stay matched by position (H7), a map by key;
       - no test of `5e6b3bc` separates the two rules (33, 35, 67 and the test 13 of `replaceAt` shift nothing;
         the holders of the replay sit on the field `weapon`).

       Known limit, accepted: an anchor that moved (a reverse or a sort, then a replacement, in one transaction)
       gives no pair, and the holder is released as at a removal. Set aside: the index over the touched hull (the
       fix the review proposed: the reasons above); a matching through the moves (a search, as for the lists under
       a pair).

       **For the core author.** Keep anchor and rank as `descent.ts` pairs them (an element that arrived counts
       as a new node when it is a live node that was not in this list; every element that left or arrived counts
       in a rank). Compute them in one forward pass per state over each run of elements that left or arrived,
       keyed by the anchor cell and the rank: no walk back per element, no text key (blocking 1). Record per pair,
       for the old node, the list and the new instance (its id and its type name are enough, and retain nothing),
       and build the message when it is thrown, with the position the new instance has then (H12b): no `posOf`
       and no text at the commit (should-fix 4).
    2. **`has(k)` of a map reads the presence only** (answer 2 of the review). It is what H6, the table of H7 and
       test 62 ask, and the code does it with a channel of its own. But H6 said "as before", which was wrong:
       before this lot the reader of `has(k)` shared the channel of `get(k)` and also woke when the value at `k`
       changed. H6 now says so. **Line for the changelog of 2.0:** "`map.has(key)` read inside an observer
       subscribes to the presence of the key only: the observer no longer runs when the value at an existing key
       is replaced (it did, for nothing). Read `map.get(key)` to follow the value." `has(v)` of a set is
       unchanged.
    3. **`keys()` of a map reads the keys only** (should-fix 6 of the review). The row of H7 that gave to the order
       of a map "the values of primitives" is split in two: `keys()` differs by the sequence of keys alone (as at
       a commit, where a value written at a key that stays does not wake its reader); `values`, `entries`,
       `forEach` and the iteration differ also by the values. For the core author: in the descent, the `order`
       channel of a map is compared by keys and by their order, its `vals` channel by values; a holder of a map
       of primitives that read `keys()` is not woken by a value, and is handed over.
    4. **The two lists of a pair: the old one in its state before the root transaction** (question of the core
       author, same day; H7). The uncommitted `descendColl` paired the elements by their position in the state the
       transaction left the old list in (`old.runes.reverse()` then `p.weapon = s`: the rune of position 2 with
       `s.runes.at(0)`), on a reading of H13. H13 sends to H5, which says it: the old node counts by what it was
       before the root transaction, the new one by what it is after it. **Confirmed for the elements of a list:**
       - a replica cannot do otherwise: nothing is emitted for what lies under the old node (section 6, "Replacing
         a node"), so the batch carries no trace of the `reverse`, and the replica, which pairs on its own values
         (H16), has the old list in its state before only. The other rule gives a holder handed to one rune on the
         producer and to another on the replica;
       - a holder of the rune got it from the published state, where it sat at position 2, and the parent that
         reads that place (`p.weapon.runes.at(2)`) finds `s.runes.at(2)` there after the commit: the hand-over and
         the parent agree. The order the transaction gave to a list that dies with it was seen by no reader, no
         patch and no snapshot;
       - it is what the same descent does for the fields, for `at(i)` and for the order of the old list (the state
         before), and it costs less: the cells of the old list are read once, in one state.

       The limit of point 1 (an anchor that moved) is about one list across a commit and is not concerned. For the
       core author: pair with the cells of the old list in the state before (the ones the channels already use).
       For the test author: G4a and G4b of `instance-assign-review.test.ts` (`44e9f53`) pin the other rule and are
       to be rewritten: the `reverse()` stays in the step, the parent reads `root.weapon.runes.at(2)` and no index
       is changed inside the step; powers
       `[1, 2, 3]`: not woken at the commit, woken once by a later write of `root.weapon.runes.at(2).power`;
       powers `[1, 2, 9]`: woken once at the commit, with `9`.

    **Tests to add with this arbitration** (test author; numbers after 68; `instance-assign-holders.test.ts`
    unless a file is named; `Board` with `todos: list(Todo)` holding `[a, b, c]`; the holders are trackers that
    hold an element and read its title, never refreshed, so that nothing throws):
    69. "a pair of a list is named by the neighbours: `unshift(t)` then `replaceAt(3, s)` in one transaction pairs
        `c` with `s`": equal titles, the holder of `c` is not told, then a write of `s.title` tells it; another
        title, it is told at the commit; the readers of `at(0)`, `at(1)` and `at(2)` wake (H6, by index).
    70. "`b` and `c` removed, `t` inserted at the head and `s` after `a`: the holder of `b` is paired with `s`, the
        holder of `c` is released (a write of `s.title` does not tell it)".
    71. "`shift()`, `shift()`, `push(x)`: no pair: the holders of `a` and `b` are released, though `x` sits at the
        index `b` had".
    72. "the limit: `reverse()` then `replaceAt(1, s)` makes no pair: the holder of `b` is released". Pin.
    73. `instance-assign-dead-message.test.ts`: "the message follows the pair: after 69, reading `c` names
        `todos`, the position `3` and the ids of `c` and of `s`; after 70, reading `b` names the position `2` and
        the id of `s`, reading `c` says removed and names no new instance; after 71, reading `b` says removed".
    74. "replica: fed with the batches of 69 and of 70, the holders of the replica are paired as on the source".
    75. `instance-assign-collections.test.ts`: "`has(k)` of a map of primitives: a `set(k, other)` on a present
        key does not wake its reader, a `delete(k)` and the `set` of an absent key do"; "a holder of a map of
        primitives that read `keys()` is not woken when only a value differs, and is handed over; it is woken
        when a key or the order differs".

    **Bench, added** (the same driver and protocol as above). **D. The pairs of a long list**, no reader: a list
    of `N` elements, `N` = 1 000 and 10 000; `clear()` then `N` created instances pushed in one transaction, and
    an array of `N` instances assigned. Criterion 6 (**decided by Daniel, 2026-12-21**, replacing "`t(10 000)` at
    most 15 times `t(1 000)`", which had no measure behind it): **`t(10 000) / t(1 000)` is at most 1.05 times the
    same ratio of `crafter-before`, both read in one series** (a pairing with one walk per element still fails it
    several times over); what the case may lose against `crafter-before` is criterion 5.

    **Arbitration of the acceptance (design arbiter, Fable, 2026-12-21).** The matrix after the fixes of the first
    arbitration (`f8db3da`, `~/dev/_perf-ravioli/bench/results/pc2/WALKER-FIXES.md`), item 8 (`5febb95`,
    `bench/results/glados/ITEM8.md` beside it) and the diagnosis of what stayed missed at `5e4bcf4`
    (`WALKER-TX-LOSSES.md`, with the first) came back here; the rulings, miss by miss, the fixes and what is still
    not shown met are in `~/dev/_perf-ravioli/WALKER-TX-ACCEPTANCE.md`. **Points 1 and 2 accept a figure that the
    wording above refused: by Daniel's rule they were proposals; he said yes to both on 2026-12-21, so they are in
    force.** Points 3 and 4 move no threshold. Every other threshold stands as written; the lot is
    not accepted as measured (`types x1 create` loses 7 % against the build of before with no reader at all: a fix
    of the code, not of a threshold).
    1. **Criterion 6, the pairs of a long list (proposed; accepted by Daniel on 2026-12-21, in force).** Was:
       `t(10 000)` at most 15 times `t(1 000)`.
       Proposed: **`t(10 000) / t(1 000)` is at most 1.05 times the same ratio of `crafter-before`, both read in
       one series.** Reason: the criterion tells a pairing in `O(N)` from one walk per element, and 15 was written
       with no measure; the build of before, which pairs nothing, gives 15.1 to 15.9 (two series) once the class
       fields are plain, because an element costs more to create at 10 000 than at 1 000 in every build (2.1 µs against 3.2 to
       3.3 on PC2). An absolute bound measures that, a bound against the build of before measures the pairing, and
       one walk per element still fails it several times over. Under the old wording: missed (assigned 15.40 at `5e4bcf4`,
       15.01 to 15.26 at `f8db3da`; the build of before 15.91; pushed 14.47, the build of before 15.47). Under the
       proposed one: met (0.968 assigned, 0.935 pushed).
    2. **Criterion 2, `holders` all different against `through`: the reference carries the same parent
       (proposed; the threshold of 1.10 stands; accepted by Daniel on 2026-12-21, in force).** The `holders` variant runs one autorun the `through` variant does
       not have, the parent that reads the places and passes the nodes on: with all content different the one side
       runs every deep reader and the parent, the other the deep readers alone. On the small weapon that is five
       runs against four, on the large one 301 against 300. The criterion bounds what the walk adds when it can
       save no wake-up; one more reader's run is not the walk's, and the build of before pays it too. **For this
       ratio the reference is `through` run with the same parent autorun** (an option of `bench/assign.js`); every
       other ratio of criterion 2 keeps the plain `through`, the 0.6 included. Under the old wording: missed on the
       small weapon (7.00 against 6.06 µs, 1.155), met on the large (0.923). Under the proposed one: **not measured
       yet**; the profile gives 0.50 µs of the gap to the parent and 0.46 to the walk, which predicts about 1.07.
       The criterion is met when a measure says so, not before. Measured since: 1.073 on PC2 at `5903dbb`
       (`bench/results/pc2/CASE-C-LEAF-1A.md`) and 1.016 on PC1 at `65be707` (10 passes, walker acceptance
       series): met.
    3. **A figure at its threshold** (protocol). A ratio that the matrix of 10 passes puts within 0.02 of its
       threshold is read again on 14 passes alone, as a LOSS is, and the median of that series is the verdict. A
       threshold is not rounded and gets no margin: `through` against `crafter-before` on the small weapon is
       1.098, 1.098 and 1.092 at `5e4bcf4` (1.117, 1.081 and 1.107 at `f8db3da` in the same series): met at the
       line, to be read again in the final matrix, a miss if its median is above 1.10.
    4. **Criterion 5 is read against `crafter-before`, the build before this lot** (`e9598d3`, the parent of the
       walker, whose `src/` is that of `6882cbe`), as its text says, never against a build of before another lot: against
       `c0d72c8`, `list splice` (1.161) and `branch replace identical` (1.079) carry the `transaction` lot and the
       computed review fixes, which had already cost 1.109 and 1.067 at `6882cbe`. Against `6882cbe`, at `5e4bcf4`:
       `list splice` 1.047 with ranges that overlap, `branch replace identical` 1.011, **`types x1 create` 1.071
       with ranges apart, a LOSS.** The cause is read: a replacement with no reader at all still builds the record
       of its pair, a walk and, in a list, the general pairing; H21 allows that record `O(1)` and the 5 % of
       criterion 5 bounds it. The fix is in the code (the acceptance arbitration, lot P).

### Added with the decisions of Daniel of 2026-12-20 that came with decision B: direct access by id, `replaceAt` (new in 2.0; tests to write: `test/named/list-get-by-id.test.ts`, `test/named/list-replace-at.test.ts`, `test/types/list-get-by-id.ts`, `test/types/list-replace-at.ts`)

63. **Decided by Daniel (2026-12-20), contract by the design arbiter (Fable), 2026-12-20.** **`list.getById(id)`:
    direct access to an element by its id, and the advice to give a child the id rather than the object.** Decision
    B makes every reader of a list position wake when its occupant changes, and a child that keeps the object it was
    given holds a node (choice 62, H9 and H12). Daniel's decisions: the documentation advises the parent to pass the
    id of the element, the child finding the element itself; and collections get a direct access by id, which uses
    the existing id index, costs `O(1)`, and subscribes its reader to that element only (and to its presence in the
    collection), not to the whole list. The contract is section 5, "Direct access by id" and "Passing an element to
    a child". In short: `getById(id: string): T | undefined` on `List<T>` and on the root list of an `observable()`
    container; the element of this very list or `undefined`, never an error for an id; the state of the transaction
    inside one; the same on a replica; its reader wakes when the presence of that id in that list changes and at no
    other change of the list.

    **Choices of the arbiter.**
    - **The name `getById`.** Lists read by `at(index)` and maps by `get(key)`; `get(id)` on a list would look like
      the `get(key)` of a map while meaning something else, and could not be given to a map later without a clash.
      `getById` says what the argument is, goes with `idOf`, and clashes with no member of a list, a map or a set.
      Set aside: `get(id)`, `byId(id)`, `find(id)` (a list has no `find`: it is an iteration over `toArray`), and a
      container-wide `container.getById(id)` (it would give a node whatever its place, and its reader could be
      subscribed to no collection: another need, not asked).
    - **Lists only.** A map already has its direct access, `get(key)`, and the key still names the slot after its
      value is replaced, which an id does not. A set holds no node. On a list of primitives the method exists (one
      `List`) and always returns `undefined`.
    - **`undefined`, never an error**, for an id that is unknown, elsewhere in the tree, dead, or not a string: the
      child that looks for its element must be able to learn that it is gone. As `at(i)` out of range and `get(k)`
      of an absent key.
    - **A descendant is not an element**: `todos.getById(idOf(todos.at(0).author))` is `undefined`.
    - **Presence only.** The reader is not subscribed to the position of the element (a `move`, a `sort`, a
      `reverse` do not wake it), nor to the length, nor to the order. An absent id can be watched: the reader wakes
      when it arrives.
    - **Decision B and `getById`**: the occupant of the slot named by an id changes identity only by arriving or
      leaving (section 5). A replaced element is a removed one for the reader of its id.
    - No `hasId(id)`: `getById(id) !== undefined` reads the same presence.

    **Cost** (acceptance of the core lot). A call costs one lookup in the id index and one parent test, whatever
    the length; a list that no reader reads by id pays nothing more at a write than today (one flag tested); a
    watched id costs one entry, created by its first reader and freed with its last; H22 holds (no loss above 5 %
    on the permanent bench).

    **Tests to write** (test author, before the code; all red today: the member does not exist). `Board` (`todos:
    list(Todo)`, `archive: list(Todo)`, `pinned: nullable(Todo)`, `tags: list(str)`), `Todo` with a nested `author`
    model; each reader is an autorun with a counter.
    - `test/named/list-get-by-id.test.ts`:
      1. "it returns the element of the list that has the id: the same object as at(i), for every position".
      2. "undefined, and no error: an unknown id, the id of an element of another list, of the node of a field, of a
         descendant of an element, of the list's owner, of a dead element, of an instance created and attached
         nowhere, and an argument that is not a string".
      3. "a list of primitives always answers undefined"; "a dead list throws DEAD_INSTANCE".
      4. "inside a transaction it reads the state of the transaction: found after a push and after a move in, not
         found after a remove and after a move out, though the node is alive until the commit".
      5. "after an abandoned nested transaction and after a refused root transaction it answers as before".
      6. "its reader wakes when its element is removed (it then gets undefined) and when it comes back with the
         same id (an entry that carries the `$id`, in a later step)".
      7. "its reader is not woken by a push, an unshift, the removal of another element, a move, a swap, a sort, a
         reverse, nor by a move of its own element inside the list". Runs stay at 1 across each.
      8. "an absent id is watched: the reader wakes when an element with that id arrives (moved in from another
         list, born from an entry with that `$id`), and at no other arrival".
      9. "what the reader reads on the element is read as usual: a write of its title wakes it, a write of the
         title of another element does not".
      10. "an element moved to another list: the reader of the first list wakes and gets undefined, the reader of
          the second wakes and gets the same object".
      11. "a replaced element is a removed one: after replaceAt(i, x) and after set(i, instance) the reader of
          getById(old id) wakes and gets undefined; getById(idOf(x)) gives x".
      12. "plain data merged into the element (set(i, entry) without `$id`, an array assigned to the field that
          keeps it): the reader of getById is not woken, the reader of a changed field is".
      13. "the child pattern: one reader per element through getById(id) and one parent that iterates the ids; a
          write of one title runs one child; a push runs the parent and no child; a removal runs the parent and
          the child of the removed element, which gets undefined; no reader ever reads a dead node".
      14. "replica: getById gives on the replica the element of the same id as on the source, and its reader wakes
          for the same batches".
      15. "the root list of an observable() container: getById(idOf(obj)) is the object, undefined after its
          removal, and its reader follows the same rule".
      16. "untracked: inside container.untracked, getById subscribes to nothing".
    - `test/types/list-get-by-id.ts`: `getById` of `List<Instance<Todo>>` is `Instance<Todo> | undefined`; its
      argument is a `string` (a number is an error); a map and a set have no such member.

    **Bench** (a case of the permanent bench; driver `bench/get-by-id.js`, public API only, one variant and one
    configuration per process, 5 passes, median and range, under the lock of the judge). A list of `N` todos, `N` =
    500 and 50 000; the element looked for sits in the middle. Variants: `find` (`list.toArray().find(t => idOf(t)
    === id)`), `loop` (a `for...of` that stops at the element), `getById`.
    - **Without readers**: ns per lookup outside any reader, for an id that is present and for one that is absent.
    - **With readers**: 1 000 autoruns that each show the title of one element, found by `find` and by `getById`;
      three steps are timed, and the readers woken are counted: a push of one todo, the removal of one todo that
      no reader shows, the write of one title. And the heap retained after `gc` by the 1 000 readers.

    Criteria: (1) counts: with `getById`, the push wakes 0 reader, the removal 0, the write of a title 1; with
    `find`, the push and the removal wake the 1 000, the write 1 or more; (2) without readers, `getById` at 50 000
    takes at most 1.5 times `getById` at 500, or their ranges overlap (a walk would give 100 times), and at 50 000
    it is at least 100 times faster than `find` for the present id; (3) with 1 000 `getById` readers, the push and
    the removal take at most 1.10 times the same step with no reader, or their ranges overlap; (4) the 1 000
    `getById` readers retain less than the 1 000 `find` readers; (5) H22: the judge on every set of the permanent
    bench. These thresholds are the arbiter's and have no measure behind them yet: the first measure confirms them
    or sends them back.

64. **Decided by Daniel (2026-12-20), contract by the design arbiter (Fable), 2026-12-20.** **`list.replaceAt(index,
    value)`, and no `replace(all)` alias.** Daniel's decisions: a list gets `replaceAt(index, value)`, more readable
    than `splice(index, 1, value)`, with the same effect (the old occupant is removed, then the new one is added:
    patches `remove` and `add` with `after`) and the same wake rules (decision B for the readers of the slot); there
    is no `replace(items)` as in MobX, because assigning an array already goes through the reconciliation (choice
    55), and the documentation says so for the users of MobX: `replaceAt` to replace one element, the assignment of
    an array to replace the whole content. The contract is section 5, "Replacing one element" and "Replacing the
    whole content of a list".

    **Choices of the arbiter.**
    - **It returns the old occupant**, detached and alive until the commit, as `pop`, `shift` and `splice` return
      what they remove: the caller can put it elsewhere in the same step (a move).
    - **The index is checked** (`INVALID_VALUE` out of `0 <= index < length`, as `set`), not clamped as `splice`
      clamps: a method that names one position must not write at another.
    - **An entry makes a new node** (as an item of `splice`), where `set(i, entry)` keeps the occupant and
      reconciles it. The two methods then say two things: `set` changes the content of the position, `replaceAt`
      changes its occupant. In a list of primitives `replaceAt` removes the cell and adds another (`remove` and
      `add`), where `set` rewrites the cell (`replace`).
    - **The same instance is not a change** (`replaceAt(i, list.at(i))`), as `set(i, at(i))`; an instance held at
      another position of the same list is `ALREADY_IN_LIST`, as for `splice` (`set` of it is the move).
    - **Lists only**: in a map, `set(key, value)` is already that operation and that name.
    - Set aside: an alias `replace(items)` (decision of Daniel); `replaceAt` emitting one `replace` patch (decision
      of Daniel on the patch of a list, choice 62); a negative index counted from the end (`at` does not take one
      either).

    **Tests to write** (test author, before the code; all red today: the member does not exist). `Board` as above,
    rigs with `inverse: true`.
    - `test/named/list-replace-at.test.ts`:
      1. "replaceAt(i, created instance): the instance is at position i, the same object, with the id of its
         creation; the length is unchanged; the old occupant is returned, alive inside the step, dead after the
         commit with its subtree".
      2. "the patches are remove then add with after (the left neighbour; null at position 0), the inverse undoes
         them; both replay on a JSON copy"; "never a replace".
      3. "an entry makes a new node: another id than the occupant's (where set(i, entry) keeps the occupant)".
      4. "a list of primitives: the cell is another one (remove and add), the value is at position i".
      5. "an index out of range is INVALID_VALUE and nothing changes: -1, length, 1.5, NaN, any index on an empty
         list"; the transaction is doomed as for any mutator error.
      6. "the same instance: replaceAt(i, list.at(i)) returns it, no batch, nobody wakes".
      7. "an instance of the same list at another position: ALREADY_IN_LIST".
      8. "a node that sits elsewhere is moved: from another list (which gets shorter), from a nullable field (which
         becomes null), from a required field (REQUIRED_SLOT_VACATED at the commit); the patches are remove then
         moves; its own readers stay with it".
      9. "the old occupant put elsewhere in the same step is alive: `archive.push(todos.replaceAt(0, x))` is a
         move, no remove".
      10. "CYCLE and CROSS_CONTAINER_MOVE as for splice".
      11. "decision B: the readers of at(i), of at(i).title and of the iteration wake, with equal content too; the
          readers of another position and of length do not".
      12. "the reader of getById(old id) wakes and gets undefined".
      13. "a reader that holds the old element: not woken when what it read is equal, and handed over to the new
          one (a later write wakes it); woken when a value differs".
      14. "inside a root transaction nothing wakes before the commit; two replaceAt of the same position: the old
          occupant against the last one, the first value is dead".
      15. "inside a nested transaction that is abandoned, and a refused root one: the old occupant is at its
          position, the same object, with its readers; a value created inside is dead; no patch; nobody wakes; the
          ids minted afterwards are those of the transaction without it".
      16. "replica: the batch of a replaceAt applies, the element has the id of the wire, the readers of the replica
          wake as those of the source".
      17. "an observable list: replaceAt with a plain object makes a new object; with an observable object, that
          object".
    - `test/types/list-replace-at.ts`: `replaceAt(index: number, item: T): T` on `List<T>`; the index is a
      `number`; a value of another type is an error; a map and a set have no such member.
    - `test/replay/tools/exec.ts`: the generator gains `replaceAt` (created instance, entry, moved instance) among
      the list operations; the postcondition is the one of `splice(i, 1, x)`.

    **Bench**: none of its own. `replaceAt` is `splice(i, 1, x)`; one case `list replaceAt` is added beside the
    `splice` case of `bench/bench.js`, and must take no more than it (overlapping ranges).

65. **Lot P0 of the incremental views plan (`IVM-2.0-PLAN.md`, section 4, point 2; question 26 of the plan: "these
    names" recommended). Contract by the test author, to confirm by the arbiter.** Two public additions, `pathOf(node)`
    and `sameContent(a, b)`; the contract is section 6, "Place of a node: `pathOf`, and the content equality
    `sameContent`". Tests: `test/named/path-of.test.ts`, `test/named/same-content.test.ts`, `test/types/path-of.ts`.
    **Choices of the test author where the plan is silent** (the plan names the two functions and says "the place of
    a node or of a collection" and "the content equality exported as one function"; it gives neither the name of the
    second, nor the answers below):
    - **The name `sameContent`** is the name the function already has inside (`observe.ts`); exporting it as it is
      keeps one name for one thing. The plan does not name it: the arbiter may rename it before the code.
    - **The form of the answer is the patch path** (JSON Pointer with ids, never positions), because the plan says the
      batch feed needs it "to know under which path the patches of a collection arrive": the same string, so that a
      prefix test (`patch.path.startsWith(pathOf(list) + '/')`) is the routing table. The root is `''`.
    - **A dead node throws `DEAD_INSTANCE`, a detached node answers `undefined`, anything else throws
      `INVALID_VALUE`**: the first as `idOf`; the second is the only state with no place and it is not an error (a
      caller in a transaction can meet it), hence typed in the result; the third as `idOf`.
    - **Not a tracked read**: a place is for routing and for messages. If a reader must wake when a node moves, it
      has `idOf` and the elements themselves.
    - **`sameContent` is the function `computed` calls**, so the two cannot drift: a test runs the same table of
      cases through both.

    **Tests** (the member does not exist yet: every test is red, on its assertion, by a namespace read; none stops
    the suite from compiling).
    - `test/named/path-of.test.ts`: 1. the root is `''`; a field model, a field list, a map, a set, a list of lists
      of a nested model; 2. an element of a list is `/<list>/<id>` and never a position, and the answer does not change
      when an element before it is removed (the id is the key), nor when the list is reordered; 3. a map value is
      `/<map>/<key>`, a number key is `String(key)`; 4. escaping: a map key `a/b` and `a~b` give `a~1b` and `a~0b`;
      5. `pathOf(x)` is the `path` of the `add` that created it, of the `remove` that removed it, and a prefix of the
      path of every `replace` of a leaf under it, checked on the batches of a container with a subscriber; 6. a
      dead node (removed, and a descendant of a removed node) throws `DEAD_INSTANCE`; 7. a detached node (created,
      not attached; removed in the same transaction) answers `undefined`, then after the commit throws or answers
      the path; 8. inside a transaction a moved node answers its new place at once, and an abandoned nested
      transaction gives the old place back; 9. a primitive, `null`, `undefined`, a plain object, a `Date` throw
      `INVALID_VALUE`; 10. not a tracked read: an autorun that calls it is not woken by a move; 11. a replica answers
      the paths of the source; 12. an `observable()` object: `/<id>` and `/<id>/<key>` for a nested one, equal to the
      `path` of the `add` it emitted; 13. no patch, no batch, no wake-up and no id minted by a call.
    - `test/named/same-content.test.ts`: 1. it is exported, a function of two arguments; 2. the rules of "Compared by
      content": the same reference with no walk (a getter that would throw is never read), arrays, plain objects and
      their key order, leaves by `Object.is`, `NaN`, `0` and `-0`; 3. instances by identity (a model node, a list, a
      `Date`, a class instance, a function), a dead node included and with no error; 4. an accessor makes a plain
      object a leaf, never called; 5. a cycle does not overflow, a revisit is different, a value equal to itself is equal;
      6. no user code runs; 7. symmetry and reflexivity on a table; 8. the table gives the same answer through
      `computed(fn)`: a computed that returns each `b` after each `a` wakes its reader exactly when
      `sameContent(a, b)` is `false`.
    - `test/types/path-of.ts`: `pathOf(node: unknown): string | undefined` (the result is not assignable to a
      `string` without narrowing), `sameContent(a: unknown, b: unknown): boolean`, two arguments, not a type guard,
      a third argument is an error.

### Added with the arbitration of the review of lot R2 of Ravioli 2.0, 2026-12-20: the net change read inside a transaction, and atoms (tests to write: `test/named/has-net-change.test.ts`, `test/named/atom.test.ts`, `test/types/has-net-change.ts`, `test/types/atom.ts`, `test/replay/tools/exec.ts`)

66. **Decided by the design arbiter (Fable), 2026-12-20, on the escalation of the Opus review of lot R2 (the SAM
    step of `packages/ravioli-next`).** Two public additions, `container.hasNetChange()` and
    `container.createAtom(name)`; the contract is section 3, "Net change of the open transaction, and atoms" (rules
    NC1 to NC6, AT1 to AT9). The arbitration, with what Ravioli does of them, is `R2-STEP-STATE-ARBITRATION.md`.
    **Names decided by Daniel, 2026-12-20**: an explicit API, even a longer one: `createAtom(name)`,
    `reportObserved()`, `reportChanged()`, MobX's names (proposed first: `atom()`, `observed()`, `changed()`); `name`
    required as in MobX (the session's call: one field per atom, no cost on any path). Still to confirm: the reading
    of D9 below. Lot C66, in two parts that
    are committed and measured apart: C66a (`hasNetChange`), C66b (`createAtom`).

    **Why.** The review found two defects that no public entry of Crafter lets Ravioli repair.
    1. Ravioli must know, inside the root transaction of a proposal, whether the model changed (control states are
       recomputed and exclusions checked for a net change only; the outcome says `stepped` or `unchanged`). It
       compared `getHydration()` before and after: wrong (the wire hides an `opaque` object, so a replaced one left
       the control states stale and an exclusion unchecked) and proportional to the size of the model at every
       proposal. `batchId`, `lastBatch` and `subscribe` answer at the commit only.
    2. The step number, the control states and the last outcome were kept in a second observable container,
       published after the commit of the model: an observer that reads the model and the control states was woken
       by the model with the control states of the step before (a pair that never existed), then woken again. Two
       containers are two wake phases, because an observer records its reads per container: no order of the two
       commits gives one run, and a computed of the model can never depend on the second container.

    **Choices of the arbiter.**
    - **`hasNetChange()` is the kernel's own answer, asked earlier.** The commit already computes "has this step a
      net change" from the notebook when nobody subscribes (`hasNet`, the count mode of the emission: "exactly when
      `emit` would return at least one patch"). The entry calls it between the state before the root transaction and
      the state at the call, **then discounts the one write the commit has still to make** (the amendment below:
      `hasNet` alone can disagree with the commit). Hence NC4 and the cost: nothing when it is not called, the slots
      the transaction touched when it is.
    - **`false` outside a transaction**, not an error: as lot E6 (the view of the fields written) shows nothing
      outside a step. A caller never needs a `try`.
    - **An atom, not a hook at the commit and not a second container.** A hook called by `seal` before the observers
      wake would let Ravioli publish its state in time, but the second container would still wake apart (two runs of
      an observer of both), and the hook is one more test on every root step, where `step without change` already
      drifted by 10 % (the profiler's design, Z3). A container that shares the wake phase of another needs observers
      that record across containers: a change of the wake loop. An atom is the smallest piece that gives the
      purpose of both: the state of the layer wakes its readers **in the wake phase of the model, once, and enters
      no batch**; the autoruns, the computeds and the trackers of the container need nothing new. It is the known
      primitive for this (MobX's `createAtom`), with nothing of SAM in it.
    - **The reading of D9** (Daniel, 2026-12-19: "no special box in Crafter; `stepId`, `controlStates`,
      `lastProposal` belong to SAM, kept in a Crafter observable separate from the model container"). Its purposes
      are kept: the values are Ravioli's, held outside the tree, the patches, the snapshot and the hydration, and
      Crafter learns nothing of SAM. Its letter is amended on one point: the values become observable through atoms
      **of the model container**, not through a second container, because the second container is what tears the
      read. To confirm by Daniel.
    - **`reportChanged()` follows the transaction** (AT5), the nested ones included: the oracle T10 holds for the wake-ups
      as for the state. A rule "at the root level only" would be simpler to code and would make an atom unusable
      from an `update` that may be nested.
    - **An atom carries no value.** The layer keeps the value where it likes and calls `reportObserved()` in its getter. A
      box with a value would bring the comparison of values, the snapshot question and a second way to hold state.
    - Set aside: reserved fields of the model for the step state (they would enter the patches, so a refused
      proposal would be a step: against D5 and D9); a tracked `batchId` (it serves the step number only);
      `hasNetChange` as the E6 view (E6 lists which fields were written, for the rules per field of lot F1: another
      need, still its own lot).

    **Amendment of 2026-12-20: `hasNetChange` answers what the commit will do** (design arbiter, Fable, on the
    escalation of the Opus review that blocked lot C66a; tests written at `e9063b0` on the first text, to complete:
    the list below). NC1, NC2, NC4 and NC5 are reworded in section 3. Read on the code, not run.

    - **The case.** `who: reference(Todo, { onDelete: 'nullify' })`, `null` before. One root transaction creates
      `t`, pushes it into a list, writes `who = t`, pops `t`, then calls `hasNetChange()`. `hasNet` at the call sees
      `who` go from `null` to a record of `t`: `true` (`emit.ts:171-185`). At the commit, `prepare` judges the
      references (`core.ts:1049`) before it asks `hasNet` (`core.ts:1068`): `t` is alive and out of the tree, so
      `scanDying` (`slots.ts:96-110`) writes `who = null`; the only difference is gone, there is no step and
      `batchId` stays. The first text of NC4 said that a `nullify` only follows the removal of a node, "a net change
      already": true for a target that was in the tree before the transaction, false for a target born in it
      (section 4, "Commit checks", says it: "removed, or never attached").
    - **Decision: NC4 holds, and NC1 is reworded to it.** A caller asks in order to know, before the commit, whether
      a step is coming (Ravioli: the outcome `stepped` and its number `batchId + 1`, the control states recomputed,
      the exclusions checked). The first NC1 read to the letter announces a step that never exists. The case is not
      left as a known divergence, because Ravioli reaches it with no `create`: one proposal whose mutations add an
      element (`todos.push({ ... })`), select it (`who = todos.at(-1)`) and remove it. The name says it too: what
      the commit will not publish is not a net change.
    - **Where the two answers differ, exactly.** `D` and `A` are the two views at the call.
      - `false` at the call is no step at the commit. A commit writes a `null` only in a `nullify` field of a node
        in the tree after, whose target `m` is alive and out of the tree. If `m` was in the tree before, `m` or a
        node above it is in `linkTouched`, in the tree in `D` and not in `A`: `hasNet` is `true`. If `m` was born
        in the transaction, the field was written in it: its holder is either in the tree before and after, with a
        field that differs from its value before (`true`), or born and attached (its `add`: `true`).
      - `true` at the call is no step at the commit exactly when every difference at the call is a **slot to
        discount**: a field (1) that is a `nullify` reference, (2) of a node in the tree in `D` and in `A`, (3)
        `null` in `D`, (4) whose record in `A` has a target that is not in the tree in `A`. The link pass and the
        collection pass of `hasNet` do not read the references, so a `null` written by the commit can only take a
        leaf difference away, and only where the value before was `null`.
    - **How the call answers** (normative: the answer, and rules R1 to R3; the path is the one read here, the core
      author may take another that meets them).
      - **R1. It writes nothing.** No `judgeRefs`, no `scanDying`, no `setRef`, no `$dstep` mark (a node marked at
        the call would be skipped by the judgement of the commit), no value put in a slot and put back.
      - **R2. The write path and the commit are untouched.** Guard G1 stands as written: every engine file is
        byte-identical; the member and what it needs are in `index.ts` (or in a file that no engine file imports).
      - **R3. `hasNet`, `pub` and `emit` receive the two views of the kernel only**, never a third view object that
        would wrap the after view: the views are one call target per process on purpose (`core.ts:67-70`), and a
        third one changes what the hot paths see for the rest of the process, which no guard measures.
      - The path: (1) depth 0: `false`. (2) `hasNet(D, A)` is `false`: `false`. (3) It is `true` and `linkTouched`
        is empty: `true` (no node is out of the tree). (4) Count the slots to discount among the touched slots of
        `modelsTouched` (a test of the value after first; `pub` is walked for a candidate only); none: `true`. (5)
        Else `emit(D, A).length > count`: each slot to discount is exactly one `replace` of `emit`
        (`emit.ts:445-458`), and the `null` of the commit takes no other patch away (it adds a `replace null` only
        beside the removal of a target, a patch already). `emit` was read for a declared model in the middle of a
        transaction: it writes in its locals only (`fieldOf` keeps a resolved type, a cache), and a required field
        still empty at the call is wired `null` without an error (`leaf.ts:171-180`). A cold copy of the passes of
        `hasNet` that skips the slots is the other path.
      - Cost: step 4 runs only after a `true` with a link touched, over the touched slots; step 5 only when a slot
        to discount exists, over what the transaction touched, never over the model. A transaction
        that touches no link stops at step 3 (`root field + hasNetChange` of G4).
      - Set aside: running the judgement of the commit early (it writes); a line in `hasNet` that reads such a
        reference as `null` (exact, but an engine file, on the commit of every step with no subscriber, for a
        condition that is never true at a commit); a view that wraps the after view (R3); the case documented as a
        divergence (reachable, above).
    - **The commit, act by act: can the answer at the call differ from the commit's?**
      - A returned refusal, a throw, a doomed transaction (`rootStep`): there is no commit. NC3.
      - A required field left empty, `REQUIRED_SLOT_VACATED` (`core.ts:1029-1038`): a check, it writes nothing.
        The answer at the call is `true` (the node that left the field moved or left the tree, or its holder is
        born and attached); the commit is refused, NC4 promises nothing, `false` after. **No.** Test 9.
      - A plain reference (no `nullify`; `nullable(reference(T))` too) whose target is out of the tree,
        `DANGLING_REFERENCE` (`slots.ts:106-108`): a check, it writes nothing. `true` at the call in every form
        (the target removed; a node born and out of the tree, which the field did not hold before). **No.** Tests
        9b, 9c.
      - A `nullify` reference whose target was in the tree before and leaves it (alone or with a node above it):
        `true` at the call and at the commit, the removal is a patch. **No.** Test 8.
      - A `nullify` reference whose target was born in the transaction and is out of the tree: the commit writes
        `null`. The field was `null` before and its holder is in the tree before and after: **yes, the case**; the
        call discounts it. Tests 8b, 8c, 8e, 8f, 8g. The field held another node before: `replace null`, a change
        at the call and at the commit (**no**; the patch differs, `null` for a `$ref`, not the answer; test 8d).
        The holder is born and attached: its `add` is the change (**no**; test 8h). The holder is out of the tree
        after: it is not judged (`slots.ts:105`), and if it was in the tree before, its removal is the change
        (**no**; test 8h).
      - There is no other `onDelete`: `'nullify'` is its one value (`dsl.ts:111-117`, `shape.ts:80`); no `cascade`,
        and "refuse" is the plain reference above. The order of the `nullify` writes (choice 61) shows in the
        patches only.
      - `computeChanged` and the stamps (`core.ts:1050-1058`): for the observers. One write: a date back to its
        time takes back the object it held (`changed.ts:21-24`), the same leaf for the emission. **No.**
      - `emit` with a subscriber or `alwaysEmit`, `hasNet` without (`core.ts:1060-1072`): the answer itself. That
        the two agree is the invariant of `hasNet` (`emit.ts:125-128`); test 7 holds it in the four variants.
      - `settleOpen` (`core.ts:1073`, `open.ts:846-863`): after the answer, and for open objects only, which only
        an `observable()` container holds (`infer.ts:85`, `open.ts:232`): not in this lot. To read again, with the
        `emit` that `hasNet` calls for them (`emit.ts:131`), before the member comes to `observable()`.
      - The deaths and `seal` (`core.ts:1074-1080`, `1170-1198`): after the answer. **No.**
      - A nested transaction still open at the call: kept at the commit, the same state. **No.**
      - `applyBatch` (`received`): no `nullify` (a dangling reference refuses the batch), and the number is the one
        of the batch received: not in this lot (section 3).

    **Tests to write** (test author, before the code; all red today: the members do not exist; none stops the
    suite from compiling, by a read through `any`). Rigs: the `Board` of the transaction tests, each case with no
    subscriber, with a subscriber, with `alwaysEmit`, and with `inverse: true` where a batch is read.
    - `test/named/has-net-change.test.ts`:
      1. "outside a transaction it is false; after a committed, a refused and a failed root transaction it is
         false" (NC3).
      2. "inside a root transaction: false before any write, true after a write that differs, false again when
         the field is written back" (NC1, NC2).
      3. "net, not written" (NC2), one row each, all `false`: a field rewritten with its value; push then pop;
         a move taken back; a map key set then deleted; a set member added then removed; a date set to an equal
         time; a reference set to the same target; a `frozen` field with `compare: 'content'` given an equal
         JSON; a `custom` object of the same state; an entry that reconciles to no difference; a node created and
         never attached; a node attached then removed.
      4. "what the wire hides is seen" (NC2), all `true`: an `opaque` field given another object (the hydration
         before and after is deeply equal), and `false` for the same object; a node replaced by an equal copy.
      5. "collections: a push, a removal, a reorder are true; a reverse done twice, a list of primitives set to
         the same sequence are false".
      6. "nested: inside a nested transaction it answers for the root transaction as it stands; after an abandoned
         one (refused, thrown, doomed, three levels deep) it is what it was at the savepoint; after a kept one it
         counts its writes" (NC1, T8, T11).
      7. "it agrees with the commit" (NC4): every row of 3, 4 and 5 read as the last act of the root function:
         `true` gives `batchId + 1` and one batch to the subscriber; `false` gives the same `batchId`, no batch,
         nobody woken.
      8. "a reference with nullify: the removal of its target is true before the commit writes the null" (NC4).
         The target was in the tree before the transaction.

         **Added by the amendment of 2026-12-20** (8b to 8h and 9c; red on the body `hasNet` alone, which answers
         `true` in 8b, 8e, 8f and 8g). Rig: the `Team` of test 8 (`lead` is `nullify`, `null` at the start), with a
         second `nullify` field and a model that holds a model for 8b (iv) and 8f. Each test in the four variants
         (no subscriber, a subscriber, `alwaysEmit`, `inverse: true`). The rows of 8b, 8c and 8d are rows of test 7
         too.
      - 8b. "a nullify reference, null before, given a node born in the transaction that is out of the tree at
        the call: false, and the commit is no step" (NC1, NC2, NC4). One row per way of being out of the tree:
        (i) created, pushed into a list, `lead = t`, popped (the case of the review); (ii) created, `lead = t`,
        never attached; (iii) no `create`: `people.push({ name })`, `lead = people.at(-1)`, `people.pop()`; (iv)
        `t` is under a node born in the transaction, which is attached then removed. For each: the call returns
        `false`; right after it `root.lead` is still the node and `isAlive` of the node is `true`; after the
        commit `root.lead` is `null`, `batchId` and `lastBatch` are those of before, no batch, and an autorun that
        reads `lead` and the list did not run again.
      - 8c. "the same with another change: true, and the batch carries the other change only". Each row of 8b
        with one field written besides: `true`; `batchId + 1`; where a batch is read, its patches (and its
        inverse) are those of the same transaction without the reference written, and `lead` is `null`.
      - 8d. "the field held another node before: true". `lead` is `bob` before; the transaction gives it a node
        born and out of the tree: `true`; `batchId + 1`; the batch is `replace /lead null` (inverse: the `$ref` of
        `bob`).
      - 8e. "the call judges nothing" (NC5). After the `false` of 8b (i) and (ii), the transaction goes on and
        attaches the node: the next call is `true`; after the commit `root.lead` is the node, alive, and the batch,
        the inverse and the ids are those of the same transaction without the calls. And the other way: after a
        `true` (the node attached, `lead` given), the node is removed: `false`, no step.
      - 8f. "several slots": two `nullify` fields of one node, and two holders, all `null` before and all given
        nodes born and out of the tree: `false`, no step; the same with one of them that held a node before:
        `true`, `batchId + 1`, one patch (the count of step 5 is exact, not "at least one").
      - 8g. "nested" (T8, T11), four rows, all `false` and no step: (a) the node created, the reference written
        and the node removed inside a nested transaction that is kept, read inside it after the removal and after
        it; (b) the same, read in a nested transaction still open; (c) the node created and the reference written
        in a nested transaction that is abandoned: `root.lead` reads `null` at once, nothing is left to discount;
        (d) the node created and `lead` given in the root transaction, the node attached in a nested transaction
        that is abandoned: the node is out of the tree again.
      - 8h. "the holder is born, or leaves: its own change answers". A holder created in the transaction with its
        `nullify` field on a node born and out of the tree, then pushed: `true`, `batchId + 1`, the wire of the
        `add` has the field `null`. A holder that was in the tree, given such a node, then removed: `true`,
        `batchId + 1`.
      9. "a transaction that then misses a commit check (`REQUIRED_SLOT_VACATED`, `DANGLING_REFERENCE`): true
         inside, false after" (NC3).
      - 9c. "a plain reference given a node born and out of the tree: true inside, DANGLING_REFERENCE, false
        after" (the discount of NC1 is for `nullify` only): `Mentor.who` of a mentor in the tree, and a field
        `nullable(reference(Person))` that was `null`.
      10. "no effect" (NC5): the batch, the inverse, the ids minted, `lastBatch` and the observers woken of a
          transaction that calls it after every write are those of the same transaction without the calls.
          (Amendment of 2026-12-20: the transaction of this test also gives a `nullify` reference a node born
          and out of the tree, calls, then attaches the node, so that the second pass of the call is run.)
      11. "not a tracked read" (NC5): an autorun created in the transaction and a computed read in it, whose
          functions call it, are not run again by a later write of what the transaction touched.
      12. "a transaction queued while observers wake: it answers for that transaction when it runs".
      13. "an atom changed is not a net change" (NC6).
    - `test/named/atom.test.ts`:
      0. "createAtom(name) keeps its name as atom.name; a name that is not a non-empty string (missing, '', a
         number) throws INVALID_VALUE; two atoms may share a name; the name appears in the message of
         WRITE_OUTSIDE_STEP thrown by reportChanged()".
      1. "createAtom() returns a new atom at each call; creating one writes nothing: outside a transaction, inside one,
         while observers wake, from a computed; no batch; the ids of a transaction that creates atoms between two
         `create` are those of the same transaction without them" (AT1).
      2. "an atom is not a node: idOf and pathOf throw INVALID_VALUE, isAlive is false" (AT1).
      3. "reportObserved() outside an observer and inside untracked does nothing; reportChanged() outside a transaction, and
         inside a transaction of another container only, throws WRITE_OUTSIDE_STEP and wakes nobody" (AT2, AT3,
         AT8).
      4. "an autorun that called reportObserved() runs once after the commit of a transaction that called reportChanged():
         not before the commit, not for another atom, once for several reportChanged() in the transaction" (AT3, AT4).
      5. "one wake phase" (AT4): an autorun that reads a field and observes an atom runs once when both change in
         one transaction; readers of fields and of atoms run in the order of their creation; a variable set in
         the transaction beside `reportChanged()` is read with its new value by the batch subscriber and by every
         observer of the phase, and with the new value of the field (never one without the other).
      6. "an atom is not the model" (AT6): a transaction that only changes atoms has no batch, the same `batchId`
         and `lastBatch`, calls no subscriber, leaves `getSnapshot()` and `getHydration()` deeply equal, and wakes
         the observers of the atoms; with a write of a field too, the batch and its inverse are those of the same
         transaction without the atoms.
      7. "undone with the root transaction" (AT5): refused, thrown, doomed, a missed commit check: nobody wakes;
         the next committed change wakes (nothing is left pending, and nothing is lost).
      8. "nested" (AT5): `reportChanged()` in an abandoned nested transaction (refused, thrown, doomed; three levels
         deep; a kept one inside an abandoned one) wakes nobody at the root commit; in a kept one it wakes at the
         root commit and never at the close of the nested transaction.
      9. "a computed that called reportObserved()" (AT7): recomputed at its next read after a committed change, and
         inside the transaction after `reportChanged()`; not recomputed after an undone transaction (runs counted); its
         reader wakes only when its value differs.
      10. "a tracker whose tracked function called reportObserved() is invalidated once by a committed change" (AT2).
      11. "an observer that stopped calling reportObserved(), and a disposed one, are not woken".
      12. "two containers: an observer of one never depends on an atom of the other; applyBatch on a replica
          changes no atom and wakes no observer of one" (AT8).
      13. "an observer woken by an atom that throws follows the rule of the autorun errors: rethrown to the
          caller of the transaction after the phase, or given to onError".
      14. "a transaction queued while observers wake: its reportChanged() wakes in its own phase".
    - `test/types/has-net-change.ts`, `test/types/atom.ts`: `hasNetChange(): boolean` on `Container<M>`, without
      argument (an argument is an error), and `createAtom(name: string): Atom` (a call without a name, or with a
      non-string, is a type error); `Atom` is exported and has exactly `readonly name: string`,
      `reportObserved(): void` and `reportChanged(): void`; neither member exists on `ObservableContainer` in this lot;
      `atom` (the name first proposed) does not exist on `Container<M>`.
    - `test/replay/tools/exec.ts`: (C66a) every generated root transaction reads `hasNetChange()` at a random
      point and as its last act; postcondition: when the commit succeeds, the last read is `true` exactly when
      `batchId` moved; every existing oracle is unchanged by the reads. **Not written at `e9063b0`; with the
      amendment of 2026-12-20 it is the proof of NC4 and must be able to fail on the case**: (1) the postcondition
      is checked both ways (`true` and `batchId` unmoved is a failure, as `false` and `batchId` moved), and with a
      subscriber the batch received says the same; a read made in a nested transaction, kept or abandoned, is a
      random point like another. (2) The generator reaches the family: `refSet` also takes as target a node
      created in the same root transaction, attached or not, on a `nullify` field that is `null` as on one that
      holds a node, and such a target is removed later in the transaction (`deleteTarget`) or never attached. (3)
      The run counts the root transactions that commit with a last read `false` while a `nullify` reference of a
      node in the tree pointed, at that read, at a node out of the tree; the replay test fails when the count is
      0 over its seeds (the postcondition is not vacuous). (4) The reads change nothing: the same seeds with and
      without the reads give the same batches, ids, states and wake-ups (the read at a random point is followed
      by the rest of the transaction, which is where a judgement run early would show). (C66b) the generator gains
      "change atom k" (three atoms) at any level, one autorun per atom and one that reads an atom and a field;
      oracle T10: the observers woken are those of the same root transaction without its abandoned levels, nobody
      for a refused root transaction.

    **Cost and bench** (acceptance of the core lot; the rule of Daniel on declared models, 2026-12-20: an addition
    costs declared models no more than one more declared model does, and nothing on the write path).
    - **G1. The same code where it is hot** (the form of the profiler's Z1). C66a: every engine file is
      byte-identical to the parent's when compiled (the member is in `index.ts` and calls the existing `hasNet`
      and, for the slots to discount of the amendment of 2026-12-20, the existing `pub` and `emit`, with the two
      views of the kernel: rules R2 and R3).
      C66b: `slots.js`, `colls.js`, `nodes.js`, `leaf.js`,
      `reconcile.js`, `build.js`, `open.js`, `descent.js`, `apply.js`, `snapshot.js`, `observe.js` and
      `changed.js` byte-identical; in `core.js`, `rootStep`, `wake`, `transaction`, `nested`, `track` and `seal`
      unchanged; `emit.js` may differ in `hasNet` only (NC6). No field is added to a node, a cell, a collection or
      a channel. Checked by the reviewer on the diff, and by comparing the two build folders the judge makes.
    - **G2. Not used, not paid.** Judge of the lot against its parent, the protocol of the plan (alternated
      passes, one variant per process), every case at 2 000 and 50 000 nodes: no ratio above 1.05 with disjoint
      ranges; and on the six cases where a fixed cost per root step weighs most (`step without change`,
      `root field`, `applyBatch root field`; `empty`, `flat10`, `action5` of `nested.js`): the ranges overlap and
      the ratio of the medians lies inside the spread of an A/A run of the parent in the same session. Bytes
      (`bench.js --bytes`): no byte more per step.
    - **G3. Used, no more than one more declared model.** New cases, `types xK` with K = 1, 4 and 8: each step
      writes one field and changes one atom, against the control "each step writes one field of the K types and
      one field of one more declared type": the atom variant takes no more than the control (overlapping ranges
      count as equal). With atoms created and never changed: the figure of `types xK` itself.
    - **G4. The cases of the entries**, added to the permanent bench: `atom changed` (a root transaction that
      changes one atom, one autorun observing it) takes no more than `root field` with one reader;
      `root field + atom, one reader of both` takes no more than a step that writes two root fields read by one
      autorun; `root field + hasNetChange` and `writes x200 + hasNetChange`: the same ratio to their case
      without the call at 2 000 and at 50 000 nodes (the read does not depend on the size of the model), and no
      more than twice that case (the commit of a step with no subscriber makes the same pass once). The figures of
      the first measure become the anchors of these cases.
    - **Order with the other lots that touch the commit.** C66a touches no engine file and runs beside whatever
      holds the engine lane. C66b takes its turn in the lane, before the profiler's lot C0, which is the only lot
      that adds a test to `rootStep` and to `wake`: C66 adds none, so C0 is judged against a core whose fixed
      cost per step this lot did not move. A root transaction that only changes atoms is, for the profiler, a step
      kept with no net change that wakes observers.

### Added with the arbitration of lot R4 of Ravioli 2.0, 2026-12-21: a held step, released or undone (tests to write: `test/named/hold.test.ts`, `test/named/hold-undo.test.ts`, `test/named/hold-undo-readers.test.ts`, `test/types/hold.ts`, `test/replay/hold-replay.test.ts`)

67. **Decided by the design arbiter (Fable), 2026-12-21, on decision D1 of Daniel (2026-12-19, validated
    2026-12-20, functional question 10) and on the R4 tests of Ravioli 2.0 (`cfb309f`).** Three public additions,
    `container.hold(fn, options?)`, `container.held` and the handle `HeldStep` (`id`, `undoable`, `release()`,
    `undo()`), and two error codes, `STEP_HELD` and `HOLD_NOT_AT_REST`; the contract is section 3, "A held step"
    (rules HS1 to HS17). The arbitration, with what Ravioli does of them, is `R4-ARBITRATION.md`. It is the engine
    lot "journal kept on demand, undo of a kept step" that `SPLIT-LOTS.md` asks of lane E for R4, and point 2 of
    the plan ("Ce que le coeur prevoit pour la couche optimiste"). Lot C67, in two parts committed and measured
    apart: **C67a** (`hold`, `held`, `release`: HS1 to HS11, HS15 for `release`, `undoable` always `false`, `undo()`
    returns `false`), **C67b** (`undo`: HS12 to HS17).

    **Why.** D1: the batch of a step is held until its awaited reactions end; if one fails the step is undone and
    its number is given back. No public entry of Crafter lets Ravioli do it.
    1. A committed step is published at once: `seal` calls the listeners of `subscribe` before the observers wake.
       Ravioli cannot stand between a listener and the container (the listeners subscribe on
       `instance.container`), and a batch that left cannot be taken back: a replica that applied batch 91 refuses
       the next 91 and every later number.
    2. A committed step cannot be undone: the notebook is emptied at the commit, the removed instances are dead,
       and `batchId` only moves forward. A compensating step (the inverse written back) would be step 92 for a
       replica that never saw 91 (`BATCH_GAP`), and builds new instances where the step removed some.

    **Choices of the arbiter.**
    - **A call, `hold(fn)`, not an option of the container and not an option of `transaction`.** An option of the
      container would hold every step of a container that needs it for some (Ravioli holds a step only when an
      awaited reaction can run); an option read by `transaction` is one more test on every root transaction, where
      `step without change` already drifted (choice 66, the hook set aside). A separate entry leaves `transaction`,
      `rootStep`, `seal` and `wake` as they are: guard G1.
    - **The names.** `hold`, `held`, `release`, `undo`: one verb for the act, its participle for the state, and
      the two ways out. `undo` and not `rollback`: `rollback` is what a refused transaction does, before any commit.
      A handle and not two members of the container, so that several held steps (the optimistic layer) come later
      without a change of form. For Daniel to confirm (question 1 below).
    - **One held step at a time** (HS3). It is what D1 needs (Ravioli presents one proposal at a time: D2), and it
      is what the notebook gives for nothing: see "How it is built". Several at once need the notebook copied out
      of the nodes at each hold, and an order of undo; reserved (section 9).
    - **The held step is a step for the local readers, deaths included** (HS5). D1, option (b) of the parity
      inventory, says it: "observers having already seen the step". The plan of 2026-12-16 kept the removed
      instances alive until the journal was dropped; it predates the hand-over of choice 62, which settles a place
      that changed occupant at the commit, on a node that dies there. A held step that would differ from a step
      for its readers would also break the oracle of a release (HS10). So the death is a death, and the undo
      takes it back. For Daniel to confirm (question 3 below).
    - **Any root transaction since closes the undo** (HS8, HS12), not "a transaction that wrote what the step
      wrote". The notebook keeps the state before on the slots themselves, for the last transaction that wrote
      them: a later root transaction, even refused, even on other slots of the same node, overwrites it. Knowing
      that nothing was overwritten needs a mark per slot, on the write path. "No root transaction ran" is read on
      a counter the kernel already moves (`stepNo`), and is the only state from which an undo is the exact inverse
      of the step. All or nothing follows: an undo never gives a state that did not exist.
    - **The batches of the other transactions wait** (HS8) instead of an error. Refusing `transaction` while a step
      is held is a test in `transaction`; and a write made beside a held step (a `custom` signal, a batch received)
      is not a fault of its author. A listener still receives consecutive numbers in order.
    - **`getHydration()` throws while a step is held** (HS6). A hydration is what a replica starts from: it would
      carry a step that may be undone, under a number that may be given back. The state of before the step could
      be answered instead while the step is undoable, and not after another transaction ran: a later lot if a
      need comes. For Daniel to confirm (question 2 below).
    - **The number is given back** (HS13 e, HS16), as Daniel validated (functional question 10: "no number is
      skipped nor published for the undone step"). D5 (one clock that never goes back) holds for whoever is
      outside the container: the number that comes back never left. The ids follow: the instances of the next
      step are minted under the same step key, and those the undone step minted are dead (T20).
    - **The readers of what comes back are woken** (HS13 g) rather than subscribed again in silence. The exact
      rule (a reader that has not run is subscribed as it was and is not woken) needs the sources of each such
      reader kept and the hand-overs of the commit walked back; the walker is the most delicate part of the core
      and lot P is changing it. One run of a reader whose values did not change, on the path of a failure, is the
      price; no wake-up is lost, and nothing changes for a step that is released.
    - **`undo()` answers `false`, it does not throw**, when the step cannot be undone: it is an expected answer of
      a layer that then lets the step stand (Ravioli: `STEP_NOT_UNDONE`), not a fault of the call.
    - Set aside: the inverse batch applied as a step that takes no number (an `opaque` object and a removed
      instance do not come back through the wire, and it costs the inverse emission at every held step); a
      compensating step (the gap above); `alwaysEmit` with the forwarding left to Ravioli (the listeners are on the
      container; the number cannot be given back); deaths postponed to the release (above); an `onCommit` hook in
      `seal` (a test on every step).

    **How it is built** (read on the code at `075342a`, not run; the path is the one read here, the core author
    may take another that meets the rules and the guards).
    - **The journal is the root notebook, not emptied.** The state before a step is kept on the slots it wrote:
      `$touched` of a node (`slots.ts`, `putSlot`), the `o*` fields of a cell and of a header (`colls.ts`),
      `$oldParent` and `$oldPkey` (`core.ts`, `setLink`). A commit does not erase them: `clearTouched` only
      truncates the lists that name them (`modelsTouched`, `linkTouched`, `collsTouched` and their `$cells`,
      `born`, `refLog`), and they stay true until the next root transaction writes the same node or cell. `hold`
      copies those lists, the nodes the commit kills (`killed`) and the observers of the channels it releases
      (`toRelease`), between `prepare` and `seal`: O(what the step touched), on the path of `hold` only. Nothing is
      copied from the level logs (`fLog`...): they serve the abandons inside the transaction and are emptied at
      its end as today; a nested transaction, kept or abandoned, leaves the root notebook as T10 says.
    - **The batch is withheld without a line in `seal` or `wake`.** `prepare` builds the batch by its rule; `hold`
      keeps it and calls `seal(null)` with `net` set: the number advances, the observers wake, no listener is
      called. While the step is held the array `subscribers` of the kernel holds one function that queues what it
      receives, when there is a listener; `subscribe` (in `index.ts`) adds to the real list.
    - **`undoable` is `stepNo` unchanged**: `begin` moves it for every root transaction, refused ones included, and
      for nothing else.
    - **`undo` is cold code of its own** (a file that no engine file imports): the loops of `rollback` over the
      copied lists, the killed nodes alive again in the index and in the inverse index of the references (the
      entries of `refLog`, backwards), the nodes born dead; then the channels in the `changed` set of the commit
      stamped again, the readers copied at the hold added to them, and one `wake(null, [], changed)`; then
      `hydrate` of the `custom` objects. `batchId` and `lastBatch` are set back.
    - **What was not followed to the end**: the open-shape lists (`droppedColls`, `ownLog`: not in this lot, a
      declared container was read as never filling them, to check); the synthetic channel of the walker
      (`descent.ts`, `endWalk`) and the hand-over stores, which lot P is rewriting: C67b is coded after lot P
      lands, on its code.

    **Interactions.**
    - **Nested transactions**: inside `hold` as inside `transaction` (HS1); `hold` itself is never nested (HS2).
    - **The walker** (choice 62): unchanged at the commit of a held step (HS5); at an undo, HS13 f and g: no walk,
      the readers concerned are woken.
    - **References**: the inverse index follows the tree (HS13 a, b); a `nullify` written by the commit of the
      held step is a write of that step and is undone with it; no commit check runs at an undo (the state given
      back was a committed state).
    - **Atoms** (choice 66): a slot of the notebook, undone and woken as a field (HS13 f). A root transaction that
      only changes atoms is no step and holds nothing (HS4, AT6).
    - **`hasNetChange()`**: inside `hold`, the answer of NC1 to NC6; `true` as the last act means that the commit,
      if it succeeds, holds a step.
    - **Replicas**: a container that holds is the producer, and its replicas see nothing of a hold (HS10, HS16).
      On a container that applies batches while it holds a local step, HS8 applies: the batch received is applied,
      waits behind the held one for the listeners, and closes the undo.
    - **`custom`**: T21 at an undo (HS13 d); a signal emitted while a step is held is a root transaction (HS8).
    - **Computed values**: HS13 h; the caches of the commit are not given back, since observers read them.

    **Tests to write** (test author, before the code; all red today: the members do not exist; none stops the
    suite from compiling, by a read through `any`). Rig: the `Board` of the transaction tests; each case with no
    listener, with one, with `alwaysEmit`, and with `inverse: true` where a batch is read.
    - `test/named/hold.test.ts` (C67a): 1. `hold` returns what the function returns, a refusal included; a refused,
      a failed, a doomed and an unchanged one hold nothing and are `transaction` (HS1, HS4). 2. a net change is
      held: `held.id === batchId`, state, snapshot, `lastBatch`, observers woken once, deaths, as the twin that
      used `transaction` (HS5). 3. no listener is called before `release()`; at the release each receives the
      batch once, the object `lastBatch` holds; a listener added while held receives it, a removed one does not
      (HS6, HS7, HS9). 4. the oracle of a release on a sequence of held and plain steps, against the twin (HS10).
      5. `getHydration()` throws `STEP_HELD` while held, answers after (HS6). 6. a second `hold` throws `STEP_HELD`
      and changes nothing; a queued one goes to `onError` (HS3). 7. `hold` inside a transaction throws
      `HOLD_NOT_AT_REST`, the transaction goes on and commits (HS2); from a computed, `TRANSACTION_IN_COMPUTED`;
      while observers wake it is queued and holds when it runs (HS1). 8. a `transaction`, an `applyBatch` and a
      `custom` signal while held: applied, observers woken, numbers consecutive, their batches given after the
      held one at the release, in order; `undoable` is `false` after each, a refused one included; a `BATCH_GAP`
      leaves it `true` (HS8). 9. `release()` twice, and on a spent handle: nothing (HS11); inside a transaction,
      in a wake phase, from a computed: `HOLD_NOT_AT_REST` (HS15). 10. a listener that throws at the release:
      `onError`, or rethrown after every listener ran; a `transaction` called by a listener runs after (HS9).
      11. nothing is built when nobody listens and `alwaysEmit` is off: the release calls nobody, a listener added
      while held receives nothing for that step (HS6). 12. memory: after the release an instance the step removed
      is collectable (HS9, HS17; the technique of the retention tests of the walker lot).
    - `test/named/hold-undo.test.ts` (C67b): 13. one row per kind of write (a field; a list push, removal, move,
      reorder, `replaceAt`; a map and a set; a reference and its retarget; a `nullify` written by the commit; a
      node moved between two places; an entry that reconciles; an instance assigned; `frozen`, `opaque`, a date;
      a `custom` signal and a `custom` object replaced): after `undo()` the snapshot and the hydration are those
      of before, the instances the same objects with the same ids, `opaque` and `frozen` the same references
      (HS13 a, d). 14. an instance removed is alive again with its subtree, readable, its `custom` object
      subscribed, a reference to it valid and its referrers counted (a later removal of it nullifies them)
      (HS13 b). 15. an instance created is dead and its id is taken by the next step with no `DUPLICATE_ID`
      (HS13 c). 16. `batchId` and `lastBatch` are those of before; no listener received the batch; the next step
      has the number and the ids of the undone one's place, equal to the twin that never ran it; a replica fed by
      the listener applies it with no `BATCH_GAP` (HS13 e, HS14, HS16). 17. nested: a held transaction with kept
      and abandoned nested ones is undone whole (HS1, HS13). 18. all or nothing: after a root transaction
      (committed, refused, unchanged, an `applyBatch`, a `custom` signal) `undo()` returns `false` and nothing
      moves; the step is still held and is released (HS12). 19. a spent handle; `undo` inside a transaction, a
      wake phase, a computed (HS11, HS15). 20. a `hydrate` that throws at an undo goes to `onError`, the undo
      stands (HS13 d). 21. memory after an undo (HS17). 22. `hold` again right after an undo and after a release.
    - `test/named/hold-undo-readers.test.ts` (C67b): 23. the readers of what differs wake once, in one phase, in
      the order of creation, with the state of before and `held === undefined`; a reader of a slot written and
      written back in the step, and a reader of something else, do not (HS13 f, i). 24. an atom changed in the
      held step wakes its observers at the undo, in that phase, with the readers of the model: one run for a
      reader of both (HS13 f). 25. a reader that held a removed instance and has not run since is woken once and
      then follows the instance: a later write wakes it (HS13 g). 26. a reader handed over to a replacing
      instance at the commit is woken at the undo and follows the former occupant again (HS13 g). 27. a reader
      that ran since on an instance born in the step is released; a reader of the place wakes (HS13 f). 28.
      computed: one that read a changed field, and one that read an instance that comes back, are recomputed at
      their next read; their reader wakes only when the value differs; a later write of the instance wakes it
      (HS13 h). 29. an observer that throws at the undo: `onError`, or rethrown to the caller of `undo` (HS15).
      30. an observer woken by the undo that calls `transaction`: queued, run after the phase, as a step with the
      number given back.
    - `test/types/hold.ts`: `hold<R>(fn, options?): R` with the options of `transaction`; `held: HeldStep |
      undefined`, read-only; `HeldStep` exported with exactly `readonly id: number`, `readonly undoable: boolean`,
      `release(): void`, `undo(): boolean`; none of them on `ObservableContainer`.
    - `test/replay/hold-replay.test.ts`: the generator of the replay wraps a random part of its root transactions
      in `hold`, then releases or undoes them. Oracles: HS10 against the run without `hold`; HS14 against the run
      without the undone transactions (states, batches, ids, and the wake-ups of the later steps); every
      existing oracle unchanged. The run fails when no undo met a removed instance, a replaced one and a
      reference (the oracle is not vacuous).

    **Cost and bench** (acceptance of the core lots; the rule of Daniel on declared models: an addition costs
    nothing to whoever does not use it, and nothing on the write path).
    - **G1. The same code where it is hot.** C67a and C67b: every engine file compiled is byte-identical to the
      parent's (`core.js`, `slots.js`, `colls.js`, `nodes.js`, `leaf.js`, `emit.js`, `changed.js`, `reconcile.js`,
      `build.js`, `open.js`, `descent.js`, `apply.js`, `snapshot.js`, `observe.js`, `atom.js`). The lot adds one
      file that no engine file imports and changes `index.ts` (`hold`, `held`, `subscribe`, `getHydration`). No
      field is added to a node, a cell, a collection, a channel, an observer or the kernel: the held state is on
      the container object. If the core author finds that a line of an engine file is needed, it is outside
      `transaction`, `rootStep`, `begin`, `prepare`, `seal`, `wake`, `nested`, `putSlot`, `writeSlot`, `setLink`,
      the collection writers, `track` and `record`, and it comes back to the arbiter before the code. Checked by
      the reviewer on the diff, and by comparing the two build folders the judge makes.
      - **One exception, ruled by the arbiter (Fable), 2026-12-21**, on the diagnosis of the undo cost
        (`UNDO-COST.md`: the undo of a held step that removes an item took 27 us at 2 000 nodes and 103 us at
        50 000, against G3) and on the blocking review of its fix. The fix came back as an uncommitted diff and
        not before the code; it is ruled before any commit of it. `core.js` may differ from its parent's by two
        things and by nothing else, and every other engine file stays byte-identical:
        (1) one field of the kernel, the boolean `Core.markIds`, `false` except while `Hold.step` runs `prepare`
        (set before the call, cleared after it and when it throws);
        (2) in `Core.kill`, inside the branch that takes the id of the dying node out of the index, one test of
        that field: `ids.delete` (the key stays in the Map under the marker of `SlotIdx`) when it is set,
        `ids.drop` as before when it is not.
        `kill` is none of the functions named above, but `prepare` calls it: the exception is to that sentence
        too, for that line only. No engine file reads or writes the field anywhere else. `hold.ts` takes the
        markers out (`ids.drop`, for a key that is not live) at the release and when the commit holds nothing; an
        undo and a commit that throws give the keys back through `rollback`, as they did.
      - **Why, whatever the judge says.** G1 is a means: it leaves G2 nothing to find. G3 is the rule Daniel
        gave, and the defect breaks it. The cause is one act of the kernel: `kill` removes the key for good (a
        `Map.delete`), the undo sets the same key again, and V8's Map pays that pair, repeated step after step,
        by the size of the table. The removal is made in `kill`, inside `prepare`: no file outside the kernel
        stands between `kill` and the index. Set aside: the marker put back by `hold.ts` after `prepare` (the
        removal is made: the same pair at each step, nothing gained); the keys marked by `hold.ts` before
        `prepare` (it would judge who dies before the commit does: the rule of `prepare` and the walk of `kill`
        written twice, a second walk of what is removed, and nodes still alive absent from the index while the
        commit checks run); `drop` replaced on the index object for the time of `prepare` (byte-identical files
        and a changed object in the hot code, where no diff shows it: what G1 exists to forbid); `ids.delete`
        for every node killed (a node killed by a plain step does not come back: `drop` stands there). And the
        exception stays inside what G1 protects: the test is read once per node that dies at a commit, beside a
        look-up and a removal in the Map, and by nothing else (no write, no read, no step that kills nothing,
        not `begin`, `seal` nor `wake`); the field is one per container, on no node, cell, collection, channel
        or observer, and holds no state of a held step (it is `false` whenever `prepare` is not running under
        `hold`). The rebuild that `SlotIdx.delete` makes when the markers outnumber the live keys by 16 is paid
        by the markers themselves (the Map then holds fewer than twice as many keys as markers): proportional to
        what the steps killed, never to the model.
      - **Its condition.** The fix is committed only once G2 is clean on it, judged against its parent at 2 000
        and 50 000 nodes on the cases whose step kills a node (`push / pop`, `insert at head`, `list splice`,
        `list replaceAt`, `reference nullify (add target / delete target)`, `person add / delete (no
        reference)`, the `branch replace` cases, their `applyBatch` forms, and the transaction twin of `list
        item removed`): no ratio above 1.05 with disjoint ranges, no byte more per step. The reviewer checks on
        the two build folders that `core.js` differs by the field and the line alone, and that no other engine
        file differs. If the judge is not clean the exception falls: the fix is not committed, the defect stays
        open against G3, and the question comes back to the arbiter with the figures.
      - **Nothing of it is seen by a developer**: no member, no error, no id, no batch and no wake-up differs;
        a marker answers as an absent key to every reader of the index (`get`, `has`, `add`), and none outlives
        the release or the undo (HS17). No question for Daniel.
    - **G2. Not used, not paid.** Judge of each part against its parent, the protocol of the plan (alternated
      passes, one variant per process), every case at 2 000 and 50 000 nodes: no ratio above 1.05 with disjoint
      ranges; on the six cases where a fixed cost per root step weighs most (`step without change`, `root field`,
      `applyBatch root field`; `empty`, `flat10`, `action5` of `nested.js`) the ranges overlap and the ratio of
      the medians lies inside the spread of an A/A run of the parent in the same session; `subscribe` and
      `getHydration` cases the same. Bytes (`bench.js --bytes`): no byte more per step.
    - **G3. Used: proportional to the step, never to the model.** New cases in the permanent bench, each against
      the same transaction by `transaction` with one listener: `root field, held and released`; `writes x200, held
      and released`; `list reverse, held and released`; `root field, held and undone`; `writes x200, held and
      undone`; `list item removed, held and undone` (one reader of the item). Criteria: the same ratio at 2 000
      and at 50 000 nodes (overlapping ranges); held and released at most 1.5 times its transaction on `root
      field` and 1.15 times on the two others; held and undone at most 2.5 times its transaction. **These
      thresholds are the arbiter's and have no measure behind them**: the first measure is brought back before
      the lot is judged, and its figures become the anchors.
    - **G4. Memory.** Tests 12 and 21; and `bench.js --bytes` on `root field, held and released`: the bytes of the
      step plus those of the journal, which are garbage after the release (no growth over 100 000 steps).
    - **Order in lane E.** C67a touches no engine file and runs beside whatever holds the lane. C67b reads the
      walker and waits for lot P to land; it touches no engine file either (but for the exception of G1: one
      field and one line of `core.ts`), but it is reviewed against the `descent.ts` and `nodes.ts` of that lot.

    **Ruled after the review of lot C67a** (Opus review of the uncommitted `hold.ts`, `index.ts`, `schema.ts`; the
    arbiter, 2026-12-21; the code was read, nothing was run). The rules of section 3 carry the text; here, what
    was asked and why.
    - **`alwaysEmit` (finding 1 of the review, decided before these rulings).** The batches wait whenever
      `alwaysEmit` is set, a listener subscribed or not (HS6): what queues them stays in the place of the
      listeners at the hold and when the last listener leaves.
    - **A gap at the release (HS6, HS9 b, HS16).** Without `alwaysEmit`: a listener at the hold, it leaves, a step
      commits (no batch), another listener subscribes, a step commits, release. HS9 gave that listener batches 1
      and 3. HS16 wins: the batches that waited before a number with no batch are dropped, and it receives 3, as
      on the twin. HS7 is kept (who subscribes while a step is held receives what waits): a newcomer cannot take
      a hydration then (HS6), so what it holds is at the number of before the held step, and the held batch is
      its next one. Set aside: every batch built while a step is held (the cost named in HS9 b); each listener
      given only what was committed since it subscribed (the rule of the twin: a mark per listener, and a replica
      that holds the hydration of before the hold would miss the held batch). In `hold.ts` it is one test where
      a listener subscribes while nothing queues the batches: what waits is dropped when its last number is not
      `batchId`.
    - **What a listener reads at the release (HS9 a, d; HS10).** The step stops being held before the first
      listener is called, as HS13 i says for the undo, and a listener reads the container as it is. "Only the
      moment differs" already meant it for the state: when another transaction ran while the step was held,
      nothing can show a listener the state of the batch it is given. `getHydration()` follows the same rule.
    - **An `onError` that throws at the release (HS9 e).** The release goes to its end and rethrows after. In
      `hold.ts` each call of a listener is caught on its own, around the kernel's `guard`: no engine file changes.
    - **The link before of a moved node that is alive (HS17).** C67a does not let it go: accepted, closed by C67b.
      Read on `setLink` and `clearTouched`: a commit by `transaction` leaves the same link on the node, so a
      released container retains what its twin retains (HS10 holds) and `hold` adds nothing. C67b copies the
      list of the moved nodes for the undo and lets the links go then, **those of nodes that are alive only**:
      `whyOf` (`descent.ts`) reads `$oldParent` and `$oldPkey` of a dead node when its message is built. For the
      lane of the walker, outside this choice: on a plain container too, a parent removed by the step that moved
      one of its children out stays reachable from that child until the child is linked again.
    - **The order of the errors (HS3, HS11).** Confirmed as coded: `TRANSACTION_IN_COMPUTED` before
      `HOLD_NOT_AT_REST` (`hold` is `transaction` there: T27, HS1); `HOLD_NOT_AT_REST` before `STEP_HELD` (where
      the call is made is judged before what the container holds); a key that is not one gives `INVALID_VALUE`
      while a step is held (the check of `transaction`, made first when no transaction is open). A spent handle
      answers before `HOLD_NOT_AT_REST`.
    - **"Not coded yet"** (section 3: the two members of `Container` and the head of "A held step"): true until
      the code of C67a is committed, so the words go with that commit and not before. The two members lose "not
      coded yet"; the head says that `hold`, `held` and `release` are coded (C67a) and that `undo` is not (C67b:
      `undoable` is `false`, `undo()` returns `false`).
    - **Tests to add** (the test author; `test/named/hold.test.ts`, lot C67a). **11c.** `alwaysEmit`, no listener
      at the hold: a `transaction` while held is built (`lastBatch` is it); a listener added then receives, at the
      release, every batch from the held one, the objects that were built, the last being `lastBatch`; the same
      when a listener of the hold leaves and another comes after a step: nothing is dropped (finding 1; HS6).
      **3b.** no `alwaysEmit`: a listener at the hold leaves, a step commits, another subscribes, a step commits,
      release: it receives batch 3 alone and the first nothing; the next plain step gives it 4; the late listener
      of the twin has the same. Two more rows: it subscribes right after the first left, no step between: it
      receives batch 1; a step commits with nobody listening and none after: it receives nothing at the release,
      then 3 at the next step (HS9 b, HS16). **3c.** a listener added by a listener while batch 1 is given
      receives from batch 2; one removed then is not called for batch 2 (HS9 c). **8e.** a step held, a
      `transaction` while held, release: the listener given batch 1 reads `held === undefined`, `batchId` 2, the
      state of after 2, and a hydration of number 2 deeply equal to the one read after the release; a replica
      made from it, which skips the ids up to 2, applies the next step (HS9 a, d). **10b.** an `onError` that
      rethrows, two listeners of which the first throws, two batches waiting: both are called for both batches,
      a `transaction` queued by a listener ran, `release` throws what `onError` threw, `held` is `undefined`, the
      handle is spent, and the next plain step gives both listeners the next number (HS9 e). **7b.** `hold` from
      a computed read inside an open transaction: `TRANSACTION_IN_COMPUTED`; inside a transaction while a step is
      held: `HOLD_NOT_AT_REST`; with a key that is not one while a step is held: `INVALID_VALUE`, the function
      not run, the step still held; that key inside a transaction: `HOLD_NOT_AT_REST` (HS3). **9c.** a spent
      handle inside a transaction, in a wake phase, from a computed and from a listener of its own release:
      `release()` does nothing, `undo()` returns `false`, nothing is thrown (HS11). For C67b,
      `test/named/hold-undo.test.ts`: **21b.** a parent removed by a held step that moved one of its children out
      is collectable after the release (HS17).

    **Questions for Daniel** (what a developer sees; until he answers, the recommendation applies).
    1. **The names: `container.hold(fn)`, `container.held`, `held.release()`, `held.undo()`.** Recommended: yes:
       explicit words, none shared with Ravioli, and `undo` is not `rollback` (what a refused transaction does).
    2. **`getHydration()` throws `STEP_HELD` while a step is held.** Recommended: yes: a hydration given during a
       save would start a replica on a step that may be taken back.
    3. **While a step is held, an instance it removed is dead at once, as after any step; it is alive again, the
       same object, if the step is undone.** Recommended: yes: a held step and a plain step are then one thing
       for whoever reads the model (the plan of 2026-12-16 kept it alive until the release).
    4. **A listener never receives batches with a number missing between them** (added after the review of C67a).
       When, while a step is held, the last listener left, a step ran with nobody listening and a listener
       subscribed again, the release gives that listener only the batches made since: the older ones that waited
       are dropped. Recommended: yes: a replica fed by that listener would refuse the batch after the hole; the
       other way, building every batch while a step is held, is paid by every held step.
    5. **A listener called at a release reads the container as it is then** (same review). When other transactions
       ran while the step was held, the listener given the first batch already sees the state, `batchId` and
       `getHydration()` of after the last one. Recommended: yes: one rule for every read. The other way is
       `getHydration()` throwing `STEP_HELD` until the last waiting batch is being given; it fails a listener that
       saves a hydration at each batch.
    6. **An `onError` that itself throws does not cut a release** (same review): every batch that waited is still
       given to every listener, and the error is rethrown to the caller of `release()` at the end. Recommended:
       yes: a release stopped half-way would lose batches for good.

### Added with the arbitration of lot R5 of Ravioli 2.0, 2026-12-21: the root reconciled with an entry, and the free container (tests to write: `test/named/root-reconcile.test.ts`, `test/named/free-container.test.ts`, `test/named/free-keys.test.ts`, `test/named/free-ids.test.ts`, `test/named/free-batches.test.ts`, `test/types/root-reconcile.ts`, `test/types/free-container.ts`, `test/replay/root-reconcile-replay.test.ts`, `test/replay/free-replay.test.ts`)

68. **Decided by the design arbiter (Fable), 2026-12-21, on the requests K5, K4 and K3 of the R5 contract of
    Ravioli 2.0** (`packages/ravioli-next/spec/RAVIOLI-NEXT.md`, "What this lot asks of Crafter", commit `1b54bab`;
    its tests T1 to T62 are at `65be707`, ten of them tagged `[C68]`). Two public additions and no error code:
    `container.reconcile(entry)` on a container with a schema, and the free container (`createFreeContainer`,
    `FreeOwner`, `FreeContainer`, the type `Free<T>`); the contract is section 5, "The root reconciled with an
    entry, and the free container" (rules RC1 to RC30). Lot C68, in two parts committed and measured apart:
    **C68a** (`container.reconcile`: RC1 to RC10, and RC29 for it), **C68b** (the free container: RC11 to RC30).

    **Why.**
    1. **K5.** `restore` and `reset` of Ravioli put the model on a state that is given (RS4, RS6). "Assigning an
       entry" reconciles at every place but one: nothing gives the root an entry. Written field by field by the
       caller, the names would be read one field at a time (an instance that goes from one field of the root to
       another would die and be born) and a key the state lacks would be the caller's to empty.
    2. **K4.** The representation is one function whose plain result is reconciled into a second container
       (Daniel, 2026-12-20). `createObservableContainer` was named for it (choice 57) and cannot hold it: its root
       is a list of objects created one by one, not one object that takes an entry; `observable(value)` refuses a
       key that starts with `$`, so an object is never born with a given `$id` there; a field of the layout can not
       disappear, and an entry that lacks one is `INVALID_VALUE`; a field created with a value refuses `null`, and
       an added key never takes it; a kind is fixed for good by the first value; the rows of a list follow the
       layout of the first. `REPRESENTATION-STUDY.md` measured candidate (e) with a second container whose models
       were declared (its section 11: "a representation container without schema" is not measured, and "a node
       born with a given `$id` in such a container was not tried").

    **K3: in this choice for the free container, a choice of its own for a container with a schema.** Ravioli asks
    for "a container whose root transactions are opened by its owner only" for two places: the representation (V5:
    "nobody but Ravioli writes it") and the model (S12b: a reaction that opens `instance.container.transaction`, the
    change signal of a `custom` object). They are two requests under one name.
    - **For the free container it is here, RC12**, because it is given by the form and by nothing else: the
      creator receives the one handle that writes, and the container it hands out has no member that writes. No
      flag, no test, no line on any path: it can not be cheaper, and a free container that anybody could write
      would have to be specified first and closed afterwards. V5 is complete with it ("a transaction that a
      developer opens on it is not specified" becomes: there is none).
    - **For a container with a schema it stays separate** (choice 69, to write, with its own lot), for four reasons.
      (1) It is a test at the entry of every root transaction of a declared container (`transaction`, `hold`,
      `applyBatch`, the transaction that a `custom` signal opens, the queue): the very lines that G1 of choices 66
      and 67 keep byte-identical. Its guard is its own and must be judged alone; C68a touches no engine file and
      must not wait for it nor be judged with it. (2) Its contract does not follow from the reconciliation: who
      the owner is on a container that already exists with a public `transaction`, what the signal of a `custom`
      object does when its method is called by somebody else (it throws inside the developer's own object, or it
      is dropped), whether `applyBatch` and `create` are the owner's, what a transaction queued by an observer
      is, how it meets `hold`. These are points a developer sees: a batch of questions for Daniel of its own.
      (3) No `[C68]` test waits for it: the ten tagged tests need RC1 to RC8 and RC13 to RC27, and S12b lists its
      two uncovered cases as "not closed in this lot". (4) The need is not the same: on the model a non-owner
      still calls actions, which write through the owner; on the representation nobody else ever writes.

    **Choices of the arbiter.**
    - **`reconcile` is a write, not a call that opens its own transaction** (RC2). The landing of Ravioli (RS4,
      RS9) puts in one root transaction the model, the control states and `lastProposal` (atoms), and for a
      `reset` the predicates: one commit, one batch, one wake phase. A call that opened its own transaction would
      give two phases and the torn read that choice 66 closed. A member of the container and not `root = entry`
      (`root` is read-only and typed as the Value), nor a function `reconcile(node, entry)` (every place but the
      root has its assignment already).
    - **The name is `reconcile`**, the word of D7 and of this document ("an assignment reconciles"). Not `restore`:
      it is Ravioli's, and no term is shared (Daniel, 2026-12-20). For Daniel to confirm (question 1).
    - **The root is never replaced, and an entry that names another root is refused** (RC4), not read as if the
      `$id` were not there. Everything holds `container.root`, and a state of another tree given by mistake would
      otherwise be taken without a word. Refusing can be relaxed later without breaking anybody (question 4).
    - **A wire form gives back the very state** (RC5): the hydration afterwards equals the entry. It is what
      choice 55 already does at every place (an id that died is born again with that id), said once for the root
      because `restore` rests on it and the replay can prove it.
    - **A kind of container of its own, not a looser `observable()`.** The rules of `observable()` are decisions of
      Daniel (Q5: a type fixed by the first value; Q6: an added key always has a value) and its users rely on
      them; a representation needs the opposite on every point. One container in which every object is free, and
      no object of the other kinds, keeps both contracts whole and keeps the free code off the paths of the
      others (G1, G2). For Daniel to confirm (question 3).
    - **The owner is a handle, not a flag, a key or an option.** A flag is a test per write; a key given to each
      call is a secret to keep and a test too; a handle is nothing at run time (question 2).
    - **The owner has one act, `reconcile`, which is its own root transaction** (RC13), and no `transaction`: a
      free container has nothing else to write (no atom, no second entry). The name is the same as on a container
      with a schema because the act is the same; what differs (a write there, a transaction here) is said in
      RC2 and RC13. A transaction of the owner that holds more comes when an atom of a free container is asked.
    - **A free object has no layout** (RC15). The study's provisional decision 4 inferred the shape from the first
      result, as `observable()`: a key of the first result could then never disappear, and `null` would be
      refused where the first result had a value (V12 of Ravioli, the 1.9 test "should replace a field whose
      shape changed").
    - **`null` is a kind, and a change of kind replaces the key in place** (RC16, RC17): one rule for "a number
      then a string", "a value then `null`" and "an object then a list". On the wire it is `remove` then `add`,
      the form choice 57 already gives to an added key whose kind changed: a replica reads nothing new, and it
      forgets the kind as its source did. The rank is kept so that a reader of `keys(obj)` is not woken by a
      value.
    - **A collection that was emptied keeps its kind** (RC17), as choice 59 says of every collection without
      schema: the other rule (an empty list has no kind) is a second memory of types, on the source and on the
      replicas.
    - **The order of the keys is not followed** (RC15): the rule choice 55 gives a map given as a record. A
      JavaScript record does not carry a reliable order (integer-like keys come first), and following it is a
      comparison of orders at every object of every reconcile (question 6).
    - **`$id` is the id itself** (RC18): no prefix and no table from one to the other, so that `getById($id)` and
      the paths of the patches say what the developer wrote. Unique in the container, which is the rule of every
      id here and V17 of Ravioli. The message of a `$id` given twice names the two places (RC19; T27 reads them),
      found by a second read of the entry on the path of the error only.
    - **The wire form is `$added`** (RC23), not a member of its own (`$free`): the format already says "the keys
      an object has beyond its layout, in their order", the layout of a free object is empty, and the reference
      applier replays it as it is. One value is new there, `null`.
    - **A wire form is not an entry of a free container** (RC14): no layer asks for it (a replica starts from
      `hydration`), and without a schema a key `$list` in plain data could not be told from the form.
    - Set aside: an option `free: true` of `createObservableContainer` (its root is a list, and `update`,
      `observable`, `destroy` would have to be refused one by one); the free object as a `Map` with an id (read
      by `get`, not as an object; V13 of Ravioli reads `representation.todos`); `reconcile` returning whether
      it changed something (`batchId` says it); the root of a free container replaced by each result (every
      reader of the root would wake at every reconcile, and V5 holds one object for the life of the instance); a
      `replace` for a change of kind (a new reading for every replica and for the reference applier); `frozen`
      compared by content at the root only (the same data would then be a change or not by the place it is
      assigned to: question 5).

    **How it may be built** (read on the code at `65be707`, not run; the core author may take another path that
    meets the rules and the guards).
    - **C68a.** In `index.ts`, on the methods the kernel already has (`reconcile.ts`): `assertStep`; the checks of
      RC4 on the top of the entry; `rcSame(root, entry)` and nothing more when it answers yes; else a context,
      `rcNames(ctx, T, entry)`, `rcKept(ctx, root, entry)`, `rcRefs(ctx)`. It is `assignEntry` without a field:
      no `rcMatch` (the node is the root), no `attach`, no `putSlot`. `newCtx` is not exported: the member builds
      an object of the same keys in the same order, so that the walk sees one shape of context. No engine file
      changes.
    - **C68b.** The class of the empty layout exists (`observable({})`, signature `{}`), with its added keys, their
      channels, `keys`, their wire form and their patches. What the lot adds: a container whose root is that
      object (no hidden list: `core.flat` is off); every plain object of an entry normalised to the empty layout
      with its keys as added keys, at every depth and in the rows of a list (`infer.ts` gives them a layout
      today); `null` as the value of an added key; a key whose kind changes in place, journaled for the rollback
      and emitted as `remove` then `add` with the `after` of its rank; `$id` read by the normalisation (the node
      is born by `rcShell(t, id)`) and matched by `rcMatch`, where every object has one type; a native `Map` and
      a native `Set` as entries of a collection in place; the message of RC19.
    - **What must be decided by the spike** (G6), before anything else is built. An added key lives today in a
      layout private to its node, copied at the first change that is the node's own: 33 000 rows of the same
      keys would hold 33 000 layouts, and each reconcile would build a set of the keys of each object
      (`rcExtras`). G4 and G5 forbid both. Either the layouts of the objects that have the same keys of the same
      kinds are shared (a table by signature, as the classes are), or the keys of a free object are the fields
      of a class it changes when a key comes or goes. Nothing of the contract depends on which.
    - **Not read**: the walker (`descent.ts`) on a key whose object is replaced by a change of kind; the lists of
      the open shape at an abandoned nested transaction (a free container opens none).

    **Interactions.**
    - **Nested transactions**: `container.reconcile` is a write of the level it is called in (RC2). A free
      container has one level.
    - **`hold`** (choice 67): RC29. `hold.ts` is not touched: the journal of a held step whose function reconciled
      the root is the root notebook, as for any write (test 13 of choice 67 already has the row "an entry that
      reconciles"). The exception of G1 of choice 67 (`Core.markIds`) is not concerned.
    - **`hasNetChange` and atoms** (choice 66): NC1 to NC6 after a `reconcile` as after any write; an entry equal
      to the state leaves the answer where it was. Neither exists on a free container (RC12, RC30).
    - **The walker** (choice 62): a reconciliation keeps a node or lets it leave; where another node takes a place
      (a `$id` that differs), the rules of "Assigning an instance" for the readers of the place and of the old
      node apply as at any place.
    - **References**: resolved at the end of the call (RC5); judged at the commit (RC7). None in a free container.
    - **Replicas**: nothing new for a container with a schema (RC7). A free container follows a free container
      (RC25).
    - **`observable()`**: untouched, every rule of choices 57 and 59 included (`observable({})` still refuses
      `null` at an added key and a change of kind: test 61).
    - **The profiler**: `owner.reconcile` is a root transaction; nothing new for its lot C0.

    **What the `[C68]` tests of Ravioli need** (`packages/ravioli-next/test`, at `65be707`).

    | test of Ravioli | rules |
    |---|---|
    | T21 (a key appears, disappears, comes back; `null` then an object then `null`; a change of kind) | RC13, RC15, RC16, RC17, RC26 |
    | T22 (items with `$id`, the first removed) | RC18, RC20, RC22 |
    | T23 (items with `$id` in another order) | RC20, RC22 |
    | T24 (a `$id` gone is dead, a new one is new, `idOf`, `getById`; its line on `item.$id` goes: RC18 as ruled after the review of C68b) | RC18, RC20, RC27 |
    | T27 (the same `$id` twice, in one list or in two; the message names them) | RC13 (nothing of the entry remains), RC19 |
    | T28 (an item carries its `$id` from one list to another) | RC19, RC22 |
    | T31 (another transformation takes over: same root, a key of before reads `undefined`) | RC11, RC13, RC15 |
    | T41 (`restore`: the same root, the same instances by id, a leaf unchanged wakes nobody, a death) | RC1, RC2, RC5, RC6, RC8 |
    | T45 (one batch of the differences, numbered next; a replica follows; none when nothing differs) | RC6, RC7 |
    | T50 (the representation after a `restore`: same object, the item of the same `$id` kept) | RC13, RC19, RC22 |

    Not tagged, and resting on this choice all the same: T17 (RC12), T18 (RC26), T19 (RC23 to RC25), T20 (RC13),
    T25 and T26 (RC20), T36 (RC14), T39 (RC26). For the Ravioli lane: `instance.representationContainer` is
    `owner.container`; the type of V13 is `Free<T>`; a `List` of the model in a result is `INVALID_VALUE` and a
    node of the model `CROSS_CONTAINER_MOVE` (RC14); a key named as a member of every object (`toString`,
    `constructor`) is refused (RC14); a `restore` to the same state is a step when the model has a `frozen` field
    compared by reference and the state went through JSON (RC6); a `reset` gives the content of a creation, not
    its ids (RC5).

    **Tests to write** (test author, before the code; all red today: the members do not exist; none stops the
    suite from compiling, by a read through `any`). Each case that reads a batch: with no listener, with one, with
    `alwaysEmit`, and with `inverse: true`.
    - `test/named/root-reconcile.test.ts` (C68a). Rig: the `Board` of the reconcile tests, with a nullable model
      field, a map of models, a set, a list of primitives, `frozen`, `opaque`, `custom`, a date, a plain and a
      `nullify` reference.
      1. "outside a transaction it throws WRITE_OUTSIDE_STEP and changes nothing; inside one it returns
         undefined" (RC2).
      2. "the root is the same object with the same id, and the snapshot is the one of the entry: for an Input,
         a user snapshot and a wire form" (RC1, RC3).
      3. "its own snapshot and its own hydration state given back: no batch, no number, no reader run, nothing
         created, nothing dead, hasNetChange() false" (RC6).
      4. "one leaf differs: one replace at the path of the leaf; the reader of that leaf runs once, a reader of
         another leaf and a reader of the length do not" (RC7, RC8).
      5. "with ids: an instance the entry still names is the same object, also at another place; one it no longer
         names is dead after the commit; a $id that no instance holds is born with that id; the hydration state
         afterwards deeply equals the entry" (RC5).
      6. "without ids the nodes are kept by position: [a, b, c] given the content of [b, c] leaves a with the
         content of b, and c dead" (RC5).
      7. "the entry is the whole content: an absent list is emptied, an absent nullable is null, an absent frozen
         is its initial; a required key that is missing is SCHEMA_ERROR and nothing changes" (RC3, RC9).
      8. "the root in the entry: its own $id is accepted; another $id, a $id that is not a non-empty string and
         an instance that is not the root are INVALID_VALUE; the root itself is no change; the root named below is
         CYCLE, and INVALID_VALUE when the top names it too; nothing changes" (RC4).
      9. "leaves: an opaque marker keeps the object; a custom state that differs is given by hydrate, once, to the
         object held; a date of the same time keeps its object; a $ref names a node the entry creates; a frozen
         field compared by reference is replaced by an equal copy and not by the same value, and with compare:
         'content' not by an equal copy" (RC5, RC6).
      10. "the batch is the differences: one node removed and one added are two patches; a list reversed is the
          moves or the reorder of choice 52; the inverse applied to a copy of the hydration after gives the
          hydration before" (RC7).
      11. "a replica that applies the batch has the given state and keeps the instances the state still names;
          the batch holds only add, remove, replace, move and reorder" (RC7).
      12. "commit checks: a node that leaves while a plain reference points at it is DANGLING_REFERENCE, the state
          unchanged; a nullify reference to it is null in the same batch" (RC7).
      13. "with other writes: a field written before the call and one after it; the batch is the net of all;
          hasNetChange() read after the call is the commit's answer" (RC2, RC7).
      14. "nested: in a nested transaction that is abandoned (refused, thrown) the root is as at the savepoint;
          kept, the reconcile belongs to the root transaction" (RC2).
      15. "two calls in one transaction: the state is the last entry and the batch the net; back to the first
          state: no batch" (RC2, RC6).
      16. "an entry refused in its middle (a wrong value deep inside) throws INVALID_VALUE and nothing of it
          remains, also when the function catches the error (TRANSACTION_DOOMED)" (RC9).
      17. "the entry is not kept: changing it afterwards changes nothing" (RC3).
      18. "an entry without ids gives the content, not the ids: the snapshot equals that of a container created
          from the same input" (RC5).
      19. "one wake phase: a reader of a field the entry changes and of an atom reported changed in the same
          transaction runs once, after the commit" (RC8).
      20. "inside hold: the step is held and released as any; undone, the snapshot and the hydration are those of
          before, an instance the entry removed is alive again, the same object, and one it created is dead; a
          reconcile in another transaction while a step is held makes undo() return false" (RC29).
      21. "an observable container has no reconcile member" (RC10).
      22. "an identical entry mints nothing: the ids and the batch of a transaction that reconciles the state it
          has and then creates are those of the same transaction without the call" (RC6).
    - `test/types/root-reconcile.ts`: 23. `reconcile(entry): void` on `Container<M>`; an Input, a snapshot and
      `getHydration().state` compile; a wrong key and no argument do not; not a member of `ObservableContainer`.
    - `test/replay/root-reconcile-replay.test.ts`: 24. the generator reconciles the root, at random points of its
      root transactions, with a hydration state saved earlier in the run, with a snapshot saved earlier, and with
      the snapshot of another run. Oracles: the snapshot equals the entry's; after a wire form the hydration state
      deeply equals it (RC5); a replica fed by the batches has the same hydration; the reference applier replays
      each batch and its inverse; every existing oracle unchanged. The run fails when no reconcile met an
      instance that left, one that moved, one born again with its id, and a reference (the oracle is not vacuous).
    - `test/named/free-container.test.ts` (C68b):
      25. "creation: no option gives a root without a key; input gives its content; batchId is 0 and no batch
          was built; the root has the id <origin>:0:0, or the $id of the input; input with hydration, and an input
          that is not a plain object, are INVALID_VALUE" (RC11).
      26. "nothing writes but the owner: the container has none of transaction, hold, held, create, applyBatch,
          update, observable, reconcile, hasNetChange, createAtom; a key assigned, an absent key assigned,
          remove(obj, key), push on a list, set on a Map and add on a Set throw WRITE_OUTSIDE_STEP and change
          nothing; destroy(obj) is INVALID_VALUE" (RC12).
      27. "after owner.reconcile(entry) the root is the same object and the snapshot is the entry, without $id"
          (RC11, RC13).
      28. "each value of the table is read back: a leaf, null, a CrafterDate, a nested object, a List, a Map, a
          Set" (RC14).
      29. "what an entry cannot hold is INVALID_VALUE and nothing changes (snapshot, batchId, no listener, no
          reader): a function, a symbol, a bigint, a class instance, NaN, an infinity, [[1]], [1, 'a'], [null],
          a date as an item, a Map with keys of two kinds, a key $x, a key __proto__, a key toString, a $list
          key; an entry that is an array, a Map, a number, null" (RC13, RC14).
      30. "a model instance of a container with a schema, and an observable object, inside an entry are
          CROSS_CONTAINER_MOVE; a List of another container is INVALID_VALUE and its message names a copy"
          (RC14).
      31. "the entry is read once and not kept: a getter is called once, the entry changed afterwards changes
          nothing, and nothing in it is frozen" (RC13). (Amended on pass 1 of G6, question 8: "the entry is not
          kept: a getter is read as a plain key, its result is the value the key holds, and it is called at
          least once; the entry changed afterwards changes nothing, and nothing in it is frozen". The line
          "called once" goes.)
      32. "an entry equal to the content: no batch, no number, no reader run, no listener" (RC22).
      33. "one leaf differs: one replace, and only the reader of that key runs" (RC22, RC24).
      34. "owner.reconcile called by an observer of the container while it wakes runs after the phase, as a root
          transaction of its own; from the function of a computed it throws TRANSACTION_IN_COMPUTED" (RC13).
      35. "an observer that throws when it wakes: to onError, or rethrown to the caller of reconcile after the
          others ran; the content stands" (RC26).
      36. "an observer of a free container is not woken by a container with a schema and records nothing of it,
          and the reverse" (RC26).
    - `test/named/free-keys.test.ts` (C68b); each case at the root, in a nested object and in a row of a list:
      37. "a key appears, disappears and comes back: it reads undefined while absent; its reader runs at each of
          the three, a reader of another key at none; the same key appearing on another object wakes nobody"
          (RC15).
      38. "keys(obj): the keys kept stay where they are and the new ones go to the end; its reader runs when a key
          appears or disappears, not at a value; the same keys in another order are no change and no batch"
          (RC15).
      39. "null at any key: after a string, after an object, after a list, and back to each; keys(obj) lists a
          null key and the snapshot holds it; a key given as undefined is absent" (RC16).
      40. "a kind changes: a number then a string, a leaf then an object, an object then a list, a list of numbers
          then of strings, then of objects, a list emptied then given another kind: what stood there is dead
          after the commit, the key holds the new value at the same rank, its reader ran once each time and a
          reader of keys(obj) never" (RC17, RC27).
      41. "a key that changes kind keeps the object the entry names elsewhere: { a: { $id: 'x' } } then { a: 5,
          b: { $id: 'x' } } leaves the same object under b" (RC17, RC19).
      42. "a refused reconcile gives the keys and the kinds back: an entry that changes a kind, removes a key and
          then holds a function leaves the object as it was, and the next reconcile is judged against that"
          (RC13).
    - `test/named/free-ids.test.ts` (C68b):
      43. "$id is the id: idOf(item) is the $id, list.getById($id) finds it, neither keys(item) nor the snapshot
          holds it; without $id the id is <origin>:<key>:<rank>" (RC18; "item.$id is undefined" was read here
          until the review of C68b: that line goes, and the one of test 27 on the root with it).
      44. "a list by identity, the first item removed: the others are the same objects; a reader that holds one
          did not run, a reader of the length did" (RC20, RC22).
      45. "the same items in another order: the same objects; a reader of a key of an item did not run, a reader
          of position 0 did" (RC20, RC22).
      46. "an item whose $id is gone is dead and its readers are released; a new $id is a new object; a $id that
          died and comes back is a new object with that id" (RC20, RC27).
      47. "without $id the rows are kept by position: the first removed, the object at position 0 is the same
          object with the content of the next" (RC20).
      48. "scalars by value: [1, 2, 3] then [0, 1, 2, 3] is one add" (RC20).
      49. "a list where some items carry $id: an item without $id is a new object at every reconcile" (RC20).
      50. "the same $id twice is INVALID_VALUE and nothing changes: in one list, in two lists, in a list and at a
          key, in a Map value, under a new object, and when no object holds it; the message holds the $id and
          the two places" (RC19).
      51. "an object that carries its $id elsewhere is the same object: from a list to another, from a list to a
          key, from a key into a list, under a new object; its reader does not run when its values are the same;
          the patches are moves" (RC19, RC22, RC24).
      52. "the root: the $id of the root at the top is accepted, another is INVALID_VALUE, the root named below
          is CYCLE" (RC19).
      53. "a $id that is not a non-empty string is INVALID_VALUE; a minted id that meets a given one
          takes the next free rank" (RC18 as amended by `FREE-RANK.md`).
    - `test/named/free-batches.test.ts` (C68b):
      54. "wire form: { $id, $added: [{ $key, value }] } in the order of the keys, null as a value, no $added for
          an object without a key, no $nullable; lists, maps with $keys, sets and dates as in section 6" (RC23).
      55. "patches: one case per row of the table of RC24, with its inverse; the reference applier replays each
          batch on the hydration before and gets the hydration after, and the inverse gives the first back".
      56. "nothing is built with no listener and no alwaysEmit, and the number advances; with alwaysEmit
          lastBatch is the batch a listener receives" (RC24).
      57. "a replica made from the hydration and fed by owner.applyBatch has, after each batch, a hydration equal
          as JSON, the same ids, and its observers woke" (RC25).
      58. "the replica refuses: BATCH_GAP; BAD_PATCH for an add of a key the object has, a remove and a replace
          of a key it lacks, a replace by a value of another kind, a hydration with a $list root, with $nullable,
          with a member beside $id and $added; a free hydration given to createObservableContainer and the
          reverse" (RC25, RC11).
      59. "what left is dead on the source and on the replica: an object no entry names, a list replaced by a
          change of kind, a list whose key disappeared" (RC27).
      60. "memory: an object that left is collectable after the commit, and the entry after the call" (RC13, RC27;
          the technique of the retention tests of the walker lot).
      61. "a free container alive in the process changes nothing for the others: observable({}) still refuses
          null at an added key and another kind, the classes of observable() are one per signature, the ids of
          a container with a schema are those of a process without it" (G2, pinned by behaviour).
    - `test/types/free-container.ts`: 62. `createFreeContainer<T>()` returns `FreeOwner<T>`; `container.root` is
      `Free<T>`: a field has its type, an array is a `List`, a `Date` a `CrafterDate`, `$id` is not a key, a
      name `T` lacks does not compile, a key is read-only; `reconcile` takes `T` and returns `void`;
      `FreeContainer` has none of the members of test 26; `Free`, `FreeOwner`, `FreeContainer` and
      `FreeContainerOptions` are exported.
    - `test/replay/free-replay.test.ts`: 63. a generator of plain trees (with and without `$id`, keys that come
      and go, `null`, kinds that change, lists by identity, by position and of scalars, maps, sets, dates)
      reconciled one after the other. Oracles: the snapshot is the entry; a replica follows (hydrations equal as
      JSON); the reference applier replays each batch and its inverse; an object whose `$id` is in two entries
      in a row is the same object; a container created from the last entry has the same snapshot; a refused
      entry (one in ten is made invalid) leaves the hydration of before. The run fails when it met no change of
      kind, no key that disappeared, no object moved by its `$id`.

    That is 63 tests: 24 for C68a (22 named, 1 of types, 1 replay), 39 for C68b (37 named, 1 of types, 1 replay).

    **Cost and bench** (acceptance of the core lots; the rule of Daniel: an addition costs nothing to whoever
    does not use it, nothing on the write path, and declared models no more than one more declared model does).
    **Written on 2026-12-21, before any measure of this lot.** The figures of `REPRESENTATION-STUDY.md` for
    candidate (e) (its 6.2 and 6.4) are those of a throwaway prototype whose second container was declared: they
    are known, they tell whether the spike is in the order of what was studied, and **no threshold below is one
    of them**. Every threshold is a ratio to a twin measured in the same session. Protocol: the one of the plan
    (alternated passes, one variant per process, every process under the machine's lock; 10 passes, median and
    [min – max]; LOSS = a ratio of medians above 1.05 with ranges that do not overlap; a LOSS is run again alone
    over 14 passes before it counts; no figure is compared with a figure of another day). Sizes: 2 000 and 50 000.
    - **G1. The same code where it is hot.** **C68a**: every engine file compiled is byte-identical to the
      parent's (`core.js`, `slots.js`, `colls.js`, `nodes.js`, `leaf.js`, `emit.js`, `changed.js`, `reconcile.js`,
      `build.js`, `open.js`, `infer.js`, `observable.js`, `descent.js`, `apply.js`, `snapshot.js`, `observe.js`,
      `atom.js`, `hold.js`); the member is in `index.ts`. **C68b**: `colls.js`, `leaf.js`, `changed.js`,
      `descent.js`, `observe.js`, `atom.js` and `hold.js` byte-identical; in `core.js`, `transaction`, `rootStep`,
      `begin`, `prepare`, `seal`, `wake`, `nested`, `kill`, `putSlot`, `writeSlot`, `setLink`, the collection
      writers, `track` and `record` unchanged; in `slots.js`, `nodes.js`, `emit.js`, `apply.js`, `snapshot.js`,
      `reconcile.js` and `build.js` a line may change only under a test that the file already makes for an open
      object (`$t.open === true`, a pending type, `core.flat`, `core.obs`), so that no declared node and no field
      of a layout of `observable()` runs a new line; `open.js`, `infer.js`, `observable.js`, `index.js` and new
      files are free. No field is added to `ModelNode`, to a collection, a cell, a channel or an observer; at
      most one field of the kernel (which kind of container it is), read only under those tests (ruled after the
      review of C68b: that one field may hold the state of the free container, `null` on any other; LY1 below).
      **A line needed
      anywhere else comes back to the arbiter before the code, not as a diff** (the lesson of the exception of
      choice 67). Checked by the reviewer on the diff and on the two build folders of the judge.
    - **G2. Not used, not paid.** Judge of each part against its parent, every case: no LOSS; on the six cases
      where a fixed cost per root step weighs most (`step without change`, `root field`, `applyBatch root field`;
      `empty`, `flat10`, `action5` of `nested.js`) the ranges overlap and the ratio of the medians lies inside the
      spread of an A/A run of the parent in the same session. For C68b also: the `branch replace` cases (the walk
      of choice 55, which an entry of a free container shares) and the cases of `observable-bench.js` (a field of
      a layout read and written, x1 and x8 classes; an added key; a pending field; an `update` around one write;
      creation): no LOSS; and the declared cases run in a process where a free container of 2 000 objects was
      created and reconciled before the measure, against the same process where one more declared model of that
      size was created and written instead: no LOSS (the transient of about 10 ms when a kind of object appears
      is accepted and is outside the windows). Bytes (`bench.js --bytes`): no byte more per step, per declared
      node and per object of `observable()`. Reason: who does not call `reconcile` and creates no free
      container runs the lines it ran.
    - **G3. Used, the root of a container with a schema** (C68a). New permanent cases, `root reconcile`, on the
      tree of the `branch replace` cases put at the root: identical, one field changed, all changed, one node
      removed and one added; the entry with ids (the hydration state) and without (the snapshot); with and
      without readers; with and without a listener.
      - (a) Counted: identical: no patch, no number, no reader run; one field: one patch and the readers of that
        field; one removed and one added: two patches; the same counts at both sizes. *Reason: RC6, RC7: the
        batch is the differences.*
      - (b) Each case against `branch replace` of the same tree assigned at a field of the root: no LOSS.
        *Reason: the root is a node like another and the walk is the same code; the member adds the check of
        one `$id`.* (The twin is the same tree given as an entry at a field, not the `c.create` variant: "Ruled
        on the gate of lot C68a", below.)
      - (c) Time per node at 50 000 at most twice the time per node at 2 000 (judgement). *Reason: one walk;
        beyond a memory effect, a larger ratio is a path that is no longer linear (the bound of G5.8 of
        Ravioli's gate).*
      - (d) Identical, with ids against without: at most 1.5 times (judgement). *Reason: choice 55, "Cost": a
        name is one lookup in the id index and one insertion in a set; a place read by position is neither.*
      - (e) Bytes: the heap after 10 000 identical reconciles against after 1 000 inside the A/A spread; no
        byte retained per node kept. *Reason: choice 55: a node that does not change allocates nothing and
        journals nothing, and the entry is not kept (RC3).* (How this reading is taken, and the 62 KB of the
        gate: "Ruled on the gate of lot C68a", below.)
    - **G4. Used, the free container** (C68b). Cases: the two shapes of the study, "a list mirrored with two
      aggregates" (its 6.2, 51 readers) and "another shape: groups, filter, sort, aggregates" (its 6.4, 71
      readers); the entry of each reconcile is built before the window and is not timed. Steps: `same` (an equal
      entry), `one`, `toggle`, `few`, `all`, `pushpop`, `reverse`; every row with `$id`, and again without (by
      position: not measured by the study). And what the study did not run: `keys` (10 objects gain a key and
      10 lose one), `null` (10 keys go to `null`, then back), `kinds` (10 keys change kind), a `Map` and a `Set`
      of the size, each case with one listener too (the patches are built). **The twin** of a case is the same
      content in a container with a schema written for that shape, given the same entries by
      `container.reconcile` (C68a), in the same session; for `keys` it is a declared map of leaves whose keys
      come and go, for `null` a nullable field; `kinds` has no twin.
      - (a) Counted: on every case that has a twin, the reader runs and the patches of the twin; none for
        `same`. *Reason: RC22: the net rule does not know whether a schema exists.*
      - (b) Each case at most **2 times** its twin, at both sizes, rows with and without `$id` (judgement).
        *Reason: the walk is the same; a free object adds, per key, finding the key by its name and reading the
        kind of what it holds, where the twin reads a slot of its class. Twice the twin is the room for that;
        above it the walk does per key or per object something the contract does not ask (a layout copied, a
        set built, a second walk).*
      - (c) Time per object at 50 000 at most twice that at 2 000 (judgement), and the 10 000th reconcile of a
        run no slower than the 100th (inside the A/A spread), `keys` and `kinds` included. *Reason: one walk,
        and nothing accumulates: a kind is replaced, a key that left leaves no trace.*
      - (d) `keys`, `null`, `kinds`: the time above `same` is the same at 2 000 and at 50 000 (overlapping
        ranges); for `keys` and `null`, at most twice their twin (judgement). *Reason: what changed is 20 keys,
        whatever the size; a free key is, for the wire and the readers, the key of a map.* (Made precise on
        pass 1 of G6, before any measure of these cases: the keys of `keys` and the kinds of `kinds` are those
        of leaves, `null` and dates included. A key that brings or takes away an object or a collection needs
        the names of the whole entry (choice 55), so its time follows the size: such a case is under (b) and
        (c) where it has a twin, and reported where it has none.)
      - (e) Creation from an input: at most 2 times `createContainer` of the twin from the same data
        (judgement). *Reason: as (b); the build is the walk without the comparison.*
      - (f) With a listener, the time above the same case without one: no LOSS against the twin's. *Reason:
        the patches are the same patches.*
      - (g) **Bytes allocated per step** (added on pass 1 of G6; judgement; read as `g6.js` reads them, mode
        `bytes`). `same`: nothing per object: at most the twin's bytes plus 1 KB, at both sizes. `one`, `all`
        and every case of G4 that has a twin: at most 1.1 times the twin's bytes, or the twin's plus 1 KB when
        that is more. *Reason: choice 55, "Cost": a node that does not change allocates nothing and journals
        nothing, an entry that names nothing builds no set, and an entry is read where it stands; what a case
        allocates is then what its twin allocates for the same changes (the journal of its writes, the set of
        its names, the arrays of a list). A ratio alone says nothing on `same`, where the twin's figure is the
        cost of an empty transaction.*
    - **G5. Memory** (C68b).
      - (a) Bytes per free object, `(heap(2N) - heap(N)) / N` for rows of three leaves in a list, N = 25 000:
        at most 1.1 times a declared node of the same three leaves (judgement). *Reason: rows that have the
        same keys hold what describes their keys once, not once per row; the bound is the one of G5.14 of
        Ravioli's gate, so that the lot is not accepted on a figure the product's gate refuses.*
      - (b) The heap after 10 000 reconciles against after 1 000, on `one`, `keys` and `kinds`: inside the A/A
        spread. *Reason: an entry is garbage once read (RC13), and what left is dead (RC27).* **Added after the
        review of C68b** (the three cases above give the same key names at every reconcile, and so does every
        case of G4: none sees a trace left per key name), the same reading, each with the A/A spread of the case
        itself, on:
        - `fresh keys`: at each reconcile 10 rows lose a key and gain one whose name was never given (a counter
          in the name, a name of its own for each row), and 10 other rows gain such a key, which they lose at
          the next reconcile (they come back to the keys they had);
        - `window`: a record of 1 000 keys of leaves, one of the keys of the root ("a record by id"): at each
          reconcile its first key leaves and a key of a new name arrives at its end (a sliding window);
        - `wide`: the same with a record of 10 000 keys;
        - `containers`: the heap after 1 000 free containers were created, reconciled 10 times with key names
          of their own and dropped, against after 100.

        On `fresh keys` every reconcile asks for at least 20 layouts never seen: the cap of LY4 is passed many
        times before the first reading, so both readings see a table that was emptied. Their twin is a declared
        map of leaves whose keys come and go (the twin of `keys`). And their times: `fresh keys` under G4 (b)
        and (d) as `keys`; `window` and `wide` under G4 (b) for `same` and `one`, and under G4 (e) for their
        creation; all three under the second half of G4 (c) (the 10 000th reconcile no slower than the 100th);
        the time per key of the step of `wide` at most twice that of `window` (judgement: one copy of the keys
        of the object per step and no more; the layouts of the reviewed diff give ten times). The step of
        `window` and of `wide` against the twin is reported without verdict.
      - (c) Test 60.
      - (d) What a free container retains to describe keys is at most the layouts its live objects hold and
        the capped table of LY4; a container that is dropped retains nothing, and nothing made after the load of
        the module is held by the module (LY1). Judged by the cases of (b).
    - **G6. The spike first** (C68b), on GLaDOS, before any other code of the lot: rows of three leaves in a
      list, `same`, `one` and `all`, against the twin, and G5 (a). If G4 (b) or G5 (a) is out of reach, the
      figures come back to the arbiter before anything is built on the layout: the contract does not change,
      the way an object holds its keys does ("How it may be built"). **Not done in that order**: the lot was
      coded whole before any figure. What happens now, in two runs, and the figures that stop the lot: "Ruled
      after the blocking review of lot C68b", below. **Run 1 stopped the lot** (`same` above twice its twin):
      what is built instead, and the spike that comes first this time: "Ruled on pass 1 of G6 of lot C68b",
      below.
    - The thresholds marked "judgement" have no measure behind them: if one is missed, the figure comes back to
      the arbiter before anything is changed. The premise of the decision of 2026-12-20 (a step under 5 ms up
      to a few thousand items) is judged on the product, by G5.9 of Ravioli's gate, not here. Reported without
      verdict: the absolute figures at 50 000, the cost of one woken reader, `kinds`.
    - **Order in lane E.** C68a touches no engine file and runs beside whatever holds the lane; `restore` and
      `reset` of Ravioli are coded on it. C68b takes its turn in the lane: the spike, the tests, the code, the
      review on the uncommitted diff, the judge. (That order was not kept for C68b; the order from the review
      on is at the end of the rulings below.)

    **Ruled after the blocking review of lot C68b** (the review of the uncommitted diff of `free.ts`, `open.ts`,
    `emit.ts`, `apply.ts`, `core.ts` and `index.ts`, on top of `326fb3b`: BLOCK, sent up to the arbiter; the
    arbiter (Fable), 2026-12-21; the code was read, nothing was run). Nothing of that diff is committed as it
    stands. The rules of section 5 and the guards above carry the text; here, what was found, what is ruled and
    why.
    - **The order was broken (G6).** The lot was written whole before the spike: no figure exists for G4 (b) nor
      for G5 (a), and the review found by reading what the spike was there to find by measuring (the layouts,
      below). It is recorded as a breach of G6; its price is the order of work at the end of these rulings.
      For the lots to come: the order a guard asks for stands in the first lines of the brief of the core
      author, as a ban ("no line beyond what the spike needs before its figures are back").
    - **`$id` and `$c` read on a free object (RC18 and RC12 against G1).** Found: the object a developer holds
      is the node of the engine. `$id` and `$c` are own members of every `ModelNode`, read by the engine in the
      files G1 keeps (`nodes.js`, `reconcile.js`, `build.js`, `descent.js`, `core.js`, ...); no accessor can tell
      a read of the engine from a read of the developer. So `obj.$id` gives the id where RC18 said `undefined`,
      and `obj.$c` is the kernel, by which RC12 can be gone around at run time (as can the `private` member of
      the container object, which is private for TypeScript only). **Ruled: no exception to G1; the two rules
      say what holds.**
      - RC18: `$id` is not a key (`keys`, the snapshot, the type), `idOf(obj)` reads it, and what `obj.$id`
        reads at run time is **not specified**. It is developer-visible and no decision of Daniel settles it
        (his decision of 2026-12-20 is that `$id` names the object, not what reading it gives): question 7,
        applied until he answers.
      - RC12: a rule of the API, not a wall. No documented member writes; the members that start with `$` and
        the private members are the engine's, as on a container with a schema (`instance.$c` is there on every
        instance of this document). Internal: no question for Daniel. V5 of Ravioli ("nobody but Ravioli writes
        it") holds in those words: nothing of the API of the representation writes it.
      - *Why no exception.* `undefined` guaranteed means either that the engine's member takes another name
        (every engine file changes: G1 is gone for the lot, and every case of G2 is to judge again on all the
        hot code), or that the developer holds another object than the node (one more object per free object:
        G5 (a) is out of reach, and `colls.js` would have to hand that object out: G1 again). Neither has a
        need behind it: T24 of Ravioli pins the sentence of V14, no use reads `undefined`. Closing `$c` would be
        a test at the entry of `transaction`: the flag RC12 exists to avoid, on the lines G1 keeps.
      - *For the Ravioli lane.* V14 becomes: "It is not a field: `idOf(item)` gives it and `list.getById($id)`
        finds the item; `item.$id` does not compile, and what it reads at run time is not specified (`API.md`,
        RC18)". T24 loses `is(a.$id, undefined)` and the last words of its title; it keeps the snapshot without
        `$id`. Here: test 43 loses its line on `item.$id`, test 27 its line on `root.$id`; test 62 keeps
        "`root.$id` does not compile".
    - **The layouts (finding B1).** Confirmed on the diff. The layouts are a tree of transitions that hangs off
      a constant of the module (`FREE_T.nx`): shared by every free container of the process, never pruned.
      `layoutOf` walks it from the empty layout, and each layout that is missing is built with a copy of all
      the keys before it (`stepLayout`). So an object of n keys met for the first time builds n layouts and
      about n²/2 entries (10 000 keys: 50 million); the first key removed builds n - 1 more; and key names that
      keep changing fill the memory of the process for good. G4 (c), G4 (e), G5 (b) and the reason of RC27
      ("a key that left leaves no trace") are broken, and no case as first written sees it (the same names at
      every reconcile). **Ruled: the form (shared layouts) is kept where it pays, bounded, and per container.**
      - **LY1. Per container.** Everything that describes keys and is made after the module is loaded belongs
        to one container and is reachable from its kernel only. The kinds and the empty layout are the only
        module constants, and nothing is ever attached to them. The one field G1 grants the kernel carries it:
        `core.free` is `null` on any other container and, on this one, the state of the free container (its
        table, its counters); the tests of the diff (`this.free`, `!this.free`) stay as they are written. No
        second field. *Reason: two containers share nothing (RC29, test 61), and a container that is dropped
        gives everything back.*
      - **LY2. Two forms, by the number of keys.** An object of at most W keys holds a **shared layout**: one
        per sequence of (key, kind), held once by the container whatever the number of objects. An object of
        more than W keys holds **a layout of its own**, never entered in the table, copied at most once per
        step in which its keys or its kinds change (what `openLayout` does for the added keys of
        `observable()`). W = 32 (judgement: a row has a few keys, a record used as a dictionary has hundreds);
        the spike may move it and says so. An object takes the form of its number of keys at each change of
        its keys. Nothing a developer or a replica sees depends on the form nor on W (tests 64 and 65).
        *Reason: a layout holds all its keys (the engine reads `$t.props` and `$t.keys`: G1), so a shared
        layout pays when many objects have the same keys (G5 (a)); a wide object is alone with its keys, and
        its description is its own, as the walk that reads all its keys at each reconcile is.*
      - **LY3. Time.** (a) An object whose keys and kinds an entry does not change consults no table and
        allocates nothing for its layout (as in the diff). (b) An object whose keys or kinds change costs at
        most in proportion to its own number of keys: whichever key changed (the first as the last), however
        many layouts the container holds, whatever was reconciled before. (c) What is built for a layout that
        is new is in proportion to its keys: **the prefixes of a layout are not layouts** (a table by
        signature, or a tree whose nodes carry a layout only where an object landed; the author chooses, by
        the spike). (d) Creation and hydration follow (b) and (c) (G4 (e)).
      - **LY4. Memory: the table is a cache, and it is capped.** The table serves sharing only. Read on the
        diff: nothing compares two layouts by identity (the type of every free object is the empty layout, its
        `base`; a kept object is compared key by key), and an object holds its layout itself. So: (a) no
        layout refers to another layout nor to the table; the links are in the table alone. (b) The table holds
        at most C layouts, C at most 1 024 (judgement); when one more would enter, the table is emptied, and
        filled again by the layouts asked from then on. The objects that shared a layout still share it; an
        object whose keys change later shares with those that change after it. A container then retains, to
        describe keys, the layouts of its live objects and at most C layouts of at most W keys (G5 (d)).
        (c) **A layout gains nothing with use.** Read on the code, not run: `fieldOf` (`slots.ts`) writes an
        entry in the cache of resolved types of the layout (`fr`) for a key that the object lost in the step,
        when the patches are built; on a shared layout to which objects come back (a key of a new name given,
        then taken away) that is one entry per name, for good, and the same on a layout of its own. The free
        code takes those entries out at the end of the step, or gives its layouts a cache that write does not
        reach; `slots.js` does not change. (Read the same way, for the lane of `observable()` and outside this
        lot: an added key removed under a listener leaves that entry in the private layout of its object.)
        *Set aside:* a count of the holders of each layout (exact, but an object gives its layout back when it
        dies, in `kill`, which G1 keeps); weak references to the layouts (the bound would be the collector's
        moment; open to the author if the spike shows the cap costs more, with the figures); layouts never
        shared (G5 (a)); intermediate layouts kept but capped (the n² of one wide object stands).
      - **LY5. The cases that see it** are added to G5 (b): `fresh keys`, `window`, `wide`, `containers`, with
        their times under G4. *Reason: a guard that gives the same names at every reconcile cannot see a
        trace left per name.*
    - **`emit.ts`, the `replace` of a leaf that changed (finding B2). Ruled: the line is the parent's, byte for
      byte.** The diff makes every changed leaf of every node of every container read `this.flat && this.free`
      before its type: a line that declared nodes and the fields of `observable()` run, outside any test the
      file made: G1. No exception: the need is not shown. Read on the code, not run: `emitOpen` (`open.ts`)
      already puts in `skip` every key that is not resident, and a key whose kind differs between the two
      views is not (`sigOf` differs for each of the nine kinds); `emit` drops the `replace` of a path in
      `skip`; and `leafWire` given the type of the other view throws on no value (it answers a value that is
      dropped). So the `replace` built for a key that changed kind, in the batch or in its inverse, goes whatever
      type it was built with, and `freeKindIn` goes with the line. If a test shows such a `replace` left in a
      batch, the remedy is in `emitOpen` under `this.free` (`open.js` is free) or in `free.ts`, never in that
      loop. Pinned by test 55b.
    - **`apply.ts`, a node that replaces the node of a field (finding B3). Ruled: the condition is the
      parent's.** The diff adds `&& !(parent.$t.open === true && this.free)` to a condition that every
      replacement of a node on a replica evaluates (choice 62), declared models included: G1. It is not needed.
      Read on the code: a `replace` at a key of a free object that holds an object enters the branch and is
      refused there in every case: a value that is not an object by the branch itself, a wire of any form by
      `freeBuild` (the key exists) before anything is taken or put. `BAD_PATCH`, nothing changed (RC25); only
      the message differs. Pinned by test 58b.
    - **The other lines of the diff in the files G1 names: accepted as they are.** `core.ts`: the import, the
      one field, the assignment of the methods. `emit.ts`, `path`: `|| this.free` at the end of a condition
      that starts with `!this.flat ||` (a container with a schema never reads the field; an `observable()`
      container reads it once per path, at its top segment, and only when a batch is built: G2 judges it on
      the cases of `observable-bench.js` with a listener). `apply.ts`: `this.flat && !this.free` in the split
      of a path; `this.free` in the branch of a collection whose type is pending and in the branch of a
      pending field. The reviewer checks on the two build folders that `emit.js` and `apply.js` differ from
      their parent's by those lines and by no other.
    - **G6 now: two runs on GLaDOS, each a ratio to the twin of its own session** (no figure of one run is
      compared with a figure of the other).
      - **Run 1, on the diff as it stands, before any correction of the layouts.** The cases of G6 as written:
        rows of three leaves in a list, `same`, `one` and `all`, at 2 000 and at 50 000, with `$id` and
        without, against the twin; G5 (a) at N = 25 000. Those rows are narrow: they run the form that LY2
        keeps, so the figures of the diff are those of the form. The bench file is new and is no engine file;
        it is the first act of the core author who takes the lot over, and nothing else is written before the
        figures. *Every case at most 2 times its twin and the bytes at most 1.1 times*: the form is kept and
        the corrections are coded. *One case above, or the bytes above* (a miss run again alone over 14
        passes before it counts): **no line of the layouts is corrected**; the figures and a CPU profile of
        the worst case come back to the arbiter, who then weighs the other form of "How it may be built" (the
        keys of an object as the fields of a class that it changes). If the diff cannot run a case, that is
        the report, and run 1 is made on the first code that can, before the wide form is written. The
        changes of tests, and the two lines of B2 and B3, wait for nothing.
      - **Run 2, on the corrected code, before the second review.** The cases of run 1 again, and `fresh keys`,
        `window`, `wide` and `containers` with their bounds (G5 (b), (d); G4 (b), (c), (e)), W and C reported.
        A bound missed: the figures come back to the arbiter and nothing is committed. The whole of G2, G4
        and G5 stays the judge's, after the review.
    - **Two tests red that are not of this lot.** `kill-channels-released` has two red tests by design since
      `29bc175` (they wait for a choice of Daniel on `getSnapshot`): known reds for the review and for the
      commit of C68b, not a regression of it.
    - **Tests to change and to add** (the test author, before the corrections; committed alone).
      Changed: 43 and 27 (above). Added to `test/named/free-batches.test.ts`: **55b.** "a kind that changes to
      and from a date, with a listener and `inverse: true`: a string then a date, a date then a string, `null`
      then a date, a date then a number: the batch and its inverse hold a `remove` and an `add` at the key and
      no `replace`; the reference applier replays both ways" (B2). **58b.** "the replica refuses a `replace` at
      a key that holds an object: the wire of an object, a leaf, `null`, a date form: `BAD_PATCH`, nothing
      changed" (B3; RC25). Added to `test/named/free-keys.test.ts`: **64.** "a wide object, 10 000 keys of
      leaves, at the root and in a nested object: every key reads back and `keys(obj)` has them in order; one
      value changed: one `replace`, one reader run; the first key removed and a new one given: a `remove` and
      an `add` whose `after` is the last key, the readers of those two keys and of `keys(obj)` run and no
      other; a replica follows; a refused entry gives everything back" (RC15, RC13, LY2). **65.** "the number
      of keys changes nothing that is seen: the cases of 37, 38, 40 and 42 on an object padded to 8, 31, 32,
      33, 64, 65 and 200 keys; an object that grows from 1 to 70 keys and shrinks back, one key per reconcile,
      then both ways in one reconcile, in a refused one, and on a replica by its patches: the snapshot,
      `keys(obj)`, the readers run, the batches and their inverses are those of the same case on a small
      object" (LY2: W is not seen, wherever the spike puts it). **66.** "names never given before, 5 000
      reconciles: at each, one row loses a key and gains one of a new name, another row gains a key of a new
      name that it loses at the next, and the first key of a record of 100 keys leaves while a new one
      arrives: after each the snapshot is the entry, and at the end the hydration of a replica fed by the
      batches is equal as JSON" (LY4: the table is emptied several times in the run, and nothing seen
      changes). That is 68 tests for choice 68: 24 for C68a, 44 for C68b.
    - **The order of work from here.** (1) The test author: the tests above, red where the code lacks,
      committed alone. (2) At the same time, run 1 of G6 on GLaDOS on the diff as it stands (a core author who
      did not write the diff: the bench file, nothing else). (3) The figures of run 1 inside the two bounds:
      go on; else back to the arbiter. (4) The same core author: LY1 to LY4, the line of `emit.ts` and the
      condition of `apply.ts` given back to their parent, on the uncommitted tree. (5) Run 2 of G6 on GLaDOS.
      (6) The second review, on the uncommitted diff, G1 read on the two build folders. (7) The whole suite
      (known reds: the two above), the judge (G2, G4, G5), then the commit of the code. (Run 1 came back above
      the bound at step 3: from there on the order is the one of "Ruled on pass 1 of G6 of lot C68b", below.)

    **Ruled on the gate of lot C68a** (design arbiter, Fable, 2026-12-21. The gate: `74b6dea` against `97ccac6`
    on GLaDOS, `~/dev/_perf-ravioli/bench/results/glados/C68A-GATE.md`, raw data in `C68A-GATE-data/`. Read for
    this ruling: the report, the raw lines, the driver `~/dev/_perf-ravioli/c68a/c68a-driver.js`, the code of
    `74b6dea`. Nothing was run for it.) **C68a is accepted.** Two points were sent up, G3 (e) and the reading of
    `branch replace` in G3 (b); G1, G2 and G3 (a), (c), (d) were not sent up and are not read again here.
    - **G3 (e), the 62 KB: a cost paid once, not a retention. PASS, the letter to be closed by measure M.** The
      figure: after 10 000 identical reconciles the heap is 62 104 B above the heap after 1 000 (63 016 B at
      50 000 nodes), within 8 B from one process to the next (five processes at 2 000, three at 50 000).
      - *What the code says* (read at `74b6dea`). On an identical entry the member runs `assertStep`, the checks
        of RC4 and `rcSame`, which answers yes, and returns: no context is made, `rcSame` only reads, and the
        step that closes has touched nothing (`prepare`, `judgeRefs`, `computeChanged`, `seal`, `sweep` go over
        empty stores). The member keeps no field and no variable of the module; the one table on the path
        (`fieldOf`) fills once per type. On an entry that differs, the context is a local of the call and the
        walk is the one of an entry assigned at a field, whose files are byte-identical (G1). There is no place
        in the lot where a byte per reconcile or per node could be kept.
      - *What the figures say.* The same growth at 2 000 and at 50 000 nodes: nothing per node, which is the
        second half of (e). 62 KB over 9 000 reconciles is 6.9 B per reconcile, less than one word: no store
        takes an entry per reconcile.
      - *What it is* (attributed, not measured; M3 tells). The code that runs once per step and not once per
        node (`transaction`, `rootStep`, `begin`, `prepare`, `seal`, `wake`, the member, the closures of the
        driver) has run 1 000 times at the first reading and 10 000 at the second: V8 compiles it at its upper
        tier in between, and compiled code counts in the used heap. The code that runs per node got there in
        the first steps, which is why the size of the tree does not show.
      - *Why `plain` shows 8 KB: the order, and the control is not one.* The `mem` mode runs `root`, then
        `plain`, then `idle` in one process, against the protocol at the head of "Cost and bench" (one variant
        per process). A heap reading is cumulative and this order was not rotated: `plain` finds the step code
        already compiled by the 10 000 steps of `root` and pays for its own entry point only. So 8 408 B is not
        the figure of the twin, and `idle` (56 B) is a process that does nothing: the noise of the reading, not
        an A/A of the case. The first half of (e), "inside the A/A spread", was **not judged** by this run,
        neither met nor missed.
      - The plateau that the report quotes (+960 B from 10 000 to 40 000 reconciles) has no line in the data
        folder: the eight `mem-*` files are all readings at 1 000 and 10 000. It agrees with the above, and this
        ruling does not rest on it.
      - **How a heap reading of this choice is taken** ((e) here, and G5 (b), which has the same words): one
        variant per process; the A/A is the twin alone in a process of its own, read at the same points; an
        idle process is reported as the noise of the reading and is no control.
      - **Measure M** (GLaDOS; `~/crafter-builds/c68a/build-A`; `node --expose-gc`; every process under `flock
        ~/crafter.lock nice -n 10`; `c68a-driver.js`, mode `mem`, with two additions, outside the repository:
        `--kind root|plain|idle`, so that a process builds and runs one variant, and four readings instead of
        two, after 1 000, 10 000, 40 000 and 160 000 identical reconciles, each `heapUsed` after two forced
        gc plus the used size of every space of `v8.getHeapSpaceStatistics()`. n = 2 000, three processes per
        kind, alternated; one more process of `plain` at n = 50 000, read at 1 000 and 10 000. About ten
        minutes of the lane; the raw lines go to `C68A-GATE-data-drv/`.)
        - **M1, the first half of (e).** The growth from 1 000 to 10 000 of `root` alone, minus that of `plain`
          alone: at most 10 KB (judgement: 8 408 B is what an entry point of its own cost `plain` in the run
          of the gate). Expected: both near 62 KB.
        - **M2, paid once.** The growth of `root` from 10 000 to 40 000 and from 40 000 to 160 000: each at
          most that of `plain` plus 10 KB. A growth that follows the count (8 B or more per reconcile: 240 KB,
          then 960 KB) is a store.
        - **M3, the attribution** (reported, no verdict hangs on it). One process of `root` under `node
          --jitless --expose-gc`, read at 1 000 and 10 000: under 10 KB if the 62 KB are compiled code.
        - M1 and M2 met: (e) is closed, PASS to the letter. M1 missed with M2 met: a cost paid once on the
          member's own path, larger than expected; two heap snapshots (`v8.writeHeapSnapshot`, at 1 000 and at
          10 000) name what holds it, and it comes back to the arbiter before anything is changed. M2 missed:
          the lot is reopened and comes back to the arbiter.
        - M does not hold what is built on C68a (`restore` and `reset` of Ravioli): the member has no place to
          keep a byte, and a miss of M2 would be a store of the kernel that an entry assigned at a field
          fills as well.
    - **G3 (b), "`branch replace` of the same tree": the reading of the gate stands. PASS.** In `bench.js`,
      `branch replace` is `r.branch = c.create(Branch, ...)`: an instance of a fixed size (two leaves, a nested
      model, a list of 10 models) built and put in place beside a filler it does not touch. Its time does not
      depend on n, and its path is the instance assignment of choice 62, not the walk. (b) asks for "the same
      tree assigned at a field of the root" and gives its reason, "the walk is the same code": the twin is the
      whole tree, branch and filler, given as an entry at a field of a wrapper (what `bench.js` calls `branch
      plain`, on its small branch). That is what the gate compared: `root` against `plain`, 0.954 to 1.021, one
      row at 1.105 with ranges that overlap, no LOSS; the instance rebuilt (`create`) is beside it as a
      reference (0.08 to 0.19 of its time). In G3 the words `branch replace` name the tree of those cases, not
      the `c.create` variant.
      - The time windows of (b) also shared a process (three variants, windows rotated). Accepted for (b): a
        time window is not cumulative, each variant was measured in every position after the warm-up of all
        three, and the two sides run the same functions. It is a departure from "one variant per process" all
        the same, and it is not taken again for G4, whose twin is other code.
    - **Still due from G3.** The permanent cases `root reconcile` are not in `bench.js` (the gate wrote nothing
      in the repository). They are added in the lane's turn, a bench file and nothing else: the tree of the
      driver (`BranchRoot`: the branch and the filler) at the root, the twin `plain` at a field of a wrapper,
      `create` as a reference, the cases of G3.

    **Ruled on pass 1 of G6 of lot C68b** (design arbiter, Fable, 2026-12-21. The run: GLaDOS, the diff as it
    stands uncommitted on `812176e`, `~/dev/_perf-ravioli/bench/results/glados/C68B-G6-PASS1.md`, raw data in
    `C68B-G6-PASS1-data/` and `C68B-G6-PASS1-same14/`, the bench `~/dev/_perf-ravioli/c68b-g6/g6.js`. Read for
    this ruling: the report, raw lines of its three modes, the bench, `free.ts` and the branches of `open.ts`
    and `index.ts` as they stand, `reconcile.ts`. Nothing was run for it.) **The stop is confirmed, by the time
    of `same`. The layouts are kept as ruled (LY1 to LY4); what changes is how an entry is read. Both bounds
    stand.**
    - **The figures.** Time against the twin (G4 (b), at most 2): `same` 4.11 with `$id` and 2.97 without at
      2 000, 6.48 and 3.15 at 50 000, run again alone over 14 passes: missed. `one` 1.58 to 1.79 and `all`
      1.46 to 1.65: inside. G5 (a) (at most 1.1): 0.99 without `$id`, 0.47 with: inside. Bytes allocated per
      step: about 216 B per row without `$id` and 294 with, on `same` as on `one` (0.43 to 14.7 MB per step,
      where the twin allocates 145 to 593 B on `same`).
    - **Which bound was missed: one, G4 (b), on `same`.** "The bytes at most 1.1 times" of run 1 is G5 (a), the
      bytes an object *retains* (the sentence lists the cases of G6 "and G5 (a)"), and it is met. The report set
      the bytes *allocated per step* against it: no rule of this choice bounded those, so no written bound on
      bytes was missed. This reading passes nothing: one case of time above 2 stops the lot, those bytes are
      the trace of the fault below, and G4 (g), added above, now bounds them (the figures of pass 1 miss it on
      every case).
    - **The two bounds stand as written; no revision goes to Daniel.** *Twice the twin* (G4 (b)): its reason
      rests on no figure, and pass 1 is the case it describes: above 2 "the walk does per key or per object
      something the contract does not ask (a layout copied, a set built, a second walk)", and the profile
      shows a copy of the entry, a set of names and an id looked up for rows that did not move. On `same` the
      twin's act is a comparison that writes nothing; the free container owes the same act, with a key found
      by its name where the twin reads a slot of its class: the room of 2 is for that and for nothing else.
      *1.1* (G5 (a)): met; its reason (the bound of G5.14 of Ravioli's gate) is untouched.
    - **Why `same` costs** (the code, and the profile of `same` at 50 000 with `$id`). The twin answers `same`
      by `rcSame`: one comparison of the entry with the tree, read only; no name is read, no id is looked up,
      nothing is allocated. The free container has no such path. Every reconcile (1) copies the entry whole
      (`normRec`, `normVal`: one object per row, `validKey` per key) and builds the set of its names
      (`nameOf`): 28 % of the time and the 10 % of the collector; (2) then runs the general walk of choice 55
      on the copy: per row one lookup in the id index (`rcMatch`), `Object.keys` of the row and two loops over
      its keys (`freeKept`), two lookups in the index of the list (`rcSettle`): about 40 %, and `rcModelList`
      10 %. The same fixed cost is in `one` and `all` (81 ms at 50 000 with `$id`, whether nothing or one leaf
      changed), where the twin's own general walk hides it. **None of it is the layout**: an object whose
      keys do not change consults no table (LY3 (a)), and G5 (a) is met.
    - **The other form is set aside** (the keys of an object as the fields of a class that it changes; run 1
      asked that it be weighed on a miss). It changes how a slot is reached from a key. It removes neither the
      copy, nor the names, nor the id lookups, which are the cost; and it adds a change of class to every
      object whose keys change. If the spike below misses on `same` with a profile whose weight is the lookup
      of a key by its name, it is weighed again, on that profile.
    - **The design: the entry is read where it stands, and what changes no identity is written in one walk.**
      All of it is in `free.ts` (free under G1); no engine file changes for it.
      - **W1. No copy.** Nothing copies an entry nor a part of it: `normRec` and `normVal` go, with `NMap`,
        `NSet` and the path kept while reading. What the copy checked is checked where a value is read (W4).
        Nothing of the entry is kept all the same: a leaf is a value, a date becomes a `CrafterDate`, the
        items of an array, of a `Map` and of a `Set` are read into the cells.
      - **W2. The walk in place, first and always.** `freeReconcile` makes its checks of the top as today (an
        instance, a plain object, the `$id` of the root), then walks the root against the entry in place. The
        walk answers *done* or *gives up*; when it gives up, the general walk (W4) runs from the top of the
        entry, on the tree as the walk in place left it. The walk in place of a node `n` against a value `e`:
        - (a) `e` is a plain object (RC14) and `e.$id` is absent or is the id of `n`; else it gives up.
        - (b) Each own enumerable key of `e` other than `$id` whose value is not `undefined` is read once and
          looked up in the layout of `n`. The layout holds it as a string, a number or a boolean and the value
          is of that kind (a number: finite): compared with `===` (so `-0` is `0`), written by `putSlot` when
          it differs. As `null`, and the value is `null`: nothing. As a date, and the value is a valid `Date`
          or `CrafterDate`: nothing when the time is the same, else (e). As an object, and the value is a plain
          object: the walk in place of the object the key holds; an instance: nothing when it is that object.
          As a list, and the value is an array: (c). As a `Map` or a `Set`, and the value is one: (d). A
          collection instance: nothing when it is the collection the key holds. The layout lacks the key, or
          holds it with another kind, or the keys read are fewer than the keys of the layout (a key is gone):
          (e).
          Anything else: it gives up. How the keys of `e` are enumerated without an array per object is the
          author's, by the spike (`for...in` on a record, whose prototype is `Object.prototype` or `null`,
          with a count against the keys of the layout; `Object.keys` only where the keys differ).
        - (c) A list of objects: the same length; item `i` is a plain object whose `$id` is absent or is the
          id of the object at position `i`, walked in place against it; the items all carry `$id` or none
          does (RC20: an item without `$id` in a list by identity is a new object). A list of primitives: the
          same length and the same values in the same order. A list that never held an item: an empty array.
          Else it gives up (a difference of primitives is Myers, which mints cell ids).
        - (d) A `Map`: the same keys in the same order, of the kind of the map; a value that is a primitive is
          equal, one that is an object is walked in place against the occupant of the key. A `Set`: the same
          values in the same order. Else it gives up.
        - (e) The object has more to take than a primitive over a primitive of its kind: its keys or its kinds
          differ, or a date takes another time. **In the spike: it gives up.** In the lot: when every key
          that comes, goes, changes kind or changes time holds a string, a number, a boolean, `null` or a date
          before and after, and each new key passes `validKey`, the object is **noted and not written**: the
          walk goes on (its other keys are walked in place), and once the whole walk is *done* each noted
          object takes its keys and its values by the routine of the general walk for one object (the relayout
          of the diff under LY2 to LY4: the kept keys in their order, a key that changes kind at its rank, the
          new keys at the end in the order of the entry, `$keys`). When the walk gives up, the notes are
          dropped. The notes are one list of the call, held by the state of the free container and emptied at
          each call. When one of those keys holds an object or a collection, before or after: it gives up.
      - **W3. Why the result is the general walk's.** *Done.* Every object of the entry stood at the place of
        the node RC19 gives it: with `$id`, that id is the id of the occupant; without, the occupant, which no
        object of the entry names elsewhere (every `$id` met is the id of the occupant of its own place, and
        two places hold two nodes). For the same reason no `$id` stands twice and the root is not named below.
        No object came, left or moved, and the general walk would have written those leaves and those keys
        and nothing else. *Given up.* It has put primitives over primitives of their kind, at keys that nodes
        of before the call had, and nothing else: no key, no kind, no date, no node. The general walk then
        gives every node the content RC19 says: a node it keeps for the same object of the entry finds it
        written; a node the entry names elsewhere is written again, whole; a node that leaves, leaves. The
        batch, its inverse and the wake-ups are the net of the transaction (RC22, RC24): a primitive written
        and written back is no patch and wakes nobody (test 67 pins it). Keys and dates wait for *done*
        because they would be seen: a key taken away in place and given back by the general walk would come
        back at the end of the keys (RC15), and a date written and written back would be another object of
        the same time. A free container holds no `custom` value and no reference (RC30), so a write has no
        effect outside the journal. Choice 55 says of a named node that
        it receives "no write" for the content given at its old place: here it may receive one that the
        general walk covers; nothing that is seen differs, and the rule stands to the letter for a container
        with a schema, whose code does not change. The ids: the walk in place mints none, so every id is
        minted by the general walk "at that point of the reading" (choice 55), as before.
      - **W4. The general walk reads the entry too.** (1) *The names*: a first reading in place, the `rcNames`
        of choice 55 for a free entry: the `$id` of every plain object (a non-empty string, else
        `INVALID_VALUE`), the instances, the items of an array of objects, the values of a `Map`; of a leaf,
        nothing but the read that tells it is one. The set is made at the first name: an entry that names
        nothing builds none, and its lists by position take the branch without names. The same `$id` twice:
        `INVALID_VALUE` with the two places, both found by a second search of the entry on the path of the
        error (no path is kept while reading). The root named below: `CYCLE`, `INVALID_VALUE` when the top
        names it too. (2) *The walk* (`freeKept`, `freeFill`, the collections) reads the entry itself, and
        makes where it reads a value the checks the copy made: a finite number, `-0`, a valid date,
        `undefined` is absent, `validKey` for a key the layout lacks (a key it has was checked when it came),
        the keys of a `Map` of one kind, an instance of this container. **One read per key and per visit of
        an object: the kind a layout records for a key and the value its slot takes come from the same
        read** (`freeKept` and `freeRelayout` read `e[k]` up to three times today: safe on a copy, not on an
        entry). A kept object whose keys and kinds are those of its layout: one loop and no array of its keys
        (the loop of W2 (b); one routine may serve both walks). A `Map` given to `rcColl` needs the array of
        its cells: allowed, on the general walk only, and read by G4 (g) on the `Map` case. (3) *Errors* are
        thrown where they are found and the transaction is undone whole (RC13), the writes of the walk in
        place with the rest. An entry that has two faults is refused for one of them, and which one is not
        specified (a `$id` given twice is now seen before a function that stands earlier in the entry): no
        test pins an order.
      - **W5. What the walk in place never does** (read line by line at the review). It creates no node, no
        collection and no cell; it detaches and removes nothing; it mints no id; it reads no id index and
        builds no set, no array and no object per object visited; **it throws nothing** (what it does not
        recognise, a function, a `NaN`, a class instance, an instance of another container, a key that is
        not a name, it leaves to the general walk, which refuses with its codes and its messages); it calls
        nothing of the caller but the reads of the entry. While it walks, its only write is `putSlot` of a
        string, a number or a boolean over one of the same kind; what (e) notes is written once the walk is
        done, never before. *Reason: W3 holds by these bans and by nothing else.* A wider walk in place (a key
        that takes a new object, a list of primitives that differs) is not refused for good: it comes back to
        the arbiter with figures, before the code, because each one mints ids.
      - **W6. What it should cost** (read on the code, not measured; no bound is one of these). `same`: one
        read of each key of the entry, one lookup of the key in the layout, one comparison, no byte per
        object: near its twin. `one` and `all`: the same walk and the writes: under their twin, which leaves
        its comparison at the first leaf that differs, reads the names and walks again. `keys` and `null`: in
        place, so the time above `same` does not follow the size (G4 (d)). `pushpop`, `reverse`, an object
        moved, a `Map` or a `Set` that differs: the general walk, which now costs what the twin's costs plus
        the lookups by name.
      - *Set aside.* The copy made faster or made only on the general walk (a step that adds one row to
        50 000 would still allocate 10 MB, and read from pass 1, not measured, be about 2.5 times its twin
        without `$id`). A comparison first that only answers yes or no, as the twin's `rcSame`: `one`, `keys`
        and `null` would then run the general walk, whose time follows the size (G4 (d)). The entry read once
        without a copy: the names of the part already read are needed when the walk gives up, which is a set
        built on `same` or a second read.
    - **RC13 changes: the entry may be read more than once** (section 5; test 31). *Old rule:* "the entry is
      read once and copied: a getter is read once". *New rule:* the entry is read where it stands, nothing of
      it is kept, it may be read more than once, and an entry whose getters do not answer the same at each
      read is not specified. It is what choice 55 already does with the entries of a container with a schema
      (the names first, then the walk). A developer sees it only through a getter in the data: question 8,
      applied until Daniel answers. *For the Ravioli lane*: the title of V10 ("plain data, read once and
      copied") follows: "plain data, of which nothing is kept"; no test of `representation.test.ts` reads a
      getter.
    - **Tests to change and to add** (the test author; committed alone, red where the code lacks). Changed:
      31 (above). Added to `test/named/free-ids.test.ts`: **67.** "a leaf differs before, in the order of the
      entry, an object named elsewhere. `{ a: { x: 1, y: 1 } }` then `{ a: { x: 2, y: 1 }, b: { $id: <the id
      of the object under a>, x: 1, y: 1 } }`: the object that was under `a` is under `b` and a new object is
      under `a`; a reader of `x`, one of `y` and one of `keys` of the moved object did not run; the same when
      the entry, at the old place, also takes a leaf key away, changes one from a number to a string and
      gives a date another time: the keys of the moved object are those of before in their order, and its
      date is the same object. A list,
      `[{ v: 1 }, { v: 2 }, { v: 3 }]` then `[{ v: 10 }, { v: 20 }, { $id: <the id of row 0>, v: 1 }]`: row 2
      is the object that was row 0 and its reader of `v` did not run, rows 0 and 1 are new objects, the
      objects that were rows 1 and 2 are dead. Each batch and its inverse are replayed by the reference
      applier, and a replica follows" (RC19, RC20, RC22; W3). **68.** "a refused entry after leaves that
      differ: an entry that gives another value to a leaf of the root and of the first row, takes a leaf key
      from the second row, gives it a new one and changes one from a number to a string, and then, further in
      the order of the entry, holds a function, or the same `$id` twice, or the root named below: the code is
      that of the fault, and nothing changed: the snapshot, the hydration, `keys` of each object, `batchId`;
      no reader ran, no listener was called, and the next reconcile is judged against the content of before"
      (RC13; W3). **69.** "the way an entry is read is not seen: each case of tests 44 to 51 again with, in
      the same entry, a leaf that differs in an object that stands before the change and in one that stands
      after it: the objects kept, moved, born and dead and the minted ids are those of the case, the leaves
      are the entry's, the readers that run are those of the case and of the two leaves, the batch and its
      inverse are replayed by the reference applier, a replica follows" (RC19, RC20, RC22; W2 to W4). And
      test 63 fails when its run met no entry in which a leaf differs before an object moved by its `$id`,
      and none refused after a leaf that differs. That is 71 tests for choice 68: 24 for C68a, 47 for C68b.
    - **The order of work from here** (it replaces steps 3 to 7 of the order ruled after the review).
      (1) Now, beside the rest: the test author (31, 67 to 69, the oracle of 63). (2) **The spike, before any
      other line**: a core author who did not write the diff, whose brief opens with the ban "nothing beyond
      W2 without (e), and its call in `freeReconcile`, before the figures are back". In `free.ts` only; the
      copy and the general walk stay as they are behind it; no line of the layouts. (3) **Pass 1b**, on GLaDOS
      (PC2 only if the lane of GLaDOS is held, and then for the whole run: a ratio is taken to the twin of
      its own session): the cases of `g6.js` as they are, `same`, `one` and `all` at 2 000 and 50 000, with
      `$id` and without, modes `time`, `bytes` and `mem`. Bounds: G4 (b) on the 12 combinations, G4 (g) on the
      three cases, G5 (a). One case is added to the bench and reported without verdict: `pushpop` (a row added
      at the end, then taken away), with `$id` and without, which runs the general walk as it stands. A miss,
      run again alone over 14 passes: the figures and a profile of the worst case come back to the arbiter,
      and nothing else is written.
      (4) Inside the bounds: the same author, on the uncommitted tree: W4, W2 (e), LY1 to LY4, the line of
      `emit.ts` and the condition of `apply.ts` given back to their parent. (5) **Pass 2** on GLaDOS: the
      cases of pass 1b; `pushpop` and `reverse`, with `$id` and without, under G4 (b) and (g); `keys` and
      `null` under G4 (d); `fresh keys`, `window`, `wide` and `containers` with their bounds; W and C
      reported. A bound missed: back to the arbiter, nothing is committed. (6) The second review, on the
      uncommitted diff: G1 on the two build folders, W5 line by line, the one read per key of W4. (7) The
      whole suite (known reds: the two of `kill-channels-released`), the judge (G2, G4, G5), then the commit
      of the code.
    - **The Ravioli lane does not wait for C68b.** `restore` and `reset` rest on `container.reconcile` alone,
      and C68a is accepted with its letter closed (measure M: M1 and M2 met,
      `~/dev/_perf-ravioli/bench/results/glados/C68A-MEM-M.md`): lot R5 codes them now, with the `[C68]`
      tests that need RC1 to RC8 only. The representation (the `[C68]` tests that need RC13 to RC27) waits
      for the commit of C68b: nothing of the API it uses changes with this ruling but the sentence of RC13.

    **Questions for Daniel** (what a developer sees; until he answers, the recommendation applies).

    Batch 1:
    1. **The names.** To put a whole container back on a saved state: `container.reconcile(state)`. For a tree
       without schema fed by plain data: `createFreeContainer()`, which gives its creator an `owner` with
       `owner.reconcile(data)` and `owner.container`. Recommended: yes: `reconcile` is the word D7 already uses,
       and none of these is a word of Ravioli (`restore`, `reset`, `representation`).
    2. **A free container is written by its creator only.** The creator keeps the `owner`; the container it gives
       to the others reads, observes and sends its batches, and has no way to write. Recommended: yes: it is
       what makes "nobody but Ravioli writes the representation" true, and it costs nothing.
    3. **The freedom is a kind of container, and `observable()` does not change.** In a free container a key of an
       object comes and goes, may be `null` whatever it held, and may change kind (a number, then a text, then a
       list). `observable()` keeps its rules (a type fixed by the first value). Recommended: yes: a
       representation needs this freedom, and who uses `observable()` loses none of its checks.
    4. **A saved state that carries the id of another root is refused.** `container.reconcile(state)` accepts the
       id of its own root or none. Recommended: yes: a state of another tree given by mistake is then seen at
       once, and the rule can be loosened later without breaking a program.
    5. **A `frozen` field, compared by reference by default, counts as changed when the state went through
       JSON** (it is an equal copy, not the same value): going back to the same state is then a step, with a
       batch, for a model that has such a field. Recommended: yes, as D7 decided for every assignment: the
       same data must not be a change or not by the place it is given to; the field takes `compare: 'content'`.

    Batch 2:
    6. **The order of the keys of an object of a free container is not followed.** The keys it keeps stay where
       they are and the new ones go to the end; the same keys given in another order change nothing.
       Recommended: yes: a JavaScript object does not carry a reliable order (number-like keys come first), and
       following it costs a comparison at every object of every update.

    Batch 3 (added after the review of C68b):
    7. **What `item.$id` reads on an object of a free container is not promised.** `$id` is written in the data
       to name an object; to read it back, the call is `idOf(item)`. In TypeScript `item.$id` does not compile;
       in plain JavaScript it gives the id today, and nothing promises it (the contract said "it reads
       `undefined`" until now). Recommended: yes: promising `undefined` would cost a second object for every
       item, or a change of all the code that must stay fast, for a read that nobody needs. (The other way that
       costs nothing is to promise that it reads the id: set aside, it would make a member of the engine a
       public name for good.)

    Batch 4 (added on pass 1 of G6 of C68b):
    8. **The data given to a free container may be read more than once.** `owner.reconcile(data)` (for
       Ravioli: the object that the representation function returns) is no longer copied before it is
       compared. If the data holds getters, each may be called more than once in one update, and a getter
       that does not give the same answer each time gives a result that is not promised (the contract said
       "a getter is read once" until now). Recommended: yes: that copy, made at every update, is a large part
       of what made an update that changes nothing 3 to 6 times slower than on a declared container, and data
       computed by a function holds values, not getters.

### Added with the decisions of Daniel of 2026-12-20 and 2026-12-21, read again for lot 2 of time travel: the pair (epoch, step), the fork batch, the dated hydration (a contract, no code yet; tests to write: `test/named/epoch-pair.test.ts`, `test/named/epoch-batches.test.ts`, `test/named/epoch-hydration.test.ts`, `test/named/epoch-ids.test.ts`, `test/named/epoch-hold.test.ts`, `test/types/epoch.ts`, `test/replay/epoch-replay.test.ts`)

71. **Contract by the design arbiter (Fable), 2026-12-21, on the decision of Daniel of 2026-12-20 (functional
    question 12: branches are placed by a pair (epoch, step), as in Raft; "(0, 100), then a return to the state of
    step 90, then (1, 91)") and on his go of 2026-12-21 (the pair in batches and in the hydration, `forkFrom` on the
    first batch of an epoch, the dated hydration).**

    **Amended by lot 2 (2026-12-27).** This is the text of `feature/crafter-epoques` at `635f4e9`, brought here as
    the Crafter half of lot 2 of the time-travel contract (`packages/ravioli-next/spec/TIME-TRAVEL.md`, "Lot 2: the
    Crafter half"). Every passage marked **[lot 2]** differs from that text. **[lot 2] Not built (TL23): the option
    `opener`, `container.opener`, `container.origin`, rules WO1 to WO7, rule RV7, decision 8, tests 47 to 59 and
    61.** They return as they are written on that branch the day a layer asks for them.

    **Status: a contract, no code yet.** What Daniel decided is applied as he said it. Every point a developer
    sees that his decisions do not settle is closed by the arbiter, on Daniel's standing rule of 2026-12-21 (no
    question is put to him: his vision is the grid, each point is decided from it and can only be contested): the
    list is "Choices made, open to challenge", at the end of this choice; a rule that rests on one says so,
    "(decision n)", n being its number in that list. The points marked **(arbiter's choice)** are internal: no
    developer sees them.
    **Not part of this choice: the naming of projection semantics.** Daniel set it aside on 2026-12-21: he awaits a
    study of Jean-Jacques Dubray's language. Nothing below names a projection or constrains one.
    The lot is **C71**. It is what Crafter exposes to the link package (`ROADMAP.md`, "The link package": the rows
    "(epoch, step) on batches", "Catch-up", "One writer or several", "The optimistic layer", "Signed steps"), the
    deliverables of `RAVIOLI-NEXT.md`, RS5b.

    **Why.**
    1. **Ravioli carries the pair alone** (RS5, RS5b: provisional). After a jump the batch number of the container
       is no longer the step number (at step 100, back to the state of step 90: the jump is batch 101 and step 91
       is batch 102); nothing a subscriber, a replica or a hydration receives says that a jump happened, nor on
       which pair the instance is.
    2. **The link package orders batches between nodes by the pair**, resumes a node from a dated snapshot, and
       must tell a node's own writes from the writes it replicates. Crafter keeps the fields and their check; the
       link package keeps their use (order, buffer, resend, the answer to a gap).

    **What Daniel decided, as applied here.** The pair, its order, and the example (EP1, EP2); the number that
    restarts after the fork step (EP6, EP13); `BATCH_GAP` judged on pairs (EP13); `forkFrom` on the first batch of
    an epoch, and the pair in the hydration (EP9, EP16); ids that include the epoch (EP19); the undo of a held step
    that gives its number back in the same epoch (EP21); an optional field for a signed hash, turned on later with
    peer-to-peer (EP22); and, from the recommendations of lot R5 applied for the alpha (RS5): a jump takes no step
    number of its own, `reset` lands on 0, every jump that lands opens an epoch, also when nothing differs.

    **Words.** The **pair** of a container is (epoch, step): its **epoch**, a count of the jumps it lived through,
    and its **step number**, which `batchId` already names. A **fork** is the act that opens a new epoch: one root
    transaction that puts the container on a given state and on a given step number (Ravioli's `restore` and
    `reset`; "jump" and "landing" stay Ravioli's words). The **fork step** of an epoch is the step number it starts
    from. The **fork batch** is the batch of a fork, the first batch of its epoch. The **base** of a fork batch is
    the pair its patches apply on: the pair the container had before the fork.

    **A fork of Crafter is the authority's; a local fork is Ravioli's** (added with the consolidation of
    2026-12-21; nothing else of this choice changed with it). `fork` opens an epoch and sends its fork batch, which
    every node that follows the container applies (EP4 to EP14). A node that corrects its own prediction opens no
    epoch and calls no `fork`: it writes patches by ordinary transactions (`applyPatches`, choice 72), and the
    timeline it moves on (the buffer, the position, the branch it left) is kept by Ravioli. A node that looks at its
    past does the same, on the same container: there is no second container and no copy. **[lot 2]** The sentences
    of this paragraph on `instance.stepId` and `instance.position` ("`instance.stepId` is `container.batchId`, as
    everywhere, and only goes up in an epoch; the step of the timeline is Ravioli's `instance.position`, the only
    number that goes back") are replaced by TL16 and TL21 of the time-travel contract: the step is the tick, and
    it goes back with a navigation. **Its last rule stands as it was written: nothing is written below the
    confirmed step without a fork that opens an epoch** (restored on 2026-12-27; in the time-travel contract it is
    `fork()` for an instance that follows nobody, Choice 18, and the bound of `localFork` and `correct`, TL11,
    TL12). Nothing of Crafter knows which case it is in.
    **Such a node follows the authority's fork by a `fork` of its own container**, on the step of the fork batch,
    with the patches of that batch written by `applyPatches`: its pair is its own count, which no `base` names, so
    `applyBatch` would answer `BATCH_GAP`. The epoch it opens is the authority's, and after it its pair and its
    position are one again (`RAVIOLI-NEXT.md`, TL17 and TL18). A replica that only mirrors keeps EP13 and EP14.

    **Signatures** (the names are decisions 2, 3, 4, 7 and 9).

    ```ts
    interface Container<M> {
      readonly epoch: number                    // 0 until the first fork; with `batchId`, the pair (EP1)
      readonly forkFrom: number | undefined     // the fork step of the epoch the container is in; undefined in epoch 0
      fork<R>(fn: (root: Instance<M>) => R, options: ForkOptions): R   // a root transaction that opens an epoch (EP4)
    }
    type ForkOptions = TransactionOptions & { step: number }   // the step number the container lands on

    type Batch = {
      id: number; epoch?: number; origin: string; patches: Patch[]; inverse?: Patch[]   // [lot 2] epoch left out at 0
      forkFrom?: number                         // on a fork batch only: the fork step (equal to `id`)
      base?: { epoch: number; id: number }      // on a fork batch only: the pair the patches apply on
      hash?: string                             // reserved: never written nor read by Crafter (EP22)
    }
    type Hydration = { batch: number; epoch?: number; forkFrom?: number; state: Wire }   // [lot 2] epoch optional
    ```

    The types say what Crafter builds. At run time a batch or a hydration without `epoch` is read as epoch 0
    (EP12, EP17).

    **The pair** (deliverable 1 of RS5b).

    - **EP1. A container is at a pair.** `container.epoch` is a non-negative integer, `container.batchId` is the
      step number; a container created from an `input` or from the defaults is at (0, 0). After every batch a
      container builds or applies, it is at (`batch.epoch`, `batch.id`), **[lot 2]** an absent `epoch` being 0 (the
      branch wrote `epoch` in every batch; it is left out at 0 since alpha.2: A2-B3). Both are plain
      reads, as `batchId` is today: not tracked, without effect, never throwing. The name `batchId` stays, and it is
      the step number again after a jump (decision 7).
    - **EP2. Pairs compare by epoch, then by step; a higher epoch is the newer branch**, whatever the steps: (1, 91)
      is after (0, 100). Inside one epoch the steps are consecutive. Crafter exports no function for it (two
      comparisons of integers).
    - **EP3. What moves the pair.** A step: (e, s) to (e, s + 1) (T24, unchanged). A fork: (e, s) to (e + 1, k)
      (EP6). A batch applied: to the pair of that batch (EP13). The undo of a held step: (e, s) to (e, s - 1)
      (EP21). Nothing else. The epoch of a container never goes down. For whoever is outside the container (a
      listener, a replica, a hydration) the pairs only move forward: this is D5's clock, and where HS16 and section
      4 say "the numbers only move forward", it is read "the pairs".
      **[lot 2]** The paragraph "A published step is never taken back ... its pair is never produced again" is
      replaced by TL16 of the time-travel contract: the step is the tick and goes back with a navigation (Daniel,
      2026-12-22). Whoever needs "nothing changed since" compares the pair, never a step number alone.

    **A fork** (deliverable 2).

    - **EP4. `fork(fn, { step: k, key? })` is a root `transaction(fn, { key })`** in everything this choice does not
      name: what it returns (T2), a refusal (T4, T5), the errors (T13, T14), the nested transactions opened inside
      it, the commit checks (T22), `reconcile` (RC1 to RC9) and every other write (**[lot 2]** `applyPatches`,
      choice 72, among them), `hasNetChange()` (which answers for the model: `false` says that the fork batch will
      have no patch, not that nothing will leave). Called while observers wake it is queued as `transaction` is
      (T26: it returns `undefined`). Called from the function of a computed it throws `TRANSACTION_IN_COMPUTED`
      (T27). **[lot 2]** On a container created with `owned: true`, `fork` is a call of its owner as `transaction`
      is (OW1). Its form, a call of its own beside `transaction` and `hold`, is decision 4.
    - **EP5. At rest, or nothing.** Called while a transaction of the container is open (root or nested, in `hold`,
      in another fork) it throws `FORK_NOT_AT_REST`: nothing is opened, the function is not run, the open
      transaction is not doomed. Called while a step is held it throws `STEP_HELD` before the function runs, and
      the step stays held and undoable. A `step` that is absent or is not a non-negative safe integer is
      `INVALID_VALUE`, the function not run. **The refusals are judged in the order of `hold` (HS3)**:
      `TRANSACTION_IN_COMPUTED`; then `INVALID_VALUE` (the step, a key that is not one) when no transaction is
      open; then, when observers wake, the call is queued and the rest is judged when it runs (a failure then goes
      to `onError`); then `FORK_NOT_AT_REST`; `STEP_HELD` last. (The new code is decision 4.)
    - **EP6. The landing.** When the transaction commits (its function returned something that is not a refusal,
      it is not doomed, the commit checks pass), the container is at **(e + 1, k)**, e being its epoch before:
      whatever k is (below the number it had, that number, a number above, 0), and whether or not anything of the
      model differs. `container.forkFrom` is k. **A fork is not a step and takes no step number of its own**: the
      next step is k + 1 in the new epoch. Nothing compares k with a number the container had, and Crafter does
      not check that the state given is the state any earlier step had: the fork step is what the caller says.
    - **EP7. A fork that does not commit leaves no trace** (T25): refused, failed, doomed or stopped by a commit
      check, it leaves the pair, `forkFrom`, `lastBatch`, the state, the identities and the ids as they were; no
      batch leaves; the next step has the number, the key and the ids it would have had.
    - **EP8. Observers.** One wake phase after the commit, on the net change, with the observers of the atoms the
      fork reported changed (AT4); a fork in which nothing of the model differs wakes no reader of the model. The
      pair is not observable by itself (EP1): a layer that wants readers of its own epoch woken reports an atom
      inside the fork, as Ravioli does for `instance.epoch`.

    **The fork batch** (deliverable 3).

    - **EP9. A fork that commits always has a batch, the first batch of its epoch**:
      `{ id: k, epoch: e + 1, origin, patches, forkFrom: k, base: { epoch: e, id: s } }`, (e, s) being the pair of
      before, with `inverse` when the option is set. `patches` is the net change of the root transaction by the
      emission rule (section 6): the differences between the state of before and the state the fork leaves, and
      **`[]` when nothing differs** (the one batch whose `patches` may be empty; its `inverse` is `[]` too). It is
      built by the rule of every batch (a listener is subscribed, or `alwaysEmit`; the pair moves either way),
      given once to each listener after the commit and before the observers wake, and is `lastBatch` with
      `alwaysEmit`. It is a batch of its own, never merged with the first step of the epoch (decision 1). Example,
      origin `o`, at (0, 100), `c.fork(() => c.reconcile(stateOfStep90), { step: 90 })`, then one step:

      ```json
      { "id": 90, "epoch": 1, "origin": "o", "forkFrom": 90, "base": { "epoch": 0, "id": 100 }, "patches": [ "...the differences..." ] }
      { "id": 91, "epoch": 1, "origin": "o", "patches": [ "...step 91..." ] }
      ```
    - **EP10. Every batch carries its pair.** **[lot 2]** (against "present in every batch, 0 included", decision 3)
      `epoch` is left out when it is 0, as choice 73 shipped it (A2-B3, A2-B4); a fork batch always carries it, its
      epoch being above 0. A batch that is not a fork batch carries neither `forkFrom` nor `base`: the presence of
      `forkFrom` is what says "fork batch". `forkFrom` is the fork step, the number Daniel gave it ("`forkFrom:
      90`"); on a batch it equals `id`. `base` is what `applyBatch` needs and `forkFrom` does not say (decision 2).

    **`applyBatch` on pairs** (deliverables 1 and 3).

    - **EP11. The form is judged first: `BAD_PATCH`, nothing changes.** An `epoch` that is present and is not a
      non-negative safe integer; a `forkFrom` that is not one, or that differs from `id`; `forkFrom` without
      `base`, or `base` without `forkFrom`; a `base` that is not `{ epoch, id }` with two non-negative safe
      integers; an `epoch` that is not above `base.epoch` (a fork never stays in its epoch nor goes back to one).
      A batch that is malformed and out of sequence is `BAD_PATCH`. **[lot 2]** This amends A2-B7: `forkFrom` and
      `base` are read and judged from now on; `hash`, and a field Crafter does not know, still travel unread.
    - **EP12. A batch without `epoch` is of epoch 0** (the batches of the alpha 2.0).
    - **EP13. The expected pair: `BATCH_GAP`, nothing changes** (state, pair, `forkFrom`, snapshot, listeners; the
      undo of a held step stays open: HS8). A replica at (e, s) applies:

      | the batch | the replica at (e, s) |
      |---|---|
      | ordinary, `epoch` e, `id` s + 1 | applies it: (e, s + 1) |
      | fork batch whose `base` is exactly (e, s) | applies it: (`batch.epoch`, `batch.id`) (EP14) |
      | ordinary, `epoch` e, `id` above s + 1 | `BATCH_GAP`: a batch is missing |
      | ordinary, `epoch` e, `id` s or below | `BATCH_GAP`: it holds that batch already |
      | ordinary, `epoch` below e | `BATCH_GAP`, whatever its `id`: a batch of an older branch |
      | ordinary, `epoch` above e | `BATCH_GAP`, whatever its `id`: the replica missed the fork batch of that epoch |
      | fork batch, `base.epoch` e, `base.id` below s | `BATCH_GAP`: the replica is ahead of the base (local steps, or batches the producer did not see) |
      | fork batch, `base.epoch` e, `base.id` above s | `BATCH_GAP`: the replica is behind the base |
      | fork batch, `base.epoch` other than e | `BATCH_GAP`: another epoch (the same fork batch given twice included) |

      So **a new epoch starts at fork step + 1, and that is not a gap**: after the fork batch (1, 90) the replica
      expects (1, 91). One code for every row (decision 5); the message gives the pair the replica is at and the
      pair (and the base) of the batch.
    - **EP14. Applying a fork batch.** One root transaction, as for any batch: the patches are the net change from
      the state at the base to the state of the fork, so the replica lands on that state without holding any
      state of the past (it does not go back by itself, and needs no buffer). The instances the state still names
      are the same objects (RC7). Then the replica is at (`batch.epoch`, `batch.id`), its `forkFrom` is
      `batch.forkFrom`, the observers wake on the net change (nobody when `patches` is empty), and its own
      listeners receive the batch as is. A replica learns the new pair also when the fork changed nothing.
      **[lot 2]** The pair and `forkFrom` have moved when the listeners are called, and the pair is what says that
      the batch was acquired: a fork batch made at the tip has the number the replica already has, and an error of a
      listener or of an observer comes out as it is, never `BAD_PATCH`.
    - **EP15. What Crafter does not do.** It does not order, buffer nor ask again; it does not turn a gap into a
      hydration; it does not drop a batch of an older branch in silence; it does not compare origins. All of it
      is the link package's, which reads `container.epoch`, `container.batchId`, the batch, and the code. A
      replica that wrote locally, by a step or by a fork, moved its pair by itself: **the batch its source sends
      next** is `BATCH_GAP`, as today (section 3, "A replica"; test 27). **[lot 2, amended on 2026-12-27]** (against
      "is no longer at a pair the batches of its source expect") **Nothing more is promised: the pair counts, it
      does not compare contents.** A replica that stepped once by itself from (0, 2) to (0, 3) refuses the source's
      batch (0, 3), and would take the source's batch (0, 4), or a fork batch whose base is (0, 3), on a state the
      source never had; it is so today for an ordinary batch, and a fork batch adds nothing to it. Crafter does not
      detect it and no test asks it to. A replica that is fed is not written by its holder: that rule is the
      holder's (the link package's; in Ravioli the mirrors are fed only, and the container of an instance is
      `owned`). Telling two states at one pair apart is the signed hash, whose name EP22 keeps and which this lot
      does not build. **Limit, stated:** two writers that each open the epoch e + 1
      from the same base build batches that the pair alone does not tell apart; the tie-break by origin
      (`ROADMAP.md`, use case 1) and the signed hash are the link package's, and peer-to-peer is not in 2.0.

    **The dated hydration** (deliverable 4).

    - **EP16. `getHydration()`** **[lot 2]** (against "`{ batch, epoch, state }`" always) is `{ batch, state }` in
      epoch 0 and `{ batch, epoch, state }` above, as A2-B5 has it, the pair the container is at, **with `forkFrom`
      when the container has one** (EP6, EP14, EP17: never in epoch 0). The key `batch` keeps its name (decision 3).
      It throws `STEP_HELD` while a step is held, as today (HS6).
    - **EP17. A container created from it starts at that pair**: `epoch` is `hydration.epoch` (0 when absent: a
      hydration of the alpha), `batchId` is `hydration.batch`, `forkFrom` is `hydration.forkFrom`; it mints
      nothing, and its next default key is the key of the pair (epoch, batch + 1) (EP19), so that it goes on
      exactly as the source would have. **[lot 2]** A hydration of an epoch above 0 that has no `forkFrom` (one that
      alpha.2 accepts) is accepted: `forkFrom` is `undefined`. **What "dated" means**: the hydration holds every
      batch up to its pair on its branch; what such a container applies next is the batch (epoch, batch + 1), or a
      fork batch whose base is (epoch, batch); the batch of its own pair, and any batch of an older branch, is
      `BATCH_GAP` (EP13). `forkFrom` is carried and never judged by Crafter: it tells a node of the link package
      which of the batches it kept from the epoch before are still ancestors (those up to the fork step). Malformed,
      `BAD_PATCH` and no container: an `epoch` or a `forkFrom` that is not a non-negative safe integer, a `forkFrom`
      above `batch`, a `forkFrom` with epoch 0.
    - **EP18. The other containers.** **[lot 2]** (against "carry `epoch` too, always 0") The batches and the
      hydration of an `ObservableContainer` and of a free container build no `epoch` key at epoch 0 and keep the
      read `epoch` (A2-B8); their `applyBatch` follows EP11 to EP13. Neither has the member `fork` nor the read
      `forkFrom` in this lot (decision 10), and their hydration never carries `forkFrom`: the representation
      container of Ravioli keeps its own numbering, which a jump does not touch (RS5b). **How this stands with
      EP14** (stated on 2026-12-27): such a container, as a replica, applies a fork batch on its base and is then
      at its pair, so its read `epoch` moves, and its listeners receive the batch as is, `forkFrom` and `base`
      included. EP14's "its `forkFrom` is `batch.forkFrom`" is of the kernel, one code for every container with no
      test of the kind; a container with a schema reads it and writes it in its hydration (EP6, EP16), these two do
      neither. Test 34 pins the epoch 0 part; no test asks more.

    **Ids** (deliverable 5).

    - **EP19. The default key of a root transaction is the pair it would produce.** In epoch 0 it is the number
      `batchId + 1`, as today: **the ids of a container that never forks are those of today, to the character.**
      In an epoch e above 0 it is the text `<e>.<batchId + 1>`; for a fork it is `<e + 1>.<k>`. The form of an id
      does not change: `<origin>:<key>:<rank>`. Origin `o`: a node made by step (1, 91) is `o:1.91:0`, one made
      inside the fork that landed on (1, 90) is `o:1.90:0`, where step (0, 91) made `o:91:0`. A key given by the
      caller is used as given, in every epoch (**[lot 2]** also when it is the very number the default would use):
      replaying a proposal with its key gives its ids again, and `DUPLICATE_ID` still refuses a step resent while
      its nodes live. The key a fork builds when its caller gave none is a default key: what the landing mints takes
      the next free rank when an id is held (`FREE-RANK.md`, FR9). A fork given `{ key }` stays loud (FR5). The
      tree built at creation keeps the key `0`. (The form is decision 6.) **[lot 2]** This
      replaces A2-B9 and its stated limit. The number in the key is the batch's, `batchId + 1`: on a container that
      Ravioli navigates it runs ahead of the step (ENTORSE 1 of the time-travel contract), and the keys stay unique,
      because inside an epoch `batchId` goes down only at the undo of a held step, whose nodes are dead (HS13 c).
    - **EP20. Why, and what a developer sees.** The check Daniel asked for: without the epoch, two failures. (1) A
      fork to step 0 of a wire state that holds nodes minted under the keys 1 and 2 (a `reset` given a state with
      its ids): the next steps mint `o:1:0`, `o:2:0` again while those nodes live, and are refused with
      `DUPLICATE_ID`. (2) A node made by (0, 91), abandoned by a return to the state of step 90, and a node made
      by (1, 91) would share an id: a later return to a saved state of (0, 95) would reconcile by id the node of
      one branch with the content of the other, and keep its readers on it. With EP19 each pair is produced by one
      committed root transaction in the life of a container (an epoch never comes back; inside an epoch the only
      number given back is the one of an undone held step, whose nodes are dead: HS13 c), so two default keys
      never meet. **Ids do show the epoch to a developer**: `idOf(node)`, `$id` in the wire form and in the
      patches, the segment of a list item in a path. Only for a node minted after the first fork, and "consumers
      never parse them" (section 6) holds. A key the caller gives that equals such a text (`'1.91'`, or the number
      1.91) collides with it as a key 91 collides with a default key. On the default side, a step with no key that
      meets such an id now takes the next free rank (`FREE-RANK.md`, FR1). Under the key given, a held id is still
      `DUPLICATE_ID` (FR5): the caller's to avoid.

    **A held step** (deliverable 6).

    - **EP21. Choice 67 is as it is, read on pairs.** `held.id` is the step number of the held step; `undo()` gives
      that number back **in the same epoch** (HS13 e: `batchId` is `id - 1`, `epoch` and `forkFrom` do not move);
      HS16 reads "a pair that left the container never comes back". A fork is refused while a step is held (EP5)
      and `hold` is refused inside a fork, so a held step never straddles a fork of its own container, and a fork
      is never held nor undone (the roadmap item "a restore which is taken back" stays). A fork batch **applied**
      while a step is held is a received batch like another (HS8): it is applied, it closes the undo, and it
      waits behind the held batch. The rule of HS9 b compares pairs.

    **The hash field.**

    - **EP22. `hash` is reserved** in a batch for the signed hash of a step and of its parent (Daniel,
      2026-12-20). Crafter never writes it, never reads it and never judges it: a received batch that carries it
      is applied by the rules above and given to the listeners as is, the field with it, as any field Crafter does
      not know. Who signs, what is hashed, and what a receiver does with a hash that does not chain are the link
      package's, later (`ROADMAP.md`, "Signed steps"). No batch built by Crafter carries it. (The name is
      decision 9.)

    **Wire format, and compatibility with the alpha 2.0.** **[lot 2]**

    | | built by this lot | an alpha's, read by this lot | this lot's, read by an alpha |
    |---|---|---|---|
    | ordinary batch | `epoch` above 0 only | no `epoch`: epoch 0 (EP12) | alpha.1: `epoch` is not read, applied by `id`. alpha.2: judged on the pair (A2-B6), so applied when the reader is in that epoch, `BATCH_GAP` otherwise |
    | fork batch | `forkFrom`, `base`, `epoch` above 0 | an alpha builds none | judged by `id` alone: `BATCH_GAP` unless k is its next number (then applied as an ordinary batch, the state right, the epoch unknown). An alpha.2 judges the pair: always `BATCH_GAP` |
    | hydration | `epoch` and `forkFrom` in an epoch above 0 | no `epoch`: epoch 0 (EP17) | alpha.1: `batch` and `state` read, the rest not: the container goes on by number, in epoch 0. alpha.2: `epoch` is read too (A2-B5: the container starts at the pair); `forkFrom` is not |
    | ids | epoch 0: unchanged; above 0: the key is the pair | kept as they are | kept as they are (never parsed) |
    | `hash` | never | absent | not read |

    A node that does not judge forks cannot follow a jump: after its `BATCH_GAP` it starts again from a hydration.
    **Two breaks for whoever built on the alpha with Ravioli** (the first was dropped when this choice was brought
    to this branch; restored on 2026-12-27). (1) After a jump `batch.id`, `batchId` and `getHydration().batch` are
    the step number again (RS5b had them go on: batch 101 for the jump, 102 for step 91); **[lot 2]** they stay so
    until the instance navigates in its history, where a navigation batch takes a number (time-travel contract,
    TL16, TL21; ENTORSE 1). (2) A jump in which nothing differs now sends a batch (RS6 sent none). The release
    notes say both.

    **Errors.** One new code (decision 4); the others are reused, and the table of section 7 is amended with the
    code, not before.

    | code | | raised when |
    |---|---|---|
    | `BATCH_GAP` | reused, the rule widened | `applyBatch` of a batch that is not the one the pair expects (EP13) |
    | `BAD_PATCH` | reused | a batch whose `epoch`, `forkFrom` or `base` is malformed (EP11); a hydration whose `epoch` or `forkFrom` is malformed (EP17) |
    | `INVALID_VALUE` | reused | `fork` with a `step` that is absent or is not a non-negative safe integer (EP5) |
    | `STEP_HELD` | reused | `fork` while a step is held (EP5) |
    | `TRANSACTION_IN_COMPUTED` | reused | `fork` from the function of a computed (EP4) |
    | `FORK_NOT_AT_REST` | new | `fork` while a transaction of the container is open (EP5). Nothing is opened, nothing changes, nothing is doomed |

    **The six deliverables of RS5b.** 1 (the pair on the container, its order, `BATCH_GAP` on the pair): EP1, EP2,
    EP13. 2 (a landing for the owner, on (epoch + 1, k), also when nothing differs and when k is the number it has
    or above): EP4 to EP8. 3 (what a replica receives, the first step of the new epoch with no gap, the pair
    learnt when nothing changed): EP9, EP13, EP14. 4 (the pair in the hydration, and a container that goes on
    from it): EP16, EP17. 5 (ids and default keys unique across epochs): EP19, EP20. 6 (the undo of a held step
    as it is): EP21.

    **What Ravioli must change** (with lot C71 coded; its own contract, tests first, by its lane: TL20 to TL23 of
    the time-travel contract take RV1 to RV6 and RV8). **RS5 stays; RS5b goes, replaced by these.**
    - **RV1. The landing is a fork.** `restore` and `reset` open `container.fork(fn, { step: k })` where they open
      `container.transaction(fn)`; the function is the one of RS4. Ravioli no longer counts the epoch:
      `instance.epoch` reads `container.epoch`, and stays observable by the atom it reports in the landing (EP8)
      (decision 7).
    - **RV2. One number again** until a navigation (**[lot 2]**, TL21): `stepId` and `container.batchId` are one
      number after a jump as before it (row 36), with the limit lot R3 left open (a write made outside a step).
      **[lot 2]** On the container of an instance that limit is closed since choice 74: the container is `owned`
      and takes no write outside a step of its owner (OW1, OW4). The sentence of RS5b "the batch number goes on"
      goes, with "two numbers after it".
    - **RV3. RS6, what leaves**: the fork batch, numbered (epoch + 1, k), which says that it opens an epoch
      (`forkFrom`, `base`); **one also when nothing differs** (RS6 said none); `getHydration()` then gives the
      given state under the pair, with `forkFrom`. A replica that applies it is on the same pair (RS5b, third
      point, goes).
    - **RV4. RS7, a landing that fails**: Ravioli gives back its own values (the control states, `lastProposal`,
      the counter of RS14); the pair is Crafter's and did not move (EP7).
    - **RV5. RS3**: `fork` is queued while observers wake (EP4); Ravioli refuses before that, by `activity`, with
      `INSTANCE_BUSY`, as today. RS12 stands: a jump is never held (EP21).
    - **RV6. Ids**: the point "Ids stay unique" of RS5b is EP19; the ids of what a step creates after a jump show
      the epoch.
    - **[lot 2] RV7: not built** (TL23; it rests on `opener`).
    - **RV8. The tests of lot R5 that read a batch after a jump** are re-read by their author on RV2 and RV3: T43
      ("the batch number of the container goes on by one per batch"), T45 ("no batch when nothing differs"), T64
      ("the batch of the jump is batch 4 and the batch of step 2 is batch 5"), and the count of gate G5.11 ("no
      batch" for a `restore` to the state the instance has: it is now one batch without a patch).
    - **Left to Ravioli's own lot, not settled here**: whether a record (`lastProposal`, the journal) carries the
      epoch; what an instance fed by the batches of another shows, and the follower of question 11 of lot R3 (the
      link package's role, `ROADMAP.md`).

    **Choices of the arbiter** (internal, or forced by what is decided; the reasons).
    - **A fork batch of its own, at the fork** (EP9; decision 1). "The first batch of an epoch carries `forkFrom`"
      could be read as the batch of step 91. RS12 has the batch of a jump leave at its commit, before the
      reactions, and deliverable 3 wants a replica to learn the pair when no step follows: so the jump has a batch,
      and it is the first of its epoch.
    - **The fork batch is numbered (e + 1, k)**, the pair the container lands on, so that one sentence holds for
      every batch: after it, the container is at its pair (EP1). Set aside: numbering it (e, s + 1), the next
      number of the branch it leaves (the check would be today's, but there is no step 101: RS5).
    - **`fork` leaves `transaction` as it is.** A call of its own, as `hold` (choice 67): an option read by
      `transaction`, or a write that marks the open transaction, is a test at every commit, and a mark needs a
      savepoint in every nested level. At rest or nothing for the same reason, and because it can be relaxed
      later without breaking anybody.
    - **Refused while a step is held**, although HS8 could carry it (the fork batch waiting behind the held one):
      one rule, nothing to specify about a held step whose epoch closed under it, and Ravioli never does it (RS3).
    - **The key of an explicit transaction takes no epoch** (EP19): the duplicate check of a resent step is by
      key, and a key is the caller's.
    - **Set aside**: an id counter that never goes back, carried in the hydration, in place of the epoch in the
      key (ids would not show the epoch, but the hydration would carry a third number and a key would no longer
      be a step number; Daniel said the ids include the epoch); the epoch as a fourth part of every id (decision
      6); a `forkFrom` checked against the past of the container (it keeps none); a helper `comparePairs`.

    **How it is built** (**[lot 2]** read on the code at `5eccadb`; G1 below says what may differ).
    - Two fields on the kernel, `epoch` (there since choice 73) and `forkFrom`, per container: none on a node, a
      cell, a collection, a channel or an observer.
    - `prepare` builds the batch literal (`core.ts:1093-1107`: only when something was touched, `:1094`, somebody
      receives it, `:1095`, and the patches are not empty, `:1097`; it attaches `epoch` at `:1098-1099`). `seal`
      builds nothing: it takes the number of the batch it is given (`:1248-1252`) and wakes. (Corrected on
      2026-12-27: this bullet and G1 said that `seal` builds the literal.)
    - `begin` keeps the key as it is given (`core.ts:858`, `this.stepKey = key`) and `newId` (`:368`), the only
      reader of `stepKey`, builds the default one when it is `undefined`: the number `batchId + 1` in epoch 0, the
      text `<epoch>.<batchId + 1>` above (EP19): a transaction that mints nothing builds no text.
    - `applyBatch` (`apply.ts:43-55`): the judgment of the pair becomes EP11 to EP13; the test of what was acquired
      compares the pair; the epoch and `forkFrom` of a received fork batch move before the replica's listeners are
      called.
    - `fork` is cold code of its own, as `hold.ts` (a file no engine file imports): it gives `begin` its own key,
      `<epoch + 1>.<step>`, and calls `prepare` and `seal` itself, as `hold.ts:95-104` does. **Between `prepare`
      and `seal`** (restored on 2026-12-27) **it gives the batch its pair** (`id` is the step, `epoch` is
      epoch + 1), **`forkFrom` and `base`, or builds the batch with no patch**: when `prepare` gave none (nothing
      touched, or no net change) and somebody receives a batch (a listener, or `alwaysEmit`), the fork builds
      `{ id, epoch, origin, patches: [], forkFrom, base }` in its own file, with what a batch of `prepare` carries
      under the same options (an empty `inverse`; `lastBatch`). When nobody receives one, none is built: the fork
      clears `net` and sets `batchId` to the step itself. It sets `epoch` and `forkFrom` on the kernel after
      `prepare`, whose commit checks may still refuse (EP7), and before `seal`, so that the listeners and the
      observers that `seal` wakes read the new pair (EP6), and `seal` sets `batchId` from the
      batch as it does for a received one (`core.ts:1248`). `hold.ts` gives a number back (`batchId = id - 1`,
      `hold.ts:323`) and compares numbers where a listener comes back: on pairs.
    - `getHydration` and the creation from a hydration are in `index.ts`.

    **Cost, and the guards of a container that never jumps** (Daniel's rule on declared models: an addition costs
    nothing to whoever does not use it, and nothing on the write path). **[lot 2]**
    - **G1. The same code where it is hot.** No line is added to a write, to `begin`, `prepare`, `wake`, `nested`,
      `track` nor `record`; `fork` is in a file of its own that no engine file imports. What may differ from
      `LOT1`, and nothing else. `core.ts`: the field `forkFrom`; in `begin`, the line that builds the key becomes
      `this.stepKey = key` (a line changed, not added); `newId` builds the default key when it is `undefined`; in
      `prepare`, the two lines that build the literal and attach `epoch` (`:1098-1099`), which may be rewritten so
      that the field is in the literal of a batch of an epoch above 0 (the test `this.epoch !== 0` that is there
      chooses; no test is added, and no other line of `prepare` moves); `seal` where it takes the number of a batch
      (`:1248-1252`). `apply.ts`: the judgment of the pair; the test of what was acquired; the move of the epoch
      and of `forkFrom` of a received fork batch. `hold.ts`: the pair. `index.ts`: the member, the read, the
      hydration. **Ruled on 2026-12-27: the list needs no line for the fork batch that has no patch.** `prepare`
      keeps its conditions (`:1094`, `:1095`, `:1097`) and builds none for it; that batch is built in the fork's
      file, between `prepare` and `seal` ("How it is built"), and is not a line of `core.ts`. If the core author
      finds that `prepare` or `seal` must change for it, it comes back to the arbiter before the code. The reviewer
      checks that `newId` is still the only reader of `stepKey`, and that `batchId` does not move between `begin`
      and the last `newId` of a root transaction. A line needed elsewhere comes back to the arbiter before the
      code.
    - **G2. Not used, not paid.** Against `LOT1`, **every case at 2 000 and 50 000 nodes** (restored on
      2026-12-27), with the judge of `bench/README.md` and the words of `GOFF` 3.6 and 3.9, which are: the range of
      an arm is [min, max] of all its passes; disjoint is `min(lot) > max(parent)`; the bytes of a step are equal
      within `max(8, 0.001 × med(parent))` (the row "G2, G3" of the table of "Lot 2: the Crafter half",
      `TIME-TRAVEL.md:1331`, and G2-off-2 there). No ratio above 1.05 with disjoint ranges; the ranges overlap on
      its six named cases (`step without change`, `root field`, `applyBatch root field`; `empty`, `flat10`,
      `action5` of `nested.js`); a step for which no batch is built allocates no byte more. In epoch 0 a batch that
      is built has no field more than the parent's (against "carries one more field (8 bytes at most)": `epoch` is
      left out at 0, A2-B3), so its bytes are equal.
    - **G3. Used: a constant.** A fork costs the same root transaction by `transaction` plus what does not depend
      on the model nor on the step: the object `base`, three fields (in time, M-fork-1; in bytes, the 64 bytes per
      landing of the relay's ruling, G2-off-2 of the time-travel contract). **Restored on 2026-12-27, as what the
      lot is expected to do and not as an allowance**: a step in an epoch above 0 that mints nothing allocates what
      it allocates in epoch 0; one that mints builds one prefix, as today, a few characters longer (the two of
      `1.`, and each id it mints longer by the same). (Against "No threshold is given […] its figures become the
      anchors": the numbers are fixed before any figure.) **What judges both is the relay's ruling of 2026-12-27**
      (`TIME-TRAVEL.md`, G2-off-2 and M-fork-3): every ordinary step, the steps made after a landing included, is
      held to "equal" against the same step in epoch 0, `EQUAL` or `LESS` within `max(8, 0.001 × med)`; the
      allowance that M-fork-3 had proposed for those steps (8 bytes for the field `epoch`, 8 for the prefix, 8 per
      id) is **not** granted. **Plainly:** the first sentence is expected to hold under the ruling (with a batch
      built, the field `epoch`, 8 bytes at most when it is in the literal, is within the tolerance). **The second
      is not covered by it:** a step that mints after a landing (`push, epoch 1`) is expected to allocate 8 to 24
      bytes more than in epoch 0, which reads `MORE` wherever 0.001 × med is below that. It is then not a pass:
      the case comes back to the relay with its figures, and the relay alone may grant it. The lot can not avoid
      it by code: the ids include the epoch by Daniel's decision (decision 6, EP19). Nobody in the lot reads "a
      few characters longer" as a threshold. **Granted by the relay the same day, before any figure:** a step
      that creates nodes after a landing holds with at most 24 bytes more per node created (`TIME-TRAVEL.md`,
      M-fork-3); every other step stays "equal". New cases in the permanent bench: `root field, fork`; `root field,
      epoch 1`; `push, epoch 1`.
    - **[lot 2] G4 is withdrawn** (A2-B3: `epoch` is left out at 0).
    - **What is a condition.** G1 is checked on the diff and is a condition of the lot. G2 and G3 are read once,
      by a background agent, and reported with the lot; whether a gap blocks follows the acceptance rule in force
      when the lot is judged (the head of this file).

    **Tests to write** (a test author who is not the core author; before the code, committed alone; red today
    because the members do not exist, **but for tests 34 and 35, which pass today and must go on passing**: they
    pin what lot 2 leaves alone (the other containers; the ids of epoch 0). Corrected on 2026-12-27, against "all
    red today". Any other test that passes at the first run, before the code, is reported by the test author with
    its reason, not accepted in silence. None stops the suite from compiling, by a read through `any`). Rig: the
    `Board` of the transaction tests; each case that reads a batch with one listener, with `alwaysEmit` and no
    listener, and with `inverse: true`. "Fork to the state of step n" is `fork(() => c.reconcile(saved[n]), { step:
    n })`, `saved[n]` being `getHydration().state` copied at step n. **[lot 2] 51 tests: 43 as written on the
    branch (1 to 14, 16 to 27, 29 to 33, 35 to 38, 40 to 46, 62), 5 amended (15, 28, 34, 39, 60), 3 new (63, 64,
    65); 47 to 59 and 61 are dropped.**
    - `test/named/epoch-pair.test.ts` (EP1 to EP8):
      1. "a new container is at (0, 0) with forkFrom undefined; three steps: (0, 3); a refused transaction and one
         without net change move nothing".
      2. "fork lands on (epoch + 1, step): below the number it has, on it, above it, and on 0; forkFrom is the
         step; the next step is step + 1 in that epoch".
      3. "fork returns what its function returns; a refusal is returned and nothing moved: the pair, forkFrom,
         lastBatch, the snapshot".
      4. "a fork whose function throws, that is doomed, or that misses a commit check moves nothing; the next
         step has the number, the batch and the ids of the twin that never forked".
      5. "a fork with nothing written lands all the same: no observer of the model wakes, the observers of an
         atom it reported changed wake once".
      6. "a fork that reconciles: one wake phase on the net change, a reader of a field and of an atom runs once;
         the instances the entry still names are the same objects, the others are dead".
      7. "two forks in a row: epochs 1 then 2; the pairs a listener reads, batch after batch, only grow by the
         order of EP2".
      8. "nested transactions inside a fork, kept and abandoned: one landing, and the fork batch of the same fork
         without the abandoned one".
      9. "the step absent, -1, 1.5, NaN, Infinity, 2^53, '3': INVALID_VALUE, the function not run, nothing moved".
      10. "inside a transaction, a nested one, `hold` and another fork: FORK_NOT_AT_REST, the function not run,
          the open transaction goes on and commits as it would have; from a computed: TRANSACTION_IN_COMPUTED".
      11. "while a step is held: STEP_HELD, the step still held and undoable".
      12. "while observers wake it is queued: undefined returned, landed once the phase is over; a queued fork
          that finds a step held goes to onError with STEP_HELD".
      13. "epoch, forkFrom and batchId are not tracked: an autorun that reads them runs at no step and no fork".
      14. "hasNetChange() inside a fork answers for the model; false, the fork lands all the same".
      63. **[lot 2, new]** "on a container created with `owned: true`, `fork` lands and gives its batch as on any
          container; in the new epoch the signal of a `custom` object outside a transaction is still refused
          `WRITE_OUTSIDE_STEP`" (EP4; OW1, OW4).
    - `test/named/epoch-batches.test.ts` (EP9 to EP15, EP22):
      15. **[lot 2, amended]** "no epoch key before any fork, the epoch after; an ordinary batch has neither
          forkFrom nor base".
      16. "the fork batch: id and forkFrom are the step, epoch is one more, base is the pair of before, patches
          the net change, inverse when set; it is lastBatch with alwaysEmit; a listener is called once, before
          the observers".
      17. "a fork in which nothing differs: one batch, patches [] (and inverse [])".
      18. "no listener and no alwaysEmit: nothing is built and the pair moves; a listener subscribed afterwards
          receives the next step as (epoch, step + 1)".
      19. "a replica follows a jump: after each batch (steps, the fork batch, steps) its hydration equals the
          source's, pair and forkFrom included; the instances the fork state names are the same objects on it".
      20. "a replica learns a fork in which nothing differs: pair and forkFrom moved, no observer ran, its
          listeners received the batch as is".
      21. "BATCH_GAP: one case per refusing row of the table of EP13 (seven), nothing changed each time (state,
          pair, forkFrom, snapshot, no listener called); the message gives both pairs".
      22. "after a fork batch to k: (epoch, k + 1) is applied; (epoch, k + 2), the next number of the branch left
          and the fork batch again are BATCH_GAP".
      23. "BAD_PATCH: one case per form of EP11, nothing changed; a batch malformed and out of sequence is
          BAD_PATCH".
      24. "a batch without epoch: applied in epoch 0, BATCH_GAP in epoch 1".
      25. "hash, and a field Crafter does not know, on a received batch: applied, and the listeners receive them
          as they are; a batch Crafter builds has no hash".
      26. "the reference applier replays a fork batch on a JSON copy of the wire form and gives the fork state;
          its inverse gives the state of before".
      27. "a replica that stepped locally, and one that forked locally, refuse the next batch of the source
          (BATCH_GAP) and stay as they are".
      64. **[lot 2, new]** "`applyPatches` inside a `fork`: the patches are written and the fork batch carries
          their net change, with `forkFrom` and `base`; a list that is refused (`BAD_PATCH`) leaves the fork open,
          and what its caller wrote before it lands" (AP1, AP4, EP9).
      65. **[lot 2, new]** "a fork batch at the number the replica has (a fork made at the tip), a replica with no
          `onError` and a listener that throws: what `applyBatch` throws is the listener's error, not `BAD_PATCH`,
          and the pair moved; a listener of the replica reads the new pair and the new `forkFrom` on the replica
          when it is given the fork batch" (EP14).
    - `test/named/epoch-hydration.test.ts` (EP16 to EP18):
      28. **[lot 2, amended]** "getHydration: { batch, state } with no epoch and no forkFrom key in epoch 0;
          { batch, epoch, forkFrom, state } after a fork and steps".
      29. "a container made from it is at that pair with that forkFrom; its next step gives the batch and the ids
          the source gives; it applies the next batch of the source and refuses the last one the hydration holds".
      30. "taken right after a fork to k: { batch: k, epoch, forkFrom: k }; the container made from it applies
          (epoch, k + 1) and refuses the fork batch".
      31. "a hydration without epoch: epoch 0, forkFrom undefined".
      32. "malformed: epoch -1, 1.5, '1'; forkFrom -1; forkFrom above batch; forkFrom with epoch 0: BAD_PATCH, no
          container".
      33. "STEP_HELD while a step is held, in epoch 1 as in epoch 0; after the release the hydration carries the
          pair".
      34. **[lot 2, amended]** "the free container and the observable container build no epoch key, in their batches
          and in their hydration, and accept a hydration without one".
    - `test/named/epoch-ids.test.ts` (EP19, EP20):
      35. "in epoch 0 the ids are those of today: a pinned list on the rig".
      36. "after a fork to k: a node made inside the fork has the key <epoch>.<k>, one made by the next step the
          key <epoch>.<k + 1>".
      37. "a fork to step 0 of a wire state that holds nodes minted under the keys 1 and 2: the next two steps
          create nodes with no DUPLICATE_ID, under ids no live node has".
      38. "(0, 2) abandoned and (1, 2): a node made at (0, 2), a fork to the state of step 1, a node made at
          (1, 2): two ids; a fork to the saved state of (0, 2) gives a node with the first id, and the second
          node is dead".
      39. **[lot 2, amended]** "a key given by the caller gives the same ids in every epoch; resent after a fork
          while its nodes live: DUPLICATE_ID; in epoch 1, a key given as the very number the default would use,
          `batchId + 1`: the id carries no epoch" (`o:8:0` where the default gives `o:1.8:0`).
      40. "a container hydrated in epoch 1 mints at its next step the ids the source mints".
      41. "the same calls on a fresh container of the same origin give the same pairs and the same ids".
      42. "a held step undone in epoch 1: the next step takes its key and its ids, with no DUPLICATE_ID".
    - `test/named/epoch-hold.test.ts` (EP21):
      43. "hold after a fork to k: held.id is k + 1; undo gives back (epoch, k), forkFrom unmoved; no listener
          ever received the batch; the next step is (epoch, k + 1) and a replica applies it".
      44. "release in epoch 1: the batch carries the epoch; the oracle of a release (HS10) against the twin that
          used transaction".
      45. "a fork batch applied while a step is held (a batch made by hand, its base the pair of the held step):
          applied, the undo closed; at the release the held batch, then the fork batch".
      46. "HS9 b on pairs, in epoch 1: a listener that comes back after a number nobody listened to receives no
          batch from before that number".
    - `test/types/epoch.ts`: 60. **[lot 2, amended]** `epoch: number` and `forkFrom: number | undefined` are
      read-only; `fork<R>(fn, options): R` does not compile without `step`; `Batch` and `Hydration` have the
      fields of "Signatures" (`epoch` stays optional); `fork` and `forkFrom` are not members of
      `ObservableContainer`, `FreeContainer` nor `FreeOwner` (the read `epoch` stays on the containers: EP18).
    - `test/replay/epoch-replay.test.ts`: 62. the generator of the replay adds forks to its runs (to the wire
      state of an earlier pair, to an Input without ids, to the state it has; on a number below, equal and
      above), a replica fed by the batches, and a second replica started from a hydration taken in the middle of
      the run. Oracles: after each batch the hydrations are equal, pair and `forkFrom` included; the pairs a
      listener receives only grow (EP2) and are consecutive inside an epoch; no id is minted that a live node
      has; every existing oracle unchanged. The run fails when no fork removed a node, none kept one, and none
      landed above its number (the oracle is not vacuous).

    **Not in this lot.** The order of batches between nodes, their buffer and their resending; the buffer of
    recent steps of D4, whose entries are keyed by the pair, and a way back by the inverse batches; the tie-break
    by origin of two writers that open the same epoch; turning the hash on; a fork that is held or undone; `fork`
    on an `ObservableContainer` and on a free container; a container opened by its owner only beyond `owned`
    (choice 74); AC5; and the naming of projection semantics (the head of this choice).

    **Choices made, open to challenge** (what a developer sees and Daniel's decisions do not settle; each is
    closed by the arbiter from his vision, and the contract above is written on it: the question in plain words,
    the options that were weighed, the one chosen and its reason. None waits for an answer.)
    1. **Does a jump send a batch of its own?** At (0, 100), back to the state of step 90. (a) Yes: one batch,
       numbered (1, 90), carries the differences and `forkFrom: 90`; step 91 then sends an ordinary batch (1, 91).
       (b) No: nothing leaves at the jump; the batch of step 91 carries the differences of the jump, its own, and
       `forkFrom: 90`. **Chosen: (a)**, because a replica must learn the jump when no step follows it, and
       your rule of lot R5 has the batch of a jump leave at once.
    2. **What a fork batch says.** (a) Two things: the fork step, `forkFrom: 90`, and the pair it applies on,
       `base: { epoch: 0, id: 100 }`. (b) `forkFrom: 90` alone: any replica of epoch 0 takes it. (c) As (a), with
       `forkFrom` a pair that also names the epoch the fork step belongs to. **Chosen: (a)**, because
       without the base a replica that missed steps 96 to 100 would apply the differences on the wrong state and
       say nothing; (c) can come later as one more optional field, and nothing in 2.0 reads it.
    3. **The names on the wire.** **[lot 2]** The hydration keeps `batch` and gains `epoch` and `forkFrom`; `epoch`
       is absent when it is 0, in a batch as in a hydration (choice 73 shipped it so, A2-B3, against "every batch
       carries `epoch`, 0 included" chosen on the branch).
    4. **How a jump is asked of Crafter.** (a) A call of its own, `container.fork(fn, { step: 90 })`, only at
       rest: inside a transaction it throws a new code, `FORK_NOT_AT_REST`; while a step is held, `STEP_HELD`. (b)
       The same, reusing `HOLD_NOT_AT_REST` (no new code, a name that speaks of `hold`). (c) An option of
       `transaction`, `{ forkFrom: 90 }`. (d) Another verb: `openEpoch`. **Chosen: (a)**, because it leaves
       `transaction` untouched for whoever never jumps, and an error that names `hold` would mislead whoever
       reads it after a jump.
    5. **A batch that is not the expected one.** (a) Always `BATCH_GAP`, a batch of an older branch included. (b)
       A code of its own for an older branch (`STALE_BATCH`), since the answer differs (drop it, where a gap asks
       for a new snapshot). **Chosen: (a)**, because the link package holds both pairs and decides by
       comparing them; a second code can be added later without breaking anybody.
    6. **What an id looks like after a jump.** (a) `o:1.91:0` (origin, epoch.step, rank); before any jump the ids
       are today's. (b) The epoch in every id, always: `o:0:91:0` (every id of every program changes). (c) No
       epoch in the ids: a private counter that never goes back, saved in the hydration. **Chosen: (a)**,
       because a program that never jumps sees no change, and an id still tells the step that made the node.
    7. **The reads on the container.** (a) `container.epoch`, `container.forkFrom`; `batchId` keeps its name and is
       the step number, after a jump too; Ravioli's `instance.epoch` stays and reads the container's. (b)
       `batchId` renamed (`step`). (c) No `forkFrom` on the container: it is read in the hydration. **Chosen: (a)**,
       because `batchId` is the alpha's name everywhere, and reading `forkFrom` should not cost a copy of the whole
       state.
    8. **[lot 2] Not built** (who opened a root transaction, `opener`: TL23).
    9. **The name of the hash field.** (a) `hash`, a text Crafter carries and never reads. (b) `sig`. (c)
       `signature`. **Chosen: (a)**, because your decision says "a signed hash", and what it holds (an HMAC, a
       signature per peer) is the link package's to say.
    10. **The containers without schema.** **[lot 2, rewritten]** (the branch had: "(a) The free container and
        `observable()` carry `epoch: 0` in their batches and hydration, and cannot jump in this lot. (b) They get
        `fork` too. (c) Their batches carry no epoch.") (a) The free container and `observable()` keep the read
        `epoch`, 0 until a hydration or a fork batch they apply says otherwise, build no `epoch` key at epoch 0
        (A2-B8), and cannot jump in this lot. (b) They get `fork` too. (c) No epoch at all. **Chosen: (a)**, because
        one batch format serves every container, and nothing asks them to jump (the representation of Ravioli is
        computed again, never restored).

### Added with the decision of Daniel to ship the alpha 2.0, 2026-12-21: a snapshot never holds a dead instance, and where the container is (tests to change: `test/named/kill-channels-released.test.ts`; tests to write: `test/named/snapshot-dead-child.test.ts`, `test/named/activity.test.ts`, `test/types/activity.ts`)

The acceptance rule of the alpha, its one memory condition (AM1) and the list "After the alpha" are at the head of
this file; they are Daniel's and are not a numbered choice.

69. **Decided by Daniel, 2026-12-21 (rule (a) of the question left by `29bc175`), contract by the design arbiter
    (Fable).** **`getSnapshot` throws `DEAD_INSTANCE` when it meets a dead instance under a live one**: section 5,
    "User snapshot". Today it checks its root only and returns the data of the dead child, leaving on it readers
    that nothing releases.
    - **What the core author changes** (after the tests; the snapshot walk and nothing on the path of a write):
      the walk checks that each model and each collection it enters is alive, **before** it tracks a read of it,
      and throws the `DEAD_INSTANCE` of that instance. That closes the two leaks of `29bc175` at their source: (1)
      *the collection of a dead node*: the list, the map and the values of the map of a kid killed before its
      parent are no longer reached, so they get no channel; (2) *the grandchild*: a dead node under a live one is
      refused where it is met, so the dead node under it is never reached. The invariant to hold, and to state in
      the code: **no channel is made on a dead instance nor on a collection of one**. If a channel can still be
      made there by another read than a snapshot, it is a finding for the arbiter, not a second fix in the same
      commit. The release made by a child's own `kill` (fixC) stays.
    - **What the test author checks** (before the code, committed alone; red where the code lacks). In
      `kill-channels-released.test.ts`, three tests change: the first (the kid `K` under `P`) catches what the
      computed throws in the release and expects the code `DEAD_INSTANCE`, and its line "the read did create
      channels on the dead kid" goes: `K` has no channel, or none that is alive or observed; the two reds (the
      collections of a dead kid; the grandchild) keep `expectReleased` as it is and add that the read threw
      `DEAD_INSTANCE`, by a helper that keeps the error. In `snapshot-dead-child.test.ts`, by the public API only,
      five tests:
      1. "getSnapshot(parent) called outside any observer from the release of a custom object, the parent alive
         and its child just killed: DEAD_INSTANCE, nothing returned".
      2. "the dead child is an item of a list of the parent, a value of a map of the parent, a model two levels
         down: DEAD_INSTANCE each time".
      3. "the same read made from `onError`, when the container calls it during the commit: DEAD_INSTANCE". The
         author finds the path by which `onError` runs before the parent is killed; if the tip has none, the test
         is not written and the report says so.
      4. "container.getSnapshot() from the same release does not throw: it is the state after the step, without
         what left".
      5. "after the commit: getSnapshot(parent) is DEAD_INSTANCE, the computed of the release throws
         DEAD_INSTANCE at its next get() (choice 50), and a later step on the container wakes its readers as if
         the release had read nothing".
      That is 8 tests: 3 changed, 5 added. What a release that throws does to the commit is not specified by this
      choice: every test catches inside the release.

70. **Decided by the design arbiter (Fable), 2026-12-21, on request K2 of the Ravioli lane (`R3-ARBITRATION.md`,
    sections 2.4 and 12.4; the four tests tagged `[C67]` of `packages/ravioli-next/test/r3-arbitration.test.ts`:
    A16 twice, A21 twice).** **`container.activity`**: section 3, "Where the container is" (AC1 to AC5). Lot
    C67c: the getter and its type, after the tests, with the blocking review; the cost rule is in that heading
    (no engine file changes, nothing is measured). What Ravioli does with the answer is in `RAVIOLI-NEXT.md`, S5c.
    **Tests to write** (a test author who is not the core author; committed alone, red):
    - `test/named/activity.test.ts`:
      1. "at rest: 'rest' on a new container, after a transaction kept, refused, and one that threw, after a
         wake phase, and while a step is held".
      2. "inside a transaction: 'transaction' in a root one, in a nested one, after a nested one is abandoned,
         in `hold`, in a queued transaction when it runs, in a doomed one; 'rest' once the root has returned".
      3. "while observers wake: 'waking' in an autorun woken by a step, in the first run of an autorun, in a
         batch listener, in the onInvalidate of a tracker; 'rest' once the call that woke them has returned".
      4. "from the function of a computed: 'computed' when it is read at rest, inside a transaction and by an
         autorun that wakes; the answer of the caller is back once get() returns, also when the function threw".
      5. "it tells what transaction would do: at a point of each answer, transaction(fn) called next runs at
         once as a root, is undone with the transaction around it, returns undefined and runs after the wake,
         throws TRANSACTION_IN_COMPUTED".
      6. "a read without effect: read in an autorun and in a computed it adds no source (they run as often as
         without it); a transaction that reads it at every point gives the batch, the ids and the wake counts of
         the same one without it".
      7. "of this container only: inside a transaction of one container, in an observer of it and in a computed
         of it, another container answers 'rest'".
      8. "applyBatch: 'transaction' in a hydrate that it calls, 'waking' in a listener given the received batch".
      9. "release() and undo() of a held step throw HOLD_NOT_AT_REST at the three points where the answer is not
         'rest', and not where it is 'rest'" (AC2).
    - `test/types/activity.ts`: the member is the union of the four literals and is read-only (an assignment
      does not compile).
      That is 10 tests: 9 named, 1 of types.

### Added with the lot 2.0.0-alpha.2, 2026-12-22: the step and its epoch in batches and in the hydration (a contract, no code yet; tests to write: `test/named/epoch-format.test.ts`, `test/types/epoch-format.ts`, `test/replay/epoch-format-replay.test.ts`)

73. **Contract by the design arbiter (Fable), 2026-12-22, for the lot 2.0.0-alpha.2 (`ROADMAP.md`, "2.0.0-alpha.2";
    Ravioli's side: `RAVIOLI-NEXT.md`, "2.0.0-alpha.2").** **Status: a contract, no code yet**; the tests come first,
    by a distinct author. No question is put to Daniel (his standing rule): every point is closed here, with its
    reason in one line. The numbers 71 and 72 are taken by the contracts of the branch `feature/crafter-epoques`
    (`635f4e9`: the fork, the fork batch, `opener`, `applyPatches`), a separate track that is not in this lot. This
    choice takes from choice 71 only the format: EP1 (the read), EP12 and EP17 (absent is 0), EP13 without the fork
    rows. **No fork, no `forkFrom`, no `base`, no `opener`, no `applyPatches`, no key that carries the epoch.**

    **Words.** The **step** of a container is its step number, which `batchId` and `batch.id` already name. Its
    **epoch** is a non-negative integer that says which branch of the steps it is on. The **pair** is (epoch, step);
    pairs compare by epoch, then by step. The public numbering is this one pair and nothing else: no "version"
    counter is added (`ROADMAP.md`, "2.0.0-alpha.2").

    **Signatures.**

    ```ts
    interface Container<M> { readonly epoch: number }   // beside `batchId`; also ObservableContainer, FreeContainer
    type Batch = { id: number; epoch?: number; origin: string; patches: Patch[]; inverse?: Patch[] }
    type Hydration = { batch: number; epoch?: number; state: Wire }
    ```

    - **A2-B1. A container is at a pair.** `container.epoch` is a non-negative safe integer; with `batchId` it is the
      pair. A container created from an `input` or from the defaults is at (0, 0). Both are plain reads: not
      tracked, without effect, never throwing (inside a transaction, while a step is held, in a computed). *Why:
      a pair that a hydration carries and that its container cannot say would be half a read.*
    - **A2-B2. Nothing of this lot changes the epoch of a container.** It is the epoch the container was born with:
      0, or the one of its hydration (A2-B5). A step moves (e, s) to (e, s + 1); a batch applied moves it to the pair
      of that batch, which is (e, s + 1) (A2-B6); the undo of a held step gives the number back, (e, s) to (e, s - 1)
      (HS13 e). No member sets the epoch and no batch changes it. *Why: what opens an epoch is a fork, and the fork
      is the other track; Crafter stays atomic and only carries the number.* **[Amended by lot 2 of time travel,
      choice 71]** A fork now changes it: (e, s) to (e + 1, k) (EP3, EP6), and so does a fork batch applied (EP14).
    - **A2-B3. A batch carries its pair: `id` is the step, `epoch` its epoch, and `epoch` is left out when it is 0.**
      A batch built in epoch 0 has exactly the keys of the alpha 2.0 (`id`, `origin`, `patches`, and `inverse` with
      the option): **to the character, a container in epoch 0 builds the batches of 2.0.0-alpha.1.** In an epoch
      above 0 every batch built carries `epoch`, a number. The same holds for `lastBatch`. *Why: a reader must
      read "absent" as 0 anyway (the stored batches of the alpha), so writing `0` buys nothing and would change
      every batch, every test and every byte on the wire of whoever never leaves epoch 0. (Choice 71, decision 3,
      wrote `epoch: 0` in every batch: with A2-B4 both writings are read alike, so that track can keep either.)*
    - **A2-B4. Reading: absent is 0.** In a batch and in a hydration, `epoch` absent (or `undefined`) and `epoch: 0`
      are the same value. Present, it must be a non-negative safe integer: anything else (`-1`, `1.5`, `'1'`, `null`,
      `NaN`, 2^53) is `BAD_PATCH`, judged before the sequence (a batch malformed and out of sequence is `BAD_PATCH`);
      nothing changes, and no container is made from such a hydration. **So a batch and a snapshot of
      2.0.0-alpha.1 are read as they are: they are of epoch 0.**
    - **A2-B5. The hydration.** `getHydration()` is `{ batch, state }` in epoch 0 (the alpha's, to the character)
      and `{ batch, epoch, state }` above. **A hydration of an epoch above 0 is accepted**: the container starts at
      (`hydration.epoch`, `hydration.batch`), mints nothing, and every batch it builds carries that epoch (A2-B3).
      It throws `STEP_HELD` while a step is held, as today (HS6). *Why accepted, although nothing of this lot
      produces one: a node of this lot can then start again from the hydration of a node that forked (the other
      track), which is the only thing such a node can do after a `BATCH_GAP`; refusing it would make the field a
      fiction and leave A2-B6 without a case to test.*
    - **A2-B6. `applyBatch` judges the pair.** After the form (A2-B4), a replica at (e, s) applies the batch whose
      epoch (absent is 0) is e and whose `id` is s + 1, and is then at (e, s + 1). Every other pair is `BATCH_GAP`,
      and nothing changes (state, pair, snapshot, listeners; the undo of a held step stays open: HS8):

      | the batch | the replica at (e, s) |
      |---|---|
      | epoch e, `id` s + 1 | applies it: (e, s + 1) |
      | epoch e, `id` above s + 1 | `BATCH_GAP`: a batch is missing |
      | epoch e, `id` s or below | `BATCH_GAP`: it holds that batch already |
      | another epoch, above or below, whatever its `id` | `BATCH_GAP`: a batch of another branch |

      One code for every row; the message gives the pair the replica is at and the pair of the batch. An alpha
      batch (no `epoch`) is of epoch 0: applied by a replica in epoch 0 as today, `BATCH_GAP` on a replica in an
      epoch above. What to do on a gap (ask again, start from a hydration) is not Crafter's. *Why one code: the
      receiver does the same thing in every row, and reads the two pairs if it wants to know more.*
    - **A2-B7. A received batch is given as it is.** The listeners of the replica receive the very object
      (section 3): a batch received without `epoch` is given without it. A field this lot does not name
      (`forkFrom`, `base`, `hash` of the other track) is neither read nor judged, and travels with the batch. A
      fork batch of that track always has an epoch above the one of the replica it is meant for, so here it is
      always `BATCH_GAP`: **a node of this lot cannot follow a fork; it starts again from a hydration.**
      **[Amended by lot 2 of time travel, choice 71]** `forkFrom` and `base` are read and judged (EP11, EP13,
      EP14); `hash`, and a field Crafter does not know, still travel unread.
    - **A2-B8. Every container.** The container of `createContainer`, an `ObservableContainer` and a free container
      (owner and container) follow A2-B1 to A2-B7: one kernel, one rule. *Why: the check is one function of the
      kernel; an exception would be a second one.*
    - **A2-B9. Ids are untouched.** The default key of a root transaction is `batchId + 1` in every epoch, and an id
      is `<origin>:<key>:<rank>` (section 6). **Stated limit:** a container that goes on, as a writer, from a
      hydration of an epoch above 0 may mint a default id that a node of the state already has (a node minted
      under the same origin and the same number in an earlier epoch): the step is refused with `DUPLICATE_ID`,
      nothing written. Its remedies are today's: another origin, or a key given by the caller. A replica that only
      applies batches mints nothing and does not meet it. The key that carries the epoch is with the fork (choice
      71, EP19), which is what makes a step number come twice. *Why not now: ids are not one of the four points
      of the lot, and the form of that key is not accepted yet.*
      **[Replaced by lot 2 of time travel: choice 71, EP19]** The default key carries the epoch above 0 and the
      stated limit is gone. Tests 12, 15 and 16 of the list below are read again in the same lot: 12, a batch that
      carries `forkFrom` or `base` is judged by EP11 (malformed: `BAD_PATCH`; `hash` still travels); 15, at (3, 7)
      the key of the next step is `3.8`, in epoch 0 it is `8`; 16, the step passes and mints `o:1.1:0`.
      Where a default id is still held, the step now takes the next free rank: see EP19 and `FREE-RANK.md`.
    - **A2-B10. A held step is as it is.** `held.id` is the step number; `undo()` gives it back in the same epoch
      (A2-B2); `getHydration()` and the listeners behave as choice 67 says.

    **Compatibility.**

    | | built by this lot | an alpha.1's, read by this lot | this lot's, read by an alpha.1 |
    |---|---|---|---|
    | batch, epoch 0 | the alpha's keys, no `epoch` | epoch 0 (A2-B4) | the same batch: applied as today |
    | batch, epoch above 0 | `epoch` added | an alpha builds none | `epoch` is not read: judged by `id` alone |
    | hydration | no `epoch` in epoch 0; `epoch` above | epoch 0 (A2-B4) | `batch` and `state` read, the rest not |
    | ids | unchanged | kept | kept (never parsed) |

    **Errors.** No new code. `BATCH_GAP`: the rule widened to the pair (A2-B6). `BAD_PATCH`: an `epoch` that is
    present and malformed, in a batch or in a hydration (A2-B4). The table of section 7 is amended with the code.

    **Cost guard (what must not regress).**
    - **A2-G1. The same code where it is hot.** One field on the kernel, per container: none on a node, a cell, a
      collection, a channel or an observer. No line is added to a write, to `begin`, `prepare`, `wake`, `nested`,
      `track` nor `record`. Where a batch is built (`core.ts`, beside the test of `inverse`) one test of the field;
      in `applyBatch` (`apply.ts`) the form and one comparison more, before the root transaction; the rest is in
      `index.ts`, `observable.ts` and the free container (the read, the hydration written and read). Checked by
      the reviewer on the diff. A line needed elsewhere comes back to the arbiter before the code.
    - **A2-G2. No regression against 2.0.0-alpha.1.** The judge of the split, parent `b7332de` against the lot
      (`bench/README.md`: `ssh glados 'bash -s -- --before b7332de --after <lot> --passes <N> --name alpha2 --detach'
      < bench/judge/judge.sh`, then `judge/judge-agg.js`), every set, at 2 000 and 50 000 nodes: **no `LOSS`**
      (a median ratio above 1.05 with ranges that do not overlap; a `LOSS` is run again alone before it counts).
      The witnesses where a fixed cost per root transaction or per batch weighs most: `root field`, `step without
      change`, `applyBatch` (all), the `crafterSub` and `crafterInv` sets. Bytes: a step in epoch 0 allocates no
      byte more, with or without a batch.
    - **A2-G3. Against MobX.** The record of `FINAL-CHECK.md` run again on the lot (`~/dev/_perf-ravioli/final/
      mobx-record.sh`: `bench.js --variants mobx,crafter --readers 0,1000 --warm 20000 --windows 5 --steps 1000
      --rotate --no-stop`, 5 passes, 2 000 and 50 000 nodes): every row at or under 2× MobX stays there, and the
      two rows known above it (set member, rotating: 2.10× and 2.51×, on the list "After the alpha") are not worse
      beyond the spread of the passes.
    - G1 is a condition of the lot. G2 and G3 are read once, by a background agent, and reported with the lot; a
      `LOSS` blocks the lot until the arbiter has seen it (Daniel, for this lot: no regression against the alpha).

    **Tests to write** (a test author who is not the core author; before the code, committed alone; red where the
    member or the rule is missing). Rig: the `Board` of the transaction tests; "at (e, s)" is a container made from
    `{ batch: s, epoch: e, state }`, the state copied from a twin that took s steps. Each case that reads a batch:
    with one listener, with `alwaysEmit` and no listener, and with `inverse: true`.
    - `test/named/epoch-format.test.ts`:
      1. "a new container is at epoch 0; its batches have exactly the keys of the alpha and its hydration is
         { batch, state }: no epoch key anywhere" (A2-B1, A2-B3, A2-B5).
      2. "created from { batch: 7, epoch: 3, state }: epoch 3, batchId 7; the next step builds { id: 8, epoch: 3 };
         getHydration() gives { batch: 8, epoch: 3, state }" (A2-B3, A2-B5).
      3. "a hydration without epoch and one with epoch 0 give epoch 0, and no epoch key in what is built after"
         (A2-B4).
      4. "a hydration whose epoch is -1, 1.5, '1', null, NaN or 2^53 is BAD_PATCH: no container" (A2-B4).
      5. "a replica at (0, s) applies a batch without epoch and a batch with epoch 0, id s + 1; its listener
         receives the received object as it is" (A2-B4, A2-B6, A2-B7).
      6. "a replica at (3, 7): { id: 8, epoch: 3 } is applied, (3, 8); from (3, 7) again, { id: 8 }, { id: 8, epoch:
         2 }, { id: 8, epoch: 4 }, { id: 9, epoch: 3 } and { id: 7, epoch: 3 } are BATCH_GAP: state, pair,
         snapshot and listeners unchanged" (A2-B6).
      7. "a replica at (0, s) refuses { id: s + 1, epoch: 1 } with BATCH_GAP" (A2-B6).
      8. "a batch whose epoch is malformed is BAD_PATCH, also when its id is out of sequence; nothing changes"
         (A2-B4).
      9. "a source and a replica both made at (3, 7): ten steps of the source applied in order, equal hydrations,
         epoch 3 on both" (A2-B2, A2-B6).
      10. "the epoch never moves: after steps, a refused transaction, a transaction without net change, a held
          step released, a held step undone (batchId back by one, epoch the same) and a BATCH_GAP" (A2-B2, A2-B10).
      11. "epoch is a plain read: an autorun that reads it never runs again; read inside a transaction, in a
          computed and while a step is held, it answers and adds no source" (A2-B1).
      12. "a batch of the expected pair that carries forkFrom, base and hash is applied and given as it is; the
          same fields on a batch of another epoch change nothing to BATCH_GAP" (A2-B7).
      13. "an observable container: creation from a hydration with an epoch, the batches built, applyBatch on the
          pair, the read" (A2-B8).
      14. "a free container: the same, through its owner and its container" (A2-B8).
      15. "ids: at (3, 7) a node created by the next step has the key 8, as in epoch 0" (A2-B9).
      16. "the stated limit: from { batch: 0, epoch: 1 } whose state holds the node o:1:0, a step that creates a
          node is refused DUPLICATE_ID and writes nothing; the same step with a key given passes" (A2-B9).
      17. "alwaysEmit in epoch 3: lastBatch carries epoch 3 and is the object the listener receives" (A2-B3).
    - `test/types/epoch-format.ts`: `epoch` is a read-only `number` on the three containers (an assignment does not
      compile); `Batch['epoch']` and `Hydration['epoch']` are `number | undefined`; a batch literal without
      `epoch` is a `Batch`.
    - `test/replay/epoch-format-replay.test.ts`: "the generated scenarios run on a source made at epoch 5 and on
      its replica: the states of the same scenarios in epoch 0, and every batch carries epoch 5".
      That is 19 tests: 17 named, 1 of types, 1 of replay. **No existing test of Crafter changes**: in epoch 0
      nothing a test can read differs (A2-B3, A2-B5), and the whole suite, the replay included, must pass as it is.
      (Correction after the review of 2026-12-22: true of the runtime tests only; the exact-key type test
      `test/types/free-container.ts` gains `'epoch'` in `ContainerKeys`, as A2-B8 requires.)

    **Choices made, open to challenge.**
    1. **`epoch` left out at 0** (A2-B3), against "always written" of choice 71. The reason is in the rule; the
       other writing costs 10 characters a batch and a change in every stored comparison.
    2. **A hydration of an epoch above 0 is accepted** (A2-B5), against "refused until the fork exists".
    3. **Ids keep their key** (A2-B9), with a refusal that is loud (`DUPLICATE_ID`) where the limit is met.
       **[Replaced]** by EP19, then by `FREE-RANK.md`: with no key the next free rank is taken; the refusal stays
       under a key given only.
    4. **The read `epoch` on the three containers** (A2-B1, A2-B8), against "on the declared container only".

    **Not in this lot** (the track of `feature/crafter-epoques` and of the link package): a fork and its batch,
    `forkFrom`, `base`, the key and the ids that carry the epoch, `opener`, `applyPatches`, the order of batches
    between nodes, their buffer and their resending, a sequence number of transport, a hash.

### Added with the order of Daniel of 2026-12-23: every write goes through the owner of the container (coded in 86de1d1; tests: `test/named/owned-signal.test.ts`, `test/types/owned.ts`, `test/replay/owned-replay.test.ts`)

74. **Contract by the design arbiter (Fable), 2026-12-23, on the order of Daniel: "every write goes through
    Ravioli; a `custom` object changed outside an action must no longer change the state of an instance without
    the step moving and without a line in the journal".** The defect is reproduced by execution on 2.0.0-alpha.2
    (`packages/ravioli-next/test/custom-outside-step.test.ts`, `dd046d9`, red). Ravioli's side is
    `RAVIOLI-NEXT.md`, "The owner of the model" (rules CO1 to CO9). **Status: a contract, no code yet**; the
    tests come first, by a distinct author. No question is put to Daniel (his standing rule): every point is
    closed here, with its reason. This is the choice that choice 68 left to write ("K3", for a container with a
    schema; it was promised there under the number 69, which another contract took since) and the door (b) that
    A2-F6 of Ravioli left open. Nothing is taken from the branch `feature/crafter-epoques` (no `opener`).

    **What the code does today** (read at `53ba18a`).
    - `signal` (`src/slots.ts`): inside a transaction the signal of a `custom` object is a write of it; outside,
      the listener call opens a root transaction by itself (`rootStep`), queued while observers wake. **It is the
      one place where a container writes with no call of whoever holds it**: a batch leaves and the number
      moves, and the layer that holds the container (Ravioli) is told nothing.
    - The object has changed before it signals. Its own state is not in the tree: what Crafter owns is the text
      of the known state (choice 53), and only a write changes it.
    - Giving an object its state back exists already: `hydrate(a copy of the known state)`, called by the
      rollback of a root transaction and by the abandon of a nested one for each `custom` field they wrote (T21;
      `core.ts`, `rollback`), the signals emitted meanwhile ignored, a `hydrate` that throws given to `onError`.
    - Crafter has no read of the state of an object (the protocol is `hydrate` and `subscribe`): it cannot check
      that `hydrate` did what it is for.
    - On an instance of Ravioli, since the read facade (A2-F), `transaction`, `hold`, `applyBatch` and
      `reconcile` are called by Ravioli alone: there, "a transaction is open" and "a transaction of the owner is
      open" are one fact.

    **Words.** The **owner** of a container is whoever created it and keeps it: the `Container` object is the
    handle that writes, as the `FreeOwner` of RC12 is. Crafter keeps no name and no token of the owner and
    compares nothing: the owner is known by the form, and what it does inside its transactions (an action, an
    acceptor) is not Crafter's to know. An **owned** container is one created with `owned: true`.

    **Signature.**

    ```ts
    interface ContainerOptions<M> { owned?: boolean }   // `createContainer` only; default false
    ```

    - **OW1. An owned container opens no root transaction by itself.** Each of its root transactions is a call
      of its owner: `transaction`, `hold`, `applyBatch`, and those of them that a wake phase queued (T26). The
      option is read as `alwaysEmit` is (`true`, and nothing else is); it belongs to the container, not to its
      state: a hydration and a batch do not carry it, and no member reads it. It exists on `createContainer`
      only: an `observable()` container holds no `custom` object but dates, which never signal, and a free
      container holds none and is written by its owner already (RC12, RC30).
    - **OW2. Without the option nothing changes.** A container created without `owned` is the container of
      today, to the line: outside a transaction a signal opens an implicit root transaction, queued in a wake
      phase (section 5, "Custom"). Every existing test of Crafter passes as it is.
    - **OW3. On an owned container, a signal that comes while no transaction is open is judged in this order.**
      1. During a `hydrate` that Crafter calls, and during `subscribe` at an attachment: as today (ignored; the
         known state of the new record).
      2. The object is not the one its field holds any more (replaced, the field set to `null`, its node dead):
         ignored, as today ("Only the object attached to the field signals"). No `hydrate`, no error: that
         object is not the container's any more.
      3. The text of the signalled state is the known text: nothing (OW5).
      4. Otherwise it is **a write outside a step, and it is refused** (OW4).
    - **OW4. A refused signal changes nothing, gives the object its state back, and throws.** In this order:
      - nothing of the container moves: the known state, the snapshot, the hydration, `batchId`, `lastBatch`,
        `held` and its `undoable`. No transaction is opened and none is queued, no batch is built, no observer
        wakes, nothing is doomed;
      - Crafter calls `hydrate` on the object, once, with a copy of the known state: the act of T21, what the
        rollback of a transaction that had received that signal does (a copy parsed from the text for that
        call; the signals emitted meanwhile ignored);
      - the listener call throws a `CrafterError` of code `WRITE_OUTSIDE_STEP`, whose message names the field.
        It is thrown to whoever called the listener: the method of the object, so the code that called that
        method (application code, an observer, a timer of the object).

      *Why it throws: as every write outside a step, the writer learns it at its line and nothing is left for
      later. Why `hydrate` comes first: a caller that catches the error, or an object that swallows what its
      listeners throw, still leaves the object on the known state. Why `hydrate` at all: the object changed
      before it signalled, and the read of a `custom` field gives the object itself; a refusal that left it as
      it is would show a state that the container does not have.*
    - **OW5. A signal of the known state is nothing, wherever it comes.** Outside a transaction as inside one
      (where it already writes nothing): no error, no `hydrate`, no change. So an object that is put back on the
      known state and says so is never refused, and the `hydrate` of OW4 cannot start a loop.
    - **OW6. A state with no JSON text, signalled outside a transaction, is refused as OW4 says**, with
      `WRITE_OUTSIDE_STEP` and not `INVALID_VALUE`: outside a step a write is refused whatever is given (section
      5, "Assigning an entry", "Errors").
    - **OW7. A `hydrate` that throws in OW4 goes to `onError`**, as in a rollback; `WRITE_OUTSIDE_STEP` is thrown
      all the same, and the container is untouched. What the object holds then is not known to Crafter (OW9).
    - **OW8. An object that changes by itself (a timer, a socket, an editor) and signals each time.** Each
      signal is judged alone: refused, one `hydrate`, one throw into the code of the object that called the
      listener. Crafter does not try again, schedules nothing and keeps nothing between two refusals: there is
      no loop and no memory, and the rhythm is the object's. The state of the container never moves; the object
      is put back at each refusal, so what it shows does not advance, and each refusal is an error in the host
      (the uncaught exception of a timer, unless the object catches it). Such a class is used against its
      contract: its path is OW12.
    - **OW9. What is guaranteed, and what is not.** Guaranteed, without condition: what Crafter owns (the known
      texts, so the snapshot, the hydration, the batches, the numbers and the wake-ups) moves inside a
      transaction of the owner and nowhere else. Not guaranteed: that an object obeys `hydrate`. An object whose
      `hydrate` throws, does nothing, or cannot undo what happened to it (bytes that were read, a caret that
      moved) stays ahead of the known state, as it does today after a refused transaction: the read of the field
      gives that object, and the snapshot gives the known state. Crafter cannot see it and marks nothing. It is
      not silent for all that: every later signal of a state other than the known one is refused and thrown, and
      inside a transaction of the owner a signal is compared with the known text as always, so the next write of
      the owner puts both in agreement.
    - **OW10. Inside a transaction nothing changes.** While a transaction of the container is open (root or
      nested, the function of `hold` included), whoever calls the method of the object, a signal is a write of
      that transaction, kept or undone with it (T21). The judgement of OW3 is not on that path.
    - **OW11. Every other moment is outside.**

      | where the object signals, on an owned container | what happens |
      |---|---|
      | inside a transaction: root, nested, the function of `hold` | a write of it, as today (OW10) |
      | during a `hydrate` that Crafter calls: a reception, a reconciliation, a rollback, an abandon, an undo, OW4 | ignored, as today |
      | during `subscribe`, at an attachment | the known state of the new record, as today |
      | at rest: application code, a timer or a socket of the object | refused (OW4) |
      | at rest while a step is held | refused; no root transaction ran, so the held step stays `undoable` (HS8, HS12) and the batches that wait are its own |
      | in a wake phase: a batch listener (those of a `release()` too), an autorun woken by a step, the `onInvalidate` of a tracker | refused at once and never queued; the error is the observer's (section 5, "Autorun errors") |
      | in the first run of an autorun created outside a transaction | refused at once and never queued; thrown to the caller of `autorun()`, with `onError` as without, and `onError` receives nothing: where every error of a first run goes today, and where a field assigned at the same place goes (arbitration of 2026-12-23, below) |
      | from the function of a computed read outside a transaction | refused; the error is the computed's (choice 34) |
      | the object replaced, its field set to `null`, its node dead | ignored, as today; no `hydrate` |
      | between the return of the root function and the wake phase (the commit), and during a rollback | not specified, as today (AC5); this choice changes nothing there |
    - **OW12. The path of a change that an object makes by itself.** The object tells its owner by a channel of
      its own (a callback, an event), and does not call the listener of `subscribe` for it. The owner opens a
      transaction and writes the state there: it calls a method of the object that sets the state and signals (a
      write of the transaction), or it gives the node an entry whose key carries `{ $custom, state }` (the
      object held receives `hydrate`: section 5, "Assigning an entry"). Two things follow for the class: the
      listener of `subscribe` is called from the methods that are called inside a transaction, and from them
      only; and `hydrate`, given the state the object is at, leaves it as it is. Until the owner has written,
      the object is ahead of the known state: a proposal on its way, as the text typed in a field that is not
      sent yet. An owner that does not write it gives the object its state back (`hydrate` with a copy of the
      published state; a signal the object may then emit is the known state: OW5).
    - **OW13. Nothing else changes.** Attachment and release, `CUSTOM_ALREADY_ATTACHED`, dates, the texts and
      their equality (choice 53), T21, HS13 d, the batches, `applyBatch` on a replica (a call of its owner; its
      `hydrate` calls are silent as today). `activity` read inside the `hydrate` of OW4 is what it was at the
      signal (`'rest'`, `'waking'` or `'computed'`): no transaction is open.

    **Errors.** No new code. `WRITE_OUTSIDE_STEP` gains the case of OW4 (the table of section 7): it keeps its
    one meaning, a write while no transaction is open.

    **Cost guard (what must not regress).**
    - **OW-G1. Nothing on the path of a step.** One boolean on the kernel, per container: no field on a node, on
      the record of a `custom` field, on a channel or on an observer. One test of that boolean is added to
      `signal` (`src/slots.ts`), in the branch taken when no transaction is open, before the test of the wake
      phase; the refusal is a function of its own, called from there only. No line is added to `signalWrite`,
      `putSlot`, `begin`, `rootStep`, `prepare`, `seal`, `wake`, `transaction`, `nested`, `hold`, `applyBatch`
      nor to any read. Besides `slots.ts`: the field and the reading of the option (`core.ts`, the constructor),
      the option and its type (`index.ts`). Checked by the reviewer on the diff; a line needed elsewhere comes
      back to the arbiter before the code.
    - **OW-G2. What a signal costs.** Inside a transaction: what it costs today, to the instruction (the new
      test is not on that branch). Outside, without the option: today's path and one read of a boolean, before a
      root transaction is opened. Refused: the `JSON.stringify` that every signal pays already, one comparison
      of two strings, one `JSON.parse` of the known text, one call of `hydrate`, one error object; no closure,
      no root transaction, no batch, no wake phase, and nothing kept afterwards. A signal of the known state
      outside a transaction (OW5): the `stringify` and the comparison.
    - **OW-G3. No regression against 2.0.0-alpha.2.** The judge of the split, parent `53ba18a` against the lot
      (`bench/README.md`, as A2-G2), every set, at 2 000 and 50 000 nodes: **no `LOSS`**. The witnesses: `custom
      signal`, `custom replace object`, `custom read (100)`, `root field`, `step without change`. Read once, by
      a background agent, and reported with the lot; a `LOSS` blocks the lot until the arbiter has seen it.

    **Tests to write** (a test author who is not the core author; before the code, committed alone; red where
    the option is missing). Rig: a `Gauge` class as in the reproduction (`n`, `set(n)` that sets and signals,
    `hydrate` that records its calls and their arguments); a model `Panel` with `title`, `hits`, a `gauge`
    field, a nullable `spare` field of the same class and a child node that holds a third one. Containers are
    created with `owned: true` unless the title says otherwise, with one batch listener and `inverse: true`.
    "Unchanged" reads the snapshot, the hydration, `batchId`, `lastBatch` (with `alwaysEmit`), the batches
    received and the run counts of an autorun and of a computed that read the field.
    - `test/named/owned-signal.test.ts`:
      1. "without the option: a signal outside a transaction opens a root transaction, one batch, batchId + 1; in
         an autorun it is queued and has its own batch" (OW2; green today, it guards the default).
      2. "owned, at rest: gauge.set(42) throws WRITE_OUTSIDE_STEP and the message names the field; everything
         is unchanged; hydrate was called once on that object with the known state, gauge.n is back, and the
         objects of the two other fields received nothing" (OW3, OW4).
      3. "the state given to hydrate at a refusal is a copy: not the signalled object, not the frozen published
         state, not frozen; writing in it reaches nothing" (OW4).
      4. "a signal of the known state outside a transaction: nothing is thrown, hydrate is not called,
         everything is unchanged; the same members in another key order are another state: refused" (OW5).
      5. "a state with no JSON text (undefined, a function, a cycle, a BigInt) signalled outside a transaction:
         WRITE_OUTSIDE_STEP, one hydrate, unchanged" (OW6).
      6. "inside a transaction, in a nested one and in the function of hold, gauge.set is a write of it: one
         replace in its batch; a transaction refused afterwards gives the state back; batches and hydrate calls
         are those of a twin created without the option" (OW10).
      7. "in a wake phase (an autorun woken by a step, a batch listener, the onInvalidate of a tracker): the
         call throws inside the observer; onError receives WRITE_OUTSIDE_STEP once, and without onError the
         caller of the transaction does; in the first run of an autorun, autorun() throws it to its caller,
         with onError as without, and onError receives nothing; nothing is queued: batchId is that of the
         step, and no batch comes after the wake" (OW11; corrected by the arbitration of 2026-12-23: the first
         run was asked to go to `onError`).
      8. "from the function of a computed read at rest: get() throws WRITE_OUTSIDE_STEP, unchanged" (OW11).
      9. "while a step is held, at rest: refused; held.undoable stays true; undo() returns true and the state
         is that of before the held step; in a second run, release() gives the batch of the held step and no
         other" (OW11; HS8, HS12).
      10. "the hydrate calls of Crafter stay silent: an object that signals from inside hydrate, during a
          rollback, an abandon, a batch received, a reconcile, an undo and the hydrate of a refusal: nothing is
          thrown, nothing is written; a state signalled during subscribe is the known state of the record"
          (OW3).
      11. "an object that left its field (replaced by another, the nullable field set to null, its node
          removed) and signals outside a transaction: nothing is thrown, hydrate is not called, unchanged"
          (OW3).
      12. "hydrate throws at the refusal: onError receives what it threw, once; WRITE_OUTSIDE_STEP is thrown
          all the same; unchanged; the next transaction commits" (OW7).
      13. "an object that changes by itself: 100 signals of 100 states, each caught: 100 refusals, 100 hydrate
          calls, batchId as before; a transaction called next runs at once and its batch is batchId + 1 with
          its own patch only" (OW8).
      14. "an object whose hydrate does nothing stays ahead: the read of the field gives the object with its
          own value, the snapshot gives the known state; the same state signalled again outside is refused
          again; signalled inside a transaction it is a write, one replace" (OW9).
      15. "the path of OW12: the object changes by itself and calls its own callback, not the listener:
          nothing is thrown and the container is unchanged; a transaction that calls gauge.set(state) with
          that state: one replace, hydrate not called; the same value set again outside a transaction is
          nothing" (OW5, OW12).
      16. "a replica: an owned container made from a hydration applies the batches of its source (hydrate, no
          signal back, nothing thrown); a signal of its object outside a transaction is refused, and the next
          batch of the source is applied with no BATCH_GAP" (OW1, OW13).
      17. "the option is true or nothing: owned given as false, undefined, 1 and 'yes' (through any) is the
          container of test 1" (OW1).
      18. "the doors of the owner are untouched: a scripted run of transaction, hold with release and with undo,
          applyBatch, reconcile, create and a transaction queued in a wake gives, on an owned container and on
          its twin, the same batches, ids, snapshots and run counts" (OW1, OW13).
      19. "activity read inside the hydrate of a refusal: 'rest' at rest, 'waking' in an autorun" (OW13).
    - `test/types/owned.ts`: `owned` is an optional `boolean` of the options of `createContainer`; it is not an
      option of `createFreeContainer` nor of `createObservableContainer` (does not compile); `Container` has no
      member `owned`.
    - `test/replay/owned-replay.test.ts`: "the generated scenarios run on a container created with `owned:
      true`: the states and the batches of the same scenarios without the option". (The generator signals inside
      steps; a scenario that signals outside one comes back to the arbiter with its seed, and is not repaired in
      passing.)
      That is 21 tests: 19 named, 1 of types, 1 of replay. **No existing test of Crafter changes** (OW2).

    **Choices made, open to challenge.**
    1. **An option at creation, and no token.** The brief proposed a mark of the owner (a token given at
       creation and at each root transaction, or the `opener` of choice 71). A token is a test at the entry of
       every root transaction (the lines that G1 of choices 66 and 67 keep identical) and a secret to keep;
       choice 68 said it already: "the owner is a handle, not a flag, a key or an option" of each call. Here the
       handle is the container itself, and the option only takes away the one transaction that nobody called.
       Whoever hands an owned container out hands the handle out: Ravioli hands out a facade (A2-F).
    2. **It throws at the listener call**, against a report to `onError` alone (the writer would not learn it at
       its line, and a field assigned at the same place throws) and against a signal dropped without a word.
    3. **The object is given its state back**, against leaving it as it is (the read of the field would show a
       state that the container does not have, with nothing said afterwards).
    4. **Refused at once in a wake phase**, against the queue of today (a queued write is a root transaction
       that nobody called: the very defect).
    5. **No mark "diverged"** on the field or on the container, **and the read of the field stays the object**,
       against a read that would give the last known state: Crafter cannot tell when an object obeyed `hydrate`
       (no read of its state), so the mark would be set and cleared on a guess; what Crafter owns never
       diverges, and OW9 says what stays the object's.
    6. **A signal is not kept for the next transaction of the owner**: the write would land in a step whose
       author did not ask for it.
    7. **`WRITE_OUTSIDE_STEP`, no new code**: it is that fault. **The name `owned`**: the word of RC12 and of K3.
    8. **A state with no JSON text is `WRITE_OUTSIDE_STEP` outside a transaction** (OW6), against `INVALID_VALUE`
       first: the place is judged before the value, as for every write.
    9. **A signal refused in the first run of an autorun is thrown to the caller of `autorun()`, as every error
       of a first run** (arbitration of 2026-12-23, after the Opus review of the uncommitted code; it corrects
       the row of OW11 and test 7, which sent it to `onError`). *Why: a refused signal is a write outside a
       step and goes where a field assigned at the same place goes (choice 2 above; `root.hits = 1` in a first
       run throws `WRITE_OUTSIDE_STEP` to the caller of `autorun()`, with `onError` or not); one rule for the
       first run and no error that is told apart from the others; nothing is silent, the writer learns it at
       its line.* Two other ways were refused. **An exception for the refusal alone** (the code reviewed: a
       `catch` in `autorun()` and a module-level `WeakSet` of the errors made by the refusal): a line outside
       the places of OW-G1, a state shared by every container (a container without the option that has an
       `onError` would take the refusal thrown by another one), and two destinations for one fault. **One rule
       for every error of a first run, sent to `onError`**: it changes a container created without the option
       (against OW2), and `test/named/autorun-first-run-throws.test.ts` (44, 45, 48, 49) pins the throw to the
       caller of `autorun()` on a container that has an `onError`. So this choice adds nothing to choice 41:
       the rule of a first run stays what the code does, and the day it is written for every error the
       refusal follows it with nothing to undo. The first run of an autorun created inside a transaction
       happens in the wake phase of that transaction: an error of that wake, as today.
       - **Code.** `autorun()` (`src/core.ts`) is as at `53ba18a`: no `catch`, no import of `ownedRefusals`.
         `src/slots.ts`: no `ownedRefusals`; `refuseSignal` throws the `CrafterError` it makes, and keeps
         nothing. OW-G1 stands as written: `slots.ts`, the constructor of `Core`, `index.ts`.
       - **Test** (a test author who is not the core author; committed alone, before the code).
         `test/named/owned-signal.test.ts`, test 7 only: the title is the sentence above; for the kind "the
         first run of an autorun", with `onError` as without, the call of `autorun()` throws the
         `WRITE_OUTSIDE_STEP` (`refusal(error)`) and `r.errors` is empty. Its other assertions stay: `batchId`
         and the batches received are those of before (no step), the snapshot holds the known state, one
         `hydrate`, `gauge.n` is back. The three other kinds are unchanged. Still 21 tests; no other test
         changes, in Crafter or in Ravioli (no test of Ravioli signals from a first run).

    **Not in this lot.** A mark of who opened a root transaction (`ROADMAP.md`, the link layer; choice 71). A
    read facade built by Crafter for an owned container (Ravioli's is A2-F). The marker `{ $custom, state }`
    assigned straight to a `custom` field (today it is read as a key of the entry of the node, and through
    `reconcile`). A read of the state of an object, by which a `hydrate` could be checked. A signal that
    another object emits during a `hydrate` (ignored, as in every `hydrate` Crafter calls). The commit and the
    rollback (AC5).

### Part of the time-travel contract (`packages/ravioli-next/spec/TIME-TRAVEL.md`), 2026-12-26: `applyPatches`, the one member Crafter gives to the history kept by Ravioli (a contract, no code yet; tests to write: `test/named/apply-patches.test.ts`, `test/types/apply-patches.ts`, `test/replay/apply-patches-replay.test.ts`)

72. **Contract by the design arbiter (Fable), written on 2026-12-21 on Daniel's vision of the triplet (branch
    `feature/crafter-epoques`, never merged), read again on 2026-12-26 against the code of `dev` at
    `2.0.0-alpha.5` and brought here.** The number is the one it was given then. **Choice 71 of that branch
    (`fork`, the fork batch) is not in this lot: it returns as the Crafter half of lot 2 of the time-travel
    contract** (ruling of the relay, 2026-12-26: the step and the epoch stay in batches and hydrations, so a
    fork of Ravioli is a fork of Crafter; `TIME-TRAVEL.md`, TL16), and is read again against the code of its
    day when that lot opens. Its `opener` does not return: it is replaced by `owned`, choice 74, and by
    Ravioli's read facade.
    **Status: a contract, no code yet.** No question is put to Daniel (his standing rule). The lot is **C72**:
    one member. It is the Crafter half of lot 1 of the time-travel contract, coded and reviewed before the
    Ravioli half.

    **Why one member.** Daniel's vision: Crafter is atomic (it knows no action, no history, no branch), and
    everything that can live in Ravioli lives there. A history is built above Crafter with what Crafter has
    (batches with their inverse, the hydration, transactions) and one member more: a way to write a list of
    patches inside a transaction. `applyBatch` cannot serve: it opens its own root step and judges the pair of
    the batch (`apply.ts:34-56`), where Ravioli must write the patches, its control states and its step number
    in one transaction, on a container whose count of batches is its own.

    **What changed since 2026-12-23.**

    | The text of 21 to 23 December | Now | Reason |
    |---|---|---|
    | AP1: "inside a transaction (root or nested, in `hold`, in `fork`)" | `fork` is removed | Crafter has no `fork` |
    | AP6: the free container keeps `applyBatch` only | Unchanged for this member; the free owner gains `writeStep` on the views branch (`feature/projections-l3`, RC31), which applies patches then lands an entry: another member, the same kernel code | The views' shared write |
    | Nothing on several calls in one transaction | AP8 is added, with tests 20 and 21 | The checks of one list are per call (`apply.ts:72-73`, `:235`, `:248`, `:309`, `:314`): a rewind over several steps is one call per step, never one merged list; and an id removed in a transaction is held until its commit (`build.ts:252`, `core.ts:1109-1111`) |
    | AP4: "the required node fields of the nodes born in it" are left to the commit, which answers `REQUIRED_SLOT_VACATED` | The call judges the nodes born in it and answers `BAD_PATCH` | The commit makes that check for a received batch only (`core.ts:1073-1081`): a local transaction would let the node live |
    | AP7: "choice 71, a fork of Crafter is the authority's" | Removed from this lot | Choice 71 comes with lot 2 |
    | Line references of `core.ts` | `transaction` and its guard of a computed: `core.ts:531-532`; a write outside a step: `core.ts:359`; `Core.applyPatches`: `apply.ts:67`, with one caller, `apply.ts:49` | The files moved |
    | Test 11: "inside `hold` and inside `fork`" | "inside `hold`" | Crafter has no `fork` in this lot |

    **Arbitrated on 2026-12-26, after the tests were committed (`2a04297`), on the reading of an Opus
    contradictor and of the test author.** AP8 is rewritten on what the kernel does (no change of the kernel),
    AP4 on the nodes born in the call. **Tests 15, 18 and 20 change**; the other eighteen stand.

    **Signature.**

    ```ts
    interface Container<M> {
      applyPatches(patches: ReadonlyArray<ReadonlyPatch>): void   // a write of the open transaction (AP1)
    }
    ```

    `ReadonlyPatch` and `ReadonlyBatch` are `Patch` and `Batch` with every field and list read-only, by the types
    alone (a `Patch` is a `ReadonlyPatch`, a `Batch` a `ReadonlyBatch`); `value` keeps its type.

    - **AP1. `applyPatches(patches)` is a write of the open transaction, and nothing else.** Called inside a
      transaction of the container (root or nested, or in `hold`, **[lot 2]** or in `fork`), it applies the patches in their order, as
      `applyBatch` applies those of a batch (the same code: `Core.applyPatches`, `apply.ts:67`). It opens no
      step, has no number, builds no batch of its own: what it wrote leaves with the net change of the root
      transaction, by the emission rule, with the inverse when the option is set. The observers wake once, at
      the commit of that root transaction.
    - **AP2. Outside a transaction it throws `WRITE_OUTSIDE_STEP`**, as any write does, also while observers
      wake (a write is never queued). **In the function of a computed it throws `TRANSACTION_IN_COMPUTED`**,
      judged first: the call opens a nested transaction (AP4) and takes the guard of `transaction`
      (`core.ts:532`).
    - **AP3. It checks no pair.** It takes patches, not a batch: no `id`, `epoch` nor `origin` is read, and the
      pair of the container moves by the root transaction only (one step, T24). The caller answers for the state
      the patches apply on. It takes the `patches` of a batch to go forward and its `inverse` to go back.
    - **AP4. All or nothing, by a nested transaction that the member opens.** `Core.applyPatches` writes as it
      goes; the member wraps it in a nested transaction: a patch that is malformed or does not apply (a path
      that is not there, a value its schema refuses) abandons it, nothing the call wrote stays, and the
      enclosing transaction is not doomed: its caller decides. **Every error raised inside the call comes out
      as `BAD_PATCH`**, with the message of the inner error, as `applyBatch` does (`apply.ts:50-55`). An
      argument that is not an array is `INVALID_VALUE`. An empty array writes nothing.
      **The nodes born in the call are judged by the call, at its end**: a node that the list added and whose
      required node field is empty when the list is over makes the call throw `BAD_PATCH` ("required field …
      is empty at the end of the list"), and nothing of the call stays. It is the check that the commit makes
      for a received batch, and for it alone (`core.ts:1073-1081`): in a local transaction nothing else would
      stop that node, and no write of Crafter can make one. The check is the member's own code, on the nodes
      the call built; the commit is not changed.
      **The other check of a received batch is not made**: a reference is nullified as in a local step, never
      refused (`core.ts:1083`). What the commit refuses for any transaction (`REQUIRED_SLOT_VACATED` for a
      required field of a living node that the list emptied, `DANGLING_REFERENCE`) refuses the whole root
      transaction, under its own code.
    - **AP5. Identities are those of `applyBatch`.** A node a patch names by an id that lives is that object; a
      node that a patch adds is built from the wire value of the patch, under the `$id` it carries, and nothing
      is minted for it. **So an inverse patch gives the content back, not the object**: a node that a step
      removed and that the inverse puts back is a new instance under the same id, and the readers that held the
      old one hold a dead node. **By kind** (read on the code of 2026-12-22; the tests pin each line). An
      `opaque` field is never given its old object back: an inverse patch sets the declared `create()` value,
      or `null` if the field is nullable, or leaves the current value if it is neither; a node put back by an
      inverse holds `create()` or `null` in each `opaque` field. A `frozen` value comes back by identity while
      the batch is held in memory, as a copy after JSON. A `custom` field keeps its current object, given the
      old state: a replaced object is not restored. A date is a new object; a reference is found again by id.
    - **AP6. Read on the container with a schema only.** `ObservableContainer`, `FreeContainer` and `FreeOwner`
      do not have it.
    - **AP7. What Crafter does not do.** It keeps no batch, no inverse, no state of the past; it does not know
      that the patches go back in time, nor on which step of whose timeline the container is. A container that
      wrote by `applyPatches` wrote locally: it is no longer at a pair the batches of its source expect
      (`BATCH_GAP`), and following its source from there is its owner's work.
    - **AP8. Several calls in one transaction compose as the steps they came from.** Each call judges its own
      list: the rules "an id is not removed and added again in one batch" and "an id is not added and removed
      in one batch" are rules of one list (`apply.ts:235`, `:248`, `:309`, `:314`), and their record starts
      empty at each call (`apply.ts:72-73`). So, in one transaction, an id that one call added may be removed
      by a later call; the batch that leaves is the net change of the transaction. This is how an owner goes
      back over several steps in one transaction: one call per step, the newest first, never one merged list.
      **An id that the open transaction removed cannot be added again in it**, by the same call or by a later
      one: a removed node keeps its id until the commit, where it dies (`core.ts:1109-1111`, `:1161-1165`),
      and a node is not built under an id that is held (`build.ts:252`). The call that adds it throws
      `BAD_PATCH` and writes nothing (AP4); the enclosing transaction is not doomed. **The owner then commits
      what it wrote and gives that list as the first write of a new transaction**: the id is free there, and
      the node put back is a new instance (AP5). Two steps of a history that remove a node and add one again
      under the same id are thus crossed in two transactions, in either direction. It needs an id that the
      application gives twice: an id that Crafter mints is never given again.
      **The kernel is not changed.** Taking the id back inside the transaction would change the index of ids
      on the path of every removal, and what one net change may hold (the emitter never writes an id "removed
      and added again": `apply.ts:235`). It can come later: it changes a number of batches, and an identity
      that AP5 does not promise.

    **Errors.** No new code. `WRITE_OUTSIDE_STEP` and `TRANSACTION_IN_COMPUTED` (AP2), `BAD_PATCH` for all that
    the call refuses (AP4), `INVALID_VALUE` (AP4): all reused.

    **Wire format.** Nothing changes: no field is added to a batch nor to a hydration.

    **Cost.**
    - **AP-G1. Not used, not paid.** One method on the facade (`index.ts`) over code that exists; the check of
      the nodes born in the call (AP4) is in that method. Byte-identical to the parent's: every engine file,
      `apply.js` and `core.js` included. No field on the kernel, on a node, on a batch. Checked by the reviewer on the diff and on the two build
      folders; it is the condition of the lot.
    - **AP-G2. Used: what `applyBatch` costs for the same patches**, less the pair check, plus one nested
      transaction. One case in the permanent bench, `applyPatches root field`, read beside `applyBatch root
      field`; no threshold is given before a first measure, which becomes the anchor.

    **Tests to write** (a test author who is not the core author; before the code, committed alone). Rig: the
    `Board` of the transaction tests, a listener, `inverse: true`.
    - `test/named/apply-patches.test.ts`:
      1. "inside a transaction: the patches of a batch taken on a twin are written; one batch leaves, numbered
         by the container, its patches the net change".
      2. "outside a transaction: WRITE_OUTSIDE_STEP, nothing changed".
      3. "the inverse of the last batch: the hydration state equals the state saved before that step; the
         batch number went up by one, never down".
      4. "three steps taken back in one transaction, one call per step, the newest first: one batch, one wake
         phase, the state of three steps before".
      5. "back, then forward by the same patches: the state of the head again, the ids unchanged".
      6. "a node removed by a step and put back by its inverse: the same id, another object; a reader of the
         old object holds a dead node".
      7. "a patch that does not apply, third of five: BAD_PATCH, the first two are not written, the enclosing
         transaction goes on and commits what it wrote before the call".
      8. "not an array: INVALID_VALUE; an empty array: no write, hasNetChange() unmoved".
      9. "an opaque field under an inverse patch: with `create`, a new value of `create()`; nullable without
         it, null; neither, the current value stays; a node put back holds `create()` or null in each opaque
         field, never the old object".
      10. "in a nested transaction that is abandoned: nothing stays; in one that is kept: it stays".
      11. "inside `hold`: written; `undo` of the held step takes it back".
      12. "after it, the next batch of the source is BATCH_GAP; the container is at its own pair".
      13. "observers: one wake at the commit of the root transaction, on the net change; patches that cancel
          each other wake nobody".
      16. "in the function of a computed read inside a transaction: TRANSACTION_IN_COMPUTED, nothing written;
          from an observer while observers wake: WRITE_OUTSIDE_STEP, nothing queued" (AP2).
      17. "an inner error that is not BAD_PATCH (a value the schema refuses, a `custom` state its class
          refuses): BAD_PATCH with the inner message, the nested transaction abandoned, the enclosing one not
          doomed" (AP4).
      18. (rewritten on 2026-12-26) "the checks of a received batch: a removal whose `nullify` reference stays
          is nullified where `applyBatch` of the same patches answers BAD_PATCH; a node added with an empty
          required node field: the call throws BAD_PATCH, nothing of it stays, and the enclosing transaction
          is not doomed" (AP4). The first half stands as committed. The second half, on the `Holder` of the
          committed test: inside the transaction the call is made in a `try`; its error has the code
          `BAD_PATCH`; the transaction then returns normally (no `REQUIRED_SLOT_VACATED`); the list is empty,
          no batch left, `batchId` is 0.
      19. "a frozen value under an inverse patch: the same object while the batch is in memory, an equal copy
          after JSON; a custom field: the same object, hydrated with the old state" (AP5).
      20. (rewritten on 2026-12-26) "two steps, the first removes the todo X, the second adds a todo under the
          id of X: the two inverses given as one list: BAD_PATCH; taken back by two calls in one transaction,
          the second call throws BAD_PATCH and writes nothing, the transaction commits the first call (the
          state after the first step, one batch); the second inverse, first in a new transaction, applies: the
          state before the two steps, X under its id as a new instance, one batch more" (AP8). The part on one
          list stands as committed. Then: in one transaction, `applyPatches(second.inverse)`, and
          `applyPatches(first.inverse)` inside a `try` whose error has the code `BAD_PATCH`; after the commit
          the wire state equals the one saved after the first step, the node put back by the second step is
          dead, three batches left in all. Then a transaction with `applyPatches(first.inverse)` alone: the
          wire state equals the one saved before the two steps; the todo at the head has the id of X, lives,
          and is neither the first X nor the second; four batches, `batchId` 4.
      21. "two steps, the first adds the todo Y, the second removes it: taken back in one transaction by two
          calls, the state is the one before the two steps and no batch leaves (no net change); forward again
          by two calls (the patches of the first, then of the second): the same" (AP8).
    - `test/types/apply-patches.ts`: 14. `applyPatches(patches: ReadonlyArray<ReadonlyPatch>): void` is a member of
      `Container`, not of `ObservableContainer`, `FreeContainer` nor `FreeOwner`.
    - `test/replay/apply-patches-replay.test.ts`: 15. the generator keeps every batch of a run with its
      inverse; at random points a twin made from the hydration goes back k steps, one call per step in one
      transaction, and forward again by the patches. Oracles: at each stop its hydration state equals the state
      the source had at that step; its batch number only grows. The run fails when no stop went back over a
      removal. (Amended on 2026-12-26, AP8: the walk cuts where the kernel asks. A call that throws
      `BAD_PATCH` when it is not the first of its transaction ends that transaction, which commits, and its
      list is given again as the first call of a new one; a call that throws as the first of its transaction
      fails the run. The oracles are judged when the whole walk is over. In the committed file this is the
      helper `walk`, lines 78 to 91.)

      That is 21 tests: 19 named (1 to 13, 16 to 21), 1 of types (14), 1 of replay (15).

    **Settled by reading the code (2026-12-26).** A root transaction does not take an id that an earlier write
    of the same transaction removed: the node keeps its id until the commit (`core.ts:1109-1111`,
    `:1161-1165`) and `fromWire` refuses an id that is held (`build.ts:252`). AP8 states it as the contract;
    test 20 pins it; the owner cuts its transaction there (`TIME-TRAVEL.md`, TL10). Test 21 (added, then
    removed) is expected green on the member written as one method over `Core.applyPatches`.

    **Choices made, open to challenge.**
    1. **One member, named `applyPatches`.** Daniel said "applyPatch"; the plural is the name the kernel
       already has and the argument is a list. Set aside: `applyBatch(batch, { unchecked: true })` (a batch has
       a pair, and an option that turns its check off is a second meaning for one call).
    2. **A write inside a transaction, not a call that opens its own step.** The caller (Ravioli) must write
       the patches and its own values in one step; a call with a step of its own would make two batches.
    3. **All or nothing by a nested transaction** (AP4). Atomic is the word of the vision; half a list written
       would leave a state no step ever had.
    4. **No read-only mode is added to Crafter.** A detached state is the container of the instance itself,
       which Ravioli moved back by `applyPatches`; nothing of Crafter knows it. Read-only is Ravioli's gate
       (`TIME-TRAVEL.md`, TL10b), and Ravioli's facade refuses the name `applyPatches` as it refuses
       `transaction` (`CONTAINER_READ_ONLY`).
    5. **No silent replay.** A replay is made of ordinary steps, each with its batch and its wake; what must
       stay silent (reactions, saves) is silenced by Ravioli, which owns them.
    6. **Every error of the call is `BAD_PATCH`, as in `applyBatch`** (AP4). What the commit refuses afterwards
       keeps its own code: it is the root transaction's, not the call's.
    7. **A call from a computed is `TRANSACTION_IN_COMPUTED`** (AP2). The member opens a nested transaction, so
       the rule of `transaction` is its rule.
    8. **Of the two checks of a received batch, the call makes one** (AP4; 2026-12-26). The nodes born in the
       list are judged by the call, `BAD_PATCH`: *a list is one whole as a batch is, the member will write
       lists that come from another node, and a node with an empty required field is a state no write of
       Crafter makes.* Set aside: leaving it to the commit under `REQUIRED_SLOT_VACATED` (the first text: the
       commit does not make that check for a local transaction, and making it there changes `core.js` for
       every transaction). References stay nullified: that is the rule of a local write, and the member is one.
    9. **The rules of one list stay rules of one call** (AP8). *Why: a batch is one net change, where an id
       added and removed is a fault of its author; several calls are several steps, where it is the history
       itself.*
    10. **No change of the kernel for an id removed and added again in one transaction** (AP8; 2026-12-26).
        *Why: Crafter stays atomic and this lot pays nothing in the kernel (AP-G1); the owner has a way that
        costs one batch more; the case needs an id given twice by the application.* Set aside: giving the id
        back at the removal (the index of ids on the path of every removal, and a net change that would hold
        an id removed and added again, which no batch of Crafter may); reviving the removed node under its id
        (an identity rule of its own, to study with the emitter).

    **Not in this lot.** `applyPatches` on the containers without schema; an origin of ids per transaction; a
    declared read-only container; `fork` and the fork batch (choice 71 of the branch `feature/crafter-epoques`:
    lot 2 of the time-travel contract; AP1 then reads "or in `hold`, or in `fork`" again).
