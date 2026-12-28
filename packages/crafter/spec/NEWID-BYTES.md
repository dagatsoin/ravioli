# newId bytes: after a landing, a step that mints builds its key as strings of its own

By the design arbiter (Fable 5.2), 2026-12-28. Written on the code of `82502cc` (head of the free-rank lot),
branch `fix/crafter-newid-bytes`. **Read, nothing run.** Source: `~/dev/_perf-ravioli/TT-LOT2-RULINGS.md`,
the sitting on `86d9cc4` and its owed list; figures from `tt-lot2-measures/unpacked-fix-all/out/agg.md`.

**Amended the same day**, after the contradiction (Opus, on `5c2718c`: pass with changes, the design
stands): NB2 (where the fields are declared, the order of the tests), the limit of section 3 on a batch
number that is not a number, what "mints" is, NB-T4 split, NB-T5, how G-NB-2 (b) reads an `UNRESOLVED`,
`readonly origin`, and what the lot keeps per container.

**Status.** A small defect lot, asked by the relay: the 48 bytes of `newId`, nothing else. Order: this
contract; the tests, by another author, red on `82502cc`, committed; the code, reviewed on the uncommitted
diff, then committed; the gate later, on PC1. It merges after the free-rank lot and lot 3.

## 1. The defect and its cost

`newId` (`core.ts:394-399`) builds the prefix of the ids at the first id of each root step. With no key, in
an epoch above 0, the line is `${escapeId(origin)}:${escapeId(String(`${epoch}.${batchId + 1}`))}:`. The
inner text is built for itself, then copied into the prefix: two strings that nothing keeps (`1.`, then
`1.7`), 24 bytes each while the key has at most 8 characters. Epoch 0 does not build them.

Lot 2's figures (PC1, `86d9cc4`, bytes per operation of `push / pop`, where one operation in two mints one
id), `push, epoch 1` against `push / pop`, the relay's bound being 24:

| Case | Epoch 0 | Epoch 1 | Extra | |
|---|---|---|---|---|
| `crafter`, 2 000 nodes | 2018 | 2051 | 32.20 | `MORE` |
| `crafterSub`, 2 000 nodes | 6500 | 6536 | 35.83 | `MORE` |
| `crafter`, 50 000 nodes | 1780 | 1792 | 12.02 | holds |
| `crafterSub`, 50 000 nodes | 6289 | 6302 | 12.76 | holds |

The arbiter's cause, confirmed by the probe on PC2 (35 to 42 B per operation on a push alone): "about 48 B
of intermediate strings per id". Accepted for lot 2's merge as missed, with this lot owed. Why the extra is
12 at 50 000 nodes is not explained by reading; nothing below rests on it.

**Who pays.** A step with no key, in an epoch above 0, that mints: Crafter used alone, and an instance of
Ravioli whose history is off, after a landing. From lot 3 a step of an instance whose history is on carries
a key given (`FREE-RANK.md`, section 4): it never takes this path.

## 2. The rule

- **NB1. The head.** The kernel keeps the text that comes before the batch number in such a prefix:
  `<escaped origin>:<epoch>.` (`o:1.`). Under the default key, in an epoch above 0, the prefix of a step is
  `head + (batchId + 1) + ':'`: two concatenations, no nested template, no `String(`, no call of `escapeId`.
  Three strings fewer than today per step that mints (`1.`, `1.7`, `o:`); one is left (`o:1.7`). The text
  of the batch number is made as today, and is not counted here nor in NB4.
- **NB2. Built late, checked where it is read.** Two fields on the kernel, and these names are part of the
  contract (the tests read them): `idHead: string`, first `''`; `idHeadEpoch: number`, first `0`, the epoch
  the head was built for. `newId` uses the head when `idHeadEpoch === epoch`; else it builds it, out of line
  (one method of the kernel), and writes both. **No writer of `epoch` clears anything**: the five places that
  move the epoch (`fork.ts:78`, `apply.ts:96`, `index.ts:152`, `:449`, `observable.ts:95`) are not touched,
  so none can be forgotten. Epoch 0 never reads the head, so `0` is a safe first value.
  - **Where they are declared.** In the body of the class `Core`, each with its initializer (`idHead = ''`,
    `idHeadEpoch = 0`), beside `idPrefix` and `idRank` (`core.ts:256-260`). Forbidden: a declaration with
    `!:` and no initializer; the out-of-line method being the one that creates them. *Every kernel has one
    shape from its construction, whatever its epoch: the rule of M-fork-3, applied to the kernel.*
  - **The order of the tests in `newId`.** First `stepKey === undefined && epoch !== 0`, then the tag
    (`idHeadEpoch === epoch`). So epoch 0 and a key given read neither field.
  - **`origin` becomes `readonly`** (`core.ts:233`; its one write is in the constructor, `:369`). A word of
    the type, no emitted line: the compiler then holds what section 4 stands on.
  - **What is kept, declared.** Two fields on every kernel (16 bytes per container, in every epoch), and the
    head itself on a container that minted under the default key above epoch 0: one string, 24 bytes while
    it has at most 8 characters, replaced at the first such mint of a later epoch. Nothing per step.
- **NB3. Built only by what needs it.** A container that stays in epoch 0 never builds a head. Neither does a
  key given, nor a landing (its key is handed to `begin` as a text, `fork.ts:39`: a key given for `newId`),
  nor a step that mints nothing. So a landing allocates what it allocates today.
- **NB4. Never more strings than today, on any step.** The step that builds the head (the first default mint
  of an epoch) allocates five strings before its first id (`o:`, `o:1`, the head, `o:1.7`, the prefix);
  today it allocates five (`1.`, `1.7`, `o:`, `o:1.7`, the prefix). Every later one allocates two.
- **NB5. The rest of the line stays.** In epoch 0, and under a key given in any epoch, the prefix is built by
  today's template, same tests, same strings (its epoch arm goes: that branch is no longer reached above 0).
  After the first id of a step, an id is `prefix + rank`, as today. The form of the branch is the coder's;
  the reviewer reads it (G-NB-1).

## 3. What does not change

- **Every id, to the character, where the batch number is a number.** The key `<epoch>.<n>` is then the
  text of two numbers and a dot: it holds no `\` and no `:`, so `escapeId` returns it as it is, and the head
  can hold its first half unescaped. A number joined by `+` and one written in a template give the same text.
  - **Outside the contract: a hydration whose `batch` is not a number.** The epoch is checked (`epochOf`);
    `batch` is copied as given (`index.ts:156`, `:451`, `observable.ts:107`). With `batch: 'x:'` in epoch 1
    the id is `o:1.x\:1:0` today and `o:1.x:1:0` after. The type `Hydration` says `batch: number`
    (`index.ts:34`); such a container is already outside it, and the lot does not escape the number again to follow it (that call is
    what NB1 removes). No test pins either text. Checking `batch` at the hydration is not this lot's.
- **A step that mints nothing**: no line of `begin` changes (`:900-904`); `newId` is not called.
- **Batches**: no literal of a batch, no file that builds one. Lot 2's rule stands (one literal per batch
  kind, no field added after it; `test/named/batch-shape.test.ts` stays green, untouched).
- `freeRank`, `landing`, `stepKey`, `idPrefix`, `idRank`, the counter given back at an abandon; FR1 to FR11.
- The wire form, a hydration, the error codes; no line of `fork.ts`, `apply.ts`, `index.ts`, `observable.ts`,
  of `packages/ravioli-next/src`, of `packages/projections/src`. No field on a node, a cell, a collection.

## 4. Determinism

**It holds, and nothing is added to it.** The ids a root step mints are a function of the origin, the key
(for the default one: the epoch and the batch number), the order of the mints, and the ids held
(`FREE-RANK.md`, section 4). The head is a pure function of the origin and the epoch. The origin has one
writer, the constructor (`core.ts:369`); the epoch is compared at each use (NB2). So a container that
landed, one hydrated in that epoch, and one that received the fork batch build the same head, and replay
the same steps to the same ids. A stale head would need an origin that changes: there is no such write.

## 5. The tests to write (before the code, by another author)

New: `packages/crafter/test/named/newid-head.test.ts` (jest; it reads `c.core`, as
`held-id-index-internals.test.ts` does; epoch 1 is reached by `fork(() => {}, { step: 0 })`, as in
`batch-shape.test.ts`). **"Mints"** is a step with no key that pushes one new node into the tree: one id,
and a net change. *The batch number moves only on a net change (`core.ts:1307-1311`): a `create` whose node
is left unattached mints an id and leaves the number where it was, so the next key would be the same.*
**"A head planted"** is `core.idHead = 'X:9.'` written by the test after a first mint in epoch 1,
`idHeadEpoch` left at 1. The header says which tests are red on `82502cc`.

- NB-T1 [NB1; **red**] the planted head. Origin `o`, epoch 1. A first mint: `o:1.1:0`. A head planted. The
  next mint is `X:9.2:0`: the prefix was read from the head, not built again. On `82502cc` it is `o:1.2:0`.
- NB-T2 [NB2; **red**] the text and its epoch: after the first mint in epoch 1, `idHead` is `o:1.` and
  `idHeadEpoch` is 1. With the origin `a:b\c`: `a\:b\\c:1.`, and the id is `a\:b\\c:1.1:0`.
- NB-T3 [NB3; **red**] nothing built where nothing is needed: `idHead` is `''` and `idHeadEpoch` is 0 after
  steps that push a node in epoch 0 (with and without a key), after a landing that pushes one (with and
  without a key), after a step under a key given that pushes one in epoch 1, after a step with no key in
  epoch 1 that mints nothing.
- NB-T4 [NB2; **red**, by its reads of the head] the head follows the epoch, three scenarios. (i) A head
  planted, then a second landing, then a mint: `idHead` is `o:2.`, `idHeadEpoch` is 2. (ii) A container
  made from a hydration in epoch 2 at batch 3, then a mint: `o:2.`, 2. (iii) A replica (origin `r`) that
  applied a fork batch, then mints: `r:<its epoch>.`, its epoch.
- NB-T4p [NB2; pins, green before and after] the ids of the same three scenarios, in tests of their own so
  that the red of NB-T4 is seen to be the head's: (i) `o:2.1:0`; (ii) `o:2.4:0`; (iii) `r:<its epoch>.<its batch + 1>:0`. After the code,
  (i) is what shows that a head built for another epoch is not used.
- NB-T5 [section 3; pins, green before and after] ids to the character. **Epoch 0, default key**: three
  nodes pushed in the first step are `o:1:0`, `o:1:1`, `o:1:2`, and one in the next step is `o:2:0` (no test
  of `deterministic-ids.test.ts` pins these texts: they are pinned here). Epoch 1: three in one step share
  the prefix (ranks 0, 1, 2); the default key in epochs 1, 2 and 10; a key given in epoch 1, a number, a
  text, a text with `:` and `\`, the text `1.2` itself; a mint that meets a held id takes the next rank.
- NB-T6 [section 4] twins: A lands and mints; B is made from `A.getHydration()` taken after the landing,
  same origin; the same three minting steps on both give equal hydrations and equal batches after each.

**Why the planted head, and not a heap reading.** Lot 2's note says "red bytes test first". A heap reading
in a test depends on the tier the code runs at and on the collector: lot 2's own sitting read optimiser
state in these very figures. The planted head is red for the right reason (the text is built again at every
step), reads no engine internals, and cannot flake. The bytes are judged by the gate, on the machine made
for it. Counting calls of `escapeId` or `String` needs a hook in `src`, and a template calls neither.

## 6. The gate (rules fixed before any figure)

Crafter's own gate on PC1, as G-FR ran it (`FREE-RANK.md`, section 7, read by
`~/dev/_perf-ravioli/FREE-RANK-GATE-RULINGS.md`: the words `EQUAL`, `LESS`, `MORE`, `UNRESOLVED`,
`tol = max(8, 0.001 × med(parent))` bytes per step, `LESS` reported and not a miss, the reruns). **Parent P:
the commit of `dev` that holds the free-rank lot and lot 3**, which this branch takes before the measure (its
hash is written here then: **P is `06ec49b`**). *Each lot pays for its own lines.* If `git diff 82502cc P -- packages/crafter/src`
is not empty, this file is read again by the arbiter first.

- **G-NB-1. By reading, on the diff.** Only `core.ts` changes in `src`: `newId`, two fields, one method out of
  line, the word `readonly`. NB1 and NB5 are checked by counting the concatenations of each branch; NB2 by
  the two initializers in the class body and the order of the tests. Nothing of `begin`.
- **G-NB-2. The line of the lot: bytes, `push, epoch 1`**, variants `crafter` and `crafterSub`, 2 000 and
  50 000 nodes, run as lot 2's M-fork-3 ran its Crafter cases (a process per arm, alternating). Two readings:
  (a) on the lot, `push, epoch 1` against `push / pop`: `extra <= 24` bytes per operation on the four cases
  (the relay's bound of 2026-12-27, which the table of section 1 misses twice);
  (b) the lot against P on `push, epoch 1`: `LESS` on the two cases at 2 000 nodes, `LESS` or `EQUAL` on the
  two at 50 000. *A lot that does not allocate less on its own line has no reason to merge.*
  Forecast, not a threshold: 72 B less per push, 36 per operation.
  **An `UNRESOLVED` at 2 000 nodes, fixed here before any figure.** It is to be expected for `crafterSub`:
  on `86d9cc4` the ranges of `push, epoch 1` were 19 B wide (`crafter`) and 33 B wide (`crafterSub`), a
  process holds a level of its own, and `LESS` asks `max(L) < min(P)` for a gain forecast at 36. On these two cases
  `EQUAL` is `|d| <= tol` alone: the second half of `EQUAL` in `GOFF` 3.6 (overlap, narrow parent) is not read at 2 000
  nodes on this line, first passes and rerun, so such a pair is `UNRESOLVED` (`NB-READING-RULING.md`, 1). It is run
  again as G-FR's rulings say; if it stays `UNRESOLVED`, the case holds when the three are true: (a) holds
  on that case; `d = med(L) − med(P) <= −18`; `max(L) <= max(P)`. *The one number that is new, declared:
  18 is half the forecast. Two of the three strings gone read −24, one alone −12: it tells them apart.*
  Otherwise, and for an `EQUAL` or a `MORE` at 2 000 nodes, it is a miss. An `UNRESOLVED` at 50 000 nodes is
  read as G-FR's rulings read one (`max(L) <= max(P) + tol`, to the relay with the figures).
- **G-NB-3. Everything else: equal.** G-FR-2 (time: no `LOSS`, every set) and G-FR-3 (bytes: `EQUAL` or
  `LESS`) as they are written, against P; `root field, epoch 1` among the bytes cases (it mints nothing).
  `crafterSub types x8 create` stood `UNRESOLVED` in G-FR by the parent's own levels; if it stands so again it is
  read as `NB-READING-RULING.md`, 2.
- **No Ravioli sitting.** No line of `ravioli-next` changes. `abc.js`, `B <label>: push alone` under
  `--epoch 1`, may be printed with no verdict.
- **A miss** suspends the merge and comes back to the arbiter with the figures. Suites: the whole of
  Crafter's, green on a PC, with the new tests. Nothing is run on the Mac.

## 7. Files touched, and the three other items of lot 2's owed list

- `packages/crafter/src/core.ts`: `newId`, its comment, two fields, one method, `readonly` on `origin`.
- `packages/crafter/test/named/newid-head.test.ts` (new). This file. No line of `API.md`, no release note:
  nothing an application sees.

Not in this lot, because none is the same place of code:

- **The fork key built only when an id is minted** (`fork.ts:39`). A line of `fork.ts`, paid once per
  landing, read by another line of the gate (G2-off-2, landings). Building it late undoes what FR9 ruled and
  pinned (the text is handed to `begin`; FR-T13 to FR-T20). Its own item.
- **`forkFrom` inside the `getHydration` literal** (`index.ts:184-189`). A read of the public API, off every
  step path; its test is a shape test, as `batch-shape.test.ts`.
- **F2** (`emit.ts`, `after` and `keys` added to a patch after its literal). Patches, not ids; lot 2 already
  ruled "its own item later, red shape test first".

## 8. Decided by the arbiter

1. One head per epoch, tagged with its epoch, built at the first default mint (NB2). *A head built at the
   landing would cost bytes on a line that had no margin; a head cleared by the writers of `epoch` is five
   places to keep right.*
2. Epoch 0 and the keyed path keep today's line (NB5). *The relay asked for the 48 bytes. The same idea
   would save the string `o:` on every minting step of epoch 0 and of a keyed step, by the same reading;
   it changes the line every mint of the alpha runs. A later item, to decide on the figures of this lot.*
3. The red test is the planted head (section 5). *The most stable; the bytes belong to the gate.*
4. The line of the lot must read `LESS` where lot 2 missed (G-NB-2). *Lot 2's words; one number is new,
   the −18 that reads an `UNRESOLVED` at 2 000 nodes, declared there with its reason.*
5. A batch number that is not a number is outside the contract (section 3). *Escaping it again would put
   back the call the lot removes, for a container the type `Hydration` does not allow.*
6. The two fields are born with the kernel (NB2). *One shape of `Core`; a field added by the method that
   builds the head would give a second one to every container that landed.*

Nothing here is a product choice for Daniel: no id changes, and an application sees nothing.
