# Incremental projections of Ravioli 2.0 (`packages/projections`): contract

> **In 2.0.1.** Views ship in 2.0: `view`, `rowId` and `rowKey` from `@warfog/ravioli-next/views`, built on
> `@warfog/projections`, both published on npm, with the lint rules in `@warfog/eslint-plugin-ravioli`. This file is
> the design record of the engine and of the views: the status lines, lots, rulings and questions below are kept as
> they were written, and a later amendment holds over an earlier text. What ships is the minimum version (`VW15`):
> `with`, `join`, `where`, `map`, `orderBy`, `count`; `sum` and `groupBy` are refused with a message. The user
> documentation is the README of `@warfog/projections`; where this file and the published code differ, the code
> decides.

Status: part "Engine" written 2026-12-20 by the design arbiter for lot L2 of `IVM-2.0-PLAN.md`, **revised the same
day after Daniel's decisions of about 19:50 and the two that followed** (below). The parts "Output" (L3), "API" (L4)
and "Safeguards" (L5) are written with their lots. Order of the lot: this contract, then the tests (red) by a test
author, then the code by a coder who never edits a test, then the blocking review of the uncommitted diff.
**Revised 2026-12-25 by a contract delta of eighteen points, written before any test of L2** (the table "The delta
of 2026-12-25" below). L2 is built in three reviewed lots, each with its tests before its code: **L2a**, the copy of
a source; **L2b**, the operators, the flush, the lifecycle and the container adapter; **L2c**, modifying a running
chain, and the check (section 19 says which test file belongs to which).
**The part "Output" (L3) was written on 2026-12-26, on the code of L2b4 and before any test of L3**: the sink that
writes the rows of a projection into a node of the representation, clauses `SK1` to `SK36`, in three lots (L3a,
L3b, L3c); the table "The contract of L3" below names its rulings. **The same day, on the relay's instructions,
three working rulings (M1 to M3, provisional, to show Daniel before any merge)** add `SK37` to `SK40` and a
fourth lot, L3d: the joint write of the projections and of the part the transformation writes, with one method
asked of Crafter, and a named test that no version ships red.
**The part "Declaration" (L4) was written the same day, on the relay's order, before any test of L4**: what the
developer of an app writes to declare a projection, and what he gets, clauses `DV1` to `DV33`, in three lots (L4a
to L4c) and two announced (L4d, L4e); the table "The contract of L4" below names its rulings. Every choice and
every name of it is provisional, and Daniel sees it before any test.
**Amended 2026-12-27, on three decisions of Daniel relayed that day (D13, D14, D16), before any test of L4**: a
view is written inside the function of `setRepresentation`, beside what that function already returns; its
functions, written in place, are trusted, and a lint rule is their check; the join is the lot after. Clauses
`VW1` to `VW14`, in the part "Declaration", which say which clauses `DV` they replace; the table "The amendment
of 2026-12-27" below names the rulings. The lint rule has its own contract, `VIEWS-LINT.md`, and the join its
own, `VIEWS-JOIN.md`, both beside this file. **No clause of the parts "Engine" and "Output" changes, but one
group: `RC7` to `RC10`, the check at run time, withdrawn the same day by a fourth decision (D17).**
**Ruled the same day after the contradiction** (`_perf-ravioli/VIEWS-SETREP-ATTACK.md`, 26 objections; the
rulings are `_perf-ravioli/VIEWS-SETREP-RULINGS.md`, and the rows AM10 to AM14 below): a minimum version is built
first (`VW15`), and a view that faults is a failure of the transformation (`VW11`).
**Amended the same day by the lot J0 of the join** (`VIEWS-JOIN.md`, `JN10`, `JN15`; row AM17 below; nothing run):
the clauses of the part "Engine" that a join changes are rewritten for the minimum version (a joined collection
is a list, a target is found by its id). Each carries a paragraph "With links", or is reworded where its sentence
became false; six clauses are added, `LK1` to `LK6` (section 6). In the engine a join is a *link* (`NM2`). A
chain with no link is, call for call, what it was before this lot.
**Amended the same day by the rulings on the review of the code of V1b** (row AM18 below; the rulings B1 to B9
of `_perf-ravioli/VIEWS-V1B-RULINGS.md`, written before this fold and built since: tests `6e6ab64`, code
`f15e8c3`): the chains that end during one wake phase land together or not at all (`DV25`, `VW11`: one point
is Daniel's, and nothing waits for it); `commitWith` inside a transaction of the container is `reentrant`
(`SK38`); an internal error is told beside a fault of a view (`DV31`); a result that is the root of the
representation is refused (`VW15`); three limits are documented (`VW12`, choice 104). **And by the rulings on
the premises the test authors of the join doubted** (row AM19; `VIEWS-JOIN.md`, "The rulings on the tests of J1
and J2"): one sentence of this file changes, what `derived` counts when the `key` of a link faults (`FL3`).
**Reworded 2026-12-28 for the fourth argument of `join`** (row AM21 below; `VIEWS-JOIN.md`, `JK1` to `JK14`, which
rules; nothing run by the arbiter): a link may carry a function `by`, and its target is then found by the text
that `by` gives for each record of the linked source. The clauses that said "found by its id" alone now say both
ways, and nothing here has a meaning beyond that section. A link with no `by` is, call for call, what it was.
**Amended 2026-12-28 by lot 2 of the time travel** (row AM22 below; `TIME-TRAVEL-VIEWS.md`, TV18 and TV20;
`TIME-TRAVEL.md`, TL20 and TL21): a `restore`, a `reset` and a `fork()` of a Ravioli instance land by Crafter's
fork, so the container adapter stands on a pair (epoch, number) and takes a fork batch by its `base` (`AD2`,
`AD3`). The amendment is written on the code as built and decides nothing.

This file keeps its name and its place, `packages/ravioli-next/spec/VIEWS.md`, until the package of the projections
exists (D8) and the public name is final: moving and renaming it is one commit of its own. The name is not final
(D1; Daniel set the naming aside on 2026-12-21), so the file stays here for the whole of L2.

Sources: `IVM-2.0-PLAN.md` (with its section "Revision after Daniel's decisions of 2026-12-20"), `IVM-FRAMEWORK.md`
(the 19 defects), `IVM-FRAMEWORK-REVUE-OPUS.md` (8 more), `IVM-SPIKE.md`, the prototype `ivm-framework/*.js`,
`RAVIOLI-NEXT.md` ("Representation"), and `packages/crafter/spec/API.md`: section 6 (wire form, paths, patches,
emission rule) and choices 52 and 62 to 65. For the delta of 2026-12-25: `PROJECTIONS-NEXT-STEP.md` (revision 2,
section 2.3) and the contradictor's review `PROJECTIONS-NEXT-STEP-CONTRA.md`, `PROFILER-DESIGN.md` (section 6),
`API.md` again (choices 67, 68 and 73: a held step, the free container, the epochs), and the code of `dev` at
`3576d10`, where every file and line cited by the delta was read.

**Daniel's decisions that this revision carries (2026-12-20):**

- **D1. The word `view` is excluded.** In SAM the view is the display, and a representation can take any form (a 3D
  model, a database). Provisional public name: *projection*, as in `project(classe.eleves).where(...)`. It is not
  final: every public name lives in one place (`NM1`), and the internal names do not depend on it. **The
  decision of 2026-12-27 was put to him and answered with the word `view(...)`: D13.**
- **D2. The operators consume only patches, whatever their source.** They serve (a) on the model side, in place of
  `setTransformation`, to build the representation, and (b) on the client side, outside any container, from the
  patches of the representation received over the network, to build an observer's own perception. So the engine is
  decoupled from the Crafter container (section 2).
- **D3. Computed and projection stay two words** (former `OPEN(N3)`, closed): there is no single word "to derive a
  value".
- **D4. What cannot be written with the operators stays a classic computed, recomputed then reconciled** (question 2
  of Daniel's batch 1, which is question 16 of the plan; closed: yes). The two combine through the context: the value
  of a computed is given to a projection by its context (`LC5`).
- **D5. A projection function reads only its item and the context, and writes nothing** (question 1 of batch 1,
  which is question 11 of the plan; decided: yes). Clauses `FN1` to `FN4`.
- **D6. A projection can be modified while it runs**, as a model developed at runtime: an operator of a running
  chain is added, removed or changed. The part of the chain after the change is rebuilt once from the current state
  and goes back to incremental; what is before does not move; the readers see only the patches of the difference.
  Section 21.
- **D7. A projection may straddle server and client, in two stages**, as Jared's connection does today: what the
  client is allowed to receive (server side), then its own perception (client side); a dated snapshot, then patches;
  the context computed on the right side, or sent. A requirement still under discussion with Daniel: section 22
  gives the internal design and the open questions, no final API.
- **D8. The projections are a milestone of their own, run beside the milestone "Alpha 2.0"**: their own package,
  decoupled from the container, touching Crafter only through its reviewed public entry points (`AR6`). The plan
  holds the rest (agents, machine, lots).
- **D9. The check: yes** (question 3 of batch 1, which is question 20 of the plan). From time to time the whole
  projection is recomputed and compared with the incremental result. Daniel's condition: it stays light to build,
  by reusing the recompute-and-reconcile path that exists already. **His precision: it is a thing of the running
  system above all, not of development only**, since projections are created at runtime on running servers: it is
  switched on and off hot, per projection, with a sampling rate that bounds its cost; it is on while code is
  written (tests, development mode by default); it costs nothing when off; a projection created at runtime is
  checked at its creation before it goes to pure incremental. Clauses `RC7` to `RC11`. **Reversed by D17
  (2026-12-27): no check at run time.**
- **D10. The safeguards are designed for an agent**: whoever develops with Ravioli will be an agent, not Daniel. So
  the development check and every safeguard of the projections give a machine-readable report: a stable error code,
  the names of the projection, of the operator and of the item at fault, the value expected and the value obtained,
  and a remedy in one sentence, enough to mend the code without reading the engine's. Part "Safeguards", clauses
  `RP1` to `RP6`.

**Decisions since, carried by the delta of 2026-12-25:**

- **D11. Heavy work leaves the Mac** (Daniel, 2026-12-24): tests, builds and measures go to a PC under a
  reservation; the Mac is a last resort, one test file at a time. Clause `ME0`.
- **D12. A sum of decimals is not refused** (relayed from Daniel's side, 2026-12-25: prices are decimals; a refusal
  stays only where nothing else holds). It closes `OPEN(Q7)` the other way round from its recommendation. Clauses
  `OP-S1` to `OP-S3`.

**Decisions of 2026-12-27, relayed, carried by the amendment of that day:**

- **D13. A view is written inside `setRepresentation`, beside the current method.** `view(...)` and the plain
  arrays live side by side in the result of one transformation (Daniel: « Ok parfait »). It closes `OPEN(N6)`
  the other way round from its recommendation, and replaces `addProjection`. Clauses `VW1` to `VW14`. **The
  word is `view`, as the decision was put to him**: it lifts D1's exclusion for the entry of a chain, unless he
  says otherwise; it stays one line of `NM1`, and "projection" stays the internal word.
- **D14. The functions of a view, written in place, are trusted, with a check at lint.** Two options were put
  to him: trust (the engine keeps its rows, with a check), or strict (the list is read again whenever a function
  is not the same object as before). His answer: « Je préfère la première avec un contrôle au lint ». So a
  function made again at each run does not make the list be read again, and a lint rule reports a view function
  that reads anything but its item and what `with` gives. Clauses `VW4`, `VW5`; `VIEWS-LINT.md`.
- **D15. The views first, then time travel** (the order he gave earlier).
- **D16. The join is built** (« On part sur les jointures », on the form `view(data.entities).join('prefab',
  data.prefabs, e => e.prefab).map((e, { prefab }) => …)`). It is the lot after the views in
  `setRepresentation`, and answers question 25 of the plan the other way round. `VIEWS-JOIN.md`.
- **D17. No check at run time: the lint rule is enough.** Asked whether the development check of D9 is still
  built beside the lint rule (`OPEN(N14)`), with the arbiter's recommendation to build it, Daniel answered:
  « Pas a l'exécution. Les lint suffit pour les reviews des agents. » So nothing computes a view again to
  compare it while an app runs, in development, in its tests or in production: `RC7` to `RC10` are withdrawn
  (the note at `RC7`), `DC16` and the first item of `DV33` with them, and D9 is reversed. **The comparison with
  a full recomputation stays in the engine's own tests** (`recompute`, `RC1` to `RC6`). The lint rule is the
  whole check of a view function, and its reader is the agent that reviews code: `VIEWS-LINT.md`, `LN8`
  (the messages) and `LN11` (a call the rule cannot read is reported).

**The delta of 2026-12-25** (design arbiter; before any test of L2). One point changes a rule a developer sees (13);
none changes the design. Each row names the clauses it touched.

| # | what | clauses |
|---|---|---|
| 1 | the machine of the milestone is a PC under a reservation (D11) | `ME0` (section 18) |
| 2 | `attachContainer` takes any object with the read surface it uses: a Crafter `Container`, Ravioli's read facade, a free container | section 3 (`ContainerSurface`), `AD1` |
| 3 | the adapter follows the position of the feed: the number of the last batch fed (**since AM22, the pair (epoch, number) of that batch**); no snapshot while a step is held or in the middle of a release; the wait has an exit | `AD2`, `AD3`, `FD0` |
| 4 | a `restore` or a `reset` of a Ravioli instance is an ordinary batch (**since AM22, a fork batch, followed by its changes all the same**); a held step feeds nothing until its release | `FD0`, `FD6`, `HY1`, `AD3`, section 20 |
| 5 | the representation's container is a free container: its wire and its patches named; two test files on a real one | `AR2`, `FN2`, `FD3`, sections 19 and 20 |
| 6 | the one test file that re-exports Crafter's replay tools also re-exports the reference applier | `RC6`, section 19 |
| 7 | the core's equality is copied from `sameContent` as it stands on `dev` today | `EQ1`, section 19 |
| 8 | the prototype's baselines are rerun, its engine files unchanged, its driver ported to `transaction` | `ME1` |
| 9 | the premise of the part "Output" changed: a free container, written whole by its owner | part "Output" |
| 10 | a feed by touched nodes, if ever built, is an adapter over `stepChanges()`, not a core hook | `AR5`, `AR6`, `AD5` |
| 11 | the entry a probe receives gains `cause` and `check`; `stages` is reserved | section 3 (`ProbeEntry`), `RC11` |
| 12 | `ContainerFeed.define` takes a `name`, as `Engine.define` does | section 3, `AD1` |
| 13 | **`sum` takes finite numbers, decimals included: the exact sum, rounded once** (D12) | section 0, section 3 (`Fault.kind`), `OP-S1`, `OP-S2`, `OP-S3`, `OP-G3`, `OP-G5`, `AT2`, `RC3`, `RC5`, sections 19 and 20, `RP3` |
| 14 | the whole-row `replace` of a projection's output is provisional until the first read of L3 rules (**ruled since: it stands**, ruling G below) | `OUT2`, part "Output", section 20 |
| 15 | the tests: an inert stub, the files of L2a, the oracle of the sums, two cases moved or added, twelve mutants | section 19, section 3 (`Projection.name`), `RP4` |
| 16 | what the bench owes, said before it is written | `ME1`, `ME5` |
| 17 | the `epoch` of a date is Ravioli's, not Crafter's (**since AM22 the two are equal on an instance; the date still takes Ravioli's**) | `DS3`, part "API" |
| 18 | three unverified points closed, and the two readings made before this delta | section 20 |

**Rulings on the first tests of L2a** (design arbiter, 2026-12-25; after the test commit `718b328`, before any line
of the engine). The test author asked three readings; two more points came from reading his files against this
contract. None changes the design; each is a sentence where the contract was silent. The reasons are choices 30 to
33 of section 20; the assertions they ask of the tests are in section 19.

| # | what | clauses |
|---|---|---|
| R1 | `sourceWire` hands the engine's own item wires, not copies; `null` for an absent source, `undefined` where there is no copy | section 3 |
| R2 | a load: a wire that is no collection is `bad-source`, a path no projection reads is `lifecycle` and is judged first; a load that throws changes nothing | `SR3` |
| R3 | what `resolve` may answer: at the path of an item a node or `undefined`; at the path of a source a list, a map, `null`, `undefined`, anything else read as `null` | `SR7` |
| R4 | a seed of the differential counts only if it compares a collection; the test of the copy is a feeder and behaves as one | section 19 |

**Rulings on the review of the bench** (design arbiter, 2026-12-25; after the bench commit `805c335` and its review
by `dev-reviewer`, which escalated three points; before any figure). None changes the engine or a test; each says
what section 18 left open. The reasons are choices 34 to 39 of section 20.

| # | what | clauses |
|---|---|---|
| B1 | a gate fails on a ratio above its threshold when the ranges of the two configurations are disjoint: T's range against P's, not T's range against the threshold | section 18 (opening) |
| B2 | TS and PS read no context: TS is defined without one and `setContext` is never called on it | `ME1`, 4 |
| B3 | a pass has no cap in steps: it is sized after a warm-up bounded by time, with a margin; a figure one of whose passes lasted under a second is not cited; what the port may change in the driver is listed | `ME1`, 1; `ME2` |
| B4 | what `verify` covers: every side a case times, on the work the case asks; every row a side keeps; the order; the readers woken; read from what the side holds | `ME1`, 6 |
| B5 | memory: every module is loaded before the first reading, on every side; the prototype's table from Crafter ids to its keys counts in its figure, its size reported beside | `ME3` |
| B6 | once the engine flushes, the copy is read under the cheapest chain; the sides `copy` and `source` are the first measure's; arrivals and leavers run a `list` in source order; nested items have no prototype reference | `ME5` |

**Rulings on L2a (2026-12-25)** (design arbiter; on the uncommitted code of L2a, after its review by `dev-reviewer`,
which passed it and left five points to the arbiter, A to E, and after the edge tests of `b73b804`, which raised
F). A and B keep the code and say what the contract left unsaid; C, D, E and F change it, a few lines each. None
changes the design. The reasons are choices 40 to 45 of section 20; the assertions they ask of the tests are in
section 19 (`copy-edges.test.ts`).

| # | what | clauses |
|---|---|---|
| A | a resolver that throws ends the feed of that batch: every source is `unloaded`, as after `reset()`, and `feed` throws that very error; no `Fault` is made | `FD0`, `SR7` |
| B | an `unloaded` source ignores every patch that concerns it, above its path as at and under it; only a `load` takes it out | `SR3` |
| C | a node the engine holds that lands at the path of a source, or above it, loads the source from its wire: it is no hole, and no resolver is asked | `SR7`, `FD5` |
| D | the engine validates no wire: any error other than the resolver's, raised while a patch is applied to one source, is an internal error `route` of that source alone | `IE2`, `IE3`, `FD0` |
| E | a `reorder` at the path of a source that is absent or set aside is `unknown-key`, as a patch under that path is | `IE1` |
| F | an ancestor that leaves after the source was set aside, and lands back where it left, changes nothing for the source: two ancestors that both come back are "nothing happened", and the copy is kept | `FD5` |

**Rulings before the tests of L2b (2026-12-25)** (design arbiter; after the code of L2a, before the first test file
of L2b is written). Two points: the one that the delta of 2026-12-25 left provisional (its point 14), and the order
in which L2b is built. Neither changes the design, a clause of the engine, or anything a developer sees. The reasons
are choices 46 and 47 of section 20.

| # | what | clauses |
|---|---|---|
| G | **the whole-row `replace` of a row stands, and is final.** The economy of the engine stops at the row; below the row it is the sink's, which writes a replaced row into the node in place; the engine spells no change inside a row | `OUT2`, `OUT3`, part "Output" |
| H | L2b is built in four sub-lots, L2b1 to L2b4, each with its tests before its code and a review of its own; each turns whole test files green; what each keeps open for L2c is said clause by clause | section 19 |

**Rulings on the tests of L2b1 (2026-12-25)** (design arbiter; on the uncommitted tests of L2b1, four files, whose
author asked four readings and two premises). Each is a sentence where the contract was silent; none changes the
design. The reasons are choice 48 of section 20; what the tests owe is in section 19.

| # | what | clauses |
|---|---|---|
| T1 | a build makes no delta and is not traced; the `old` of the first delta after it is the row the build held | section 3 (`trace`), `IN2`, `FB3` |
| T2 | the whole list of what makes a chain malformed; the path is judged first, and a refused `define` registers nothing; a `group` reads `dir` without `sortKey`, a `list` refuses it | `LC2`, `OP-H7`, `OP-G6` |
| T3 | a fault of kind `sink` has `stage: null` and `key: null`; its projection reports `patches: 0` | `AT3` |
| T4 | `$nullable` is an array of field names; only that member is dropped from the item value | `FN2` |
| T5 | a test that leans on what Crafter emits for a write asserts that premise on the batch, then the engine's answer; one `move(from, to)` past two elements or more, and a `reverse` of four or more, are safe premises | section 19 |

**Ruling on measure 1 (2026-12-25)** (design arbiter; the copy alone, on the code of L2a at `3f44857`, PC1). Its
stop rule fired: the excess of the copy over the prototype's source is 0.183 ms per step at k = 100 and 9.85 ms at
k = 5 000, against 0.053 and 3.05 allowed (0.15 × P); the heap rule holds. The reading of the code, the profile
asked and what follows the re-run are in `PROJ-M1-ARBITRATION.md`, beside the plan. It changes no clause but a
permission in `SR4`, and nothing a developer sees. The reason is choice 49 of section 20.

| # | what | clauses |
|---|---|---|
| M1 | the excess is not accepted and the rule is not moved: **a lot L2a2, the cost of the feed, lands and measure 1 is run again before the code of L2b1 starts**. It owes the path of the feed with fewer objects and calls per patch, no behaviour changed; and, if the profile asks it, one new item wire per item and per batch instead of one per patch, which `SR4` now permits | `SR4`, `FD1`, `ME5`, section 19 |
| M2 | **the profile does not ask it** (PC1, on `3f44857`, before part A): the clone and the freeze of an item are 17 % at most of the feed's time, under the quarter that was set. L2a2 is its part A alone (`943b866`); the permission of `SR4` stays, unused, and is the first lever if the rule fires again | `SR4`, section 19 |

**Rulings on the tests of L2b2 (2026-12-25)** (design arbiter; on the tests of L2b2, `d1ae537`, whose author left six
points). Each is a sentence where the contract was silent; none changes the design. The reasons are choice 50 of
section 20; what the tests owe is in section 19.

| # | what | clauses |
|---|---|---|
| U1 | two kinds of group keys in one flush: a fault `bad-group-key` with `stage: 'terminal'` and `key: null` | `OP-G1`, `AT3` |
| U2 | a `sortKey` of a group that gives a refused value, or throws: `bad-sort-key`, or `threw`, with `stage: 'terminal'` and `key: null` | `OP-G6`, `AT3` |
| U3 | a total that is not finite: `stage: 'terminal'`, `key: null`, for a `sum` as for a `sum` aggregate | `OP-S2`, `AT3` |
| U4 | the trace of `cut` is called before the trace of `group`, both when the result of the projection is whole; a projection that faults before that is not traced in that flush | section 3 (`trace`) |
| U5 | an overflow of the total itself faults in every computation and is tested; an intermediate overflow is tested neither way, and the rigs stay away from it | `OP-S2` |
| U6 | the `sortKey` of a group runs once for each group that emits a row in the flush, with the group key and that row, and for no other group | `OP-G6`, `OP-H6` |

**Rulings after the reviews of L2b1 and L2b2, before the tests of L2b3 (2026-12-25)** (design arbiter; on the code of
`a80e7a1` and `de5b4c0`, read; four points their reviews left, V1 to V4, then four sentences the tests of L2b3 need,
W1 to W4). None changes the design nor anything a developer sees. The reasons are choice 51 of section 20; what the
tests of L2b3 owe first is in section 19. Measure 1 was run again on part A of L2a2 (`943b866`): the excess is 0.088
ms at k = 100 against 0.051 allowed and 0.101 at the second bar, and 4.78 ms at k = 5 000 (P and W not cited there);
by the rule written with ruling M1 the code of L2b1 started and the excess is carried to measure 2.

| # | what | clauses |
|---|---|---|
| V1 | **a leaver counts**: one pass over the members at most in a flush with a leaver or a re-placed member, none in a flush of arrivals and replacements in place. The layout of the order is not changed now: it is decided on measure 2 | `OP-L5` |
| V2 | **every installation of a copy is a load, and acts at once**: the `live` projections of the source are `invalid` when the call returns, and the next flush builds them by `assign`. No fault is made of it, and no flush throws for it | `SR3`, `LC1`, `FD5`, `SR7` |
| V3 | a `reorder` with an arrival in one flush is the re-rank's: its red test is L2b3's, in `fallbacks.test.ts`; the `reorder` is the last patch and names the arrivals | `FB2`, `OUT3` |
| V4 | the accumulator of partials alone stands: it gives the value of `OP-S1` by one path; the two-term form is a saving that the measure may ask for, not a rule | `OP-S3` |
| W1 | the `Fault` of an internal error: `internal: true`, `stage: null`, `key: null`, one per projection of the source; the projection's line in the report is what it does in that flush (`wait`, `build`, `lost`), never `fault` | `IE3`, `FL3` |
| W2 | `reranked` is true when the order of a `list` was made again for a reordered source, whether a `reorder` left or not; false for a fold, a build, and any other terminal | `FB2`, `FL3` |
| W3 | the calls of `FL6`, and `verify`, are `reentrant` while a flush runs whoever calls, and while a `feed` runs too (from the resolver); the reads (`sourceState`, `sourceWire`, `recompute`) are not refused | `FL6`, `FD0` |
| W4 | `stale` lists each `unloaded` source once, in the order of `FL2` | `FL3` |

**Rulings on the tests of L2b3 (2026-12-25)** (design arbiter; on the tests of `d695fd9`, read; six points their
author left). The first decides between two rulings that disagreed, W3 and H; the others are sentences where the
contract was silent. None changes the design nor anything a developer sees, and none takes a test away. The reasons
are choice 52 of section 20; what the tests may add is in section 19.

| # | what | clauses |
|---|---|---|
| X1 | **W3 holds: the refusal is the flush's and the feed's, not the call's.** L2b3 owes `reentrant` for the nine calls, `rechain` and `verify` included; outside a flush and a feed those two stay inert until L2c. `reentrant` is judged before any other misuse. The table `misuses` of `flush.test.ts` keeps its nine rows | `FL6`, `IE4`, section 19 (ruling H) |
| X2 | a `define` that throws is not counted in the rank of a derived name; the count is the path's, for the life of the engine: it outlives a source that was dropped, and `reset()` | `RP4`, `LC2`, `LC7` |
| X3 | a source that becomes `unloaded`, by whatever way, makes its `live` **and its `lost`** projections `invalid` at once, as `reset()` does. A `live` projection whose source became `absent` reads `live`, with the rows of the last flush, until the flush gives `lost` | `LC1`, `LC6`, `IE3`, `FL3` |
| X4 | a line `fault` carries `reranked: false`, as it carries `patches: 0`; `derived` counts there as on any line | `FL3`, `FB2`, `AT3` |
| X5 | the `error` of an internal fault: where the engine itself found the patch wrong, a `ProjectionInternalError` whose `kind` is the fault's; where something else was raised while the patch was applied, that very error, and the kind is `route`. One error object for all the projections of the source | `IE1` to `IE3` |
| X6 | `faults` is in the order `onFault` received them: the order of `FL2`, and for one projection the fault of an internal error before the fault of its turn. A path dropped and defined again is a new source, last in the order of `FL2` and so in `stale` | `FL2`, `FL3`, `LC7` |

**Rulings after the review of the code of L2b3 (2026-12-25)** (design arbiter; on the uncommitted code over
`32fce1d`, read; its review failed on two findings that the contract did not rule, H1 and M1, and asked a reading
of `FB1`, L1, and of two rulings that meet, L3). Y1 adds a clause, `FL7`; Y2 says a clause in sizes; Y3 is a
sentence. None changes the design nor anything a developer sees. The reasons are choice 53 of section 20; the tests
that come first are in section 19.

| # | what | clauses |
|---|---|---|
| Y1 | **an observer cannot break a flush.** What `trace` or `onFault` throws is caught where it was called and the flush goes on as if it had returned: the projection that was running keeps its state and its sink is called, the others run, every internal fault is told, the dirty sets are emptied. When the flush is over, `flush` throws the first value an observer threw, as it was thrown | `FL7` (new), `AT3`, `IE3`, `FL4` |
| Y2 | **`FB1` holds as written, and is said in sizes**: per fold and per re-rank, one array of references of the size of the projection at most; no object per member, no Map and no Set with an entry per member; in a fold no second walk of the copy. What leaves is made from the deltas and from the two orders, not from two copies of the content. The code of L2b3 is brought to it before its commit | `FB1`, `OP-L6`, `RM6` |
| Y3 | an installation followed by an `absent` in one call: the `live` projection is `invalid` when the call returns, and the flush gives `lost`. It is V2 then X3, in the order of the events | `LC1` |

**Rulings after the second review of the code of L2b3, and on the third run of measure 1 (2026-12-25)** (design
arbiter; the code read as reviewed, uncommitted, over `cabdc44`; the run on `de5b4c0`). The review passed and left
one point, Z1, which does not hold its commit and is mended in L2b4, before L3. M3 is a reading of a figure: it
changes no clause. The reasons are choice 54 of section 20; the tests of Z1 are in section 19.

| # | what | clauses |
|---|---|---|
| Z1 | **a patch counts a key by its name.** A group that leaves and a group that arrives in one flush under one name, `1` and `'1'`, are one member that stays for everything the terminal hands out: no `remove` and no `add`, one `replace` if the rows differ, its place taken as a staying member's; one delta of `group` at most. On the delta path and in a fold alike, and in a swap | `OUT3` (1), `OP-G4`, `OP-G1`, `RM6`, part "Output" |
| M3 | **measure 1 is closed, and its run on `de5b4c0` fires nothing.** The side `copy` never flushes, so on a code that records dirty slots its dirty set holds the whole source: the excess it shows (0.125 ms at k = 100 against 0.088 before) is that table, which no flushed engine pays. The copy with its dirty set is read on F1 (TS against PS), early, on the commit of L2b3; part B of lot L2a2 is decided on that reading, by a rule written beforehand | `ME5`; `PROJ-M1-ARBITRATION.md`, section 8 |
| K3 | **part B of L2a2 is removed (2026-12-26, ruled after the figures; it changes no verdict).** It was built (`df5bae9`) for speed only, and measured as a cost on (5 000, 100): 359 µs per step with it, 347 without. Reverted (`e0c6cc0`). The permission of `SR4` stays, unused. The engine without it has not been timed | `SR4`; `VIEWS-COST-ARBITRATION.md`, section 9 |

**Rulings on the tests of L2b4 (2026-12-25)** (design arbiter; on the tests of `d3b8578` and the adapter of
`c3f1d03`, read; three points their author left, the first of which holds the code). None changes the design nor
anything a developer sees. The reasons are choice 55 of section 20; what the tests owe is in section 19.

| # | what | clauses |
|---|---|---|
| J1 | **the adapter's number moves when the engine took the batch, and a refused batch is remembered.** A `feed` refused as `reentrant` moves nothing and is thrown to its caller. Then: the same batch given again is fed as the successor it still is; another batch is no successor and resets; **a flush that comes first starts again from the container as it stands: `reset()`, the container's number taken, and that flush loads and builds.** The adapter's own `reset()` is that act. A batch the owner never gave, with none after, the adapter cannot see: the owner's part, and `reset()` its remedy. **Read on pairs since AM22** (`TIME-TRAVEL-VIEWS.md`, TV18): "the adapter's number" and "the container's number" are the pair (epoch, number) of each, a successor is the successor of `AD2`, a fork batch included, and the same batch is the same pair; nothing else of the ruling changes | `AD2`, `AD3`, `FL6`, `IE4` |
| J2 | a listener subscribed while a step is held: whether the release gives it that batch is Crafter's (it does when another listener was there at the hold, not otherwise). The adapter is right both ways: the first flush after the release builds, once | `AD3` |
| J3 | the moves of two groups that change kind and places on the delta path are not pinned beyond `OUT3`, 4: only `move`, one per group at most, and the resulting order | `OP-G4`, `OUT3` (4) |
| J4 | (same day, on the adapter of L2b4 before its commit) **a refused batch was given: it is not "still to come".** When a batch that is not the successor resets while a refusal is remembered, the adapter takes the greater of that batch's number and the highest number refused (batches of the container's epoch only), and the fact ends. When two different batches were refused, neither is "that batch" of J1: either one given again is another batch, and resets. So two batches refused in one flush and the first given again: the reset, and the next flush finds the container where the feed stands, loads and builds; it does not wait for the second. With no refusal remembered nothing changes: a skip while the container stands further on waits. **Read on pairs since AM22** (`TIME-TRAVEL-VIEWS.md`, TV18): "the highest number refused" is said of one epoch, the container's, as the ruling already had it; the adapter takes that number, or that batch's if greater, with the epoch of that batch | `AD2`, `AD3`, `FL6` |

**The contract of L3 (2026-12-26)** (design arbiter; on the code of L2b4 at `8d0991c`, read with Crafter's free
container and Ravioli's write of the representation; nothing run). It writes the part "Output" and edits no clause
of the part "Engine" (`SK36` says how its sentences on the sink read now). It closes the two spots that ruling G
left open, and rules `OPEN(Q17)`. The reasons are in the part itself: what a developer sees, `S1` to `S12`, apart
from the internal choices 56 to 77.

| # | what | clauses |
|---|---|---|
| K1 | the route is `owner.applyBatch`, as Crafter stands; the sink builds the patches of RC24 itself and keeps the value it last wrote for each row; nothing is asked of Crafter for L3 (**for L3a to L3c; L3d asks one method, M3 below**) | `SK2`, `SK20` |
| K2 | **all the sinks of a representation land in one batch per flush**: a call stages, `commit()` lands; a reader sees one step and wakes once. With the part the transformation writes it is two transactions until Crafter joins them (`OPEN(N13)`; **moved from L4 into L3 by M3, below: the lot L3d**) | `SK20` to `SK24`, `SK37` to `SK40` |
| K3 | **the id of a row is its place and its key** (`/open/t1`), and a `$id` in a row names nothing and is not written. It departs from the recommendation of question 17: Daniel's to overrule (**the working ruling since M1, below**) | `SK9`, `SK10`, `KY3` |
| K4 | a replaced row is written key by key, below the row, by position inside its arrays; the node of a row, and the `List`, keep their identity; a rebuild writes only what differs | `SK4`, `SK13`, `SK17` |
| K5 | what a row may hold is what an entry of the representation holds; a row that cannot be written is the fault of its projection alone, inside the flush; a batch that does not land is thrown and healed by the engine's `reset()` | `SK5` to `SK7`, `SK25` to `SK27`, `RP3` |
| K6 | the place is the sink's alone: the owner's `reconcile` carries the `List` in place; a sink with no memory to trust reads the node in place before it writes | `SK31`, `SK34` |

**The relay's rulings on L3 (2026-12-26, same day)** (design arbiter, on instructions transmitted by the relay;
Crafter read for it at `9adfb4b`: `core.ts`, `apply.ts`, `free.ts`, `hold.ts`, `index.ts`; nothing run). **The
three are working rulings: provisional, reversible, under internal names, on the branch `feature/projections-l3`,
and to show Daniel before any merge.** They add `SK37` to `SK40`, the lot L3d and the choice `S13`; of `SK1` to
`SK36` they rewrite `SK24` and touch one sentence of `SK2`, `SK26`, `SK34` and the surface.

| # | what | clauses |
|---|---|---|
| M1 | **`S1` is the working ruling**: the id of a row is its place and its key. Settled for the work of this branch; no test and no code waits for an answer on it | `SK9`, `SK10`, `S1` |
| M2 | **`S8` is the working ruling**: a projection that faults keeps its content of before, the rest advances, and it is rebuilt at the next step. Settled the same way | `SK26`, `S8` |
| M3 | **Two wakes for a reader of the projections and of the part the transformation writes is not a final state (V6): the joint write moves from L4 into L3, as the lot L3d.** It can be moved: it asks one method of Crafter's `FreeOwner`, one root transaction that applies patches and then reconciles an entry; the step of Crafter is not changed. **The named test is red from the tests of L3b until L3d lands, and no version ships while it is red** | `SK24`, `SK37` to `SK40`, `S7`, `S13`, `OPEN(N13)` |

**The rulings on the tests of L3a (2026-12-26)** (design arbiter; on `out-values.test.ts` as its author left it,
56 tests, not run by him nor here; Crafter read at `9adfb4b`). Six points, each closed in the clause named; the
test file is edited for P1 to P6 and is otherwise as written. The module and its exports are those of the
surface: `src/adapters/representation.ts`, `ProjectionOutputError`, `rowId`, `rowKey`, `valueWire`,
`valuePatches`.

| # | what | clauses |
|---|---|---|
| P1 | **the id of an item of an array is `i + '/~#' + n`, not `i + '/' + n`**: a position is never the segment of a key. With `i/k/0` for both, `{ '0': {…} }` that becomes `[{…}]` at one key removed an id and added it again in one batch, which Crafter refuses: a `BAD_PATCH`, where `SK17` promises none. The digit keys go back into the random pairs | `SK11`, `SK17` (3, 4) |
| P2 | **an object of prototype `null` is a plain object everywhere, as an item of an array too.** Crafter's `reconcile` refuses it as the first item (`free.ts:232`): a difference that is Crafter's, asserted on the sink's side only, and told to Crafter | `SK5` |
| P3 | **`place` and `key` of an error are the sink's to give**: `null` on what the pure functions throw (asserted in L3a), set on what a sink call throws (asserted in L3b) | `SK6`, `SK25` |
| P4 | **`at`** is a pointer from the value written for the row; for a bad key it ends with the key (`/a/$x`); for a cycle it is where the value is met again (`/self`); one fault, the first of the walk, a key judged before its value | `SK6` |
| P5 | **an empty array that stays empty is nothing** | `SK17` (3) |
| P6 | **a `CrafterDate` in a row is `not-plain`** (a row is plain data; give a `Date`); **a date form whose `state` is no time** (`NaN`, an infinity, a fraction, beyond the range, a string) **is `wire`**, at the form | `SK5`, `SK6` |

**The rulings on the review of L3a (2026-12-26)** (design arbiter; on the code of L3a at `929c766`,
`packages/projections/src/adapters/representation.ts`, and the six findings of its review; nothing run). They are
owed before L3b. P7 to P10 and P12 change the code of L3a: by a test commit of `out-values`, then a fix commit.
P11 is for L3b, and withdraws a sentence of `SK21`.

| # | what | clauses |
|---|---|---|
| P7 | **the value written before is read, not judged.** `valuePatches` judges `b` only, and first. When `a` no longer reads as a value that was written (the row was changed in place after it was handed out, against `IN3`), it throws kind `protocol`, never `unwritable`: nothing of `b` is at fault. The sink then **restages** from the node in place (P11) and raises no fault. The mirror keeps the row by reference: two reads per replaced row is the stated cost, and a mirror that keeps what it read is the lever of the measure | `SK17`, `SK20`, `SK35` |
| P8 | **the top is never removed**: where rule 4 would write `remove p` then `add p` at the path given to `valuePatches`, it throws kind `protocol` | `SK17`, `SK4` |
| P9 | **a row is 100 levels deep at most**: a value below that is `unwritable`, reason `depth` (new). A bound, not a stated limit: a value too deep must be the fault of one projection inside the flush, not a stack overflow inside Crafter at the commit | `SK5`, `SK6`, `S3` |
| P10 | **each member of a value is read once per read of the value** (a getter runs once), and **what a getter throws is thrown as it is**, as what a `form` throws: L3a reads once and catches nothing; the sink gives it the effect of `SK25` | `SK5`, `SK25` |
| P11 | **a batch holds one call of a sink at most.** One call names a key once (`IN1`); a second call of a sink before its first has landed cannot be appended: Crafter refuses a batch that patches under a node it added, or removes and adds one id. **The sink restages**: its patches leave the pending batch, it reads the node in place and writes the difference with its content after the call. "Two flushes before one commit are one batch" stays true and is no longer a concatenation | `SK14`, `SK21`, `SK29`, `SK31`, `SK39` |
| P12 | a date form that carries a `$id` is `wire`: the form has `$custom`, `state` and nothing else | `SK5`, `SK10` |

**The rulings on the tests of L3b (2026-12-26)** (design arbiter; on the four questions of the author of
`out-sink`, `out-identity`, `out-flush`, `out-lifecycle` and `out-joint`, read uncommitted on the code of `ca3eae3`;
nothing run). They are owed before the test commit of L3b. P16 is seen by a developer (`S5`).

| # | what | clauses |
|---|---|---|
| P13 | **`lifecycle` is for the calls that write.** On a detached sink `assign` and `patch` throw `lifecycle`; `detach()` does nothing; **`carried()` answers `undefined`**, and `place`, `state` and `family` are read as they stand: a read never throws. The tests are right | `SK28`, `SK32`, `SK34` |
| P14 | **a key that stays and changes kind is no row of before that stays.** `SK7` judges the rows as the call leaves them, by their kind and not by their keys: all of one kind that is not the kind kept, the list is written whole; two kinds, `unwritable`, reason `row`. A content that an empty place would take is never refused for what stood there before | `SK7`, `SK4`, `SK14` |
| P15 | **a place inside an item of a list is judged at the anchor, kind `no-place`.** `sink()` reads nothing: it judges the text of the place, kind `place`, and no more. The anchor walks the parent's path from the root, each step from a free object to what one of its keys holds; a step that starts from a list, a map, a set, a leaf or nothing is `no-place`. **`'/'` is a place**: the key `''` of the root, which a free object takes | `SK1`, `SK31` |
| P16 | **identity is judged at the commits that land.** A key that leaves and comes back between two commits never left: its node is the same object, not dead, written with what differs. `SK21` holds; `SK4`, 3 said "a later flush" and means a later commit | `SK4`, `SK21`, `S5` |
| P17 | **the inert stub of the output is owed before the test commit of L3b**, as a commit of `src` of its own; and **`out-joint` holds the named test of `SK40` alone until the test commit of L3d**: the other cases (`SK38`, `SK39`) are written then, on the code of L3b, once Crafter's lot has settled the name of the joint write and its codes | "Tests of L3", `SK40` |

**The rulings on the review of L3b (2026-12-26)** (design arbiter; on the six findings of the review of the code
of L3b, read uncommitted on `ffb2740`; nothing run). The review failed the code on P18 and P19, **and both come
from the text of this contract, not from the coder**. Each goes by a test commit, then the fix.

| # | what | clauses |
|---|---|---|
| P18 | **a place is the sink's from the moment the sink knows the node there as its own, and `carried()` answers from then: a batch of the sink landed, or a call of the sink that did not throw anchored on a node it keeps** (a list it adopted; a number, for a number; the call is an `assign`, or a `patch` that restages, `SK21`: reworded by P29, this ruling said "an `assign`"). The first writing said "once a batch landed": a sink that adopts rows that are already right stages nothing, carried nothing, and the owner's next entry let the `List` go | `SK3`, `SK34`, `SK31`, `SK32` |
| P19 | **a place has one translation in a batch, whoever the sink.** What a detached sink staged still lands with the batch, **unless a sink anchors, before it lands, at a place equal to, under or above its own: those patches then leave the batch**, as part of that call, and the new sink writes from the node in place, which is what its hydration shows | `SK32`, `SK21`, `SK1` |
| P20 | **`detach()`, `assign` and `patch` of a sink called from inside a call of that very sink are `reentrant`**: the sink is not detached, and the call goes on if the `form` catches it | `SK28`, `SK32` |
| P21 | **allowed: a place written whole from the mirror reads `root`, by keys, to see that the key at its left is still a key of its parent**; when it is not, `after` is `null`. One read of the depth of the place, on that path only; no hydration | `SK2`, `SK12`, `SK35` |
| P22 | **a state that has not the form of `OUT1` is `protocol`**, before anything is read of the container or staged: never a bare `TypeError` | `SK12`, `SK25` |
| P23 | **two places added under one parent by one batch land in the reverse order of their calls**, and that stands: the rank of a place among the keys of its parent is not promised | `SK12`, `S12` |

**The rulings on the tests of L3d, Crafter's half (2026-12-26)** (design arbiter; on the five questions of the
author of `packages/crafter/test/named/free-write-step.test.ts`, read uncommitted on `8aba80c`, 100 tests, red on
"writeStep is not built"; and, for P29, on the Low of the review of L3b; Crafter read at that commit: `index.ts`,
`apply.ts`, `core.ts`, `build.ts`, `free.ts`, `reconcile.ts`, and RC12 to RC30 and T26 of `API.md`; nothing run).
P24 to P28 are owed before the test commit of Crafter's lot, P29 before the test commit of L3d. **None is seen by
the developer of an app.** P25 to P28 are seen by a caller of Crafter's `FreeOwner`, and go into the rule that
Crafter writes in `API.md`.

| # | what | clauses |
|---|---|---|
| P24 | **the ids of a joint step are those of the twin up to one thing: the step key of what the entry minted.** A node the entry makes has the key of the joint step, `batchId + 1` (point 7 stands); the twin's `reconcile` is its second step and mints with `batchId + 2`. **The ranks are equal, and the test asserts it, it does not assume it**: applied patches mint nothing (every id of an `add` is its wire's; `newId` has no caller in `apply.ts` nor in the wire functions), so the ranks of the entry start at 0 in both. The twin of the tests is the right one: it maps that key and nothing else, so a rank that differed would turn it red. A twin of another form was not taken: `reconcile` takes no key, and a twin reconciled alone has not the ids of the wire. **Tests**: none changes | `SK37` (7, tests) |
| P25 | **what `entry` throws is thrown as it is, whatever it is: a `CrafterError` of code `BAD_PATCH` too.** "Never `BAD_PATCH`" is said of the refusal of the entry's content only (no path of a reconcile raises that code). So the wrap is around the patches alone, inside the transaction, and **the code alone does not tell the two apart: a patch was refused when the code is `BAD_PATCH` and `entry` was not called** (P27). The output gives `writeStep` a function of its own around the owner's, which notes the call. Rewriting what `entry` throws was not taken: the owner is owed its own error (V21), and a `BAD_PATCH` of the transformation read as a refused patch would reset the output for a fault that is not the output's. **Tests**: in `free-write-step`, the table `thrown` gains the row `['a CrafterError of code BAD_PATCH', new CrafterError('BAD_PATCH', 'from the entry')]`, with the assertions of the others (the very object); `out-joint` (test commit of L3d) gains the case: an `entry` that throws a `BAD_PATCH` is case 4 of `SK39`, not 3 | `SK37` (4), `SK38`, `SK39` (3, 4) |
| P26 | **a queued call that is refused goes to the container's `onError`** (default `console.error`), as any queued transaction that throws (RC13; T26 of `API.md`; `core.ts:1315-1326`). Its caller got `undefined` when it called and is thrown nothing; the step is undone whole (point 4); the caller reads the outcome at `batchId` after the phase. What reaches `onError` is what a direct call would have thrown: a `BAD_PATCH` for a patch (the wrap is inside the transaction, P25), the very value for what `entry` threw. Nothing is built for it. The output never meets it: a `commitWith` that was queued is `reentrant` (`SK39`, 5). **Tests**: `free-write-step` gains one, in "the root transaction of RC13": on a rig made with an `onError` that collects, a reader that wakes calls `writeStep` with a refused patch, then with an `entry` that throws; both calls answer `undefined`; after the phase `onError` holds a `CrafterError` of code `BAD_PATCH` and the very value thrown, the `entry` of the first was not called, and the content, `batchId`, the batches received and the replica are those of the step that woke the reader | `SK37` (1, 4) |
| P27 | **a refused patch: `entry` is not called.** The patches are judged whole before it is asked for, the limbo empty at the end included (the end of `applyPatches`); what a commit judges of a received batch after its function (`core.ts:1073-1083`) is not run as received for a joint step, and has nothing to judge on a free container (no schema, no reference: RC30). So once `entry` is called, nothing that is thrown is a patch's, which P25 leans on. **Tests**: the author's assertion (`calls` is 0) is right; none changes | `SK37` (2, 3, 4) |
| P28 | **an empty list of patches is allowed**: the step is then the entry alone, with the batch, the number and the ids of `reconcile(entry())`, `entry` being asked for inside the transaction; a net change of nothing gives no batch and no number, as any. Refusing it would be a check and a code for a call that harms nothing. The output never gives one (`SK38`: nothing pending is `owner.reconcile`). **Tests**: the case "no patch and an entry equal to the content" stands; `free-write-step` gains one in "one step": `jointStep(r, [], entry, …)` with an entry that changes something (one batch, `batchId + 1`; its twin is `reconcile` alone, which `twinOf` already is for an empty list) | `SK37` (2, 5) |
| P29 | **P18 reads "a call of the sink that anchored", not "an `assign`"**: the place is the sink's once a call of it that did not throw anchored on a node it keeps, an `assign` or a `patch` that restages (`SK21`, P11). The code is right (`representation.ts:744`, `:815`, `:966`) and the text was short: a `patch` that restages reads the node in place and writes the pending patches for that node, which is the moment P18 names; not carried, the owner's next entry lets the `List` go and those patches are a `BAD_PATCH`. P18 and `SK3` are reworded. **Tests**: the named test of P18 in `out-lifecycle` gains a case, **the one of P30** (the case first written here had the owner reconcile between a sink call and the commit, which `SK31` and `SK34` exclude: withdrawn) | `SK3`, `SK34`, `SK21` |

**The ruling on the case of P29 (2026-12-26)** (design arbiter; on the finding of the author of `out-lifecycle`,
whose case, read uncommitted on `09be1e0`, is red on the code of `6479b6b`; `representation.ts` read; nothing
run). The fault is the arbiter's: the case of P29 was not a legal sequence. Not seen by a developer.

| # | what | clauses |
|---|---|---|
| P30 | **the case of P29 is illegal, the code is right, and a restage does not read the state again.** The owner writes nothing between the first sink call of a flush and its commit (`SK31`; `SK34`, "Order in a chain"): on that, one hydration serves every anchor and every restage between two commits, and a restage reads it (`representation.ts:1035-1039`, cleared at `:1066`, `:1092`, `:1110`). A second read at each restage was not taken: it is a hydration of the whole representation per call (`OPEN(N5)`), paid to serve a sequence the contract excludes. **A legal sequence does reach the line P29 is about** (`:966`): the kind of the rows decides the adoption (`SK31`), so an `assign` may find a list it does not keep, and a `patch` of the same sink before the commit may bring rows that this very list holds. **Tests**: the uncommitted case of `out-lifecycle` is rewritten, under the named test of P18, as *"a patch that restages on a list its assign did not keep, and keeps it"*: an input that holds at `/open` the row `t1`, an object with `$id: '/open/t1'` and `n: 1`; an `assign` whose row `t1` is a text: the list is not adopted, a `remove` and an `add` are pending, `carried()` is `undefined`; a `patch` that replaces `t1` by `{ n: 1 }`: `pending` is 0 and `carried()` is the `List` of the input; `commit()` answers `null`; **then** the owner reconciles an entry that carries it (another `title`): one batch, nothing at or under the place; the `List` and the row are the objects of the input; a `patch` that replaces `t1` by `{ n: 10 }` and a commit land, on that same row. No owner write stands between a sink call and a commit. Expected green on `6479b6b` (read, not run), and red if `:966` goes: no batch of the sink ever lands, so nothing else would make the place its own. No change of `src`, no other test | `SK31`, `SK34`, `SK21`, `SK3` |

**The ruling on what the differential of L3d found (2026-12-26)** (design arbiter; on the diagnosis of the four
tests of `free-write-step` left red once `writeStep` was coded: `index.ts` uncommitted on `0991656`, 4 red of
103; Crafter read at that commit: `index.ts`, `core.ts`, `apply.ts`, `free.ts`, `emit.ts`, `open.ts`, `build.ts`,
and RC12 to RC31 and "Map keys" of `API.md`. **Run**, by probes that are not committed: the minimal forms of the
four, a sweep of 100 seeds of 20 joint steps, and the mend below played without touching `src`, the method
replaced on the prototype of the kernel in a test). One of the four is a fault of Crafter's free writes, on the
path `SK37` names as the risk of the lot; three are the rule of pending types, which the tests and `SK37` had not
written. **The fault is seen by the developer of an app while it is not mended** (a listener of the projections
refuses a later batch, and an object that left reads alive): L3d does not land without the mend. Mended, nothing
of it is seen. **The three others are seen by a caller of Crafter's `FreeOwner` only**, and go into the rule
Crafter writes in `API.md` (RC31).

| # | what | clauses |
|---|---|---|
| P31 | **(a) A collection that the patches of a joint step make and that its entry lets go is never dropped: a fault of `freeRelease`, mended in Crafter's free writes, under a core review.** `free.ts:560` drops a collection only when its `$bs` is not the step; `$bs` is the step in which a collection was **made or dropped** (`nodes.ts:309`, `build.ts:168`, `open.ts:370`), and the test was written to mean "not dropped already in this step" (a key whose collection changes kind is released by the relayout, `:536`, then again at `:638`). A reconcile never lets go a collection its own walk made; a joint step does, the patches having made it (`freeCollFromWire`, `:705`). Not dropped, its objects keep their link to it and it keeps its owner, so the deaths of the commit (`core.ts:1109-1111`), which go up the links, find them in the tree: **they stay alive and in the index of the ids, and the collection stays alive** (RC27 broken, and the hydration is right, so no comparison of the rig sees it). It shows later: an entry that names such a `$id` gets the old object "moved", and the batch moves it out of a place no replica has (`BAD_PATCH`; seed 1, step 9); or in the step itself, when the object was in the tree before, was moved by the patches into the collection they add, and the key then holds something else. **Measured**: 461 of 1799 joint steps leave such objects, each held by a collection made in the step, and 4 of them emit a batch the replica refuses; `applyBatch` then `reconcile` leaves none. Not in `writeStep`, not in the emission. **The mend is the line below the table: the test becomes "not dropped already in this step"**, read in `droppedColls`. **Taken over the other mend** (release once: `freeCollKey` skips its release when the relayout made it, and the test of `$bs` goes), which costs nothing per release, for three reasons: it is the one that was run (seed 1 green; the 100 seeds without one such object, one refusal or one difference from the twin, the inverse or the replica; `free-keys`, `free-batches`, `free-container` and `free-ids` 118 of 118; `free-write-step` from 4 red to 3); it leaves every release of a collection that was neither made nor dropped in the step on the branch it takes today; and the other removes the only guard against a second drop and puts what the relayout did into two call sites (`:629`, `:638`), read and not run. Its cost is a scan of the collections dropped so far in the step, paid only by a collection made or dropped in that step: in a reconcile alone, the second release of a key whose collection changes kind. **The core review may ask for the other if that scan is measured above the bound of G6.** **(b) A kind of keys that the patches fix and the entry empties in the same step is not fixed, and the inverse does not unfix one: the rule of pending types, not a fault.** A kind is fixed by what a commit keeps (`API.md`, "Map keys"; `open.ts:866`, `:888-897`): the twin commits between its two writes and keeps `$keys: 'number'` on the map it then empties, the joint step commits once and keeps nothing. Source, batch and replica agree, and the state of the twin cannot be reached by one batch (`keys: 'number'` travels on the patch that brings the first key, and on no other). And the inverse of the step that fixed number keys empties the map and leaves `$keys` (`API.md`, "Batches": "it does not unfix a type"): a `reconcile` alone does the same, so that one was there before the joint write; `free-batches` asserts the replay of the inverse and never met it (its number map comes as a new key). **So the twin and the replay of the inverse are compared without `$keys` on a `$map` that is empty**; `SK37` (tests) is reworded. **The sentence owed to RC31** (Crafter's to place): *"A kind of keys that the patches fix and that the entry empties in the same step is not fixed ("Pending types": fixed by what the commit keeps): the map carries no `$keys`, where `applyBatch` then `reconcile` would leave it; and the inverse of a joint step, as of any step, does not unfix a kind."* **(c) `SK37`, "Code: `index.ts` only", reads "plus one line of `free.ts`".** **Tests** (a test author writes them from this ruling; none of `src`): in `free-write-step`, `jointStep` compares the replay of the inverse (`:167-168`) and the twin (`:172-173`) with `$keys` taken off every `$map` that is empty, on both sides, and nothing else is loosened (the replica is still compared whole). Three named tests are added. **Red today, green with the mend**: *"a collection the patches add and the entry lets go in the same step is dead at the commit, with its objects; their `$id` given later is a new object"*: a map of one object with a `$id`, added by the patches and read inside `entry`; one row for each way of letting it go (the key leaves; it takes a leaf; it takes a collection of another kind; it takes a map of items of another kind), and a list of primitives; after the step `isAlive` is `false` for the collection and for the object; a later `reconcile` that names the `$id` at another key emits one `add` with its wire, the object there is not the one the patch added, and the replica has the hydration of the source. It reads the liveness and names the `$id` again because nothing else shows the fault. **Green today**: *"number keys that the patches fix and the entry empties in the same step are not kept; string keys are then taken by the same Map"* (an empty `Map` at `m`; the patches bring the keys `1` and `2.5`; the entry gives `m` empty and writes another key: the batch holds that other write alone, `m` is `{ $map: [] }` on the source and on the replica, where the twin has `$keys: 'number'`; a `reconcile` that gives `m` a text key keeps the `Map` instance); and *"the inverse of the step that fixed number keys empties the map and keeps `$keys`, by reconcile and by writeStep alike"* (the inverse is the two `remove`; replayed by the reference applier and applied as a batch by a free replica, `m` is `{ $map: [], $keys: 'number' }`) | `SK37` (3, 5, tests), RC17, RC24, RC27, RC31 |

The line of the mend (`packages/crafter/src/free.ts:560`; it stands under the table because it holds the
character that ends a cell). **Ruling P32 replaces it** (release once): this is the line P31 took, and the one
`src` held, uncommitted, when P32 was ruled.

```ts
if (v.$owner === n && (v.$bs !== this.stepNo || !this.droppedColls.includes(v))) this.dropColl(v)
```

**The ruling on the Medium of the core review of the joint write (2026-12-26)** (design arbiter; on the review by
Opus of `writeStep`, of the line of P31 and of RC31, all three uncommitted on `a3f2412`: PASS on what the code
does, one Medium on the mend of P31, five Lows. Read again: `free.ts:444-644`, `open.ts:367-372`, `apply.ts:34-65`,
`writeStep` in `index.ts`, and in `API.md` section 3 (the applier-side rule), RC14, RC25, RC31, G4 and G6; the two
copies of the bench `g6.js`. **Run**, on the Mac, by probes that are not committed, through `jest`, one process
at a time, the methods replaced on the prototype of the kernel and no line of `src` touched: the time of the
release under three forms at 2 000, 50 000 and 200 000 rows; the five files of the free container and the sweep
of P31 under four forms; minimal cases). The Medium is right: the scan of P31's line grows with the square of
the collections dropped, and the clause P31 wrote to catch it could never fire. **The mend changes: release
once.** Nothing of it is seen by the developer of an app: a release costs what it cost before P31. **One fault
that was there before was met on the way; it is not on the path of L3d and is not ruled here** (point (d)): it
is owed a ruling of Crafter's.

| # | what | clauses |
|---|---|---|
| P32 | **(a) The mend of P31 is replaced: a collection that leaves its key is released once, and `freeRelease` tests nothing of `$bs`** (the three lines below the table; option 4 of the review). P31 let the review "ask for the other if that scan is measured above the bound of G6": **that clause is withdrawn, it could never fire.** The cases of G6 (`same`, `one`, `all`, rows of three leaves) drop no collection, and the `kinds` of G4 are kinds of leaves (G4 (d)). The bound that speaks is **G4 (c)**, a time per object that does not follow the size, and the scan breaks it: each release of a collection made or dropped in the step reads the collections dropped so far in it. **Measured** (rows of three leaves and a list of one number, with `$id`; each reconcile makes the list of every row a `Map`, the next one a list again; microseconds per row, the best of 3 to 6 runs). At 2 000 then 50 000 rows: P31's line 10.1 then 16.3 (1.6 times); release once 10.6 then 11.3 (1.1); the line before P31 11.5 then 11.8 (1.0). At 2 000 then 200 000 rows, another run: P31's line 14.4 then 33.7 (2.35 times; 6.7 s for one reconcile, about 3.9 s of it the scan); release once 12.3 then 14.3 (1.16; 2.9 s). In a joint step (the patches add the rows with a list, the entry gives each a `Map`), at 2 000 then 50 000: P31's line 18.6 then 28.0 (1.5); release once 17.4 then 17.8 (1.0). **Why release once and not the field** (option 3: the step of its drop, kept on the collection). Both are green on all that was run. The field is a member of every collection of every container, with a schema too, a line of `dropColl` (`open.ts:367`: the kernel's, called for `observable()` and by the applier) and a value to give back when a nested level is abandoned (`dropLog`), its bytes not measured: that is a change of the kernel for a need of the free reconcile alone. Release once stays in `free.ts`, takes a test away and keeps no state. Options 1 and 2 are not taken: a scan from the end is still a scan, and a `Set` kept in step with the list in four places costs its bytes. **What release once rests on, written here because no guard is left behind it.** `freeRelease` has four callers (`free.ts:529`, `:536`, `:629`, `:638`). A reconcile walks a node once, its relayout before its keys (`:469`). The relayout releases what a key holds when the key leaves (`:529`) or when its kind code changes (`:536`), and a kind code that changes always runs the relayout (`:464-469`). So `freeCollKey` meets at `:629` and `:638` a collection the relayout already released exactly when the kind code of the collection in place is not that of the value the entry gives: those two lines release only when the two codes are equal. **A second drop is not harmless**, which P31 had not shown: with both releases and no test, 140 of 2 110 drops are a second one, the random differential of `free-write-step` is red, and an object of the collection that the entry names at a key read before has its link cut again at its new place (dead where it stands, the replica differing). **Run under release once**: the five files of the free container, 229 of 229, the tests of P31 and the 100 seeds among them, 33 912 collections dropped and none twice in a step; the sweep of P31, 1 799 joint steps: no object left alive out of the tree, no refusal, no difference from the twin, the inverse or the replica, 22 056 drops and none twice. Under the field: the same 229, none twice. **The three lines themselves were not run**: the probe plays their effect from outside (while `freeCollKey` runs on a key whose two kind codes differ, the collection in place is not dropped). The coder runs the five files and the tests of (b) on the lines, and a difference comes back to the arbiter. The release that the review inferred was skipped (a collection dropped, put back, then released in one step; not reached, a node being walked once) goes with the test of `$bs`: no test for it. **(b) The tests first** (a test author writes them from this ruling, before the three lines; none of `src`). **(1)** *"a collection that leaves its key is released once: an object of it that the entry names at a key read before is alive at its new place"*, by `reconcile`. Rows where the kind changes: a list becomes a `Map`; a `Map` becomes a list; a list becomes a `Set` and the object is named in another list. Rows where it does not (one release, at `:638`, after the object was named): a list of objects becomes a list of numbers, with a new key before it and with no change of keys; a `Map` of objects becomes a `Map` of numbers. In each: `isAlive` is `true` for the object and it is the instance at its new place, `isAlive` is `false` for the old collection, and a replica fed by `subscribe` has the hydration of the source. **Green on P31's line and on release once (run, the seven rows); red under a second drop (run, the three rows of a change of kind)**: it is the pin of what release once rests on, with the first test of P31, which is red when a release is missed. **(2)** *"a live list of numbers given at a key that holds another collection: the collection in place is dead, with its objects"*, marked `[SPEC-SILENT]` as test 30 of `free-container` is, and beside it. The entry gives at `k` the list read at `j` and lets `j` go; four rows: by `writeStep`, the collection at `k` added by the patches of the call, of the same kind and of another; by `reconcile`, the collection at `k` there before, of the same kind and of another. On the source alone: `isAlive` is `false` for the collection that was at `k` and for its object, `root.k` is the instance given, its snapshot is the two numbers. **It asserts nothing of the batch** (point (d)). Green on P31's line and on release once (run). It is the only way to `:629`, which the review found without a test and which the mend changes. **(3) The bench case** (`collkinds`; the name is the bench's to settle). It lives in the bench of G4 of C68b, `g6.js`, outside the repository (`~/dev/_perf-ravioli/c68b-spike/g6.js` is the copy that holds `pushpop` and `--only`; neither copy holds a case `kinds` today). The free container alone, since a schema fixes the kind of a key (G4: "`kinds` has no twin"); the rows and the steps of the measure above; and `collkinds-joint`, a `writeStep` whose patches add the rows with a list and whose entry gives each a `Map`. **It asserts the first half of G4 (c), the time per row at the largest size at most twice that at 2 000.** G4 (d) has a key that brings or takes away a collection "reported" where it has no twin; that half of (c) needs no twin, and this ruling asks that it bound this case (a bound added to G4, Crafter's to write there). **Its sizes are 2 000, 50 000 and 200 000, for this case alone**: at 50 000 the bound does not tell the scan from its absence (1.6 times with it), at 200 000 it does (2.35 against 1.16; the joint form was not read at 200 000). No named test takes a time (the rule of `nested-cost-guards`). **Mac or PC: the Mac, now, and nothing waits for a PC.** The case reads the free container against itself in one process, with no twin and no second session, so the reading above settles the choice of the mend; PC1 is down and PC2 is shared. The case is added to the bench with this lot and run once on the Mac on the build of the mend (mode `time`); its verdict under G4 (c) is the judge's, at the next pass of G4, and neither the mend nor L3d waits for it. **(c) The Lows of the review.** *`patches` that is not an array*: mended now. `writeStep` checks it first, inside the function of the transaction and inside the wrap, as `applyBatch` checks its batch (`apply.ts:40`): `BAD_PATCH`, `entry` not called. The answer is that already, by the accident of the wrap and with the message of the engine ("patches is not iterable"; run on `undefined`, `null`, a number, an object, an array-like object and a text: `BAD_PATCH`, `entry` not called, the content and `batchId` as they were). So the rows, added to the named test of the refused patch, are green before and after; they read the code, the calls of `entry`, the content and `batchId`, not the message. *`:629` without a test*: test (2), first. *RC31* (Crafter's to place; this ruling does not edit `API.md`), four sentences. *"The patches are judged in order as `applyBatch` judges those of a batch: the forms of RC25, and the applier-side rule of section 3: the limbo is empty at the end of the patches, no node id is removed and added again, and no patch is placed at or under a node that a patch of the same call added. `patches` that is not an array is `BAD_PATCH`."* *"A refused patch, an `entry` that throws, an entry that is refused: the step is undone whole, no batch, no number, nobody woken."* *"A write of the owner made from inside `entry` (`reconcile`, `applyBatch`, `writeStep`) is not specified."* (Today a `reconcile` there opens a nested level, `core.ts:542`, and an `applyBatch` is refused, `apply.ts:39`; no test pins either, and Ravioli's `entry` only reads, `SK38`.) `SK37` (2) named RC25 for the limbo and for the node added by the same call, which RC25 does not hold: it now names section 3; `SK37` (8) takes the sentence "not specified". **(d) Met on the way, there before, not ruled here: a live `List`, `Map` or `Set` of the container, given at another key than the one that holds it, is emitted wrong.** RC14 refuses the instance of another container and is silent on this one; `freeMoveColl` (`free.ts:611`) takes it; test 30 of `free-container` pins that as accepted, `[SPEC-SILENT]`, on a list of numbers and on the source alone, and it is the one test of the 229 that leans on it. Whatever the mend, by a `reconcile` alone as by a joint step: **of objects**, the batch is the `remove` of the old key and the `add` of the new one with an empty list, and a replica loses the objects (they are held back as waiting for a move that is never emitted: their link did not change); **of numbers**, the batch removes the ids of the cells and adds them again, which section 3 forbids ("the emission rule never produces it") and the reference applier refuses, while a free replica takes it (the kernel's applier counts as removed the ids of objects only, `apply.ts:58-65`, read). There since C68b. **L3d does not reach it**: the entry of a chain carries a collection at the place that holds it (`SK34`), which is nothing to write (`free.ts:628`); read, not run. What it needs is a choice of Crafter's contract, under a ruling and a lot of its own: refuse it by RC14 as the instance of another container is ("give a copy"), or emit the move | `SK37` (2, 8, Code, tests), `SK34`, RC14, RC25, RC27, RC31, G4 (c), G4 (d) |

The three lines of the mend (`packages/crafter/src/free.ts`; under the table for the same reason):

```ts
// freeRelease (:560): no test of `$bs`
if (v.$owner === n) this.dropColl(v)
// freeCollKey (:629 and :638): the relayout released `cur` when the kind code of the key changed (:536)
if (cur instanceof Coll && kcOf(cur) === kcOf(v)) this.freeRelease(n, cur)
```

**The ruling on the four points the tests of L3d left open (2026-12-26)** (design arbiter; on the tests of the
projections half of L3d, read uncommitted on `4e98c76`: `out-joint.test.ts`, 21 tests, and the joint draw of
`out-differential.test.ts`. Read with them: `representation.ts:978-1113` (`commit`, `isLanding`, the inert
`commitWith`), `core.ts:531-544` and `:1256-1330` (the queue of a wake), `free.ts:205-215`, `FreeContainer` and
`FreeOwner` in `index.ts`, RC13, RC14 and RC31 of `API.md`, S5c and V6 of `RAVIOLI-NEXT.md`. **Nothing run.**)
One point corrects a line of the list of tests, two fix what `no-joint` does, and the fourth is a hole of the
contract, closed inside the output. **Nothing of the four is seen by the developer of an app**: `commitWith` is
called by the owner, which is Ravioli.

| # | what | clauses |
|---|---|---|
| P33 | **(1) The refused entry of the tests is "a `Map` whose keys are of two kinds": the author's reading stands, and the list was wrong.** The list of `out-joint` said "a `Map` in it"; a free container takes a `Map` (RC14, its table), and that line was written before this was read (the last paragraph of this part had "a `Map` in its input" as not verified). RC14 refuses a `Map` whose keys are of two kinds, `INVALID_VALUE` (`free.ts:215`), when the entry is walked, after the patches and after `entry` was called: case 4 of `SK39`, as "the same `$id` twice". No test changes; the list is corrected. **(2) and (3) An owner with no `writeStep`: `no-joint` at every `commitWith`, whatever is pending, and `entry` is never called.** `commitWith` judges in this order: `reentrant` when a sink is inside a call (`SK28`), then `no-joint`, then the rest. So nothing is read, called or written before the throw. With nothing pending the entry could be reconciled without the method, and it is not: an owner that calls `commitWith` and cannot land a pair is wired wrong, and it would otherwise learn it by the data, at the first flush that changes a row. `commit()` still works on that owner. **Tests**: the case *"an owner with no writeStep"* counts the calls of its `entry` and asserts 0. One case is added, *"SK38 an owner with no writeStep and nothing pending: no-joint, entry not called, nothing reconciled"*: `two({ noJoint: true })`, no sink call, `commitWith` of a counted entry: kind `no-joint`, 0 call, `batchId` and `title` as they were, no batch, `counts.reconcile` and `counts.applyBatch` 0, the sink `anchored`. **(4) It is a hole, and it is closed in the output: a joint landing that Crafter queued lands nothing.** Called while the observers of the container wake, `writeStep` returns at once and its step waits in Crafter's queue (RC13, T26; `core.ts:538-540`; the listeners are inside the phase, `:1269-1271`). The output sees the number unmoved, resets itself and throws `reentrant` (`SK39`, 5); and after the phase the queued step still applies the patches and asks for the entry. So a caller that was told its landing failed would see it land, the transformation's part with it, from an `entry` called once `commitWith` is over, on an output that was reset. The same wait exists for `commit()` (`SK27`, 4) and is left as it is: its batch holds the rows alone, which the next build reads as the node in place (`SK31`), where the transformation's part is rebuilt by nothing. **The output cannot refuse before the call**: a free container has no read that says its observers wake (`FreeContainer`, `index.ts:251-263`), and nothing is asked of Crafter for it. **It refuses after. The function the output gives to `writeStep` (`SK38`) works only while that `commitWith` runs; called once it is over, it calls nothing of the owner and throws a `ProjectionOutputError` of kind `reentrant`.** Crafter then undoes the queued step whole, the patches with it (`SK37`, 4), and gives the error to the container's `onError` (ruling P26). When the patches themselves no longer apply, the queued step is refused before the function is called and `onError` has that `BAD_PATCH`: nothing lands either way. With nothing pending, `commitWith` from a reader is the owner's `reconcile` made there (RC13: queued, it lands after the phase); the output has nothing to reset and says nothing: not changed, no test. **Why the developer of an app does not see it**: Ravioli makes a call that a reader of the representation starts wait its turn until the chain is over (`RAVIOLI-NEXT.md`, S5c "waking", V6; read, not run), so case 5 is a defect of the layer (`PROJECTION_INTERNAL`); the contract of L4 owes the test that a call made from a reader of the representation lands in a chain of its own. **Tests**: the case of `SK39` (5) is rewritten, under the title *"SK39 (5) commitWith from a reader of the container: reentrant, the output resets itself, and the queued step lands nothing"*. Its sequence was not legal (a `reconcile` of the owner between a sink call and its commit: `SK34`, ruling P30): the sink call moves into the reader, as in the case of `SK27` of `out-flush`. The rig takes an `onError` that collects, given to `createFreeContainer`. `/open` holds t1 and t2, landed, and `title` is 'before'; a listener that, at its first call, patches t1 to `{ n: 10 }` and calls `commitWith` of a counted entry; the owner reconciles `{ title: 'woken', open: root.open }`. It asserts what it asserted (`reentrant`, the sink `unanchored`, `pending` 0) and, once that `reconcile` has returned: the entry was called 0 times; `batchId` moved by one, the reconcile's; `title` is 'woken'; t1 is `{ n: 1 }` and the same object; the rig received one batch; `counts.writeStep` is 1; `onError` received one value, a `ProjectionOutputError` of kind `reentrant`. Then the recovery: an `assign` of t1 `{ n: 10 }` and t2, and `commitWith` of a good entry: one batch more, `title` is 'after', the rows are `[{ n: 10 }, { n: 2 }]`, t1 and t2 are the same objects, the sink is `anchored`. Red on the inert `commitWith` as the others; on a `commitWith` that lets the queued step run, red on `batchId`, `title` and the row. **Mutant 25** is added: the function given to `writeStep` calls the owner's `entry` whenever it is called. No other test changes: the joint draw of `out-differential` stands as written | `SK38`, `SK39` (4, 5), `SK27`, `SK28`, `SK34`, `SK37` (4), RC13, RC14 |

**The ruling on the Medium of the review of `commitWith` (2026-12-26)** (design arbiter; on the review by Opus of
the projections half of L3d, committed as `329cb33`: PASS, one Medium. Read: `representation.ts:652-688` (`call`,
`detach`, `carried`) and `:978-1187` (`take`, `commit`, `commitWith`, `reset`). **Nothing run**: the colours
below are read on `329cb33`.) The Medium is right. `entry` reads and answers (`SK38`; `SK37`, 8), and nothing
held it to that: a sink call made inside it was taken, silently, and left the output wrong. **It is closed as a
misuse, `reentrant`.** Not seen by the developer of an app: `entry` is the owner's, which is Ravioli.

| # | what | clauses |
|---|---|---|
| P34 | **While `commitWith` runs the owner's `entry`, a call that writes or lands is `reentrant`: `assign` and `patch` of every sink of the output, `commit`, `commitWith` and `reset`.** Thrown at once to its caller, before anything is read or changed, as the misuses of `SK28`; on both paths of `commitWith`, the one with patches pending (the function given to `writeStep`) and the one with nothing pending (`entry` asked for before the `reconcile`). **What stays allowed inside `entry`**: every read (`carried()`, `state`, `family`, `place`, `pending`), and `detach()` and `output.sink()`, as from a `form` (`SK28`: they stage nothing and read nothing of the container). **What was wrong** (`329cb33`, read). `SinkImpl.call` refused a call inside a call of the same sink only (`:679`), and `idle` looked at the sink calls alone (`:1078`). Inside `entry` the pending patches are already taken (`take`, `:1090`), so a sink that writes there does not restage: its mirror takes the call and its patches go to a new set. When the entry is then at fault (`SK39`, 4), `commitWith` puts back the patches it took (`:1165`) and the new ones are lost while the mirror keeps them: the mirror is ahead of what is pending, a row reads wrong, or a later patch is a `BAD_PATCH` that resets every projection (`SK27`). An `assign` there anchors on the content in the middle of the transaction, the patches applied and not landed. A `reset` there leaves the sinks `unanchored` under patches that case 4 puts back; a `commitWith` there is a `reconcile` inside the step, which Crafter does not specify (ruling P32). **What the refusal gives.** The call changed nothing. If `entry` lets the error out, it is `entry` that throws: case 4 of `SK39` with patches pending (thrown as it is, a `ProjectionOutputError` of kind `reentrant`; the patches pending, the mirrors standing, the sinks `anchored`), and with nothing pending nothing is reconciled. If `entry` catches it and answers, the landing goes on as if the call had not been made. **Readers are not concerned**: a reader that the landing wakes runs after `entry` returned, and its sink calls stage for the next batch as before (`SK21`). **Code** (`representation.ts` alone, about ten lines; the coder edits no test): the output notes that an `entry` runs, around the call of `entry` on both paths and lifted in a `finally`; `idle()` refuses when a sink is inside a call or an `entry` runs; `SinkImpl.call()` refuses, after its `lifecycle` check, when the sink is inside its own call or an `entry` of its output runs. The function of ruling P33 refuses a late call before it raises the note. **Tests first, in `out-joint`, all red on `329cb33`** (each on its first new assertion: no call is refused there). **(1)** *"SK38 SK28 a patch from inside entry is reentrant; the entry then throws (case 4): the patches pending and the mirror are as before"*: `/open` with t1 and t2, a `patch` of t1 to `{ n: 10 }` pending; an `entry` that patches t2 to `{ n: 20 }`, keeps what that threw, then throws an `Error`. The call threw kind `reentrant`; `commitWith` throws that `Error`; `batchId` did not move, `pending` is what it was, the sink is `anchored`. Then `commitWith` of a good entry: one batch, the rows are `[{ n: 10 }, { n: 2 }]`, `pending` is 0; then a `patch` of t2 to `{ n: 21 }` and a `commitWith` land, the rows `[{ n: 10 }, { n: 21 }]`, t1 and t2 the same objects. **(2)** *"SK38 SK28 a patch from inside entry is reentrant; the entry answers (case 1): the landing is as without it"*: the same, the `entry` answering a good entry: the call threw kind `reentrant`; one batch, `batchId` moved by one, the rows `[{ n: 10 }, { n: 2 }]`, `pending` is 0 (on `329cb33` the patch of t2 waits there), the sink `anchored`. **(3)** *"SK38 SK28 the reentrant error that entry lets out is the entry's fault (case 4), thrown as it is"*: the `entry` does not catch: `commitWith` throws a `ProjectionOutputError` of kind `reentrant`, nothing landed, `pending` kept, the sink `anchored`; the next `commitWith` lands. **(4)** *"SK38 SK28 %s from inside entry is reentrant and changes nothing"*, one row each: an `assign` of another sink that is `unanchored` (it stays `unanchored`, and nothing of it is pending after the landing); `commit`; `reset`; `commitWith`. The `entry` keeps what the call threw and answers a good entry: kind `reentrant`; the landing lands in one batch; the sink of the batch is `anchored`. **(5)** *"SK38 SK28 nothing pending: a patch from inside entry is reentrant, nothing staged and nothing reconciled"*: no sink call before; an `entry` that patches t1 and does not catch: `commitWith` throws kind `reentrant`, `batchId` did not move, `title` is what it was, `pending` is 0; then the same `patch` and a `commitWith` land. **Green before and after**: the cases that read `carried()` inside `entry`. **Mutant 26** is added: a sink call is not refused while an `entry` runs. **For L4**: where the transformation function of an app runs, before `commitWith` or inside `entry`, is the part "API"'s to say (`SK39`, 4, allows both). No public name of Ravioli reaches a sink or the output, and a call made during a chain waits its turn (`RAVIOLI-NEXT.md`, S7; read, not run): so no code of an app should meet this refusal, and if the function runs inside `entry`, L4 owes the test of it | `SK28`, `SK38`, `SK39` (1, 4), `SK21`, `SK37` (8), `SK27` |

**The ruling on a joint step that changes nothing (2026-12-27)** (design arbiter; on the finding of the V1b runs
and its test, `2298370`. Read: `representation.ts:1106-1190` with the mend in the working tree, Crafter's
`core.ts:1058-1125` and `:1267-1271`, `apply.ts:34-56`, `index.ts:344-357`. **Nothing run.**)

| # | what | clauses |
|---|---|---|
| P35 | **A joint landing whose step ran and changed nothing is a landing, not a queued write: `commitWith` throws nothing and answers `null`.** `SK39`, 5, read "it returned and `batchId` did not move" as a queued write, and said that no sink stages a step whose net change is nothing (`SK16`). **One does**: `SK16` is said of the translation of a call, and the moves of `SK14` are written as they came. A source reordered under a sorted view re-places rows that do not change place in the end (the patches of the test: a `move` of a row to where it is, moves that undo one another, a `reorder` to the order in place); with an entry equal to the content, Crafter has no batch for the step and its number stays (`core.ts:1113-1125`, `:1267-1271`). The output then reset itself and threw `reentrant` for a landing that had run. **The two are told apart by the note of `SK38`, as 3 and 4 are**: a `writeStep` that Crafter queued returns before the function is called; one that ran called it. **`commit()` keeps its reading, and its check by the number alone**: `owner.applyBatch` moves the number to the `id` of the batch it took, whatever that batch changed (`core.ts:1112`, `:1267`), so the same moves land there as case 1 of `SK27`, and "returned, the number unmoved" is a queued write and nothing else. **Code** (`representation.ts`, two lines): the condition of case 5 gains "and `entry` was not called"; and `null` is answered when the number did not move. **Tests**: the three rows of `2298370`; **one assertion is owed there, that `commitWith` answered `null`**. **Mutant 27** is added. **Amended by AM18 (B2), the same day: "`entry` was called, so the step ran" is true of a root step only.** A `writeStep` called while a transaction of the container is open is a nested level (`core.ts:548`): the function runs at once, `entry` is called, and the number does not move until the outer step commits; by this ruling that read as a landing that changed nothing, `null` answered and the pending patches gone, and if the outer step was then undone the mirrors were ahead of the content with nothing told. **`commitWith` now refuses there before anything else, kind `reentrant`** (`SK38`), so the reading of this ruling is made of root steps only | `SK16`, `SK27`, `SK38`, `SK39` (5) |

**The contract of L4 (2026-12-26)** (design arbiter, on the relay's order of 03:39; `factory.ts`,
`read-container.ts` and Crafter's `index.ts` read at `cc487a3`; nothing run, no test, no code). It writes the part
"Declaration", `DV1` to `DV33`, and edits no clause of the parts "Engine" and "Output"; it adds rows to the tables
of `NM1` and of `RP3`. **Every ruling below is provisional, with every name, and is shown to Daniel before any
test of L4**: all of it is seen by the developer of an app. The reasons are in the part itself: what a developer
sees, `DC1` to `DC16`, apart from the internal choices 103 to 112.

| # | what | clauses |
|---|---|---|
| I1 | **a projection is declared once, on the factory** (`addProjection(place, declare)`), built in `create` and kept for the life of the instance; `declare` runs once and names a collection of the model, which is there at creation and is known by its path. `OPEN(N6)` is built on its recommendation | `DV1` to `DV4` |
| I2 | the chain is the scope of E8 in the words of `NM1`; the open spots a developer sees are built on the engine's defaults; the context is a function of the model, run at the end of each chain; the form of a group is the one recommended by question 8 | `DV5` to `DV13` |
| I3 | a place is one key of the root of the representation, the projection's alone; a projection is shown whichever transformation runs, and alone when there is none; the id of a row is `S1`, with two public helpers | `DV14` to `DV19` |
| I4 | **the point ruling P34 left open: every function of the app runs before `commitWith`** (the transformation, the contexts, then the flush); `entry` is Ravioli's own and calls nothing of the app; one landing per chain; the twin of `SK40` is the first test | `DV20` to `DV24`, `DV26` |
| I5 | **the test ruling P33 owes, and a finding: an action called from the first run of an `autorun` of the representation's container is not made to wait by Ravioli** (`activity` is of one container, AC4). The landing waits for the end of that wake phase; **one read is asked of Crafter, `activity` on `FreeContainer`** | `DV25`; `SK39` (5); ruling P33 |
| I6 | one form of error; thrown at the declaration and at creation, an error of the chain afterwards; a source that is gone keeps its last rows | `DV27` to `DV31`, `RP3` |
| I7 | **L4 is in 2.0, beside the alpha**; no version ships a declaration without the check of development; the check, the running chain, the client side and the decimals of a sum are not in this part | `DV32`, `DV33` |

**The ruling on the review of `DV25` (2026-12-26)** (design arbiter; on the reading by Opus of the finding of
`DV25`, 2: confirmed, and one case more of the same kind. Read for it: `core.ts:531-544`, `:856-870`, `:915-921`,
`:1033`, `:1040-1059`, `:1226-1349`; `index.ts:160-163`, `:241-338`; `observe.ts:246-262`, `:528-543`;
`factory.ts:440-549`, `:657-790`; `representation.ts:677-683`, `:1075-1082`, `:1138-1190`. **Nothing run.**)
**Not seen by the developer of an app**: the new case is ruled as what he sees today, and nothing he writes
changes.

| # | what | clauses |
|---|---|---|
| I8 | **a reader woken by a landing that waited is not made to wait by Ravioli either**: that landing is made from Crafter's queue, Ravioli at rest, and its commit opens a wake phase of its own. **Ruled as the first run of an `autorun`: the step at once, its landing after that phase; Ravioli does not hold the instance busy around it. One rule under every case: Ravioli reads the `activity` of the representation's container before every landing.** The read stays the one asked of Crafter; a facade of Ravioli's that counts the callbacks is refused; the probe stays the fallback, and its price is said right: paid at every landing, and every computed of the representation checks again | `DV25` (1, 2, 4); `DC14`; choice 108; `projection-reader-call`; mutant 31 |

**The amendment of 2026-12-27** (design arbiter, on D13, D14 and D16; read for it: this document, `RAVIOLI-NEXT.md`
V1 to V23, `factory.ts` at `866e144` (`transform`, `:587`; `present`, `:609`), `VIEWS-GRAPH-STUDY.md` with its
attack and its page for Daniel, `REPRESENTATION-STUDY.md`; nothing run, no test, no code). It adds `VW1` to
`VW14` to the part "Declaration", replaces or rewords the clauses `DV` that the table of that part names, and
edits no clause of the parts "Engine" and "Output" but `RC7` to `RC10` (AM8). AM1, AM2 and AM8 are Daniel's; AM3
to AM7 are the arbiter's, each with its reason in its clause, and the contradictor reads them before any test.

| # | what | clauses |
|---|---|---|
| AM1 | **a view is a value of the result of a transformation, at a key of its root** (D13). `addProjection`, its declaration function and "declared once" go; the chain keeps its words, its entry is `view`, and `with` takes a value | `VW1`, `VW2`; `DV1` to `DV4`, `DV12`, `DV15`, `DV19` |
| AM2 | **the functions of a view are trusted** (D14): never compared, never a reason to read the list again. What reads the whole source again is listed, and is short: the view appears, or the value of its `with` changes. The guard is the lint rule | `VW4`, `VW5`; `VIEWS-LINT.md` |
| AM3 | a view is known by the transformation that returns it, its place and its shape; **the functions kept are those of the run in which it appeared** | `VW3`, `VW4`; `LC2` |
| AM4 | a view that disappears is disposed and its rows leave; one that moves place, changes shape or source, or whose transformation is switched, is another view, built once; at the same place a row whose item is in both stays the same object | `VW6`, `VW7` |
| AM5 | **a function still receives a frozen plain copy of its item** (`FN2`; D2, D5): the study's "nodes on the model side", its read check in production and its gate are not carried. It is what lets a rule of text be the check | `VW4`; `FN1` to `FN3` |
| AM6 | in this lot a view stands at a key of the root only; under an object or in a row it is refused, always, and is a later lot | `VW1`, `VW14`; `DV14` |
| AM7 | everything of a chain lands in one write: the rows, a view that comes or goes, and the rest of the result | `VW9`, `VW10`; `DV20` to `DV22` |
| AM8 | **no check at run time** (D17, which closes `OPEN(N14)`): `RC7` to `RC10` are withdrawn and not built, `DC16` and the first item of `DV33` with them; `recompute` stays the oracle of the engine's tests; the lint rule reports a call it cannot read | the note at `RC7`; `DV33`, `DC16`; `VIEWS-LINT.md`, `LN8`, `LN11` |
| AM9 | **the join is the lot V2** (D16), with its own contract; it amends the scope E8 for that word only | `VIEWS-JOIN.md` |
| AM10 | **a minimum version first** (the relay's ruling, after the contradiction): the views an instance has are those of its creation, in the default transformation; what is outside is refused with a message that names the later lot, never shown wrong. The example shown to Daniel works whole in it | `VW15`; the lots |
| AM11 | **a view that faults is a failure of the transformation** (the relay's ruling, for consistency with V21; objection M3): nothing of the step is shown, the error is told. `DV29` and the working ruling `S8` are replaced on the model side; at creation `create` throws | `VW11`; `DV23`, `DV26`, `DV29` |
| AM12 | **what reads a view again has a third case**: the collection, or an object above it, is replaced by an action (M2). An instance that has a view lands by `commitWith` for its whole life (M5) | `VW5`, `VW10` |
| AM13 | **the types say the form of an item, field by field, and refuse two writings**: a chain below the root, and a list with no `map` whose item holds a reference (B2, M1, M7) | `VW1`, `VW12`; `VIEWS-JOIN.md`, `JN-T8` |
| AM14 | **the lint reports what it can recognise and cannot verify** (the relay's ruling; B3), and can be run by one command where no ESLint is set up (S5) | `VIEWS-LINT.md`, `LN1`, `LN7`, `LN11` |
| AM15 | **the rulings on the review of the tests of V1a** (2026-12-27, the arbiter's; nothing run): a chain keeps its words as data, `shape`, and Ravioli recognises it by `isChain` of the owner's entry, which is open; the two type refusals of AM13 are V1b's; the sentences that end the messages of the minimum version, proposed for Daniel; the first entry is a pinned list, the adapter keeps its `rowId` and `rowKey`, one helper makes the errors | `NM1`, `VW3`, `VW12`, `VW15`, choice 104, `RP3`, `RP4`; the lots |
| AM16 | **the rulings on the review of the tests of V1b** (2026-12-27, the arbiter's; nothing run): the sentences that end the messages of the five faults of the flush, proposed for Daniel, who has not seen them; the maker of the errors is internal and no test pins its signature, one case of the boundary test keeps the codes out of Ravioli; the cases of V1d in the files of V1b are `it.todo` lines, not refusal tests; `view-errors` is V1b's in the minimum version; the example shown to Daniel is the first case of `view-join` (V2), and the minimum version is shown when both lots have landed | `VW11`, `VW15`, choice 104, `RP3`; the lots; `VIEWS-JOIN.md`, `JN13`, `JN16` |
| AM17 | **the lot J0 of the join: the clauses of the part "Engine" that a join changes, rewritten for the minimum version** (2026-12-27, the arbiter's; nothing run; read for it: `packages/projections/src` at `c760fae`, and the code of V1b, read before its commit `02458cf`). (1) In the engine a join is a *link*, `{ name, path, key }` in `chain.links`, an internal word (`NM2`); six clauses are added, `LK1` to `LK6`. (2) The list of `JN10` is rewritten, **and ten places it did not name**: section 3, `SR3` and `LC6` (through `LC1`), `OP-H1`, `FL2`, `FL4`, `LC5`, `IE3`, `RC4`, `VW3`. The one that matters: the dirty set of a source is now read by projections of other sources, so it is emptied when every projection that reads it has run (`FL4`). (3) A fault of a link is `stage: 'link'` with one member more, `link`; two kinds are added, `bad-link-key` and `bad-link-source`. (4) A target that a `move` took out and put back derives the rows that name it, which come out equal; only a `reorder` is nothing (`JN5` said "nothing" for both). (5) `join` after a `where` or a `map`, and `with` after a `join`, are not methods, as V1a ruled for `with`: `JN9` listed them as `PROJECTION_BAD_CHAIN`. (6) **A `join` counts in the index of a word**, once for the lint and for the run time. (7) The sentences of the join, proposed for Daniel, who has not seen them. (8) The test lists of J1 and J2, case by case. (9) **Nothing closes the door on a fourth argument of `join`** (`LK3`; the relay's constraint: Daniel has not chosen between A and B) | `LK1` to `LK6`; section 3; `SR2`, `FN1`, `OP-H1`, `OP-H6`, `FD1`, `FD4`, `FL2` to `FL4`, `FB1` to `FB3`, `LC1`, `LC2`, `LC5`, `LC7`, `AT1` to `AT3`, `IE3`, `RC1` to `RC4`, `AD1`, `AD3`, `RP2` to `RP4`, `VW3`, `VW15`; `VIEWS-JOIN.md`, `JN5`, `JN9`, `JN10`, `JN13`, `JN15`, `JN17`, `JN18` |
| AM18 | **the rulings on the review of the code of V1b** (2026-12-27, the arbiter's, on the review by Opus of `7efaca0` and `02458cf`: PASS with changes; nothing run by the arbiter; written first as `_perf-ravioli/VIEWS-V1B-RULINGS.md`, which keeps the step-by-step of each test; built since: tests `6e6ab64`, code `f15e8c3`). **B1** the chains that end during one wake phase of the representation land together or not at all: when one of them fails once its flush has begun (a view that faults; a result that is invalid at the landing), nothing of the phase is shown, and everything lands with the next chain that lands. `VW11` wins over the sentence of `DV25` "the developer sees what he sees today", which gains this exception. **The one point a developer can see: a proposal for Daniel, in `DV25`; the code is what is recommended and nothing waits for his answer.** **B2** `commitWith` called while a transaction of the container is open is `reentrant`, at once, nothing read or changed: ruling P35 read "`entry` was called, so the step ran", which is true of a root step only. **B3** three paths gain a pin, no change of `src`. **B4** an internal error of the engine is told even when a view faults in the same flush. **B5** Ravioli reads the `name` and the `kind` of an error of the output: a documented choice. **B6** on an instance that has views, a result that is the root of its own representation is `PROJECTION_VIEWS_CHANGED`; any other result that is not a plain object is refused by the container, as with no view. **B7** the place of a chain given by a static representation is a pointer, its key escaped. **B8** the limits of the types of a result: a chain more than eight objects down is not seen by the types and is refused at run time all the same; the mark of a chain in two builds. **B9** the exact version of `@warfog/projections` in `package.json` stays, a test keeps it in step; `@warfog/crafter` is declared with the lot of the publication. Twelve tests, two mutants (37, 38) | `DV25` (2, 4), `DV26`, `DV31`, `VW1`, `VW9`, `VW11`, `VW12`, `VW15`; `SK2`, `SK28`, `SK37` (8), `SK38`, `SK39` (5), ruling P35; choice 104; the lots (the tests of AM18, mutants 37 and 38) |
| AM19 | **the rulings on the premises the test authors of the join doubted** (2026-12-27, the arbiter's; the tests of J1 and J2 read unrun and uncommitted; nothing run). Eleven premises, each with its reading and what the test does: `VIEWS-JOIN.md`, "The rulings on the tests of J1 and J2". The author's reading stands in ten; one test changes (a step refused by Crafter rejects the call and tells nothing to `onError`). **Corrected in the contracts**: an array assigned to a joined collection is read patch by patch, as `VW5`, 3, says of the main one (`JN5` had it as a load); **`derived` counts the element whose `key` faulted** (`FL3`: with links an element is started at its first `key`); the message of a bad joined collection holds the name of the join (`VW15`); the model of the tests of J2 gains a list that can die. **A `key` called with two arguments is pinned, and closes nothing on a fourth argument of `join`** | `FL3`, `AT3`, section 3, `VW15`; `VIEWS-JOIN.md`, `JN5`, `JN17`, `JN18` |
| AM20 | **the views have their own entry, `@warfog/ravioli-next/views`** (2026-12-27, the relay's decision, reversible; the arbiter's contract is `VIEWS-ENTRY.md`, VE1 to VE14; nothing run by the arbiter; built: tests `1fe55fd`, code `126ed86`, reviewed by Opus: PASS). `view`, `rowId`, `rowKey` and the five types of a chain leave the main entry, which loads no module of the projections any more. *Reason*: an app with no view ran slower only because the main entry loaded them. **What a developer sees: two imports**, and, where a chain arrives while the views are not loaded, an error that names its place and the import to write; **its sentence is proposed for Daniel**. While the entry is not loaded no key of a result is tested. The lint reads `view` from the views entry and from the projections, and no longer from the main entry. The standalone bundle keeps `view`. **Nothing reads, counts or wraps the arguments of `join`** (`JN18`) | `VIEWS-ENTRY.md`; the example of "What a developer writes"; `VW12` (3), `VW13`; choice 103; `VIEWS-LINT.md`, `LN2`, `LN12`; `VIEWS-JOIN.md`, the rig of J2 |
| AM22 | **the feed stands on a pair, and takes a fork batch by its `base`** (2026-12-28; the amendment that `TIME-TRAVEL-VIEWS.md` owed this file for lot 2 of the time travel, TV18 and TV20, written with the code: the adapter at `ee08309`, the Ravioli half of `fork()` at `41752e1` with its fixes `e8b86a0`. Read for it: `packages/projections/src/adapters/container.ts`; `packages/ravioli-next/src/factory.ts`, `history.ts`, `read-container.ts`, `run-state.ts`, `view-engine.ts`; Crafter's `fork.ts` and `apply.ts`. Nothing run by its writer). **It decides nothing: it brings this file to the code.** From lot 2 a `restore`, a `reset` and a `fork()` of a Ravioli instance land by Crafter's `fork` (`TIME-TRAVEL.md`, TL20): Crafter's epoch moves, and the batch bears the number of the step landed on, not the next number. (1) The adapter keeps the pair (epoch, number) of the last batch fed where it kept a number; a batch that carries `forkFrom` is its successor when its `base` is that pair, whatever its number; "the container stands where the feed stands" is the equality of the pair, and a container in another epoch than the feed's makes the flush start again from the container. (2) A `restore` and a `reset` are still followed by their changes, on the delta path, with no `reset()` of the engine; a `fork()` feeds no change. (3) The two epochs of `DS3` are equal on an instance; the date still takes `instance.epoch`. (4) Rulings J1 and J4 are unchanged and read on pairs. **Wherever else this file says "the adapter's number" or "the container's number" of the container adapter (choice 55; the test lists of section 19), read the pair.** *Its number*: AM21 is the row of `feature/join-key` (JK13, the fourth argument of `join`), merged into `dev` before this lot, so this row is AM22 | `AD2`, `AD3`; `FD0`, `FD6`, `DS3`, `DV24`, `VW5`; section 3 (`ContainerFeed.reset`); choice 25; rows 3, 4 and 17 of the delta of 2026-12-25; rulings J1 and J4; section 19 (`feed.test.ts`); section 20 ("Closed by reading"); the part "API"; `TIME-TRAVEL-VIEWS.md`, TV2, TV8, TV18, TV20 |
| AM21 | **the fourth argument of `join`: a join found by a field of the target** (Daniel's yes of 2026-12-27, relayed: the answer B of `VIEWS-JOIN.md`, question B1; the contract is `VIEWS-JOIN.md`, `JK1` to `JK14`, **and it rules**; the contract `57f27cb`, the tests `0a490b2`, the code `7869380`, `66e378d`, `988d05d`, the test of the review `3b12e68`, its fixes `6ae1170`; reworded here 2026-12-28, nothing run by the arbiter). `join(name, collection, key, by)`: `by` is optional, a function of one record of the joined collection that gives the text by which that record is found; the joined object of a row is the first record of the list for which `by` gives the very text the row's `key` gave. With no `by` a join is the join of before, found by `$id`, call for call. In the engine a link gains one optional member, `by`; a fault of a `by` is `stage: 'link'` with `key: null` and one member more, `target`; one kind is added, `bad-link-by`; no error code is added. **This row adds no meaning**: the clauses named beside it are reworded where they said "found by its id" alone, as `JK13` owed, **and seven places that its list did not name**, which said "three members" or "by the id" alone (the row of the link in the table of `NM1`, the opening of "The links of a chain", `LK1`, `OP-H6`, `FB1`, `AD1`, the row of `PROJECTION_BAD_JOIN_KEY` in `RP3`); where one of them and `JK1` to `JK12` differ, that section rules. The days of the lots are left as they were written | the table of `NM1`; section 3; `OP-H6`, `LK1`, `LK3`, `LK5`, `LK6`, `FB1`, `FB2`, `FB3`, `LC2`, `AT2`, `AT3`, `RC2`, `RC3`, `AD1`, `RP3`, `VW3`, `VW15`; `VIEWS-LINT.md`, `LN2`, `LN4`, `LN9`; `VIEWS-JOIN.md`, `JK13` |

# Part "Engine" (lot L2)

## 0. What this part is, and how to read it

- **Internal.** Nothing of this part is exported by the entry of the package. It fixes what the engine holds, computes and
  hands out, so that the tests can be written before the code. It fixes **no public name and no behaviour a
  developer sees**: those are Daniel's (plan, section 8) and belong to the part "API".
- **`OPEN(Qn)`** marks a spot whose final form depends on question n **of section 8 of the plan** (the plan's
  numbering, not the numbering of Daniel's batches), still open. **`OPEN(Nn)`** marks a question that section 8 does
  not ask (listed in section 20). At such a spot the text gives the engine's default, which is the recommended
  answer; another answer changes that spot and only it.
- **A clause has a name** (`DL1`, `SR2`, `FD3`...). The tests cite the clause they pin. A clause marked
  *(informative)* describes a way to do it; the others are normative. Section 19 gives the old name of each clause
  that was renamed by the revision.
- **Projection** is the internal term of this contract for what the first version called a view. It is the working
  word of D1 and may change as a public word; as an internal word it stays.

**The names, in one place.**

- **NM1. One table, one module.** The table below is the only place of this contract where a public name is written.
  In the code the public names of the projections live in **one module, `src/names.ts` of their package** (written
  with L4): the entry function, the methods of the builder, the error codes. The entry of the package re-exports
  from that module only; no other file of `src` spells a public name, in an export or in a message (a message takes
  the names from that module). A rename is a change of that file and of this table. A test of L4 pins it. The name
  of the package itself is in the table too; this contract writes its directory as `packages/projections`.
  **Ruled 2026-12-27, on the review of the tests of V1a, three points.** (1) *The first entry exports `view`,
  `rowId` and `rowKey` at run time, each the very function of `names.ts`, and nothing else*: the test pins that
  list, not the keys of `names.ts`, which may also export, for the other files of the package, what carries the
  codes and the sentences (the maker of an error, choice 104). (2) *One exception to "no other file spells a
  public name"*: the adapter `src/adapters/representation.ts` keeps its own `rowId` and `rowKey` (`SK9`, lot
  L3a, whose tests are written against them). They take the pointer of a place, of any number of segments
  (`/open`, `/a/b`); the public pair takes the name of a key of the root, and calls them with `/` and that name
  escaped as one segment. No other file exports that pair, the owner's entry included; a rename of the public
  pair changes `names.ts` and this table, not the adapter. (3) *An error a developer sees is a `CrafterError`
  made by one helper, outside `src/core`*, as `ravioliError` is (`ravioli-next/src/errors.ts:33-35`): Crafter
  types its codes as its own, so the helper casts the code, and nothing is asked of Crafter. No other file of
  `src` constructs a `CrafterError`; the class joins the entry points of `AR6`, and the first entry then loads
  Crafter at run time.
- **NM2. Internal names are neutral.** The engine uses the names of the left column. None is a candidate public
  name. (The first version called the row-making stage `project`; it is `shape` now, since `project` became a
  candidate for the entry.)
- **NM3.** The error codes proposed by question 23 of the plan carry the excluded word (`VIEW_...`): they are
  provisional names of the same table, to settle with `OPEN(Q23)`.

| internal name | provisional public name | open |
|---|---|---|
| the package, `packages/projections` | `@warfog/projections` | `OPEN(Q1)` |
| `define(path, chain, sink)`, a *projection* | `view(collection)` (D13, 2026-12-27; it was `project(collection)`, D1) | `OPEN(Q1)` |
| `rechain(chain)` (section 21) | none yet | `OPEN(N7)` |
| stage `keep` | `where` | `OPEN(Q2)` |
| stage `shape` | `map` | `OPEN(Q3)` |
| terminal `list`, with or without `sortKey` | `orderBy` | `OPEN(Q4)`, `OPEN(Q5)` |
| terminals `count`, `sum` | `count()`, `sum(fn)`; an option of `sum` that declares the number of decimals, no name yet | `OPEN(Q6)`, `OPEN(N12)` (`Q7` is closed: D12) |
| terminal `group` | `groupBy` | `OPEN(Q8)`, `OPEN(Q9)` |
| *context* | `with({...})`, a value (`VW2`, 2026-12-27; `DV12` first had `with(fn)`, a function of the model) | `OPEN(Q10)`, `OPEN(Q12)`, `OPEN(Q13)` |
| fault kinds of section 3 | the codes of question 23 | `OPEN(Q23)` |
| `rowId(place, key)`, `rowKey(place, id)` (`SK9`, part "Output") | `rowId(place, id)`, `rowKey(place, id)`, the place given by its declared name (`DV16`) | Daniel (the part "Declaration") |
| the declaration of a projection on Ravioli's factory (part "Declaration") | none: a view is a value of the result of `setRepresentation` (`VW1`, D13; it was `addProjection(place, declare)`, `DV1`) | closed by D13 |
| a *link* of a chain: `chain.links`, `Link`, with its optional member `by` (`LK1`, `LK3`; the join of `VIEWS-JOIN.md`, lot V2). The kinds `bad-link-key`, `bad-link-source`, `bad-link-by` | `join(name, collection, key, by)`, `by` optional (D16; the fourth argument: `VIEWS-JOIN.md`, `JK1`); `PROJECTION_BAD_JOIN_KEY`, `PROJECTION_BAD_SOURCE` | Daniel saw the form of three arguments, and said yes to the fourth (reworded 2026-12-28, AM21: this cell said that how a join finds its target was his to answer, question B1 of `VIEWS-JOIN.md`; he answered B, the fourth argument); the name `by` is the arbiter's (`VIEWS-JOIN.md`, "Internal choices"); the code is `OPEN(Q23)` |
| the lint rules (`VIEWS-LINT.md`, lot V1L) | `@warfog/eslint-plugin-ravioli`, rules `@warfog/ravioli/pure-view-function` and `@warfog/ravioli/unverified-view-function`; the command `ravioli-lint-views` | internal choice of the arbiter |
| the code of the minimum version (`VW15`) | `PROJECTION_VIEWS_CHANGED` | `OPEN(Q23)` |
| the aggregates of a `group` | `g.count()`, `g.sum(fn)`, in the record given to `groupBy` (`DV11`) | `OPEN(Q8)` |
| the entry of the package that an owner uses (the engine, the adapters) | `@warfog/projections/owner` (choice 104) | internal: not written by the developer of an app |
| the codes the part "Declaration" adds (`RP3`) | `PROJECTION_BAD_PLACE`, `PROJECTION_DECLARATION_THREW`, `PROJECTION_PLACE_WRITTEN` | `OPEN(Q23)` |

**Scope (E8).** One linear chain per projection: a head of `keep` and `shape` stages, then one terminal among `list`
(in source order, or by a sort key with ties in source order), `count`, `sum` on finite numbers, decimals included
(D12, `OP-S1`), and `group` with `count` and `sum` aggregates. **Amended by D16 (2026-12-27), for one word: a
chain may name other collections by `join`, in the form and within the limits of `VIEWS-JOIN.md` (lot V2).** So
"one linear chain per projection" reads: **one main source, whose elements are the keys of the projection, and
the sources its links name** (`LK1` to `LK6`, written by the lot J0; until J1 lands the engine reads no link).
Not in 2.0: any other `join` (a row per pair, a link found by anything but the id, a map as a linked source, a
link through a link: `VIEWS-JOIN.md`, `JN12`), `free`, `min`, `max`, nested
projections, a projection on a projection (`OUT5` says what the revision makes free and what it does not), a tracked
production mode, a balanced tree for very large sorted projections. Also not in L2, by this contract: a whole
re-sort on the delta path (`OUT3`). After the projections (roadmap): an optimiser that reorders the operators of a
chain, as a database does; it would lean on `FN1` (a function depends on its item and its context only), and would
have to give up or restate two promises made here: a stage never runs on an item that a `keep` before it rejected
(`OP-H2`), and an operator is known by its position (`RM1`). **What the operators cannot express is not a projection: it stays a classic
computed, recomputed then reconciled (D4), and computed stays another word (D3).** The engine offers no operator
that runs an arbitrary function over a whole collection, and none is to be added to stand for a computed.

## 1. Vocabulary

- **Document**: a tree in Crafter's wire form (`API.md`, section 6) that changes by batches of patches. On the model
  side it is the model container's; on the client side it is the representation as the network brings it. The engine
  never sees the document, only what a feeder gives of it.
- **Feeder**: whoever gives the engine snapshots and batches. A **container adapter** (section 15) on the model
  side; a **network receiver** on the client side. The engine cannot tell them apart.
- **Source**: a collection of the document that at least one projection reads, **named by its path** (`SR1`): a
  list, or a Map (`SR8`, `OPEN(Q19)`). The engine keeps a copy of it (`SR2`). A projection has one **main
  source**, whose elements are its keys, and the **linked sources** that the links of its chain name; **the
  sources of a projection** are these, and **the projections of a source** are those that read it, either way.
- **Link** (lot V2): the engine's word for a join (`NM2`): for each element of the main source, at most one
  element of a linked source, the **target**, handed to the functions as the **joined object** (`LK1` to `LK6`).
- **Slot**: the path segment that names an element under its collection (`API.md`, section 6, "Paths"): in a list
  the element id; in a map the map key.
- **Item wire**: the wire form of one element of a source, as the engine holds it. **Item value**: the plain frozen
  value a developer function receives for that element (`FN2`). **Key**: the id of the element (`KY1`), a string.
- **Chain**: a *head* (zero or more stages, each `keep` or `shape`) and one *terminal*. The **cut** is the end of
  the head.
- **Row**: what the head makes of one item: plain, immutable data (`IN3`). **Held row**: the row the cut last let
  through for a key; the engine keeps one per key that the head accepts.
- **Member**: a key that has a held row. `m` is the number of members of a projection, `N` the size of its source.
- **Context**: one plain value per projection, given by its owner, read by the functions of the head (`LC5`).
- **Feed**: applying a batch to the copies of the sources and recording what it touched (section 9). **Flush**:
  computing the projections, once, when the step is over (section 10).
- **Sink**: where a projection delivers its result (section 8). In L2 a plain object of the tests; in L3 the writer
  into the representation container; on a client, whatever holds the perception.
- **Developer function**: any function of a chain (`fn` of a stage, `sortKey`, `of`, `by`, the `key` of a link).

## 2. Architecture: one engine, fed by patches only (D2)

- **AR1. The core imports nothing.** The engine core is `packages/projections/src/core/` (`AR6`). Its files import
  only one another: **no import from `@warfog/crafter`, not even a type** (the five-line `Patch` type is
  declared again in the core; a type test of the adapter checks that Crafter's `Batch` is assignable to the core's
  `FeedBatch`). The core calls no `getById`, no `idOf`, no `pathOf`, no `isAlive`, no `untracked`; it holds no node
  and reads none. It runs wherever JavaScript runs. The boundary test of the package pins it: every import specifier
  of a file under `core/` is a relative path that stays inside `core/`.
- **AR2. One input.** A source is built from **a snapshot** (the wire form of its collection, `SR3`) and then kept
  right by **batches in Crafter's patch format** (`API.md`, section 6: `add`, `remove`, `replace` with the node
  `replace` of choice 62, `move`, `reorder`; paths made of keys and ids, never positions; the limbo). Nothing else
  enters the engine. **Two containers give this input today.** On the model side, a container with a schema. On the
  client side the document is the representation, and its container is a **free container** (`API.md`, choice 68;
  Ravioli makes it at `factory.ts:486`), not an `observable()` one as the first revision read it. Its wire is RC23
  (`API.md:2849`): an object is `{ $id, $added: [{ $key, value }, ...] }`, every key an added key, no `$nullable`.
  Its patches are RC24 (`API.md:2857`): the paths start at the root; the keys of an object are emitted as the keys
  of a map are (`add` with `after`, `remove`, `replace` of a leaf); a key that takes a value of another kind is
  `remove` then `add`, never a `replace`; the items of a list, of a map and of a set as in any container. The
  tables of `FD3` and `FD5` take both; `copy-free.test.ts` and `free-feed.test.ts` (section 19) run the second on a
  real free container.
- **AR3. One value for the functions.** On both sides a developer function receives a plain frozen value built from
  what the patches carried (`FN2`), never a node.
- **AR4. One output.** A projection hands out patches of the same format, and a snapshot of the same wire form
  (`OUT2`, `OUT5`).
- **AR5. Adapters are outside the core** (`src/adapters/`, section 15). They may import `@warfog/crafter`, **by its
  public entry only**. The container adapter turns a live collection into a path (`pathOf`), gives the snapshots,
  and feeds the batches of the container. A feed by touched nodes (lot L1, out of this round), if it is ever built,
  is another adapter: it builds batches of the same format; it adds nothing to the core. **It is not a core hook**:
  the first revision named a hook `onCommitTouched`; if the lot comes back it reads the public
  `container.stepChanges()` of lot R7, which is on a branch of its own and not merged when this is written, so the
  sentence holds only if R7 is merged (`AD5`).
- **AR6. A package of its own (D8).** The projections live in `packages/projections`, not in `packages/ravioli-next`:
  `src/core/` (the engine, `AR1`), `src/adapters/` (`AR5`), `src/names.ts` (`NM1`). The package does not depend on
  Ravioli; Ravioli depends on it for the model side (L4). What it uses of Crafter is a short list of reviewed public
  entry points, in the adapters and the tests only: `pathOf`, `getHydration`, `untracked`, `batchId`, `epoch`, the
  content comparison `sameContent` (as the reference of `EQ1`), later the wire of one node (`OPEN(N5)`) and, if L1
  is ever built and R7 is merged, `stepChanges()` (`AR5`; no hook `onCommitTouched` is asked of Crafter). The
  boundary test of the package pins three rules: `AR1`; the adapters name Crafter by
  `@warfog/crafter` only; one test file may re-export Crafter's replay tools (section 19). A client that imports the
  core pulls no code of Crafter.

Why a copy of the source is now needed, and what it costs, is `SR2` and section 20, choice 1.

## 3. Internal surface (what the tests import)

`packages/projections/src/core/index.ts` and `packages/projections/src/adapters/container.ts`. These names are
internal; the coder does not rename them without the arbiter, since the tests are written against them.

```ts
// ---- core/index.ts: no import outside core/ (AR1) -----------------------------------------------------------
type Patch =                                   // Crafter's patch type, declared again (API.md, section 6)
  | { readonly op: 'add';     readonly path: string; readonly value: unknown; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'remove';  readonly path: string }
  | { readonly op: 'replace'; readonly path: string; readonly value: unknown }
  | { readonly op: 'move';    readonly from: string; readonly path: string; readonly after?: string | null; readonly keys?: 'number' }
  | { readonly op: 'reorder'; readonly path: string; readonly order: readonly string[] }
interface FeedBatch { readonly patches: readonly Patch[] }   // a Crafter Batch fits; id, origin, inverse are not read

type Key = string                    // KY1
type SortKey = number | string       // OP-L3; OPEN(Q4)
type GroupKey = number | string      // OP-G1; OPEN(Q9)

interface Delta<R> { readonly key: Key | GroupKey; readonly old: R | null; readonly cur: R | null }   // DL1

type Stage =
  | { readonly kind: 'keep';  readonly fn: (input: any, context: any) => unknown }
  | { readonly kind: 'shape'; readonly fn: (input: any, context: any) => unknown }
type Agg = { readonly kind: 'count' } | { readonly kind: 'sum'; readonly of: (x: any) => number }
type Terminal =
  | { readonly kind: 'list';  readonly sortKey?: (row: any) => SortKey; readonly dir?: 1 | -1 }
  | { readonly kind: 'count' }
  | { readonly kind: 'sum';   readonly of: (x: any) => number }
  | { readonly kind: 'group'; readonly by: (x: any) => GroupKey; readonly aggs: readonly Agg[]
      readonly sortKey?: (key: GroupKey, values: readonly number[]) => SortKey; readonly dir?: 1 | -1 }
interface Link {                               // LK1 (lot V2, J0): a join, under the engine's word (NM2)
  readonly name: string                        // the member of the second argument that holds the joined object (LK4)
  readonly path: string                        // the path of the linked source (SR1)
  readonly key: (item: any, context: any) => unknown   // LK2: a reference, a text, null or undefined
  readonly by?: (target: any) => unknown       // LK3 (VIEWS-JOIN.md, JK1): given one record of the linked source, the text by
                                               // which it is found: a text, null or undefined. Absent or undefined: by its id
}
interface Chain { readonly head: readonly Stage[]; readonly terminal: Terminal; readonly links?: readonly Link[] }
// A Stage and a Terminal may also carry `readonly name?: string`: read by the reports only (RP4), never by the engine.
// `links` absent or empty: no link (LC2). The tests of J1 give a link its first three members and no other (JN17);
// those of `join-by.test.ts` give some a `by` (JK14).

type Content =                                 // what a projection holds, keys typed (inspection, RC5)
  | { readonly kind: 'list';   readonly entries: ReadonlyArray<{ readonly key: Key | GroupKey; readonly row: unknown }> }
  | { readonly kind: 'scalar'; readonly value: number }
type State =                                   // the wire form of a content (OUT5)
  | { readonly $list: ReadonlyArray<{ readonly $id: string; readonly value: unknown }> }
  | number
interface Sink {                               // OUT1; `date` is the argument of the flush (DS3)
  assign(state: State, date?: unknown): void
  patch(patches: readonly Patch[], date?: unknown): void
}

interface Fault {
  readonly projection: Projection
  readonly internal: boolean                 // true: section 13; false: section 12
  readonly swap: boolean                     // true: raised while a new chain was tried (RM7)
  readonly kind: string                      // 'threw' | 'bad-row' | 'bad-sort-key' | 'bad-group-key' |
                                             // 'not-finite' | 'sink' | 'unknown-key' | 'route' |
                                             // 'bad-link-key' | 'bad-link-source' | 'bad-link-by' (LK2, LK3)
  readonly stage: number | 'terminal' | 'link' | null   // index in chain.head, the terminal, or a link
  readonly link?: number                     // on a fault of a link only: its index in chain.links (AT3). No other
                                             // fault has this member: the faults of before J0 are what they were
  readonly target?: string                   // on a fault of a `by` only (AT3; VIEWS-JOIN.md, JK7): the id of the slot of
                                             // the record `by` was given; `key` is then null. No other fault has this
                                             // member, not even as undefined
  readonly key: Key | null                   // the item being derived, when there is one
  readonly error: unknown
}
interface FlushReport {
  readonly projections: ReadonlyArray<{
    readonly projection: Projection
    readonly path: 'idle' | 'delta' | 'fold' | 'build' | 'swap' | 'fault' | 'lost' | 'wait'   // FL3, RM2
    readonly reranked: boolean                                                       // FB2
    readonly derived: number                 // items on which the head started, in this flush, for this projection
                                             // (with links: started at the first `key` of the item, FL3)
    readonly patches: number                 // patches handed to the sink (0 with `assign`)
  }>
  readonly faults: readonly Fault[]
  readonly stale: readonly string[]          // paths of the sources that wait for a snapshot (SR3, SR7, IE3)
}
interface Trace { readonly projection: Projection; readonly at: 'cut' | 'group'; readonly deltas: ReadonlyArray<Delta<unknown>> }
interface ProbeEntry {                         // RC11: what a probe receives for its projection, after each flush
  readonly path: 'idle' | 'delta' | 'fold' | 'build' | 'swap' | 'fault' | 'lost' | 'wait'   // as in the report
  readonly cause: 'first' | 'load' | 'reset' | 'fault' | 'diverged' | 'back' | null         // why a build ran; null on any other path
  readonly reranked: boolean
  readonly derived: number
  readonly patches: number
  readonly check: { readonly ran: boolean; readonly ms: number | null; readonly diverged: boolean } | null   // null: the check is off
  readonly stages: null                        // reserved for the per-stage detail of the profiler (L5); null in L2
}

interface EngineOptions {
  onFault?: (fault: Fault) => void
  trace?: (t: Trace) => void
  resolve?: (path: string) => unknown        // SR7: the wire of the node at `path`, as the batch being fed leaves it
  check?: number                             // RC8: the rate of a new projection; default 0
  probation?: number                         // RC10: default 3
  onDivergence?: (projection: Projection, divergence: Divergence) => void          // RC8
}
interface Engine {
  readonly fullThreshold: number             // Infinity, and nothing sets it (FB4)
  define(path: string, chain: Chain, sink: Sink, context?: unknown, name?: string): Projection   // LC2, RP4
  load(path: string, wire: unknown): void    // SR3: the snapshot of a source
  feed(batch: FeedBatch): void               // section 9
  reset(): void                              // LC6
  flush(date?: unknown): FlushReport         // section 10; `date` is handed to every sink call, unread (DS3)
  recompute(projection: Projection, chain?: Chain): Content                       // section 14
  verify(projection: Projection, chain?: Chain): Divergence | null                // RC7: the development check
  sourceState(path: string): 'unloaded' | 'present' | 'absent' | undefined        // undefined: no projection reads it,
                                             // as its main source nor through a link (SR2)
  sourceWire(path: string): unknown          // the copy read back, for the tests (O(N)): the engine's own item wires (below)
}
interface Divergence { readonly expected: Content; readonly obtained: Content }   // RC7
interface Projection {
  readonly name: string                      // the name given to `define`, else `<path>#<rank>`: the number of `define` calls
                                             // the engine took for that path before this one, from 0, disposed ones counted (RP4)
  readonly path: string                      // the path of its main source; the linked paths are in chain.links
  readonly state: 'unbuilt' | 'live' | 'invalid' | 'lost' | 'disposed'            // LC1
  readonly held: number                      // number of members; 0 unless 'live'
  readonly chain: Chain                      // the chain in place (RM1)
  setContext(context: unknown): void         // LC5
  rechain(chain: Chain): void                // section 21: another chain, from the next flush
  readonly probation: number                 // RC10: the checked flushes still owed
  setCheck(rate: number): void               // RC8: 0 is off; hot, per projection
  setProbe(fn: ((entry: ProbeEntry, ms: number) => void) | null): void            // RC11
  content(): Content                         // what the sink holds if it applied everything; 'live' only
  dispose(): void                            // LC7
}
class ProjectionInternalError extends Error { readonly kind: string }             // section 13
function createEngine(options?: EngineOptions): Engine
function wireAt(wire: unknown, path: string): unknown        // SR9: the wire found down a path, or undefined
function stateOf(content: Content): State                    // OUT5
function sameContent(a: unknown, b: unknown): boolean        // EQ1: the core's own

// ---- adapters/container.ts: may import '@warfog/crafter' (AR5, section 15) -----------------------------------
interface ContainerSurface {                 // AD1: all the adapter reads of a container; `Hydration` is Crafter's type
  readonly batchId: number
  readonly epoch: number
  getHydration(): Hydration                  // may throw STEP_HELD (AD3)
  untracked<R>(fn: () => R): R
}
interface CollectionLink {                   // AD1 (J0): a link that names its collection as `define` names the main one
  readonly name: string
  readonly source: object                    // a live collection: the adapter reads its path
  readonly key: (item: any, context: any) => unknown
  readonly by?: (target: any) => unknown     // the `by` of `Link`: it goes to the engine's link as it is (JK12)
}
interface CollectionChain {
  readonly head: readonly Stage[]; readonly terminal: Terminal; readonly links?: readonly CollectionLink[]
}
interface ContainerFeed {
  readonly engine: Engine
  readonly fullThreshold: number
  define(collection: object, chain: Chain | CollectionChain, sink: Sink, context?: unknown, name?: string): Projection   // AD1, RP4
  feed(batch: ReadonlyBatch): void           // AD2
  reset(): void                              // AD3; the engine's reset(), and the container's pair (epoch, number) is taken (AD2, ruling J1; AM22)
  flush(date?: unknown): FlushReport         // AD3, AD4
  recompute(projection: Projection, chain?: Chain): Content
  verify(projection: Projection, chain?: Chain): Divergence | null
}
function attachContainer(container: ContainerSurface, options?: EngineOptions): ContainerFeed
```

`trace` is for the tests of the invariants: it is called once per projection, per flush and per point (`cut`: the
deltas that leave the cut; `group`: those that leave the `group` operator), only when the array is not empty, before
the sink is called. **A build makes no delta, so a build is not traced** (ruling T1): `FB3` compares with nothing and
makes its state anew, and `trace` is not called for a projection in the flush that builds it, at `cut` nor at
`group`, whatever the cause of the build. The first delta of a key after a build has for `old` the row that the build
held: for a `list`, and for the rows of the groups, the very object that the `assign` handed out (`OUT1`, `IN2`).
**The trace of `cut` is called before the trace of `group`, and both when the result of the flush for that
projection is whole** (ruling U4; `AT1`), before its sink when the sink is called: a projection that faults before
that is not traced in that flush, at either point, and a fault of the sink comes after its traces. When the cut
has deltas and no group emits, `cut` alone is traced. What `trace` or `onFault` throws does not touch the flush, and
is thrown by `flush` when it is over (`FL7`).

`sourceWire` and `sourceState` are for the tests, which read the copy through them alone while the flush is the
stub's (`copy.test.ts`, section 19). `sourceWire(path)` answers by the state of the source and never throws:

- `present`: the collection in the wire form that `load` takes (`SR3`): `{ $list: [{ $id, value }, ...] }`, or
  `{ $map: [{ $key, value }, ...] }` with its `$keys` when it has one, the slots in the order of the copy (`SR6`).
  **Each `value` is the item wire the engine holds, the very object, never a copy of it**: `SR4` is read through it
  (the value that was given is the value held; an untouched part of a touched item is the same object; an item that
  no patch touched is the same object from one call to the next). The envelope (the outer object, its array, its
  entries) may be made anew at each call, which is the O(N); no identity is read on it, and nobody writes into it.
- `absent`: `null`, the value `load` takes for it.
- `unloaded`, and a path that no projection reads: `undefined`. There is no copy to hand.

## 4. The delta, and the four invariants

- **DL1. Form.** A change travels as `{ key, old, cur }`. `old === null`: the key arrives. `cur === null`: the key
  leaves. Both set: the row of the key is replaced. It is a Z-set indexed by key with a weight of 0 or 1 per key:
  there are no duplicates.
- **DL2. `null`, never `undefined`.** `old` and `cur` are a row or `null`. They are never `undefined`, and never both
  `null`. The same holds in what the sink receives: the `after` of an `add` or of a `move` is a key or `null`, never
  absent. A test for "is there a row" is `!== null` everywhere, so a row that is `0`, `''` or `false` is a row.
- **DL3. Shape.** A delta is always created with its three properties, in the order `key`, `old`, `cur`.

The four invariants hold at every point of a chain where deltas travel (after the cut, after `group`), for every
flush, whatever the path that produced the deltas (delta path, fold, re-rank):

- **IN1. One delta per key.** A flush carries at most one delta per key at a given point.
- **IN2. `old` is what was last emitted.** `d.old` is the row this point emitted as `cur` for this key at the last
  flush that emitted one, or `null` if the key is not a member; it is that very object, not an equal one. `d.cur` is
  the row of this flush, or `null`.
- **IN3. A row is never modified once emitted.** A change makes a new object. When the new row equals the held one
  (`EQ1`), no delta leaves and the held object stays: the identity of a row changes only when its content does. The
  engine never writes into a row, and a sink must not either. The engine freezes what it builds itself (the item
  values, `FN2`; the context, `LC5`; the value arrays of `group`, `OP-G5`); a row that shares a part of its item
  value stays right for ever, since that part is frozen and never rewritten (`SR4`). Whether a row a developer
  builds is frozen or checked is the part "Safeguards".
- **IN4. No developer function ever runs on an old row or an old item.** Every developer function of a chain runs in
  the head, on the current side only, at most once per key, per projection and per flush (`OP-H4`, `OP-H6`). The
  copy of a source holds the current item only, never the one before (`SR2`); what a stateful operator needs of the
  old side is in `d.old` (the held object) and in its own state, found by the key. (The prototype called `f(old)`
  again at each delta; an impure or context-dependent function then made the two sides disagree.)

## 5. The source, what a function receives, the key (E2), the equality (E3)

### The source: a copy kept from patches (E1, revised)

- **SR1. A source is a path.** `define(path, ...)` reads the collection found at `path` in the document: a JSON
  Pointer as the patches write it (`''` is the root; segments are keys and ids, RFC 6901 escaped). **The core never
  computes a path**: whoever defines gives it (the container adapter reads `pathOf(collection)`, `AD1`; a client
  writes the path it knows). Two projections with the same path share one source. The identity of a source is its
  path: what sits at that path is the source, whatever node it is on the feeder's side (`FD5`).
- **SR2. What the engine holds.** Per source: its state (`unloaded`: it waits for a snapshot; `present`; `absent`:
  the document holds no collection at this path now); when present, its kind (list or map), **its slots in order
  and one item wire per slot, the current one**. That is one copy of the N elements, shared by every projection of
  the path. Per projection: the held rows of its members (`m` rows) and the state of its terminal; nothing for an
  element the head rejects. **No value of before is kept anywhere**: old rows are the engine's own output (`IN4`).
  *This replaces E1 of the plan (the engine reads the live items and keeps no copy), which D2 rules out: a leaf
  patch carries one leaf, and a function needs the whole item. It is the former `EN1-ALT`, made from patch values
  instead of reads of the nodes.*
  **With links (lot V2, J0).** A linked source is a source like another: a path, one copy kept from the patches,
  **shared by every projection that reads that path, as its main source or through a link** (`SR1`); a main
  source that a chain links to itself is one copy, and two links of one chain to one path read one copy. A
  source lives as long as one projection reads it, either way (`LC7`). Wherever this part says "the projections
  of a source", it means those that read it either way, and "its source", for a projection, means each of its
  sources; the clauses that need more than that say so under "With links". Per projection, beside its held
  rows: **the link index of each of its links** (`LK5`); it is the one thing kept for an element that the head
  rejects. A joined object is the item value of the linked copy (`SR5`), so no value of before is kept for a
  target either.
- **SR3. The snapshot.** `load(path, wire)` gives a source its content: `wire` is the wire form of the collection,
  `{ $list: [{ $id, value }, ...] }` or `{ $map: [{ $key, value }, ...] }` (with `$keys` when it has one): the
  source is `present`; or `null`: it is `absent`. Anything else throws a `ProjectionInternalError` of kind
  `bad-source`; a path that no projection reads, one of kind `lifecycle`, whatever the wire given there (the path
  is judged first: there is no source to judge a wire for). **A load that throws changes nothing**: the source
  keeps its state and its copy (`IE4`: a misuse is thrown at once; whether a part of the value given was frozen
  before the throw is not specified). A load replaces the whole copy, drops the dirty entries of
  the source, and makes its `live` projections `invalid`: the next flush builds them (`FB3`). A source is `unloaded`
  from its creation until its first load, after `reset()` (`LC6`), after an internal error (`IE3`) and after a hole
  that nobody resolved (`SR7`); while it is, **every patch that concerns it is ignored (`FD2`: at its path, under
  it, and above it; the two ends of a `move` too), and no resolver is asked for it: only a `load` takes a source out
  of `unloaded`**, and its path is listed in `FlushReport.stale`.
- **SR4. Given values become the engine's, frozen, never copied and never rewritten.** A snapshot and the `value` of
  a patch belong to the engine once given: the feeder does not modify them afterwards (a feeder that must, gives a
  copy). The engine deep-freezes them in place and keeps them as they are. A patch under an item makes **a new item
  wire that shares every part the patch does not touch** (the objects from the item down to the place written are
  made anew and frozen; the others are the same objects as before); the wire of before is not modified. So an
  arriving item costs no copy, a leaf write costs the objects of one branch, and anything that still holds a part of
  an older wire (a row, `IN3`) holds a value that never changes.
  **Inside one batch the engine may write again into what it made itself** (ruling M1; internal, nothing reads the
  difference): a later patch of the same batch under the same item may be written into the objects the engine made
  anew for an earlier patch of that batch, which nothing outside `feed` has read, instead of making them anew a
  second time. Three things hold whatever the engine does there: an object that was given (a snapshot, a `value`,
  a resolver's answer), or that the copy held when the batch began, is never written; every object the copy holds
  is frozen when `feed` returns, and before a resolver is asked; the item wire after the batch is another object
  than the one before it, and shares every part that no patch of the batch touched.
- **SR5. The item value is derived from the item wire, lazily, and its identity is stable.** `FN2` gives the form.
  It is computed when a function first needs it, and kept. **While the item wire is the same object, the item value
  is the same object; a part of the value whose part of the wire did not change is the same object too.** So an
  item that no patch touched gives the very same value at every fold, and `EQ1` stops at the first reference.
  *(informative)* A model wire that holds only leaves is its own value: one object per element, no conversion.
- **SR6. The order is the source's, kept from the patches.** The copy keeps its slots in the order the snapshot gave,
  then as `after` (of an `add`, of a `move`) and `order` (of a `reorder`) say. It answers, for two slots it holds,
  which comes first; it is the only order the `list` terminal reads (`OP-L2`), read only at a flush. A full pass
  (`FB1`, `FB3`) walks the slots in order. *(informative)* An array of slots with a position table made again at the
  first comparison that follows a structural patch; whether an order-maintenance list is needed is a measure
  (`ME5`), not a choice of this contract.
- **SR7. A hole: a node that enters without its content.** The format moves a node without carrying it. When a
  `move` brings into a present source a node the engine does not hold (it comes from a place no source covers: an
  item moved in from another collection, a node moved in under an item), the engine asks its feeder:
  `options.resolve(P + '/' + slot)` must answer **the wire of that item as the batch being fed leaves it**. The item
  wire becomes that answer, and **the other patches of the same batch under that item are not applied** (the answer
  is final for the batch). The same holds one level up when a node from elsewhere lands at the path of a source or
  above it: `resolve(P)` answers the wire of the collection (a load), or `null` (absent). With no resolver, or the
  answer `undefined`, the source becomes `unloaded` and waits for a snapshot. **What an answer may be depends on
  the path asked.** At `P + '/' + slot` it is the wire of a node, or `undefined`: an item that arrives by a `move`
  is a node, so `null`, and any answer that is not an object, is read there as `undefined`. A feeder whose document
  holds nothing at that path once the batch is applied (the node came in and left again inside the batch) answers
  `undefined`, as the container adapter does (`AD2`), and loads the source again (`SR3`). At `P`, `null` is absent,
  and an answer that is neither `undefined` nor the wire of a list or of a map is read as `null`, as `FD5` reads a
  value that arrives there (the container adapter answers `wireAt` of the hydration as it is, `AD2`, and a key of a
  free container may hold a leaf). A node that left a source in the same batch is held by the engine while it waits
  in the limbo, and is placed with its wire wherever it lands: a move between two sources, or inside one, needs no
  resolver. **That holds at the path of a source and above it too**: a held node that lands at `P`, or at a strict
  prefix of `P`, is a value that arrives there (`FD5`): the source is loaded from `wireAt(that wire, the rest of P)`,
  or is `absent` when that is neither a list nor a map, and no resolver is asked. A hole is only ever a node the
  engine does not hold. A resolver that throws is `FD0`.
- **SR8. Map sources (`OPEN(Q19)`).** The slot is the map key, as the path writes it (the text of the number in a
  number-key map); the key of the row stays the `$id` of the item wire that the slot holds (`KY1`). A dirty slot
  gives up to two keys, the one its wire had at the last flush (recorded with the dirty entry) and the one it has
  now; they are consolidated into one delta per key (`IN1`), so an item moved from one slot to another stays a
  member. A map element whose wire has no `$id` makes `load` throw `bad-source`, and is an internal error `route`
  when a patch brings it. **A map copy has an order** (the order of insertion, kept by `after`), **so the `list`
  terminal over a Map source is in L2**: the cut of the first version (a Crafter map has no rank read) is gone,
  since the order no longer comes from the container.
- **SR9. Reading a wire by a path.** `wireAt(wire, path)` walks a wire form: under a model, the member named by the
  segment (or the entry of `$added` with that `$key`); under `{ $list }`, the `value` of the entry whose `$id` is
  the segment; under `{ $map }`, the `value` of the entry whose `$key` is the segment. It answers `undefined` when
  the path leads nowhere. It is pure; the engine uses it for a value that arrives above a source (`FD5`), and a
  feeder uses it to cut a snapshot out of a hydration (`HY2`).

### What a developer function receives (D5; `OPEN(N4)`)

- **FN1. The rule (decided, D5).** A function of a chain receives its item value (or the row of the nearest `shape`
  before it, `OP-H1`) and the context, and nothing else; it writes nothing. The engine gives it nothing else, on
  either side. What the engine enforces: the item value and the context are deep-frozen, so a write throws (a
  `TypeError` in strict code) and is a fault of the projection (`AT2`, kind `threw`). What it cannot enforce (a
  function that reads a variable of an enclosing function, or a node it captured) is the oracle of L4 and the
  tracked runs of L5. (**Since D17, 2026-12-27: neither is built; what the engine cannot enforce is the lint
  rule's, `VIEWS-LINT.md`.**) **With links (J0; `VIEWS-JOIN.md`, `JN7`): the rule gains one word.** A stage
  receives its input, the context, **and the objects its links found** (`LK4`); the `key` of a link receives
  the item value and the context (`LK2`). The record and each joined object are deep-frozen as the item value
  is.
- **FN2. The item value** (`OPEN(N4)`, question 2 of those asked of Daniel on 2026-12-25: whether the value keeps
  `$id`; provisional recommendation, which is the default here: yes. This settles question 14 of the plan: a plain
  value, since D2 leaves no other). It is **what `getSnapshot(item)` gives (`API.md`, "User snapshot"), plus the
  ids**, read from the item wire without a schema, deep-frozen:
  - a leaf (text, number, boolean, `null`): itself;
  - a model, or an object of `observable()`: an object with its fields in the order of the wire, **its `$id` kept**
    (`OPEN(N4)`: the alternative drops every `$id`, as the user snapshot does), then its added keys (`$added`) in
    order; `$nullable` and `$added` themselves are not in the value. **`$nullable` is an array of field names**
    (ruling T4; `API.md:2498-2501`: `"$nullable": ["<field>", ...]`, the fields created as `null`, in the wire of an
    object of an `observable()` container; a free container never has it, RC23): each field it names is also a
    member of the wire, holding `null` or a value, and is in the value as any other field, in its place; only the
    member `$nullable` is dropped. No patch names it (it never changes during the life of the object), and the
    engine checks nothing of it (`IE2`);
  - an object of a free container (the representation's, `AR2`), `{ $id, $added: [...] }` and nothing else: its
    `$id`, then its keys in the order of `$added`, a key that is `null` included (RC23);
  - `{ $list }`: an array of the values of its entries, in order; `{ $set }`: an array of its values;
  - `{ $map }`: a record from the text of each key to its value, in the order of the entries;
  - a reference `{ $ref: id }`, an opaque `{ $opaque: name }`, a custom `{ $custom: name, state }` (a date is
    `{ $custom: 'Date', state: <milliseconds> }`): itself, as in the user snapshot.
- **FN3. Consequences a developer sees** (for the part "API", and question `N4` of section 20): a collection inside
  the item is an array or a record, with the methods of arrays and none of Crafter's (`toArray`, `getById`, `get`);
  `idOf(item)` does not apply to a plain value (the id is `item.$id`); a reference cannot be followed (this settles
  question 15 by construction: the function holds an id, not a node); what a batch does not carry is not in the
  value (a derived member of the model, the object behind an `opaque`).
- **FN4. The same value on both sides.** The model side and the client side run the same core on the same wire
  form: a function written for one receives the same form on the other.

### The key (E2)

- **KY1. One key, carried by the engine.** The key of an item's row is the id of the item: in a list source the
  slot (the `$id` of the entry); in a map source the `$id` of the item wire (`SR8`). It travels in the delta. **It
  is never read from a row**, never recomputed, and no stage or terminal declares one: a row need not hold any id
  field, and a `shape` that drops every field of the item changes nothing to the key, on any path.
- **KY2.** After `group` the key is the group key (`OP-G1`).
- **KY3.** Within a projection a key names at most one member. Whether a row may carry a `$id` of its own is
  `OPEN(Q17)` and belongs to the part "Output" (with `OPEN(N4)`: a row that spreads its item value carries the
  item's `$id`). **Ruled there (2026-12-26; `SK9`, `SK10`)**: a row may carry one, the sink of L3 does not write it,
  and no node of the representation takes its id from it.

### The equality (E3)

- **EQ1. One rule, the core's own copy of it.** Two rows, two contexts, two group rows are equal when the core's
  `sameContent(a, b)` is `true`. **The rule is Crafter's, word for word** (`API.md`, choice 65): the same reference
  stops at once, arrays and plain objects are walked, any other value is a leaf compared by identity with `0` equal
  to `-0`, an accessor makes a leaf, a revisit of a cycle counts as different. The core does not import Crafter's
  function (`AR1`): it holds a copy (`core/same.ts`, about sixty lines), **pinned by a differential test against
  `sameContent` of `@warfog/crafter`** on the table of Crafter's own test and on random values (`same.test.ts`), so
  the two cannot drift unseen. There is no option, no `same` parameter, on any stage. **The copy is taken from the
  text of `sameContent` as it stands on `dev` at `3576d10`** (`packages/crafter/src/observe.ts`, exported at
  `packages/crafter/src/index.ts:20`): the function was reworked by `0230c5e` after this clause was first written
  (accessors checked in one pass), the rule is the same, the text moved. Its rule is read in `API.md:3036-3043`,
  with the two documented limits (a `Proxy`, an accessor on an array index, `API.md:3047-3048`), which the copy has
  too. The table of `same.test.ts` is copied from `packages/crafter/test/named/same-content.test.ts` of that commit.
- **EQ2. Applied at the cut, on every path.** A held row and a new row are compared where the row leaves the head,
  and nowhere before: on the delta path, in a fold and in a re-rank alike. So a chain `shape` then `keep` re-emits
  nothing when nothing changed.
- **EQ3. Leaves by identity.** A value that is neither a plain object nor an array (a `Date`, a class instance, a
  function) inside a row is a leaf compared by identity: a new one at each run is a replacement at each run. A
  model node cannot come from the item any more (`FN2`); a node that a function captured and put in a row is such a
  leaf, and is a breach of `FN1` (`OPEN(Q15)` is settled for the item; the capture is the part "Safeguards").

## 6. The head: `keep`, `shape`, the cut

- **OP-H1. Inputs.** The first stage receives the item value (`FN2`); a stage that follows a `shape` receives the
  result of the nearest `shape` before it. Every stage function receives `(input, context)`; the context is the
  projection's (`LC5`), `undefined` when none was given. `keep` and `shape` may come in any number and any order.
  **With links (J0)** the second argument of every stage is the record of `LK4`: the joined objects, and the
  fields of the context beside them. The links are not stages: they come before the head, whatever it holds,
  and a `key` receives the item value, never the result of a `shape` (`LK2`).
- **OP-H2. `keep`.** The item passes when the function's result is truthy, as `Array.prototype.filter`
  (`OPEN(N1)`: the alternative is `true` only). When it does not pass, the later stages do not run and the head's
  result is "no row".
- **OP-H3. `shape`.** Its result is the input of what follows. A result that is `null` or `undefined` is a fault of
  kind `bad-row` (`OPEN(N2)`): `null` means "no row" in a delta (`DL2`), so it cannot be a row.
- **OP-H4. The terminal's functions run in the head.** After the last stage the engine computes, at once and on the
  same input, what the terminal will need, and that is the held row. `x` is the head's result: the result of the
  last `shape`, or the item value when the head has no `shape`. Terminal functions do not receive the context
  (`OPEN(Q13)`); as they run in the head, a context change folds them with the rest (`FB1`), whatever the answer.

| terminal | held row: `x`, and | checked by |
|---|---|---|
| `list`, no `sortKey` | nothing more: the row is `v = x` | `OP-H3` |
| `list` with `sortKey` | its sort key `k = sortKey(x)` | `OP-H3`, `OP-L3` |
| `count` | nothing more | |
| `sum` | the contribution `c = of(x)` | `OP-S2` |
| `group` | the group key `g = by(x)` and one contribution per aggregate (`1` for `count`, `of(x)` for `sum`) | `OP-G1`, `OP-S2` |

  **The cut holds `x` for every member, whatever the terminal** (the first version held `true` for a `count` and the
  contribution alone for a `sum`): it is what lets a terminal be changed without running the head again (`RM5`). It
  costs one reference per member when the head has no `shape` (`x` is the item value, which the source holds
  already), and one row per member otherwise. Two held rows are compared on `x` (`EQ1`); what the terminal derived
  from `x` follows from it. How the coder lays a held row out is free, as long as one projection always uses one
  shape.
- **OP-H5. The cut.** For a key, `cur` is the held row the head just made, or `null` ("no row", or the key is not
  in the source any more); `old` is the held row of the key, or `null`. Both `null`: nothing. Equal (`EQ1`):
  nothing, and the held object stays (`IN3`). Otherwise the delta `{ key, old, cur }` leaves, and the held row of
  the key becomes `cur` (the key stops being a member when `cur` is `null`).
- **OP-H6. Calls.** In one flush and for one projection, a developer function is called at most once per key. On
  the delta path the dirty keys are derived in the order the feed first recorded them; in a full pass, in source
  order. A key that is not dirty is not derived on the delta path.
  **With links (J0).** The `key` of a link is a developer function: at most once per key, per projection and per
  flush. **The head still runs once per dirty key**, and a key is now dirty in two ways (`LK6`): its own item
  was touched in the main source, or the target one of its links named was touched in a linked source. A key
  dirty in both ways, or through two links, is derived once. On the delta path the dirty keys of the main
  source come first, in the order the feed first recorded them; then those the link index names, in an order
  that is not specified; a full pass is in the order of the main source. **A `key` runs for a dirty key of the
  main source and in a full pass, and never for a key that is dirty through a link only**: its head runs with
  the values the index holds (`LK5`). In the report `derived` counts each key derived, whichever way it became
  dirty.
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK2`). The `by` of a link is a developer
  function too, and it is counted by record, not by key: at most once per slot of the linked source, per
  link, per projection and per flush, before any `key` or stage of that flush (`LK3`). It runs for no key:
  a key that is dirty because the text of a record changed, or because a shared text was reordered (`LK6`),
  is derived once, without its `key`s and without `by`, as any key that is dirty through a link only.
  `derived` counts no run of `by`.
- **OP-H7. A `list` may have no `shape`.** The row is then the item value itself, which is plain and frozen. (The
  first version refused it because a live node is never a row; that reason is gone. Whether the API still asks for
  a `shape` is `OPEN(Q18)`.) `define` refuses a malformed chain with a `ProjectionInternalError` of kind
  `bad-chain`: `LC2` gives the list of what is malformed.

### The links of a chain (lot V2; `VIEWS-JOIN.md`)

**Written 2026-12-27 by the lot J0, for the minimum version** (`VIEWS-JOIN.md`, `JN16`): **a linked source is a
list, and a target is found by its id.** A *link* is the engine's word for a join (`NM2`); what a developer
writes and sees is `VIEWS-JOIN.md`, `JN1` to `JN9`. Nothing run. The lot J1 builds these six clauses and the
paragraphs "With links" of this part; its tests are `join.test.ts`, listed case by case in `VIEWS-JOIN.md`,
`JN17`, and run red on the engine of before, which reads no link (`LC2`: a member it does not read).

**Reworded 2026-12-28 (AM21) for the fourth argument of `join`** (`VIEWS-JOIN.md`, `JK1` to `JK14`, which
rules). A linked source is still a list, and **a target is found by its id, or, for a link that carries a
`by`, by the text that `by` gives for each record of the linked source** (`LK3`). What a developer writes and
sees of it is `VIEWS-JOIN.md`, `JK1` to `JK9`; its tests are `join-by.test.ts`, listed in `JK14`. A link with
no `by` is what these clauses said of it before, call for call.

- **LK1. A link.** `chain.links` is a list of `{ name, path, key }` (section 3), in the order the joins were
  written; **a link may carry one member more, `by`** (reworded 2026-12-28, AM21; `LK3`; `VIEWS-JOIN.md`,
  `JK1`): with it the target is found by a text, without it by the id. Absent or empty, the chain has no
  link, nothing of this section applies, and the projection is what
  it was before this lot, call for call. A link finds, for each element of the main source, **at most one
  element of another source**, the *linked source*, named by `path` as any source is (`SR1`, `SR2`); it may be
  the main path itself, and two links may name one path. **A link adds no row and removes none**: the keys of
  the projection are those of its main source (`KY1`), its order is the main source's or the sort key's, and
  the main source may be a list or a Map, as before.
- **LK2. The `key` of a link** is a developer function (`OP-H6`, `AT2`). It receives `(item value, context)`:
  the item value of the element of the main source (`FN2`), never the result of a `shape`, and **the context
  of the projection as `LC5` holds it** (`undefined` when none), never the record of `LK4`: a `key` does not
  see what another link found (`JN2`, `JN12`). What it may give follows from how a target is found (`LK3`).
  Found by the id, it is:
  - a *reference*: an object whose own members are `$ref` alone, a text (the form of `FN2`): that text is the
    value;
  - a text, the empty one included: itself;
  - `null` or `undefined`: there is nothing to find, and the element has no value for this link;
  - anything else (a number, a boolean, an array, a function, an object of any other shape): a fault of kind
    `bad-link-key` (`AT2`).

  **When it runs**: for a dirty key of the main source and in a full pass (a build, a fold); once per element,
  the links in the order of `chain.links`, **all of them before the first stage of the head**, whether a
  `keep` then rejects the element or not; and never for a key that is dirty through a link only (`LK6`).
- **LK3. Finding the target.** The value a `key` gave is looked for in the copy of the linked source: **the
  target is the slot whose id is that value** (in a list the slot is the `$id` of the entry, `KY1`). The
  *joined object* is the item value of that slot (`SR5`: the same object for every row that names the target,
  and from one flush to the next while its item wire is the same), or `undefined` when the copy holds no such
  slot. **It is found in the copy, not among the members of a projection** (M8): in a main source linked to
  itself, an element that the head of this projection rejects is still found, and an element may find itself.
  **In the minimum version a linked source is a list.** A linked source that is `present` as a map is a fault
  of the projection, kind `bad-link-source`, raised by the build before any element is derived (`FB3`): its
  slot is the map key (`SR8`), and finding by the id there asks an index from id to key that this lot does
  not build (`JN12`). Which source is a list is the owner's to judge before it defines (`VW8`, `JN9`); the
  fault is what an owner that did not judge gets, in place of rows that find nothing.
  **The other way to find: a link with a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK1` to `JK8`,
  which rules. This paragraph was "Room for another way to find", written while Daniel had not chosen between
  the two answers of question B1 of that file; he chose B). A link may carry a fourth member, `by` (section 3;
  `LC2`): a developer function of **one record of the linked source**. Absent or `undefined`, the link finds
  by the id, as above, in every respect. With a `by`, **the target is the first slot of the linked copy, in
  the order of the copy (`SR6`), for which `by` gave the very text the `key` gave** (`===`: no trim, no case,
  no number read as a text); the joined object is the item value of that slot, as above, or `undefined` when
  no slot gave that text. The text is looked for in the copy of that link's source and nowhere else (`JK6`).
  *What `by` is called with* (`JK2`): one argument, the item value of the slot, which is the object a stage
  reads as the joined object, its `$id` kept; no `this`; neither the context, nor an element of the main
  source, nor what a link found. *What it may give* (`JK4`): a text, the empty one included: the key of that
  record; `null` or `undefined`: the record has no key, no element finds it, and it is no fault; anything
  else (a number, a boolean, an array, an object, a reference): a fault of kind `bad-link-by` (`AT2`).
  *When it runs* (`JK2`): in a build, once for every slot of the linked copy, in its order, the links in the
  order of `chain.links`, **all before the first `key`** (`FB3`); on the delta path and in a fold, once for
  each dirty slot of the linked source that the copy still holds (written, arrived, moved), before any `key`
  or stage of that flush. Never for a slot that left, never for a `reorder`, never because an element of the
  main source or the context changed. At most once per slot, per link, per projection and per flush: each
  link that has a `by` calls its own, also when two links name one path.
  **`LK2` is unchanged under a `by`**: the `key` is called and read as before, and the value it gives is the
  text looked for (a reference is its `$ref`, an id: it finds something only if `by` gives ids). Everything
  outside this clause still knows a target by the value its `key` gave, and by nothing else: `LK5` indexes
  by that value, and `LK6` asks which values a dirty slot of the linked copy answers to: its id alone with
  no `by`, the texts it gave and gives with one. **A linked source is still a list**: one that is a map is
  `bad-link-source`, with a `by` as without, and no `by` runs. The tests of J1 give a link three members and
  stand with no line changed (`JK12`); those of a `by` are `join-by.test.ts` (`JK14`).
- **LK4. The second argument of a stage.** With no link it is the context, as before (`OP-H1`). With links it
  is **one frozen record, made for each element derived**: each joined object under the `name` of its link
  (`undefined` when nothing was found, or when the `key` gave `null` or `undefined`), and the fields of the
  context beside them. The context of such a projection is `undefined` or a plain object none of whose keys is
  the name of a link (`LC5`). **How the record is made is internal** (M9): it need not copy the fields of the
  context, which are the same for every element. The tests read its members by name, and that it is frozen;
  they read neither its list of keys, nor its prototype, nor whether it is the same object from one call to
  the next. A function of the terminal still receives the row alone (`OP-H4`).
- **LK5. The link index** (per projection and per link; state of the projection, as its held rows are).
  (a) For each element of the main source: the value its `key` last gave, when it gave one. (b) From a value
  to the keys that gave it. **An entry is kept for a value that no slot of the linked copy answers to**
  (`JN4`: the target may arrive, or come back), **and for an element that the head rejects** (`JN6`: it may
  enter). An entry leaves when its element leaves the main source, or gives another value. The index is made
  by the build, brought up to date in place on the delta path and in a fold, and dropped with the state of
  the projection (a fault, a load of one of its sources, `reset()`, `lost`, `dispose`). `recompute` does not
  read it (`RC1`).
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK12`; internal). The index is as above, by
  the value the `key` gave, which under a `by` is the text looked for; an entry is kept for a text that no
  slot gives, as for an id that no slot has. Beside it the projection keeps, **per link that has a `by`**:
  the text each slot of the linked copy last gave, and, per text, the slots that gave it, the first of them
  by the order of the copy (`SR6`). It is state of the projection as the index is, per projection and per
  link, shared with no other projection: made by the build before the first `key` (`FB3`), brought up to
  date before any `key` or stage on the delta path and in a fold (`LK3`), and dropped with the index.
  `recompute` reads none of it (`RC3`). A chain none of whose links has a `by` keeps none of it.
- **LK6. The dirty keys of a projection**, on the delta path:
  1. the dirty slots of its main source (`FD4`), as before: for each one that the copy still holds, its `key`s
     run, its entries of the index move, its joined objects are found, and the head runs; one that the copy
     holds no more gives `cur: null`, and its entries leave;
  2. then, for each link in the order of `chain.links`, and each dirty slot of its linked source, **whatever
     the patches did to that slot** (written, arrived, left, taken out and put back by a `move`): the keys the
     index names for the value that slot answers to. Each is derived **without its `key`s**: for every link
     of the chain the joined object is found again from the value the index holds, and the head runs.

  A key is derived once per flush and per projection, whichever of these made it dirty and however many
  (`OP-H6`, `IN1`), and what leaves the cut is one delta per key as on any path (`OP-H5`, `EQ2`): a row equal
  to the held one emits nothing. A `reorder` of a linked source makes no key dirty (`FB2`), but under a `by`
  where a text is shared (below). In a main source
  linked to itself an element that changed is dirty by point 1, and the elements that named it by point 2.
  The cost of a change of a target is its fan-out: one head run per element that names it (`JN11`).
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK3`, `JK5`). Point 2 holds, and the values a
  dirty slot of the linked source answers to are **the text it gave before this flush and the text it gives
  now**, each when there is one: both when its key changed; one when the slot arrived or left, or started
  or stopped giving a key; the same one when it was written, or taken out and put back, with its key
  unchanged. A dirty slot that gave no text and gives none names no key. The keys the index names for those
  texts are derived without their `key`s, and with no further run of `by` (it ran once for that slot, before
  them: `LK3`); each reads the slot that is now the first to give its text, or `undefined`. So when a slot's
  key changes from `v` to `w`, the keys that named `v` and those that name `w` are derived, and no other.
  **And a `reorder` of the linked source makes dirty the keys that name a text which two slots or more
  give, and only those**: the first of them may be another slot now. In a main source linked to itself
  with a `by`, an element that changed has its `by` run once, then is dirty by point 1, and the elements
  that name its text by point 2 (`JK6`).

## 7. The terminals

### `list`: the ordered projection

- **OP-L1. Content.** The members, each with its row `v`, in one total order.
- **OP-L2. Order** (`OPEN(Q4)`, `OPEN(Q5)`). Without `sortKey`: the order of the source (`SR6`). With `sortKey`: by
  sort key, ascending when `dir` is `1` or absent, descending when `-1`; **members with equal sort keys read in
  source order, whatever `dir`**. It is the order a stable sort of the source-ordered rows gives. The order is total
  by construction: a key, never a comparator.
- **OP-L3. Sort keys.** A sort key is a string or a number other than `NaN`. Order: a number before a string;
  numbers by value, `-0` equal to `0`; strings by code unit (the `<` of JavaScript, no locale). Any other value is a
  fault of kind `bad-sort-key`. (`OPEN(Q4)`: which values a developer may give, and whether a field name stands for
  the function, is the part "API"; the engine takes a function.)
- **OP-L4. Rule of a delta.** Arrival: the member takes its place. Leaver: it leaves. Replacement: the member keeps
  its place when its sort key is the same and it is not rank-dirty (`FD4`); otherwise it is **re-placed**: taken
  out and put where its sort key and its place in the source now say. A member that is rank-dirty and whose row did
  not change is re-placed too.
- **OP-L5. Cost on the delta path.** With `a` arrivals, `l` leavers and `r` re-placed members: O((a + r) log m)
  comparisons of source order (`SR6`), plus the shifts in the order; no pass over the members unless `l + r > 0`
  (then one at most), **and never a sort of the whole projection** (`OUT3`). *(informative)* Take the leavers and
  the re-placed members out first, in one pass; those that stay are still in source order within equal sort keys,
  so each arrival and each re-placed member is placed by a binary search that compares sort keys, then source
  order.
  **A leaver counts** (ruling V1; the first text said "unless `r > 0`"). A member that leaves cannot be found by
  the search that places an arrival: the copy answers the order of two slots it holds (`SR6`), and a leaver's slot
  is gone, so among equal sort keys, and in a list with no sort key at all, nothing says where it was. And in an
  order kept as an array, taking one member out moves all those after it: the shift is of the size of a pass
  already. So a flush with a leaver may walk the members once, as a flush with a re-placed member does; a flush of
  arrivals and of replacements in place walks none. **The layout is not changed now.** An order that takes a
  member out without a pass (positions kept in a tree, or an index kept with the members) is the same question as
  the order structure of the copy (`SR6`, `ME5`): it is decided on measure 2, on C2 (about one leaver per step
  among 1 000 members) and on F4 (100 leavers per step among 50 000), not before.
- **OP-L6. After a full pass or a re-rank** (`FB1`, `FB2`, `FB3`) the order is made by one sort of the members; in a
  full pass the source order is the order in which the pass met them, so none is asked.

### `count`

- **OP-C1.** State: one integer, `0` for no member. A delta adds `(cur !== null ? 1 : 0) - (old !== null ? 1 : 0)`.
  One patch leaves if the number at the end of the flush differs from the one at its start (`OUT2`).

### `sum`, on finite numbers (D12)

- **OP-S1. The value.** `sum`, and the `sum` aggregate of `group` (`OP-G3`), take finite numbers, decimals
  included. **The value is the exact sum of the members' contributions, rounded once to the nearest double (ties to
  even)**; `0` for no member; never `-0`. **It is a function of the contributions alone: neither the order of the
  source nor the history of the writes enters it.** So a held sum and a fresh one are one number, bit for bit
  (`RC5`); a `reverse` or a `sort` of the source moves no sum (`FB2`); a write that is undone gives the same number
  back. One patch leaves if the number at the end of the flush is not the one at its start (`OUT2`).
  (The first revision kept one number, subtracted `old` then added `cur`, and took safe integers only: on decimals
  that total is not the fresh sum in almost every state, section 20, choice 24.)
  **What a developer sees** (for the part "API"): the number is the one JavaScript gives for a careful sum; `0.1 +
  0.2` is `0.30000000000000004`, as anywhere in the language, and a total is rounded when it is shown; it may differ
  in the last digits from a hand `reduce`, by being nearer the true value, and it does not drift. A total that is
  exact to the cent whatever is shown needs the number of decimals declared: that is an option of the API,
  **`OPEN(N12)`**, question 5 of those asked of Daniel on 2026-12-25 (recommended: yes, as an optional option,
  written with the part "API"), and not a rule of the engine (section 20; no test of L2 depends on it).
- **OP-S2. The guard: only what the output cannot hold is refused** (`OPEN(Q7)` is closed by D12). One kind,
  `not-finite`, two cases:
  1. **A contribution that `Number.isFinite` rejects**: `NaN`, an infinity, and anything that is not a number
     (`undefined` for a missing field, a text). A fault of kind `not-finite`, raised in the head (`OP-H4`), with
     the key and `stage: 'terminal'`. Nothing else holds here: the sum is written into the representation, and a
     number of a free container is finite (`API.md:2786`, RC14; `packages/crafter/src/free.ts:193`); JSON has
     neither value; and once such a value is in a running total it never leaves it.
  2. **A total that is not finite**: an overflow, an intermediate one included. The same fault, with `key: null`,
     tested once per touched accumulator when the terminal has taken the deltas of the flush (an accumulator that
     is not finite never becomes finite again). Near the overflow a held sum and a fresh one may differ on whether
     they fault (the order of the additions differs), never on a value.
     **Its stage is the terminal's** (ruling U3): `stage: 'terminal'`, `key: null`, for a `sum` and for a `sum`
     aggregate of a group alike. **What is sure, and what a test may assert** (ruling U5): a total faults in every
     computation, held or fresh, in any order, when the exact sum of the contributions rounds to an infinity; when
     only a partial sum leaves the range, it faults or not with the order, and no test asserts it either way. A
     rig that compares a held sum with a fresh one keeps its contributions where no sum of them, in any order,
     leaves the range.

  Not refused: a decimal; huge and tiny magnitudes in one sum; an integer past 2^53 (`2^53 + 1 + 1` is
  `9007199254740994`); `-0`, read as `0`. The guard is on in every mode. Its effect is `AT3`: the projection keeps
  the content of before, the fault is published with the key, the next flush rebuilds.
- **OP-S3. The accumulator** *(informative)*. Two doubles, `hi` and `lo`, whose exact sum is the total, `hi` being
  its rounding, and one pointer, `null` until needed: 24 bytes per `sum` projection, and per group and `sum`
  aggregate (`OP-G2` stands: no list of members). Adding `x` is two error-free additions; when a third term would be
  needed the total spills into an array of partials that do not overlap (Shewchuk's, the algorithm of Python's
  `fsum`), and it comes back to two doubles when two suffice. A delta adds `-old`, then `cur`. The worked reference
  is `projections-sum/sum-bench.js:52-119`, beside the plan. The partials alone give the same value by definition:
  the two-term path is a saving, not a second rule.
  **The code of L2b2 keeps the partials alone, and that stands** (ruling V4; `core/sum.ts`): one array of doubles
  that do not overlap, one path for every addition, the value rounded once when it is read. It is what the
  sentence above allows, and it has one merit the two-term form has not: no path that only rare data wakes. Its
  price is memory, an object and an array per accumulator where two doubles would do, which weighs only with many
  groups, and some time per addition. Both are the measure's to judge: a `sum` above 1.25 times the `count` of
  the same k (C7) is the finding that asks for the two-term form; no case of the bench has many groups, so the
  memory per group is reported the day one does. Until then the 24 bytes above are the reference's, not the
  engine's.

### `group`, with `count` and `sum`

- **OP-G1. Group key** (`OPEN(Q9)`). `by(x)` is a string or a number other than `NaN` (`-0` is `0`). Any other value
  is a fault of kind `bad-group-key`. **The groups of one projection have keys of one kind**: when all the deltas
  of a flush are in, the groups that have members are all numbers or all strings; a flush that would leave both
  kinds is a fault of kind `bad-group-key`. (The first version made `1` and `'1'` two groups. A patch names a row
  by the text of its key, `OUT2`, as a Crafter map does, so the two would be one name. The check reads the present
  groups only, so a held projection and a fresh recomputation fault on the same states.)
  **The two faults do not name the same thing** (ruling U1). A `by(x)` that is neither a string nor a number is
  raised in the head (`OP-H4`), with `stage: 'terminal'` and the key of the item. Two kinds of keys are found when
  the deltas of the flush are in, on the groups and on no item: `stage: 'terminal'`, `key: null`.
- **OP-G2. State.** Per group: its number of members, one accumulator per aggregate, and the row it last emitted.
  No list of members.
- **OP-G3. Rule of a delta.** The old side first: the group of `old` loses a member and each accumulator loses
  `old`'s contribution; then the group of `cur` gains a member and each accumulator gains `cur`'s contribution. **A
  `sum` aggregate is a sum of `OP-S1`, per group**: the same value (exact, rounded once, never `-0`, the same
  whatever the order and the history), and the same guard (`OP-S2`): the contribution is checked in the head, with
  the key; the total of each touched accumulator once, when the deltas of the flush are in.
- **OP-G4. Out.** When all the deltas of the flush are in, each touched group emits at most one delta (`IN1`), keyed
  by the group key: a group with no member left is dropped from the state and leaves (`cur` is `null`; nothing if it
  was never emitted: created and emptied in the same flush); a group with members emits its row unless it equals
  the last one (`EQ1`). A group emptied then filled again in one flush is a replacement, or nothing. **A group with
  no member has no row** (`OPEN(Q9)`).
  **A group that leaves and a group that arrives under one name are one member that stays** (ruling Z1). `OP-G1`
  keeps two kinds of keys from being present together, but a flush may change the kind of every key: the group `1`
  empties and the group `'1'` fills, two groups for the state and one name for a patch (`String(key)`, `OUT2`).
  For everything the terminal hands out they are one member, on the delta path, in a fold and in a swap alike:
  - **one delta at most**, keyed by the key that arrives, its `old` the row the leaving group last emitted, its
    `cur` the row of the arriving one; none when the two rows are equal by content (`EQ1`), and then the arriving
    group holds the very row object the other held (`IN3`): the sink holds it still;
  - **no `remove` and no `add`** for that name; one `replace` when there is a delta (`OUT3`, 1 and 2);
  - **its place is a staying member's**: numbers and strings do not sort alike (`OP-L3`), so the order may change
    with the kind; on the delta path a re-placed member is moved (`OUT3`, 4), after a fold it counts among the
    staying members whose relative order decides the `reorder` (`OUT3`, 5). **Which members are moved, and after
    which, is not fixed beyond `OUT3`, 4** (ruling J3): no `reorder`, one `move` per member at most, and the order
    that results; two groups that change places may take one `move` or two;
  - **its sort key is made for the key that arrives**: with a `sortKey`, the function is called once for it, with
    the new key and its row, whether a row is emitted or not (the group key is one of its arguments; it is the one
    case where `OP-G6` calls it for a group that emits nothing).

  What the state does with the two (one group object given another key, or one dropped and one made) is the
  coder's: the values are the same either way (`OP-S1`). `content()` and `recompute` then give the keys in their
  new kind, with no patch for a row that did not change: a sink knows a row by its name alone (`OUT5`).
- **OP-G5. Row** (`OPEN(Q8)`, `OPEN(Q9)`). The row of a group is the frozen array of its aggregate values, in the
  order of `aggs`. The names a developer sees are the part "API". Since a `sum` value depends on the contributions
  only (`OP-S1`), a write and its undo leave the row of a group equal (`EQ1`): no patch.
- **OP-G6. Order.** The group rows form a list handed to the sink as a `list` is (`OUT2`), ordered by group key
  ascending with the order of `OP-L3`, or, with `sortKey`, by that key and `dir`, groups with equal sort keys by
  group key ascending. No source order is read. **Without `sortKey` the sort key of a group is its group key, and
  `dir` applies to it** (ruling T2): `dir: -1` alone reads the groups by group key descending. It is what the hand
  oracle of the rig computes.
  **The `sortKey` of a group is called once for each group that emits a row in the flush** (ruling U6), with the
  group key and that row (`OP-G5`): an arrival or a replacement of `OP-G4`, and each group at a build. It is not
  called for a group that emits nothing (its row is equal, `EQ1`) nor for one that leaves; the sort key is kept
  with the row, as a `list` keeps the sort key of a member (`OP-H4`), and `OP-H6` holds for it: once per group
  and per flush at most. **A value that `OP-L3` refuses is a fault of kind `bad-sort-key`, and a throw one of kind
  `threw`, both with `stage: 'terminal'` and `key: null`** (ruling U2): the function ran on a group, and
  `Fault.key` names an item (`KY1`). In which order the groups are taken is not specified.

## 8. What a projection hands out

- **OUT1. One call per projection and per flush, at most.** `sink.assign(state)` after a build (`FB3`): the whole
  content, in order, as a wire form (`OUT5`); the engine compares it with nothing. Or `sink.patch(patches)` after a
  delta path, a fold or a re-rank: all the patches of the flush for this projection, in one array, never empty. Or
  no call: nothing changed, or the projection faulted (`AT1`). Never both calls. The rows handed out are the held
  rows `v` themselves (`IN3`).
- **OUT2. The patches are Crafter's, in a profile of four forms.** The type is `Patch` (section 3). **Paths are
  relative to the place of the projection**: `''` is the projection, `/<seg>` is the row of a key, `<seg>` being
  `String(key)` with the RFC 6901 escaping; `after` and `order` carry `String(key)` unescaped, as in Crafter. Applied
  in order on what the sink holds (the tests' mirror: an array of `{ key, row }`):
  - `add { path: '/<seg>', value: row, after }`: the key is not there; the entry is inserted at the head when
    `after` is `null`, else right after the entry `after`, which is there at that point.
  - `remove { path: '/<seg>' }`: the key is there; its entry leaves.
  - `replace { path: '/<seg>', value: row }`: the key is there; **its whole row becomes `row`**; its place does not
    change. (A Crafter container writes a `replace` on an element only for a primitive cell, since its other
    elements are nodes; the rows of a projection are values. A sink that writes into a container assigns the row
    to the node in place, part "Output".)
    **Ruled (ruling G, 2026-12-25; it closes point 14 of the delta, which held this form as provisional): the
    whole-row form stands, and is final.** No patch of a projection names a path under `/<seg>`: the engine never
    spells a change inside a row. The question was whether the sink of L3 needs the change of a row key by key,
    since the representation's container is a free container (`AR2`) and a free container refuses a node wire in a
    `replace` (RC25, `API.md:2877-2879`: `BAD_PATCH`). It does need it, and it is the sink that makes it, not the
    engine (section 20, choice 46):
    - **a change spelt key by key by the engine would not be one a free container takes either.** A row is a plain
      value, not a wire. At the first key that holds an object or an array the engine could only write a `replace`
      of that key with that value, which is refused the same way (a key that holds an object takes no `replace` at
      all: `API.md:7832-7834`, test 58b), and an array inside a row has no ids to name its items by. What a free
      container takes is the table of RC24 (`remove` then `add` for a key that changes kind, wires that carry
      their ids, the items of a list by id): that is Crafter's reconciliation of a node with an entry. It reads
      the node in place, and the core holds no node and knows no container (`AR1`);
    - **a sink that keeps the content has the row of before** (`content()` is "what the sink holds"), so the new
      row is all it needs. The sink of L3 writes the row into the node in place, key by key: only the keys that
      differ are written and only their readers wake (the rule of RC22; part "Output"). A sink that keeps plain
      values swaps one reference, and finds the untouched parts of the row by identity when they come from the
      item value (`SR5`);
    - **the output stays a legal input** (`OUT5`): the `replace` of an element is a row of `FD3`. A patch under a
      row would be applied to the row as to an item wire (`SR4`), which reads a plain object as the members of a
      model (`core/wire.ts:110-161`): a leaf key that leaves a row would be an internal error there (`route`), and
      a key that arrives would come back as an entry of `$added`;
    - **the rows stay the engine's own objects** (`IN3`): the mirror of the rig, and the last sentence of this
      clause, read them by identity; a row made again key by key by a sink would only be equal.

    Cost: the engine pays nothing for a replaced row beyond the comparison of the cut (`EQ1`); a sink that goes
    below the row pays one walk of that row, for the replaced rows only. The count of the tests that spell a
    `replace`, which the delta asked of each test author, is no longer owed. **What stays open, and moves no
    patch**: a sink that holds no content (a connection that would send less than a row, L6) may one day need the
    row of before; the engine has it at the cut (`IN2`), and would hand it **beside** the patches, as one more
    argument of `sink.patch`, never inside a patch. It is not built in L2, and no test of L2 would change.
  - `move { from: '/<seg>', path: '/<seg>', after }`, **the same path twice, no limbo**: the key is there; its entry
    is taken out and put back at the head (`null`) or right after `after`, which is there and is not the key.
  - `reorder { path: '', order }`: `order` holds exactly the keys that are there at that point, each once; the
    entries are rearranged in that order; no row changes.
  - `replace { path: '', value: number }`: the number of a `count` or `sum` projection becomes `value`. A scalar
    projection emits nothing else, and a list projection never emits it.
  Applied in order on the content before the flush, the patches give exactly the content after it
  (`Projection.content()`), rows by identity.
- **OUT3. Economy** (a reader of the order must not wake for a change of rows; a reader of one row must not wake
  for another). **The grain of the engine is the row** (ruling G): a reader of one field of a row is spared too, but
  by the sink, which writes a replaced row into the node in place (`OUT2`, part "Output"); the engine emits one
  `replace` for the whole row and nothing finer.
  1. per key and per flush: one `add`, or one `remove`, or (for a member that stays) at most one `move` and at most
     one `replace`. A key that leaves and comes back within one flush is a member that stays. **A key is counted
     here by its name**, `String(key)`, which is all a patch says of it (ruling Z1): no array of patches holds a
     `remove` and an `add` of one path. Only the keys of a `group` have two kinds (`OP-G4`); the key of an item is
     a string (`KY1`);
  2. a `replace` leaves only when the row `v` differs by content (`EQ1`);
  3. **a flush in which no staying member is re-placed emits no `move` and no `reorder`**;
  4. on the delta path: no `reorder`; a `move` only for a re-placed member, one each at most; and when exactly one
     member is re-placed and its left neighbour is the same as before, no `move`;
  5. after a fold or a re-rank: no `move`; **one `reorder` at most, and only when the staying members do not read in
     the same relative order as before the flush**; it carries the keys of the whole projection in the new order;
  6. every `add` and every `move` carries `after` (a key or `null`);
  7. **there is no whole re-sort on the delta path in L2.** The prototype re-sorted above a share of changed keys
     (25 %); such a path needs a floor and a share, and neither enters the code before a cost comparison at three
     points at least (`FB4`). Until then a large delta batch on a sorted projection pays its `r` re-placements.
- **OUT4.** A `count` or `sum` projection hands out a number at the build, never `-0`.
- **OUT5. The output is a legal input.** `stateOf(content)` is the wire form of a content: for a list,
  `{ $list: [{ $id: String(key), value: row }, ...] }` in order; for a scalar, the number. It is what `assign`
  receives, and what `load` accepts. The patches of `OUT2` are patches the feed accepts for a source at the path
  `''` (`FD3`: the `replace` of an element and the `move` on one path are rows of its table). So **a sink may be a
  feeder**: a second engine loaded by `assign` and fed by `patch` holds the first projection as its source; one test
  pins it (`closure.test.ts`). **A projection on a projection stays out of 2.0 all the same (E8)**: the format no
  longer stands in the way, but the feature needs what L2 does not have: an order of the projections inside one
  flush, a rule for a fault that runs down a chain of projections, a source for a number, and an API with its
  types.

## 9. The feed

**FD0. What the feeder owes.** For each source: a snapshot (`load`) that is the collection as some batch left it,
then **every later batch of the document, in the order they were sealed**, given to `feed`; or, when a state is
replaced without a batch (a client that takes a new hydration), `reset()` and new snapshots (`LC6`). **The
`restore` and the `reset` of a Ravioli instance are not that case**: they land as one root transaction of the
model's container, so they reach the feeder as a batch (`FD6`). **Since AM22 that transaction is Crafter's fork
and its batch a fork batch**; the core reads its `patches` as those of any batch, and a `fork()` of an instance
lands the same way, with no patch. The core reads `batch.patches` only
(never `inverse`, `id`, `epoch`, `forkFrom`, `base` nor `origin`) and checks no batch number: a gap is the feeder's
to see (`applyBatch` has `BATCH_GAP`; the container adapter keeps the pair (epoch, number) of the last batch it
fed, `AD2`). A batch
received by a replica is fed as it is. A refused step and an abandoned nested transaction produce no batch: nothing
is fed. **A held step** (`API.md`, choice 67) **gives its batch at its release, and none if it is undone**: nothing
is fed meanwhile, and nothing is ever to undo in the engine. A feeder that gives `resolve` answers for the batch
being fed (`SR7`). **A resolver that throws ends the feed of that batch: the engine is left as `reset()` leaves it
(`LC6`: every source `unloaded`, the ones the batch does not concern included), and `feed` throws that very error;
no `Fault` is made, the caller holds the error.** A batch half applied leaves no copy to trust, and a source that
stayed `present` would be behind the feed without a sign of it. The same is done when the batch itself is no batch
(it holds no array of patches). Besides these and a misuse (`IE4`), nothing leaves `feed`: what is raised while a
patch is applied to a source is that source's internal error (`IE2`).

- **FD1. Feeding applies and records, and computes nothing (E5).** `feed` applies the patches to the copies of the
  sources they concern, in order, and records the dirty slots. It calls no developer function and no sink, derives
  no item value and no row, and returns. Its cost is that of the patches: the objects of one branch per patch under
  an item (`SR4`), a change of order per structural patch (`SR6`).
  **With links (J0).** A linked source is fed as any source: the same route, the same tables, the same dirty
  set, once, however many projections read it and whichever way. **`feed` runs no `key` and touches no link
  index**: the index is a projection's, and moves at the flush (`LK5`). So the dirty keys of a projection are
  not known when `feed` returns: they come at the flush, from the dirty set of its main source and, through
  the index, from the dirty sets of its linked sources (`FD4`, `LK6`).
- **FD2. The route.** The route `P` of a source is its path (`SR1`). A path concerns a source when it is `P`, starts
  with `P + '/'`, or is a strict prefix of `P` (`P` starts with it followed by `/`; the root `''` is a strict prefix
  of every other route).
- **FD3. The table**, for a `present` source. Each path a patch names is routed: `path`, and `from` for a `move`.
  `<slot>` is the segment after `P`, read back from its RFC 6901 form (`~1` is `/`, `~0` is `~`).

| the path is | operation | effect on the source |
|---|---|---|
| `P/<slot>/...` (deeper than the element) | `replace`, `add`, `remove`, `reorder` | applied to the item wire (`SR4`): a leaf, the node `replace` of choice 62, an element of a collection under the item, its order, **an added key of an object (an entry of its `$added`, placed by `after`, removed, its value replaced: every key of an object of a free container, `AR2`)**; the slot is dirty |
| `P/<slot>/...` | `move`, as `from` | the node leaves the item wire and waits in the limbo, held by the engine; the slot is dirty |
| `P/<slot>/...` | `move`, as `path` | the waiting node is placed in the item wire; if the engine does not hold it, a hole (`SR7`); the slot is dirty |
| `P/<slot>` | `add` | the slot is placed after `after` with `value` as its item wire; dirty, rank-dirty |
| `P/<slot>` | `remove` | the slot leaves; dirty |
| `P/<slot>` | `move`, as `from` | the slot leaves, its item wire waits in the limbo; dirty |
| `P/<slot>` | `move`, as `path` | the slot is placed after `after` with the waiting wire; if the engine does not hold it, a hole (`SR7`); dirty, rank-dirty |
| `P/<slot>` | `move` with `from` equal to `path` (`OUT2`) | the slot is put after `after`; rank-dirty |
| `P/<slot>` | `replace` | the item wire becomes `value` (a primitive cell of Crafter; a row of a projection, `OUT2`); dirty |
| `P` | `reorder` | the order of the slots becomes `order`; the source is *reordered* |
| `P`, or a strict prefix of `P` | any | `FD5` |
| anything else | any | nothing |

  A path under `/$limbo/` is the other end of a `move`; a `move` whose two ends concern no source does nothing.
  When the batch ends, what still waits in the limbo is dropped. `keys: 'number'` is recorded on the map wire it
  concerns, as Crafter's applier does.
- **FD4. What the dirty set holds.** Per source, per slot: dirty; rank-dirty or not; for a map source, the key the
  slot held at the last flush (`SR8`). Per source: reordered. A slot recorded several times between two flushes is
  one entry; the order of the first recordings is kept (`OP-H6`). At the flush a dirty slot that the copy holds is
  derived from its current item wire; one that it does not hold any more gives `cur: null` for its key.
  **With links (J0): the dirty set of a source is read by every projection of that source.** A projection whose
  main source it is reads it as above. A projection that links to it takes from it, for each dirty slot, the
  keys its index names for the value that slot answers to (`LK6`): to such a reader a dirty slot says "the
  target of this id changed, arrived or left", and nothing more: `rank-dirty`, the key a map slot held, and
  the flag reordered are not read. **So the dirty keys of a projection come from its main source and, through
  the index, from its linked sources.** What the set holds does not change, and no source keeps anything per
  projection.
- **FD5. At the path of the source, and above it.** The source is its path (`SR1`), so the question is always what
  sits at `P` once the patch is applied:

| the path is | operation | effect |
|---|---|---|
| `P` | `add` | the source is loaded from `value` (as `SR3`): its projections are built at the flush. **A `value` that is neither the wire of a list nor of a map makes it `absent`, and is no error**: in a free container a key may take a value of another kind (RC17: `remove` then `add`), so a leaf, an object or a set may arrive where the list was |
| `P`, or a strict prefix | `remove` | the source is `absent`: its projections become `lost` at the flush (`LC1`) |
| a strict prefix | `add`, `replace` (choice 62) | `wireAt(value, the rest of P)`: a list or a map loads the source; `undefined`, `null` or anything else makes it `absent` |
| a strict prefix | `reorder` | nothing: a path does not hold a position |
| `P`, or a strict prefix | `move`, as `from` | the source is set aside with the node that leaves, its copy kept, while that node waits in the limbo. A source already set aside stays with its first node: the collection left with that one, and a node that leaves afterwards does not hold it |
| `P`, or a strict prefix | `move`, as `path` | the first of these that applies. **(1)** The node that lands is the one the source was set aside with, and it lands where it left: **nothing happened** for the source (an ancestor that only changed place in its list keeps its path: no dirty slot, no build). **(2)** The source is set aside, and the node that lands left `P` or a strict prefix of it after the source was set aside, and lands where it left: nothing for the source, which stays set aside (what sits at `P` can only come back with the first node). **(3)** The engine holds the node (`SR7`): the source is loaded from `wireAt(its wire, the rest of P)`, as by an `add` there, and is set aside no more. **(4)** Otherwise a hole at `P` (`SR7`): `resolve(P)`, or `unloaded` |
| `P` | `replace` | internal error `route` (`IE2`) |

  A source set aside that is not put back when the batch ends is `absent`. **So two ancestors of `P` that leave in
  one batch and both land where they left** (the deeper first, then the one above it; back in the reverse order:
  each only changed place in its own list) **are nothing for the source**: its copy is kept, no resolver is asked,
  no dirty slot, no build; and if the first lands elsewhere the source is `absent`, wherever the second lands,
  without a resolver being asked. (The first version rebuilt a projection
  whenever an ancestor of its source moved, and followed the node to its new path. The core cannot follow a node: it
  has paths only. An ancestor that moves to another path leaves the old path empty: the projection is `lost`, and
  whoever defined it defines another at the new path; `AD1`.)
- **FD6. What Crafter's writes give** *(informative; the tables of `FD3` and `FD5` are the rule)*:

| write on the model | patches seen | effect |
|---|---|---|
| a leaf of an item, or deeper under it | `replace P/<id>/...` | the branch of the item wire is made anew; item dirty |
| an instance assigned to a model field of an item (choice 62) | one `replace P/<id>/<field>` with the node's wire | that member of the item wire becomes the wire; item dirty |
| an entry assigned to a field of an item (D7) | `replace`, `add`, `remove`, `move` under `P/<id>/` | applied one by one; item dirty |
| `push`, `insert`, `unshift`, an entry that brings an item | `add P/<id>` with the item's wire | arrival, no copy |
| `pop`, `shift`, `splice` out | `remove P/<id>` | leaver |
| an item moved to a collection that no projection reads | `move P/<id>` to the limbo, then out | leaver |
| an item moved in from a collection that no projection reads | `move` from the limbo to `P/<id>` | arrival through a hole: `resolve` (`SR7`) |
| an item moved between two sources | `move` out, `move` in | leaver of one, arrival of the other, the wire carried by the engine |
| `replaceAt(i, x)` (choice 64), `set(i, instance)` | `remove P/<old id>` then `add P/<new id>` | a leaver and an arrival |
| an array assigned to the collection (D7) | `add`, `remove`, `move`, `reorder`, and `replace` under kept items | per patch |
| `move`, `swap`, a `reverse` or `sort` of few elements | `move` out to the limbo and back | the moved slots are rank-dirty |
| `reverse`, `sort` of many elements | one `reorder P` | reordered |
| the parent of the collection moved inside its own list | `move` out to the limbo and back to the same path | nothing |
| the parent of the collection removed, replaced, or moved to another path | a patch at a strict prefix of `P` | absent, or loaded from the value that arrives |
| the root reconciled with an entry: `container.reconcile(entry)` in a root transaction (`container.transaction`). Until AM22 it was how the `restore` and the `reset` of a Ravioli instance landed: the row below now | the patches of what differs, like any other write, in **one batch that is the next number of the same container** | per patch, by the rows above: the delta path, no `reset()` of the engine |
| the root reconciled with an entry inside Crafter's fork, `container.fork(fn, { step: k })`, which is how the `restore` and the `reset` of a Ravioli instance land since AM22 (`packages/ravioli-next/src/factory.ts:1378-1394`; `TIME-TRAVEL.md`, TL20) | the patches of what differs, which may be none, in **one fork batch**: `{ id: k, epoch: e + 1, forkFrom: k, base: { epoch: e, id: b }, patches }`, k being the step landed on and (e, b) the pair the container had. Its number is that of the step, not the next number | per patch, by the rows above: the delta path, no `reset()` of the engine; the adapter takes the batch as its successor by its `base` (`AD2`). Crafter's epoch and Ravioli's move together at that landing (`DS3`); the core reads neither |
| a `fork()` of a Ravioli instance (`factory.ts:2116-2124`): Crafter's fork, with a function that writes no node | one fork batch with no patch | nothing is dirty: no function runs, no row changes (`TIME-TRAVEL-VIEWS.md`, TV16, TV18) |
| a step that is held (`container.hold`, choice 67; Ravioli holds a step so, `factory.ts:1389`) | nothing while it is held; at its release its batch, then those that waited behind it, in order; **nothing at all if it is undone** | per batch, when it is given. What the adapter does with its snapshots meanwhile is `AD3` |
| an object of a free container reconciled by its owner (`owner.reconcile(entry)`, RC24) | `add`, `remove` and `replace` at the keys of the object; `remove` then `add` for a key that changes kind; the patches of any container for its lists, maps and sets | per patch; a key that changes kind at `P` itself is `absent` then loaded (`FD5`) |

## 10. The flush (E5)

- **FL1. When.** The owner calls `flush()` once, when the step is over (a chain of steps counts as one: decision
  "When" of `RAVIOLI-NEXT.md`); the engine never flushes by itself, and nothing is computed before. `flush()` is
  synchronous and returns the report. On a client the owner flushes when it has applied what it received.
- **FL2. Order.** Sources in the order they were first read; within a source, projections in the order they were
  defined. **A path that was dropped and is defined again is a new source** (ruling X6; `LC7`): it is read for the
  first time then, and comes last. The lines of the report, the faults and `stale` follow this one order.
  **With links (J0): a projection runs in the turn of its main source**, and has one line. A source is first
  read when a projection is first defined on it or first links to it (for one `define`: the main path, then
  the linked paths in the order of the links); a source that is read through links only has its place in the
  order, for `stale`, and no projection runs in its turn.
- **FL3. What a projection does**, first case that applies:

| the projection is | it does | `path` |
|---|---|---|
| `disposed` | nothing; it is not in the report | |
| in any other state, and one of its sources is `unloaded` | nothing; a `live` one was made `invalid` when that source lost its copy; the sink is not called | `wait` |
| `lost`, and one of its sources is `absent` | nothing; it is not in the report | |
| in any other state, and one of its sources is `absent` | it becomes `lost`; the sink is not called | `lost` |
| `unbuilt`, `invalid` or `lost`, and every one of its sources is `present` | the build (`FB3`) | `build` |
| `live`, another chain waits (`rechain`) | the swap (section 21); if it is refused, the cases below, with the chain in place | `swap` |
| `live`, its context flag is up | the fold (`FB1`); the dirty keys are covered by the pass | `fold` |
| `live`, its main source has dirty slots or is reordered, or one of its linked sources has dirty slots | the delta path on the dirty keys (`LK6`); the re-rank too when the main source is reordered (`FB2`) | `delta` |
| `live`, none of the above | nothing: no function runs, the sink is not called | `idle` |

  **The table as the lot J0 words it** (2026-12-27): "its source" became "one of its sources", the main one or
  a linked one (`SR2`); for a projection with no link the two read the same. **A projection waits while any of
  its sources is `unloaded`, and is `lost` when any is `absent`**; with one `unloaded` and another `absent` it
  waits (the first case that applies), and is `lost` once the first is loaded. The line `delta` is decided on
  the dirty sets alone, without a read of the index: a projection one of whose linked sources has dirty slots
  that none of its rows names reports `delta` with `derived: 0` and `patches: 0`, and its sink is not called.
  A linked source that is reordered and nothing else is `idle` (`FB2`).

  A projection that faults reports `fault` (section 12). **`stale`** (ruling W4) holds the path of each source
  that is `unloaded` when the flush ends, once, in the order of `FL2`.
  **The line `fault`** (ruling X4) carries `patches: 0` and `reranked: false`, on whatever path the fault came, a
  re-rank included: nothing the flush did for that projection stands, its order made again no more than its
  patches (`AT3`). `derived` counts there as on any line: the items on which the head started before the fault.
  **With links, an item is started at the first `key` of its links** (ruling of 2026-12-27 on the tests of J1,
  AM19; section 3 says "the head started", and `LK2` runs the `key`s before the first stage, which left the
  count open for an item whose `key` faults). `derived` counts the items for which a developer function was
  about to run: an item whose `key` threw, or gave what it may not (`bad-link-key`), **is counted**, as an
  item whose stage threw is; so a fault always names in `key` an item that `derived` counts. A fault in the
  `key` of the third element of a build or of a fold reports `derived: 3`; of the one dirty key of a flush,
  1. A key derived through a link only is started at its first stage, as before (`LK6`, 2). `bad-link-source`
  is raised before any element: `derived: 0` (`FB3`).
  **The order of `faults`** (ruling X6) is the order in which `onFault` received them, and `onFault` is called when
  the fault is made, inside the flush: projection after projection in the order of `FL2`, and for one projection
  the fault of an internal error (`IE3`), made when its turn comes, before the fault of what its turn does (a
  build that faults after the feeder loaded the source again).
- **FL4. The dirty set is the source's, not a projection's.** Each projection of a source derives the dirty keys for
  itself, from the copy and its own held rows. When every projection of the source has run, faulted or not, the
  dirty set and the flag reordered are emptied.
  **With links (J0): "every projection of the source" is every projection that reads it, as its main source or
  through a link** (`SR2`). A projection reads the dirty set of a linked source in its own turn, which is the
  turn of its main source (`FL2`) and may come after the turn of the linked one: **a dirty set emptied when
  the projections defined on its own path have run would lose the change of a target for the projections that
  link to it from a later source.** *(informative)* Emptying every dirty set and every flag when the last
  projection of the flush has run does it: nothing can be fed meanwhile (`FL6`).
- **FL5. Once per chain of steps.** A key recorded by three batches is derived once per projection. A step that was
  undone by a later batch leaves dirty keys whose rows come out equal: no delta, the sink is not called.
- **FL6. No reentrancy.** `feed`, `load`, `define`, `reset`, `flush`, `setContext`, `rechain` and `dispose` called
  while a flush runs (from a developer function or a sink) throw a `ProjectionInternalError` of kind `reentrant` to their caller,
  and change nothing.
  **Whoever calls, and while a `feed` runs too** (ruling W3). Inside a flush the caller may be a developer
  function, a sink, `trace`, `onFault` or a probe: the same error. `verify` is with the eight (`RC7`). While a
  `feed` runs, the one caller there can be is the resolver (`SR7`): the eight calls and `verify` throw `reentrant`
  to it, and if it lets the error out, `FD0` applies as to any throw of a resolver. **The reads are not
  refused**: `sourceState`, `sourceWire` and `recompute` (`RC4`) answer from the copy as it is then, which inside
  a `feed` is the copy as the patches before left it, frozen (`SR4`). What `content`, `state` and `held` answer
  when they are read inside a flush is not specified, and no test reads them there.
  **The refusal is the flush's and the feed's, not the call's** (ruling X1). It is one test, made first in each of
  the nine calls: is a flush or a feed running. So it is owed with the flush (L2b3) for all nine, and it does not
  wait for what `rechain` and `verify` do when they are admitted, which is L2c's: until then, called outside a
  flush and a feed, those two change nothing, throw nothing and answer nothing (`verify` answers `null`), as
  ruling H says. **`reentrant` is judged before any other misuse**: a call refused for the moment it comes at is
  not looked at further, so `verify` from a stage of a build throws `reentrant` and not `lifecycle`, `define` with
  a bad path throws `reentrant` and not `bad-source`, and `dispose` on a disposed projection, which does nothing
  elsewhere, throws there too. `setCheck` and `setProbe` are not of this list: what they do inside a flush is
  L2c's (`RC8`), and no test of L2b reads it.
- **FL7. An observer cannot break a flush** (ruling Y1). `trace` and `onFault` are the owner's observers: the engine
  hands them facts and waits for nothing from them. They are not a developer function, whose throw is a fault of
  its projection (`AT2`), nor the sink, which is the half of the result that has to land (`AT3`). **What an
  observer throws is caught where it was called, and the flush goes on exactly as if it had returned**:
  - the projection that was running keeps its state and its line. After a `trace` that threw, its other trace is
    still called (`group` after `cut`) and its sink receives its patches: it stays `live`, and what the sink holds
    agrees with its content. After an `onFault` that threw, the fault is in the report and what the fault did
    stands (`invalid`, for a fault of section 12); the projection is made nothing more by the throw;
  - the projections of that source that had not run yet run, and the later sources too. Each internal fault still
    to tell is told (`IE3`), `onFault` being called for every fault, after it threw as before. The dirty sets and
    the flags are emptied as `FL4` says;
  - **when the flush is over, `flush` throws the first value an observer threw, as it was thrown**, not wrapped,
    in place of returning its report; what the others threw is dropped. The engine is then between two flushes:
    a call is not `reentrant`, nothing is left to mend, the next flush is an ordinary one, and no patch and no
    fault of the call that threw is given a second time.

  A `reentrant` error that an observer lets out (`FL6`) is such a throw. The observers of L2c, `onDivergence` and a
  probe (`RC8`, `RC11`), are held to this clause. The resolver is not an observer: it answers a value, and `FD0`
  rules what it throws. An exception inside a flush that is none of these, neither a fault of `AT2` nor an
  observer's, is a defect of the engine, and nothing is specified for it.

## 11. The fallbacks (E7)

- **FB1. The context changed: the fold.** One pass over the copy of the source, in source order. For each element:
  its key, its item value (the same object as before when no patch touched it, `SR5`), the head once (`OP-H6`), the
  cut (`OP-H5`). A member that the pass did not meet leaves. The deltas go on to the terminal as any others; the
  next flush is an ordinary one. **No row is allocated for an element the head rejects, no intermediate array of
  rows is built, no map is copied into an array.** A fold with no real change emits no delta and does not call the
  sink.
  **What a fold and a re-rank may allocate** (ruling Y2). The sentence above is a rule, and its measure is the size
  of the projection: its members, or its groups for the order of a `group`. Per fold and per re-rank:
  - *allowed*: **one array of references of that size**, which is the new order of a `list` (filled as the pass
    meets the members in a fold, `OP-L6`; made by a walk of the copy or by ranks in a re-rank, where no function
    runs) or, for a terminal that moves its order in place, the order as it was; the deltas, the patches, and sets
    of the size of what arrived, left or changed; the `order` of a `reorder` when one leaves;
  - *not allowed*: an object per member (a copy of the content, `{ key, row }`, before or after the pass); a Map or
    a Set with an entry per member made for the flush (the members met, the keys of before, the keys of after); in
    a fold, a second walk of the copy.

  **What leaves is made from what the pass saw, not from two copies of the content.** The `remove`, the `replace`
  and the `add` come from the deltas, as on the delta path (`OUT3`, 1 and 2); the `after` of an `add` is read in
  the new order; and the one question left, whether the staying members read in the same relative order (`OUT3`,
  5), is answered by walking the order of before and the new one side by side, the leavers and the arrivals
  skipped. `RM6` compares two states because a swap has two (the new one is built aside, `RM7`); a fold has one,
  changed in place, and the comparison of `RM6` itself reads two orders and copies neither. *(informative)* A
  member that the pass did not meet is one whose key is dirty and that no slot holds now (`FD1`, `FD4`): the dirty
  set names them, and no set of the members met is needed.
  **With links (J0): a fold runs the `key`s and reads the linked copies.** For each element of the main source,
  in its order: its key, its item value, **each `key` of its links** on that value and the new context
  (`LK2`), the joined objects from the linked copies (`LK3`), the record (`LK4`), the head once, the cut. A
  `key` may read the context, so the value it gives may change in a fold, and the row with it. The pass covers
  every dirty key, those of `LK6`, point 2, included: a target that changed in the same flush is read as it is
  now. **The link index is brought up to date in place** (`LK5`): an element whose `key` gives another value
  moves, an element that the pass did not meet leaves; the fold makes no second index, and the sentence "not
  allowed" of ruling Y2 holds for it as for the members (the index is state kept from flush to flush, not a
  Map made for the flush).
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK2`, `JK5`): **a change of the context runs
  no `by`**. Before the pass, and before any `key`, the fold runs `by` once for each dirty slot of the linked
  source that the copy still holds, as the delta path does, and brings up to date in place what `LK5` keeps
  for a `by`; for a record that no batch touched nothing runs. The pass is then as above, each target found
  by the text (`LK3`). A fault of a `by` in a fold has `derived: 0` (`AT3`).
- **FB2. The source was reordered: the re-rank.** For `list` projections only (`count`, `sum` and `group` ignore
  it). The dirty keys are derived as on the delta path, then the order of the whole projection is made again by one
  sort (sort key, then source order). **No developer function runs for a key that is not dirty.** What leaves
  follows `OUT3`, 5: one `reorder` if the staying members changed relative order, otherwise none.
  **With arrivals, leavers and replacements in the same flush** (ruling V3): their `remove`, `replace` and `add`
  leave as on the delta path, and no `move`; the `reorder`, when there is one, is the last patch and carries
  every key of the projection as the flush leaves it, the arrivals included. When no `reorder` leaves, each `add`
  carries as `after` the member before it in the final order; when one follows, the `after` of an `add` is a key
  present then, or `null`, and nothing more is specified. In the report `reranked` is true (ruling W2): it says
  that the order of a `list` was made again for a reordered source, whether a `reorder` left or not; it is false
  on a fold and on a build, whose pass makes the order anyway (`OP-L6`), and for a `count`, a `sum` and a `group`,
  which take the line `delta` and do nothing of the order.
  **With links (J0): the re-rank is the main source's, and a reorder of a linked source is nothing.** When the
  main source is reordered, the dirty keys derived before the sort are those of `LK6`, both points; no `key`
  and no stage runs for a key that is dirty in neither way. **The flag reordered of a linked source is not
  read by the projections that link to it**: a link finds by a value, not by a place, so no key is dirty, no
  function runs, nothing is written, `reranked` is false, and a projection to which nothing else happened
  reports `idle` (`FL3`). In a main source linked to itself the one flag is read once, as the main source's.
  **A `move` is not a `reorder`**: a target that a `move` took out and put back is a dirty slot of the linked
  source (`FD3`, `FD6`: a `move`, a `swap`, a `sort` of few elements), the rows that name it are derived
  (`LK6`), they come out equal, and nothing is written. (`VIEWS-JOIN.md`, `JN5`, said "nothing" for both;
  telling the two apart would ask the dirty set to say what a patch did to a slot, which `FD4` does not keep.)
  **Under a `by`, a reorder of the linked source is read where a text is shared, and only there** (reworded
  2026-12-28, AM21; `VIEWS-JOIN.md`, `JK3`; `LK6`). A link with a `by` finds the first slot that gives a
  text, so a place counts when two slots or more give one text. When no text of that link is shared, the
  reorder is nothing, as above: no function runs, and a projection to which nothing else happened reports
  `idle`. When some are, **the keys that name a shared text, and only those, are derived**, without their
  `key`s and without `by`, and read the slot that is now first; a row that comes out equal writes nothing.
  The re-rank is still the main source's alone, and `reranked` with it. Under a `by` a target that a `move`
  took out and put back has its `by` run once, and the rows that name its text come out equal unless the
  first slot of that text changed (`JK5`).
- **FB3. The build.** For a projection that is `unbuilt`, `invalid` or `lost` on a present source (after a load,
  `reset()`, a fault): one pass over the copy in source order, the head once per element, the state made anew (held
  rows, order, accumulators), then `sink.assign(state)`. Nothing is compared with a previous state. The context used
  is the projection's current one, and its flag is lowered (`LC5`). In L3 the content is assigned to the
  projection's place and Crafter reconciles it by `$id`.
  **With links (J0): a build runs the `key`s and reads the linked copies.** It runs when every source of the
  projection is `present` (`FL3`). One pass over the copy of the main source, in its order; for each element
  its `key`s, the joined objects, the record, the head once; **the link index is made anew with the rest of
  the state** (`LK5`), entries kept for the elements the head rejects and for the values that find nothing.
  **A linked source that is a map faults the build at once** (`LK3`): kind `bad-link-source`, before any
  element is derived (`derived: 0`), and again at each flush (`AT5`).
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK2`, `JK7`): before the pass, the build runs
  each `by` once for every slot of its linked copy, in the order of that copy, the links in the order of
  `chain.links`, **all before the first `key`**, and makes anew what `LK5` keeps for a `by`. So a fault of a
  `by` in a build comes before any element is derived (`derived: 0`, `AT3`), for a record that an element
  names or not. The map is judged first: over a linked source that is a map no `by` runs. The pass is then
  as above, each target found by the text (`LK3`).
- **FB4. A large batch: there is no threshold.** `engine.fullThreshold` is `Infinity` and no option sets it. A batch
  that touches every item of the source stays on the delta path (`path` is `delta`, `derived` is N). **No threshold
  constant enters the code without a cost comparison measured at three points at least** (`ME4`); this covers the
  share of N of the prototype, and any floor or share of `OUT3`, 7.

## 12. The lifecycle of a projection, hydration, and atomicity (E4, E6)

- **LC1. States.**

| state | means | leaves it by |
|---|---|---|
| `unbuilt` | defined, never computed | a flush with its source present: `live`, or `invalid` on a fault; with its source absent: `lost`; with its source unloaded it stays |
| `live` | its state and what the sink holds agree with the copy of its source as of the last flush | a fault, `reset()`, a load of its source, an internal error, a hole nobody resolved: `invalid`; a source that becomes absent: `lost`; `dispose()` |
| `invalid` | its state is not to be trusted; the sink holds what it held | a flush with its source present builds it: `live`, or `invalid` again on a fault; absent: `lost`; unloaded: it stays |
| `lost` | the document holds no collection at its path now; the sink holds what it held | a flush that finds its source present builds it; `reset()`, an internal error, a hole nobody resolved: `invalid` (ruling X3); `dispose()` |
| `disposed` | final | |

  **Every installation of a copy is a load, and acts at once** (ruling V2). The copy of a source is installed by
  `load` (`SR3`), and inside a `feed` by a value that arrives at `P` or above it with a collection at `P`, by a
  held node that lands there, and by a resolver's answer at `P` (`FD5`, `SR7`). Each makes the `live` projections
  of the source `invalid` **when the call returns** (`load`, `feed`): `state` reads `invalid`, `held` reads 0,
  `content()` throws `lifecycle`, the sink holds what it held, and the dirty entries of the source are dropped
  (`SR3`). The next flush builds them (`FL3`, `FB3`): one `assign`, the line `build`, no `Fault`, nothing to
  `onFault`; a reinstallation is no error. However many times the copy was installed since the last flush, one
  build. The same holds when the copy is lost (`reset()`, an internal error, a hole nobody resolved: `FL3`, second
  row): `invalid` at once. A source that becomes `absent` is the one case left to the flush, which gives `lost`.
  **An ancestor that leaves and lands where it left in one batch installs nothing** (`FD5`): the projection stays
  `live`, with its rows. No flush ever throws because a projection held the rows of a copy that was replaced.
  **Two states between a call and the flush** (ruling X3). *A source that becomes `unloaded`*, by `reset()`, an
  internal error (`IE3`; a `reorder` at the path of an absent source is one), a hole nobody resolved or a resolver
  that threw (`FD0`), makes its `live` and its `lost` projections `invalid` when the call returns; an `unbuilt` one
  stays `unbuilt`. It is `LC6` said for every way: `lost` says that the document holds no collection there, and
  once the copy is dropped the engine does not know that any more. The flush then gives such a projection the
  line `wait`, and `build` or `lost` once the feeder loaded the source. *A source that becomes `absent`* changes
  no state before the flush: a `live` projection reads `live`, and `held` and `content()` answer the rows of the
  last flush, which are what the sink holds; `recompute` throws `lifecycle` (`RC4`: its source is not present).
  The flush makes it `lost`, with its line; were it `lost` before, the flush would take it for one whose source
  "is still `absent`" (`FL3`, third row) and the line would never be written. If a collection lands at the path
  again before that flush, it is an installation: `invalid` at once, then the build.
  **An installation, then `absent`, in one call** (ruling Y3; an `add` at `P` and a `remove` at `P` in one batch):
  the two rules apply in the order of the events. The installation makes the `live` projections `invalid`, and the
  removal that follows changes no state: when the call returns the projection reads `invalid`, though no copy is
  there, and the flush gives it `lost`. The engine does not look back, when a call ends, to see whether the copy
  it installed is still there.
  `lost` is not final any more: a path may hold a collection again (a parent removed then added, a nullable object
  that comes back), and the projection is then built again, by `assign`. **There is no "checking" state**: a
  projection that was just built is `live` and on probation (`RC10`), an attribute beside the state, so that no
  reader waits for a check.
  **With links (lot V2, J0): "its source" reads "one of its sources"**, in the table and in the rulings V2, X3
  and Y3 above, and in `SR3`, `LC6` and `IE3`. A projection reads its main source and the linked sources of its
  chain (`LK1`), and what happens to the copy of any of them happens to the projection:
  - **an installation** of the copy of one of its sources (a `load`, a value that arrives at that path or above
    it: `JN5`, "the joined collection, or an object above it, is replaced by an action") makes a `live`
    projection `invalid` when the call returns; the next flush builds it, once: every row, the `key`s again,
    the link index anew (`FB3`), one `assign`, no fault. The dirty entries dropped are those of the source
    installed; those of the other sources stay, for the other projections;
  - **a copy that is lost** (one of its sources becomes `unloaded`) makes a `live` and a `lost` projection
    `invalid` when the call returns; the flush gives `wait` until that source is loaded;
  - **a source that becomes `absent`**, a linked one as the main one, changes no state before the flush, which
    gives `lost` (`FL3`): **a linked collection must be there** (`JN9`). The sink holds what it held. A
    projection that is `lost` for a linked source is built again when every one of its sources is present.

  A main source that a chain links to itself is one source: each of these happens once. Every way out of
  `live` drops the link index with the held rows (`LK5`).
- **LC2. Defined.** `define(path, chain, sink, context?)` returns an `unbuilt` projection and computes nothing. It
  throws a `ProjectionInternalError`: kind `bad-source` when `path` is not a JSON Pointer (a string that is empty or
  starts with `/`); kind `bad-chain` for a malformed chain (`OP-H7`). **The functions kept are those given to
  `define`** (E4), until `rechain` gives others (section 21): the engine never takes a function by itself. (What
  makes a bad source for a developer is `OPEN(Q19)` and the adapter's to say, `AD1`.)
  **A chain is malformed when its shape is not the type `Chain` of section 3, and by nothing else** (ruling T2). The
  whole list, where "present" means "not `undefined`":
  1. the chain is not an object, or its `head` is not an array;
  2. a stage that is not an object, whose `kind` is neither `keep` nor `shape`, or whose `fn` is not a function;
  3. a `terminal` that is not an object, or whose `kind` is none of `list`, `count`, `sum`, `group`;
  4. on a `list` or a `group`: a `sortKey` that is present and is not a function; a `dir` that is present and is
     neither `1` nor `-1`. On a `list` only: a `dir` with no `sortKey` (there is no key to turn round, and a field the
     engine would ignore is not accepted);
  5. on a `sum`: an `of` that is not a function;
  6. on a `group`: a `by` that is not a function; `aggs` that is not an array; an aggregate that is not an object,
     whose `kind` is neither `count` nor `sum`, or a `sum` aggregate whose `of` is not a function;
  7. (lot V2, J0) `links` that is present and is not an array; a link that is not an object, whose `name` is not
     a text or is `__proto__`, whose `path` is not a text, or whose `key` is not a function; two links of one
     `name`; a link whose `by` is present and is not a function, `null` included (`VIEWS-JOIN.md`, `JK8`).

  Accepted, and never a `bad-chain`: an empty head; an empty `aggs` (the row of each group is an empty array); a
  `group` with a `dir` and no `sortKey` (`OP-G6`); a `name` of any kind and any other property, which the engine
  does not read. The engine calls no function to judge a chain. **The path is judged first** (`bad-source`), then
  the chain; **a `define` that throws registers nothing**: no projection, and no source for a path that nobody else
  reads. `rechain` judges by the same list (`RM2`).
  **With links (J0): the chain holds its links, each with the path of its source** (`LK1`; section 3). `links`
  absent, or an empty array, is a chain with no link. Accepted too: a link `name` that is any other text, the
  empty one included (that a name is an identifier is the method's to judge, `VIEWS-JOIN.md`, `JN9`: the engine
  only needs a member name that cannot reach a prototype); two links with one `path`; a link whose `path` is
  the main path; and, as for a stage, any other member of a link, which the engine does not read. **`by` is
  a member the engine reads** (reworded 2026-12-28, AM21; `LK3`; `VIEWS-JOIN.md`, `JK8`): absent or
  `undefined`, the link finds by the id; a function, it finds by the text that function gives; anything
  else is the `bad-chain` of point 7.
  **The order of the judgements**: the main path (`bad-source`); the shape of the chain, its links included
  (`bad-chain`); the path of each link, in order: one that is not a JSON Pointer is `bad-source`; last, the
  context against the links (`LC5`, `bad-chain`). **`define` registers the linked sources with the projection**:
  a path that no projection read yet becomes a source, `unloaded`, in the order of `FL2`; and a `define` that
  throws registers none of them. The functions kept are those given to `define`, the `key`s and the `by`s
  included. A swap
  of a chain that has links (`rechain`, section 21) is L2c's to say; nothing of this lot swaps a chain.
- **LC3. Built once.** A projection is built by the first flush that finds its source present, and by nothing else
  while it is `live`. Defining another projection on the same path, building another projection, or a flush with
  nothing dirty never makes a `live` projection push its rows again. A projection defined on a source that is
  already present is built in full, from the copy, at its first flush, with no new snapshot; the others receive
  nothing because of it.
- **LC4. Kept.** Between two flushes a `live` projection keeps its held rows, its order or accumulators, and its
  context.
- **LC5. The context, and its flag, are the projection's own.** `setContext(c)` compares `c` with the projection's
  context by content (`EQ1`). Equal: nothing happens, the object held stays. Different: the engine keeps **a deep
  copy, frozen** (plain objects and arrays are copied; a later change of the caller's object is not seen), and
  raises the flag of this projection. The flag is lowered by this projection's own fold or build, when it succeeds,
  and by nothing else: another projection, on the same source or not, never lowers or raises it. **The context is
  where a classic computed meets a projection (D4)**: the owner gives the computed's value, a plain one, and a
  change of that value folds the projection. What a context may hold is `OPEN(Q12)`; in L2 a value that is not
  plain data is kept by reference.
  **With links (J0).** The stages of a chain that has links receive the record of `LK4`, where the fields of the
  context stand beside the joined objects. So the context of such a projection is **`undefined`, or a plain
  object** (its prototype is `Object.prototype` or `null`) **none of whose own keys is the name of a link**.
  Any other context is a misuse (`IE4`), kind `bad-chain`: thrown by `define`, which then registers nothing
  (`LC2`), and by `setContext`, which then changes nothing and raises no flag. The check is made before the
  comparison by content. A `key` receives the context itself, not the record (`LK2`). A context that changed
  is a fold, in which the `key`s run again (`FB1`).
- **LC6. Rebuilt.** `reset()` drops every copy: every source is `unloaded`, every dirty set is emptied, every `live`
  or `lost` projection is `invalid` (an `unbuilt` one stays `unbuilt`). The feeder then loads each source again
  (`SR3`), and the next flush builds: `assign`, never patches. A path that holds no collection after the reset is
  loaded with `null`: its projections become `lost`.
- **LC7. Disposed.** `dispose()`: the sink is never called again, the projection's state is dropped, and the
  projection leaves its source; a source with no projection left is dropped with its copy (`feed` ignores its
  route; a projection defined later on that path needs a snapshot). `dispose()` on a disposed projection does
  nothing. `setContext` on a disposed projection, and `content` on a projection that is not `live`, throw a
  `ProjectionInternalError` of kind `lifecycle`. (`setContext` on a `lost` projection is kept for its next build.)
  **With links (J0): a disposed projection leaves every source it reads**, its main one and each linked one,
  and its link index is dropped with its state. **A source is dropped with its copy when no projection reads
  it any more, as its main source or through a link**: a linked source that another projection still reads,
  either way, stays, with its copy and its dirty set; one that nobody reads is dropped (`sourceState` answers
  `undefined`, `feed` ignores its route), and a projection that links to that path later needs a snapshot.
- **LC8. What the engine does not decide (E4).** Whether the transformation function runs, whether a projection "at
  the same place" is the same projection, when a projection is defined or disposed: these are its owner's (part
  "API"). The engine keeps the state of a projection between two flushes for as long as its handle lives, and
  nothing more. Where a developer declares a projection is **`OPEN(N6)`**, question 1 of those asked of Daniel on
  2026-12-25 (section 20): once, beside the representation, or inside the representation function, run again at
  every step. Provisional recommendation, not an answer: once. The engine takes both.

**Hydration, restore, a client that joins late.**

- **HY1. A source is always built from a snapshot, then patches** (`SR3`, `FD0`). There is no other way in: on the
  model side at the first definition, on a client at its arrival, on both whenever a state is replaced without a
  batch (`LC6`). The `restore` of a Ravioli instance is not such a replacement: it is a batch of the model's
  container (`FD6`).
- **HY2. From a hydration.** A feeder that holds a hydration `{ batch, state }` (the model container's
  `getHydration()`, or what a client received when it joined) loads each path with `wireAt(state, path)`
  (`undefined`, and what is neither the wire of a list nor of a map, is given as `null`: `FD5`), then feeds the
  batches numbered after `batch`. The core checks no number.
- **HY3. A client that joins late** does exactly `HY2`: it never needs the batches of before its hydration.
- **HY4. A path defined after batches were consumed** needs the collection as it is now. The container adapter reads
  it from the container (`AD3`). A client reads it from its own copy of the document if it keeps one, or asks for a
  hydration; the core keeps no copy of what no projection reads.

**Atomicity by invalidation (E6).**

- **AT1. All or nothing, per projection and per flush.** The sink of a projection receives the whole result of the
  flush in one call, or it is not called. The engine computes every patch of the projection before it calls the
  sink. **With links (J0)** the result of a flush holds the keys derived through the links with the others
  (`LK6`): one call of the sink for all of them, or none.
- **AT2. A fault** is any of: an exception thrown by a developer function (kind `threw`), whatever it is (the
  `TypeError` of a write into a frozen value included, `FN1`); `bad-row` (`OP-H3`); `bad-sort-key` (`OP-L3`);
  `bad-group-key` (`OP-G1`); `not-finite` (`OP-S2`: a contribution, with the key, or a total, with none); an
  exception thrown by the sink (kind `sink`). It may
  come on the delta path, in a fold, in a re-rank or in a build, on the first, a middle or the last item derived.
  **With links (J0), three more**: an exception thrown by the `key` of a link (kind `threw`; a write into its
  frozen item or context included); a `key` that gives what it may not (`bad-link-key`, `LK2`); a linked source
  that is a map (`bad-link-source`, `LK3`, in a build only). A `key` runs in a build, in a fold and for a dirty
  key of the main source, so its faults come there; a stage or a function of the terminal may fault as before
  for a key derived through a link, where no `key` runs.
  **With a `by`, two more** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK7`): an exception thrown by the
  `by` of a link (kind `threw`; a write into the frozen record it is given included), and a `by` that gives
  what it may not (`bad-link-by`, `LK3`). A `by` runs in a build, and before the first `key` or stage on the
  delta path and in a fold, so its faults come there, for a record of the linked source, **whether an
  element names that record or not**: one bad record faults the projection.
- **AT3. Effect.** For that projection and that flush: the sink is not called (when the sink threw: L3 rolls its
  nested transaction back; in L2 the sink of the tests is responsible for its own half-written state), the state of
  the projection is dropped and the projection is `invalid`, and the fault is reported: once to `options.onFault`,
  and in the report, with the stage, the key of the item being derived and the error. `flush()` does not throw for
  a fault and goes on with the other projections. **There is no undo log in the operators.** The copy of the source
  is not touched by a fault: it is the feed's, not the projection's.
  **A fault of kind `sink` names no operator and no item** (ruling T3): `stage: null`, `key: null`, `internal:
  false`, and `error` is the very value the sink threw, on an `assign` as on a `patch`. In the report the
  projection has `path: 'fault'` and `patches: 0`: nothing counts as handed to a sink that threw.
  **A fault that the terminal raises when the deltas of the flush are in names no item** (rulings U1 to U3):
  `stage: 'terminal'`, `key: null`. They are three: a total that is not finite (`OP-S2`, 2), two kinds of group
  keys (`OP-G1`), and what the `sortKey` of a group gives or throws (`OP-G6`). No item is being derived then, and
  the one that happened to come last would differ between a held projection and a fresh pass. A flush reports one
  fault per projection, the first the engine meets; when a state would raise several, which one is not specified.
  **A fault of a link** (J0): `stage: 'link'`, and **one member more, `link`, the index of the link in
  `chain.links`**; `internal: false`, `swap: false`. For a `key` that threw: kind `threw`, `key` the item whose
  `key` ran, `error` the very value thrown. For `bad-link-key`: the same `key`, and as `error` a `TypeError`
  whose message is not specified. In both the item named is counted in `derived` (`FL3`, the line `fault`).
  For `bad-link-source`: `key: null`, the first link in order whose source is a map, and the line `fault` with
  `derived: 0`. **No other fault has the member `link`**, not even as
  `undefined`: the faults of before this lot are what they were, member for member, and the tests that
  compare a whole fault stand. A fault of a stage or of the terminal for a key that was derived through a
  link is the fault of that stage, with that key, as on any path. **The link index is dropped with the rest
  of the state**; the next build makes it anew (`AT5`, `FB3`). The copies of the sources, the linked ones
  included, are not touched by a fault.
  **A fault of a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK7`): `stage: 'link'`, `link` the
  index of the link, `internal: false`, `swap: false`, **`key: null`, and one member more, `target`, the id
  of the slot of the linked source whose record `by` was given**: it names no element of the main source.
  For a `by` that threw: kind `threw`, `error` the very value thrown. For `bad-link-by`: as `error` a
  `TypeError` whose message is not specified. The line `fault` has `derived: 0` on every path, a build, the
  delta path and a fold: `by` runs before the first element. **No other fault has the member `target`**,
  not even as `undefined`: a fault of a `key` has `link` and no `target`, and the faults of before are what
  they were. What `LK5` keeps for a `by` is dropped with the link index, and the next flush builds, `by`
  for every record again (`AT5`).
- **AT4. The other projections are untouched.** The other projections of the same source receive, in the same
  flush, exactly what they would have received without the fault (`FL4`).
- **AT5. The next flush rebuilds.** An `invalid` projection whose source is present is built by the next flush,
  whatever was fed in between: its content then equals its stateless recomputation. If the build faults again, the
  projection stays `invalid`, the fault is reported again, the sink is not called. (A function that always throws
  costs one full pass per flush; whether the owner spaces the retries is the part "API".)
- **AT6. Open.** What the representation shows while a projection is `invalid`, and how the error is published to
  the developer, is `OPEN(Q22)`; the codes and the messages are `OPEN(Q23)`. The engine gives the facts of `Fault`.
  `OPEN(Q22)` is question 4 of those asked of Daniel on 2026-12-25 (section 20): when a function of a projection
  throws, does that projection alone keep its content of before while the rest of the representation advances, or
  does the whole representation stay at the step before? **Provisional recommendation, not an answer: that
  projection alone**, the error published and never swallowed, the projection rebuilt at the next step; it is what
  `AT3` to `AT5` do. The answer is for the part "Output" (it blocks the contract of L3); it moves no test of L2.

## 13. Internal errors

An internal error says that the feeder and the copy disagree, or that the engine is misused. It is never the
developer's fault and is never shown as one. `ProjectionInternalError` carries a neutral `kind`; its public form, if
it has one, is `OPEN(Q23)`.

- **IE1. A patch that names what the copy does not hold** (kind `unknown-key`). **The copy is the judge**, as the
  state of a replica is for `applyBatch`; the engine has no live item to look at. For a `present` source: a patch
  at or under `P/<slot>`, other than an `add` or the arriving end of a `move`, when the copy does not hold `<slot>`;
  a path under an item that leads nowhere in its item wire; an `after` that names a slot the copy does not hold; a
  `move` from a place under an item that holds nothing. For an `absent` source, and for one that is set aside
  (`FD5`: nothing sits at `P` meanwhile): any patch under `P/`, **and a `reorder` at `P`** (it names a collection
  the copy does not hold; `route` is for a `reorder` of a collection that is there). A chain of
  steps is no difficulty any more: the patches are applied in order, so a key written then removed by a later batch
  is a plain leaver, and one removed then added back is an arrival.
- **IE2. A patch the copy cannot take** (kind `route`): an `add`, or the arriving end of a `move`, at a slot the copy
  already holds; a `reorder` whose `order` is not exactly the slots of the copy, each once; a `replace` at `P`; a map
  element without `$id`, or two slots of a map with the same `$id` (`SR8`); a patch that is not of the type of
  section 3. **And any error, other than the resolver's (`FD0`), raised while a patch is applied to that source**:
  the engine validates no wire below what `SR3` reads, so a value or a held wire that is no wire form (a cell of a
  collection that is no object, a value that holds itself) is found when a patch walks it, and costs that source
  alone. The `Fault` of `IE3` then has the kind `route` and, as its `error`, the error that was raised.
- **IE3. Effect of IE1 and IE2.** They concern one source: it becomes `unloaded` and its copy is dropped (the rest of
  the batch is ignored for it, `SR3`), every `live` projection on it becomes `invalid` without its sink being
  called, and one `Fault` with `internal: true` is reported per projection, by the next flush (to `onFault` and in
  the report; `feed` itself returns nothing). The source heals by a snapshot: the feeder loads it (`SR3`; the
  container adapter does at once, `AD3`), and the flush that follows builds. No delta is ever made from a patch
  the copy could not take: no `old: undefined`, no phantom row. The other sources are not concerned.
  **The `Fault` of an internal error** (ruling W1): `internal: true`, `swap: false`, `kind` `unknown-key` or
  `route`, `stage: null`, `key: null` (no operator and no item: it is the copy's), and as `error` the error that
  was raised. **One per projection of the source that is not disposed, whatever its state**: an `unbuilt`
  projection changes no state, and is told all the same, or an error that strikes before the first flush would be
  seen by nobody. When several strike one source between two flushes, the first is reported. **The line of the
  projection in that flush is what it does there by `FL3`** (`wait` while the source is `unloaded`, `build` when
  the feeder loaded it since, `lost` when it loaded `null`), never `fault`: that line is for a fault of section
  12.
  **Its `error`** (ruling X5). For `unknown-key` nobody but the engine raises anything: the engine finds that the
  copy does not hold what the patch names (every case of `IE1`), and `error` is the `ProjectionInternalError` it
  makes there, whose `kind` is `unknown-key`; its message is for a reader and is not specified. For `route` it is
  the same where the engine itself refused the patch (a slot already held, a `reorder` that is not the slots, a
  `replace` at `P`, a map element with no `$id` or with one taken): a `ProjectionInternalError` of kind `route`.
  Where something else was raised while the patch was applied (the last sentence of `IE2`; a patch that is not of
  the type may end either way), `error` is that very value, not wrapped, and the kind of the fault is `route`:
  **the kind is `unknown-key` when the error is the engine's own of that kind, and `route` for anything else.**
  The source keeps the one error, the first (ruling W1), and every `Fault` made of it carries that same object.
  **With links (J0).** An internal error still concerns one source, and **its projections are those that read
  it, as their main source or through a link** (`SR2`): each `live` one becomes `invalid`, and one `Fault` is
  reported per projection that reads the source and is not disposed. A projection is told in its own turn
  (`FL2`): the error of its main source first, then those of its linked sources in the order of `chain.links`
  (a source linked twice is told once), each before the fault of what its turn does. The source heals by its
  snapshot as before, and the projection is then built, its link index anew.
- **IE4. Misuse**, thrown at once to the caller: `reentrant` (`FL6`), `lifecycle` (`LC7`, `SR3`), `bad-source`
  (`LC2`, `SR3`, `SR8`, `AD1`) and `bad-chain` (`LC2`).

## 14. The stateless recomputation

- **RC1.** `recompute(projection, chain?)` computes the content of the projection **from the copy of its source**,
  with no state of the projection: it reads no held row, no order of the projection, no accumulator, no dirty set;
  it changes none; it calls no sink and makes no trace. It is the oracle's engine (L4) and the reference of the
  differential tests.
  **With links (J0): from the copies of its sources**, the main one and the linked ones, **and with no link
  index**: it reads none and makes none that outlives the call. It is the oracle of `join.test.ts`: after any
  flush that left a projection with links `live`, `RC5` holds as it is written.
- **RC2.** It uses the projection's source and current context, and the functions of `chain` when given (the oracle
  of L4 passes the functions of the current run), else the projection's own.
  **With links (J0)**: the projection's sources, and of a `chain` given, its stages, its terminal **and the
  `key` of each of its links**. The linked paths are the projection's own: a `chain` given whose links differ
  from them by number or by `path` throws `bad-chain`, and one that is malformed (`LC2`) does too.
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK8`): of a `chain` given, the `by` of each of
  its links is the one called, not the projection's. Whether a link has a `by` is the projection's own, as
  its path is: a `chain` given one of whose links has a `by` where the projection's has none, or the
  reverse, throws `bad-chain`.
- **RC3.** It is written as the plain function a developer would write, apart from the engine's operators: the item
  values of the source in order, the head stage by stage, then for a `list` a stable sort by sort key (`OP-L3`),
  for `count` the length, for `group` a fresh grouping with the guard of `OP-G1`, and **for `sum` and each `sum`
  aggregate a fresh exact pass over the contributions, in code of its own**: the value of `OP-S1` (the exact sum,
  rounded once, never `-0`) and the guard of `OP-S2`, written apart from the engine's accumulator (`OP-S3`), so
  that a defect of the one is not a defect of the other. It shares with the engine the copy of the source,
  `sameContent`, the comparison of sort keys, and nothing else. **It is not a classic computed (D3, D4)**: it is a
  check and a rebuild of a projection, never offered to a developer as a way to derive a value.
  Ruled by the session (2026-12-25): `recompute` may use BigInt at runtime; the engine must not (boundary test).
  **With links (J0), written the plain way too.** For each item of the main source, in order: each `key` on
  the item value and the context; its result read as `LK2` reads it (a value that it may not give is a
  `TypeError`, thrown to the caller, `RC4`); **the target looked for in the copy of the linked source, by the
  slot of that id, at each call**; the record of `LK4`; then the head, stage by stage, and the terminal as
  above. To what it shares with the engine are added the copies of the linked sources, and the few lines
  that read a `key`'s result and make a record, which it may share; **not the link index**: a defect of the
  index, an entry that was not moved or not kept, is a difference between `content()` and `recompute`
  (`RC5`).
  **With a `by`, the plain way too** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK8`). Per link that has
  one: `by` is called **once for every record of the linked copy, in its order, at each call of
  `recompute`**, its result read as `LK3` reads it (what it may not give is a `TypeError`, thrown to the
  caller; what it throws is thrown as it comes: `RC4`), and the first record of each text is kept for that
  call alone; then, for each item of the main source, one lookup by the text its `key` gave. A link with no
  `by` is looked for by the slot of the id, as above. It may share with the engine the few lines that read
  what a `by` gave; **it reads nothing of what `LK5` keeps for a `by`**: a text not brought up to date, or a
  first that is no longer the first, is a difference between `content()` and `recompute` (`RC5`).
- **RC4.** A fault is thrown to the caller, as it comes. It may be called on a projection in any state but
  `disposed`, provided its source is present; otherwise it throws `lifecycle`.
  **With links (J0)**: provided every one of its sources is `present`, and every linked one is a list;
  otherwise `lifecycle`. What a `key` throws is thrown as it comes.
- **RC5. Equality with the held projection.** After any flush that left a projection `live`: `projection.content()`
  and `recompute(projection)` have the same keys in the same order, and rows equal by content (`EQ1`); for a scalar,
  the same number. **For a `sum`, of decimals too, it is the same number bit for bit** (`Object.is`; `OP-S1`): the
  check of `RC7` needs no tolerance and no second equality beside `EQ1`.
- **RC6. What it does not check.** It reads the same copy as the projection, so it cannot see a copy that drifted
  from the document. That is checked apart: in the tests the copy is compared with the document after each batch
  (`sourceWire(path)` against `wireAt` of a document kept by Crafter's reference applier, section 19), and the hand
  oracle of the rig runs on the snapshots of the live items. The reference applier is `applyPatches`, with
  `toUserSnapshot` for the hand oracle (`packages/crafter/test/replay/tools/applier.ts:198`, `:380`): the tests
  reach them through `test/replay-tools.ts`, the one file allowed to (section 19).
- **Withdrawn 2026-12-27 by D17 (« Pas a l'exécution. Les lint suffit pour les reviews des agents. »): `RC7`
  to `RC10` are not built.** No `verify`, no `setCheck`, no probation, no `onDivergence`, and none of their
  options (`check`, `probation`): the inert stubs of section 3 leave with the lot L2c, and nothing compares a
  projection with its recomputation while a system runs. **What stays is `recompute` (`RC1` to `RC6`), as the
  oracle of the engine's own tests**: the differential rigs and every test that ends with `RC5` compare what the
  engine holds with a full recomputation, on our code and never on a developer's. With the check go: the value
  `diverged` of `cause` and the field `check` of the probe's entry (`RC11`: always `null`, kept reserved as
  `stages`), the codes `PROJECTION_DIVERGED` and `PROJECTION_UNSTABLE` (`RP3`), the value `'check'` of `during`
  (`RP2`), `check.test.ts` but for its cases on the probe, mutant 12, and `RC9` and `RC10` in the list of what
  L2b is built for. `RC11` stands for the rest. The four clauses are kept below as they were written, to be read
  against what cites them.
- **RC7. The development check (D9) is `recompute`, a comparison, and the build: nothing more.**
  `verify(projection, chain?)` computes `recompute(projection, chain)` and compares it with `projection.content()`
  as `RC5` says (the same keys in the same order, rows equal by `EQ1`; the same number). Equal: it answers `null`
  and nothing changed. Different: it answers both contents, the one recomputed (`expected`) and the one held
  (`obtained`), from which the report of `RP2` is made, and makes the projection `invalid`, **so the
  next flush builds it (`FB3`) and the sink receives one `assign`**: on the model side that `assign` is reconciled
  by `$id` into the representation (part "Output"), which is the recompute-and-reconcile path of 2.0, and the
  readers wake for what really differed. Called by hand it runs between two flushes (`reentrant` inside one) on a
  `live` projection (`lifecycle` otherwise); a fault of a function is thrown to the caller, as `RC4`. It works the
  same on a client, where there is no container: the comparison is in the core. Its cost is one full recomputation
  per call. Its limit is `RC6`: it finds a function that broke `FN1` (a variable captured, a context not declared,
  an impure function) and a fault of the operators; it does not find a copy that drifted from the document.
- **RC8. The check is a thing of the running system, per projection, switched hot** (Daniel's precision on D9:
  projections are created at runtime, on running servers, as models and objects are).
  `projection.setCheck(rate)`, at any time outside a flush: `0` is off; `n >= 1` means that one in `n` of the
  flushes that changed this projection (delta path, fold, swap) ends, for this projection and after its sink was
  called, with the comparison of `RC7`, made by the engine itself. A difference is reported to
  `options.onDivergence(projection, divergence)` and makes the projection `invalid`; a fault of a function during
  the comparison is an ordinary fault (`AT3`). The count is the projection's own. A new projection takes
  `options.check` (the core's default is `0`; the part "API" sets it: **on by default while code is written, in
  development mode and in tests**, where the rate is 1; the rate of production is chosen by whoever runs the
  system, per projection).
- **RC9. Nothing when it is off.** With the rate at `0` and no probation left, a flush does for the check one test
  of a number per projection it changed: no recomputation, no allocation, no function called. A test pins it by
  counting the runs of the functions.
- **RC10. A new projection is checked before it is trusted: the probation.** Whatever its rate, a projection that
  was just built (its first build, a build after a fault or a load, a swap by `rechain`) is on probation:
  (1) **at the build, the content is computed twice** (the build, then `recompute`) and the two are compared: a
  function that does not give the same answer twice (a clock, a random draw, a counter) is caught at once, before
  any reader was served a patch; (2) **each of the next `options.probation` flushes that change it** (default 3;
  `0` turns the probation off) ends with the comparison of `RC7`: it is there, on the first changes, that the
  incremental path is first set against the recomputation. Then the projection goes to its rate, pure incremental
  when the rate is `0`. A difference during probation is reported as any other, the projection is rebuilt, and its
  probation starts again. **The probation is not a state of `LC1`**: the projection is `live` and serves its sink
  all along; `projection.probation` gives what is left of it. The default of 3 is a guard's default, adjustable,
  to confirm with the cost measured in L2 (`ME5`).
- **RC11. The profiler: a hook, aligned with its design.** The profiler is designed by another arbiter
  (`PROFILER-DESIGN.md`; its section 6 asks six things of this clause, A1 to A6). The engine owes it the same three
  properties as the check: per projection, switched hot, nothing when off. `projection.setProbe(fn | null)`:
  when set, `fn` receives after each flush a `ProbeEntry` for this projection (section 3) and the time the flush
  spent on it, the check left out; the engine reads a clock only for a projection that has a probe, and with a
  probe every path is timed, the rare ones included (a build, a fold, a re-rank, a swap; request A6). The entry
  holds the facts of the report (`path`, `derived`, `patches`, `reranked`) and two that only the engine knows:
  - **`cause`** (request A2): why a build ran; `null` on every path but `build`. `first`: the projection was never
    built. `load`: the copy of its source was replaced while it was `live` (a load by the feeder, or the snapshot
    that heals an internal error or a hole, `IE3`, `SR7`). `reset`: `reset()` (`LC6`). `fault`: a fault (`AT3`), a
    build that faulted included. `diverged`: a difference found by `verify` or by the check (`RC7`, `RC8`, `RC10`).
    `back`: it was `lost`, and its path holds a collection again. It is set where the projection becomes `invalid`
    or `lost`, never on the delta path; when several happened since the projection was last `live`, it is the last;
    a projection that was never built says `first` whatever happened since.
  - **`check`** (request A5): `null` when the check is off for this projection (rate `0`, no probation left: `RC9`,
    nothing is done); else `{ ran, ms, diverged }`: `ran` says whether this flush ended with a comparison for this
    projection (the one in `n` of `RC8`, a flush of the probation, the double computation of a build under
    probation, `RC10`), `ms` its time (`null` when it did not run), `diverged` its result.
  - **`stages`** is reserved for the per-stage detail (request A1: the twin loop of the head, lot L5) and is `null`
    in L2.

  The engine samples nothing for a probe: it calls it at every flush. A profiler that samples takes the rule of the
  check (request A3): one in `n` of the flushes that changed the projection, counted per projection (`RC8`), and
  for its first flushes the count of the probation (`RC10`). The table of the defaults by mode (request A4) is the
  part "API". `check.test.ts` pins the entry.

## 15. Adapters (outside the core)

- **AD1. The container adapter** (`adapters/container.ts`, in L2 because the tests run on real batches).
  `attachContainer(container, options?)` creates an engine with a `resolve` of its own and answers a `ContainerFeed`.
  **It takes any object with the read surface it uses, `ContainerSurface` (section 3): `batchId`, `epoch`,
  `getHydration()`, `untracked()`, and nothing else of a container.** Three objects have it today: a Crafter
  `Container` (`packages/crafter/src/index.ts:46`), a `FreeContainer` (`:249`: the representation's, the feed of a
  client's engine, `AR2`), and the read facade that a Ravioli instance hands out as `instance.container`
  (`ReadContainer`, `packages/ravioli-next/src/read-container.ts:10`), which has no write member. The first revision
  typed the argument `Container<any>`, which refuses the other two. The adapter writes nothing into the container
  and calls no member outside the surface, so a member the facade gains later breaks nothing. `adapter.test.ts`
  checks by types that Crafter's `Container` and `FreeContainer` are assignable to the surface, and runs the
  adapter on an object that holds these four members only, as a facade does; **the check against Ravioli's own type
  is a test of Ravioli's side, with L4**: this package does not depend on Ravioli (`AR6`), and no test of L2 imports
  it.
  `define(collection, chain, sink, context?, name?)` reads `pathOf(collection)` (`API.md`, choice 65) and defines at
  that path, with the `name` it was given (`RP4`), as `Engine.define` does; it throws `bad-source` when `pathOf`
  throws or answers `undefined` (what else is a bad source is `OPEN(Q19)`). It keeps no node: a collection that
  moves to another path leaves the projection `lost`, and the owner defines another at the new place (part "API":
  recognition by the place in the result and by the path).
  **With links (J0): the adapter reads the path of each linked collection, and loads it.** The `chain` given to
  the adapter names the collection of a link as `define` names the main one, by the live collection: a link
  is `{ name, source, key }` (`CollectionLink`, section 3). The adapter defines at the engine a chain with
  the same head and the same terminal, the very objects, and for each link `{ name, path: pathOf(source), key
  }`; `projection.chain` is that chain. A link that carries a `path` and no `source` is taken as it is, so a
  core `Chain` fits the parameter, with or without links. `bad-source` when `pathOf` of a link's `source`
  throws or answers `undefined`, judged after the main collection and before the engine judges anything; a
  `links` that is not an array of objects is left to the engine, which refuses it (`LC2`). The adapter keeps
  the path of every linked source with those it loads (`AD3`). **It judges the kind of no collection**: that
  a linked collection is a list of models of this instance is the owner's to judge before it defines (`VW8`;
  `VIEWS-JOIN.md`, `JN9`), and a map there is the fault of `LK3`.
  **With a `by`** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK8`, `JK12`): a link given to the adapter
  may carry a fourth member, `by` (`CollectionLink`, section 3), and the link the adapter defines at the
  engine carries it as it is, the very function: `{ name, path: pathOf(source), key, by }`. The adapter
  neither calls it nor judges it: a `by` that is neither `undefined` nor a function is the engine's
  `bad-chain` (`LC2`). A link given with no `by` is defined with none.
- **AD2. Feeding, and the position of the feed.** The adapter does not subscribe by itself: its owner calls
  `feed(batch)` for every batch of the container, in order. **The adapter keeps the pair (epoch, number) of the
  last batch it fed** (AM22; `TIME-TRAVEL-VIEWS.md`, TV18; the number alone before): set at the attach from
  `container.epoch` and `container.batchId`, then the epoch and the `id` of each batch it takes, an absent `epoch`
  read as 0. (A batch is dated `(epoch, id)`. Crafter's `container.epoch` starts at 0 or at its hydration's, **and
  a fork moves it**: `container.fork`, by which a `restore`, a `reset` and a `fork()` of a Ravioli instance land
  (`TIME-TRAVEL.md`, TL20; `packages/crafter/src/fork.ts:70`), and a fork batch taken by `applyBatch`
  (`apply.ts:96`). The first writing had "nothing moves it: for one container the pair is the number alone", true
  until lot 2 of the time travel. A free container builds no epoch and has no fork (EP18): there the pair is the
  number alone, still.) **The successor**, the feed standing on (e, n), is one of two:
  1. a batch with no `forkFrom` whose pair is (e, n + 1): fed, as before AM22;
  2. **a batch that carries `forkFrom`, a fork batch, whose `base` is (e, n), whatever its `id` is** (lower,
     equal, or higher by any count): fed by its `patches`, which may be none, on the delta path; the feed then
     stands on the pair of that batch. **A fork batch is judged by its `base` alone, never by its number**; one
     whose `base` cannot be read is no successor. It is the rule of Crafter's `applyBatch` (EP13, EP14).

  **A batch that is not its successor** (a number skipped, a number given twice, a batch of another epoch that
  carries no `forkFrom`, a fork batch on another `base`) **is not applied: the adapter calls the engine's `reset()`
  first and takes the pair of that batch**; every source is then `unloaded` and heals by the snapshot of `AD3`.
  Its `resolve(path)` answers `wireAt(container.getHydration().state, path)` when the container is at the batch
  being fed (the container's pair is that of the batch: `container.batchId === batch.id`, and since AM22 the same
  epoch), and `undefined` otherwise (the source then waits for the snapshot of `AD3`): it is so for every batch of
  a release but the last (HS9 d, `API.md:609-612`).
  **The number moves when the engine took the batch, and a batch that was refused is remembered** (ruling J1).
  **Since AM22 this paragraph is read on pairs**: "the adapter's number" and "the container's number" are the pair
  (epoch, number) of each, and the epoch moves, or stays, with the number; a fork batch that the engine refuses as
  `reentrant` gives both back (`adapters/container.ts:135-144`, `:199-200`).
  - *When it moves.* The adapter's number becomes `batch.id` once `engine.feed(batch)` has returned, or has thrown
    with the copies dropped (a resolver's error, `FD0`: every source is `unloaded`, and the snapshot of `AD3`
    heals them at that number). **A call that the engine refuses as `reentrant` (`FL6`: a `feed`, or the `reset()`
    of a batch that is not the successor, made while a flush runs) changes nothing in the engine and does not
    move the number**; the error goes to the caller of `feed`, as any misuse (`IE4`).
  - *What is remembered.* The adapter then knows what no reading of the container would tell it: one batch of the
    container is not in the copy. It keeps that fact until the first of these:
    1. **that batch is given again**: its number is still the successor (or still not), and it is taken as any
       batch: fed, on the delta path, or reset by the rule above;
    2. **another batch is given**: it is not the successor, and the rule above resets; the adapter then takes
       the greater of that batch's number and the highest number refused (ruling J4; of the batches of the
       container's epoch, and with the epoch of that batch): a refused batch was given,
       so the container standing at it is no batch still to come, and the next flush loads there (`AD3`). When
       two different batches were refused, neither is "that batch" of 1: either one given again is another batch;
    3. **a flush comes first: the adapter starts again from the container as it stands**, before the snapshots of
       `AD3`: the engine's `reset()`, and the container's number is taken. That same flush then loads and builds
       when the container holds no step (`AD3`): one `assign` per projection, the line `build`, no fault. A
       flush that is itself refused as `reentrant` does nothing of this, and the fact is kept.
  - **`reset()` of the adapter is that same act**, called by the owner: the engine's `reset()`, and the adapter
    takes the container's number. After it the copy holds nothing of any batch, so the place where the feed stood
    means nothing; the next flush loads from the container as it stands. It is the owner's remedy for what the
    adapter cannot see, below.
  - **A batch the owner never gave, with none after it, is not seen.** The container then stands ahead of the
    feed with no step held, which is also what a release in progress looks like (`AD3`), and a snapshot taken
    there is what `AD3` forbids. Until the next batch, which is then no successor and resets, the projections
    hold the document as of the last batch fed, and the flush says `idle`. This is the owner's half of the first
    sentence of this clause, every batch and in order; an owner that knows it lost one calls `reset()`.
    **Since AM22 it is said of a batch with no `forkFrom`.** A fork batch that the owner never gave leaves the
    container in another epoch than the feed's, which the adapter does see: the next flush starts again from the
    container (`AD3`, the exit of the wait; `adapter-fork.test.ts`, AF6).
- **AD3. Snapshots: only where the feed stands.** Right before each flush the adapter loads every source that is
  `unloaded`, from `wireAt(container.getHydration().state, path)` (what is neither the wire of a list nor of a map
  is given as `null`: the path holds no collection now, `FD5`), **on one condition: the container stands where
  the feed stands (the container's pair is the adapter's: `container.epoch` and `container.batchId`; AM22, the
  number alone before) and holds no step.** A snapshot taken anywhere else
  holds batches that are still to come: the copy would be ahead of the feed, and the next batches would be internal
  errors that heal by a rebuild. So:
  - **while a step is held, no snapshot.** `getHydration()` then throws `STEP_HELD` (HS6, `API.md:567-569`;
    `packages/crafter/src/index.ts:142`): the adapter reads that error as "wait", and lets any other error through.
    The number of the container is already one ahead (HS5; `packages/crafter/src/hold.ts:107-108`), and the batch
    is withheld. A free container never holds a step and never throws it (RC29, `API.md:2901-2902`);
  - **in the middle of a release, no snapshot.** The waiting batches are given one after the other while the
    container already stands past the last (`hold.ts:367`; HS9 d): its number is above the adapter's until the last
    one is fed;
  - a source that waits stays `unloaded`: its projections report `wait`, its path is in `stale` (`FL3`), and the
    sources that are loaded go on with the batches fed;
  - **the wait has an exit.** A container whose number is *below* the adapter's (the adapter was attached while a
    step was held, and the step was then undone: the undo gives the number back, `hold.ts:323`, and no listener
    ever receives its batch, `hold.ts:193-197`) makes the adapter call the engine's `reset()` and take the
    container's number; the same flush then loads and builds. A number above the adapter's ends with the batches
    still to come, or with the reset of a batch that is not the successor (`AD2`), or, when the adapter knows that
    a batch was refused, with the flush itself (`AD2`, ruling J1). **Since AM22 the exit is also that of a
    container in another epoch than the feed's** (`TIME-TRAVEL-VIEWS.md`, TV18): like a number given back, it is
    one whose batch will never come, so the adapter calls the engine's `reset()` and takes the container's pair,
    and the same flush loads and builds (`adapters/container.ts:150`; `adapter-fork.test.ts`, AF6). "Below" and
    "above" are said of two numbers of one epoch;
  - **a listener that subscribes while a step is held** (ruling J2): whether the release gives it the batch of
    that step is Crafter's, and the adapter is right both ways. Attached during the hold, it stands at the
    container's number, which is that step's. If the batch comes (it was queued: another listener was there when
    the step was taken; HS7, `packages/crafter/src/hold.ts:147-150`, `:367-368`, `:436-444`), it bears the
    adapter's own number, is no successor, and resets sources that held nothing yet. If it does not come (no
    listener was there, so no batch was built), nothing is fed. Either way the first flush after the release
    finds the container where the feed stands, loads and builds, once.

  So a new path, an internal error and a hole are healed inside the first flush that finds the container where the
  feed stands, and `reset()` (the engine's, called by the owner or by the adapter itself, `AD2`) is followed by a
  reload by path: a collection that sits at the same path afterwards is the same source, whatever nodes hold it.
  **A `restore` of a Ravioli instance asks no `reset()`**: its batch is a successor (`FD6`; since AM22 a fork
  batch, taken by its `base`: `AD2`). **Cost:
  `getHydration()` builds the wire of the whole document** for one collection; a read of the wire of one node is a
  third small public addition to ask of Crafter (`OPEN(N5)`), needed before the measure of L3, not before the tests
  of L2. (Read in `API.md` and in `hold.ts`, not run: `adapter.test.ts` pins the five cases, section 19.)
  **With links (J0): "every source that is `unloaded`" holds the linked sources.** They are loaded with the
  main ones, on the same condition, from the one hydration of that flush; a linked path that holds neither a
  list nor a map is loaded `null`, and the projections that link to it are `lost` (`FL3`). A projection whose
  linked source waits reports `wait`, with the path of that source in `stale`, though its main source is
  loaded. A linked source that no projection read before costs one copy more (`VIEWS-JOIN.md`, `JN11`).
- **AD4. Nothing is tracked.** The adapter's `flush()` runs inside `container.untracked`. The core reads no node, so
  it subscribes to nothing by itself; this covers a developer function that reads a node it captured.
- **AD5. The other feeders.** A network receiver (client side) is `HY2` and `FD0` and nothing else: in L2 the tests
  play it by hand on a bare core, with no container (`copy.test.ts`, `source.test.ts`), and on the batches of a
  real free container (`copy-free.test.ts`); its public form is the part "API". The feed by touched nodes (L1, out
  of this round), if that lot is ever built, is an adapter that makes batches of this format from the touched
  nodes, **read through the public `container.stepChanges()` of lot R7 and not through a core hook**
  (`onCommitTouched`, which the first revision named, is not asked of Crafter). It is conditional on the merge of
  R7, and `stepChanges()` is not offered on a free container, so it would serve the model side only. How it writes
  a touched item (it has no patch to copy, and must make `add`, `remove` and `move` with `after` and the limbo) is
  the contract of L1.

## 16. E1 to E8: where each stands in this contract

| | choice of the plan | clauses | status |
|---|---|---|---|
| E1 | ~~live items, no copy of the source~~ **a copy of the source kept from patches**; old rows are the engine's output | `AR1` to `AR5`, `SR1` to `SR9`, `FN1` to `FN4`, `IN4`, `OP-H5` | **revised by D2**; step 0 is dropped (`ME5`) |
| E2 | one key, carried by the engine | `KY1` to `KY3` | settled |
| E3 | one equality, at the cut, on every path | `EQ1` to `EQ3`, `LC5` | settled; the core holds its own copy of the rule |
| E4 | the transformation function runs at every step; the projection and its functions are kept | `LC2`, `LC4`, `LC5`, `LC8`, `RC2`, section 21 | engine side settled; **the plan's choice itself is in question** (`N6`): D6 and D7 both want a projection that outlives a run |
| E5 | feeding only records; one computation when the step is over | `FD1`, `FL1`, `FL5`, `FL6` | revised: feeding applies to the copy and records; it still computes nothing |
| E6 | atomicity by invalidation | `AT1` to `AT6`, `OUT1` | settled; the nested transaction is L3 |
| E7 | the fallbacks; no threshold | `FB1` to `FB4` | settled |
| E8 | scope | section 0, `OUT5` | settled, with one cut of this contract (`OUT3`, 7); the cut on Map sources is lifted (`SR8`); **amended by D16 for the join**: one main source and the sources its links name (`LK1` to `LK6`, lot J0) |

## 17. The nine corrections of the review, each closed by a clause

| # | defect of the prototype | clause | pinned by |
|---|---|---|---|
| 1 | fallback threshold at 5 % of N, no cost model | `FB4`, `OUT3`, 7, `ME4` | `fallbacks.test.ts`, `corrections.test.ts` 1 |
| 2 | in fallback the key is recomputed on the output row | `KY1` | `corrections.test.ts` 2: a `shape` that keeps no field of the item, a fold then a delta flush |
| 3 | the fallback compares with the last operator's `same` | `EQ1`, `EQ2`, `FB1` | `corrections.test.ts` 3: `shape` then `keep`, a fold with no real change: no delta, no sink call |
| 4 | a small sorted view fully re-sorted at each batch; `reorder` when the order is the same; `add` without `after` | `OP-L5`, `OUT3` (3 to 7), `DL2` | `corrections.test.ts` 4: a projection of 3 rows with a reader per element |
| 5 | bench: the two sides do not measure the same work | `ME1` | the review of the bench |
| 6 | bench: passes bounded by a number of steps | `ME2` | the review of the bench |
| 7 | no atomicity | `AT1` to `AT5` | `atomicity.test.ts`, `corrections.test.ts` 7 |
| 8 | an unknown key gives `old: undefined` and a phantom row | `IE1`, `IE3`, `DL2` | `internal-errors.test.ts`, `corrections.test.ts` 8 |
| 9 | a second load pushes every row again; a load clears another source's context flag; a node added after the first load is not loaded | `LC3`, `LC5`, `LC2` with `FL3` | `lifecycle.test.ts`, `corrections.test.ts` 9a, 9b, 9c |

Also closed here: minor 10 (`LC5`: the context is copied and frozen); 11 (`OP-G3`: the guard in `group`); 13
(`KY1`); 14 (`OP-L2`: a key, not a comparator); 16 and 17 (`EQ1`, `OP-H5`: no `same`, an equal row emits nothing);
Opus 1 (the copy stays, and is owned: `SR2`); Opus 2 (`SR4`: a deep copy that is frozen and shared by parts, never
a shallow one that is rewritten); Opus 3 (`IE1`: the copy is the judge, patches in order); Opus 4 (`OP-H4`: the
sort key is computed in the head, so a context change folds it); Opus 5 (the cases of section 19).

## 18. Measures: what the bench of L2 owes (corrections 5 and 6)

The protocol is section 3 of the plan (one machine; ten alternated passes; baselines rerun in the session), with
the cases, the thresholds and the rule on a failed gate of `PROJECTIONS-NEXT-STEP.md`, section 2.7. **The "disjoint
ranges" of that rule are those of the two configurations compared** (ruling B1): a gate fails when the ratio of the
medians is above its threshold and the lowest pass of T is above the highest pass of P; above the threshold with
ranges that overlap, the two are rerun at twenty passes and the arbiter rules. It is the rule of the lot judge
(`IVM-2.0-PLAN.md`, section 3), and not "the whole range of T above the threshold". This contract
adds what the corrections ask of the bench itself:

- **ME0. The machine (D11).** **The machine of this milestone is a PC under a reservation** (PC1 or PC2), alone for
  a measure, fed from a git bundle of the branch; a series is never split between two machines; the suites, which
  are not timed, may share a PC. The Mac is the last resort and runs one test file at a time. (The first revision
  said "the Mac, alone, under a lock", when the PCs served the alpha: superseded by Daniel's order of 2026-12-24.)
  No figure taken before is compared with a figure of this engine: the baselines are rerun in the same session, on
  the same machine and the same build of Crafter, and every criterion is a ratio inside one session. The results
  file names the machine, the Node version, the commit of the branch and the commit of the bench's review.
- **ME1. Like for like.** The incremental side and the recompute side of a comparison run the same writes on the
  same model, both pay the comparison and the same readers, and both are measured in alternation in one process
  series. The cost of the feed (the copy kept right) is measured apart (the writes alone, with a subscriber, are
  the floor). **What the bench owes, said before it is written** (delta of 2026-12-25, points 8 and 16):
  1. **The baselines are the prototype's, rerun.** Its engine files are committed unchanged with the bench
     (`flow.js`, `operators.js`, `view.js`, `source.js`, `zset.js`, and `ivm.js`, which the driver requires); only
     its driver `fw-bench.js` is ported, from `container.step` to `container.transaction`: the API of the morning
     of 2026-12-20 is gone (the driver calls `c.step`, `ivm-framework/fw-bench.js:171-284`; a `Container` of `dev`
     has `transaction` and `hold` and no `step`, `packages/crafter/src/index.ts:46-95`). The port is reviewed for
     like for like before a figure is used, and it is proven before a figure of the engine exists: the `verify`
     set of the prototype's runner (a fixed number of steps on every path, `ivm-framework/run-fw.js:36`,
     `:82-83`) gives one checksum of the view for all the paths.
     **What the port may change in the driver, and nothing else** (ruling B3): `step` to `transaction`; the two
     sides the split needs (PS, and the source alone); the length of a pass, which `ME2` rules (the driver's cap of
     5 000 steps per pass is defect 6 itself and goes); a checksum of the rows it keeps, for `verify` (6); the load
     of Crafter before the first heap reading and the size of its table of ids (`ME3`). None of these changes what
     a step does.
  2. **The check and the probation are off on every timed side**: the engine runs with `check: 0` and
     `probation: 0`. The prototype has neither, and `RC10` would add to the engine one recomputation at the build
     and three after it. The cost of the check is measured where it is the subject (rate 1; the first three
     changing flushes of a new projection).
  3. **The sink of the engine's side counts its patches and wakes the same reader stand-ins as the prototype's view
     does, and applies nothing.** The prototype's view keeps its content inside itself, as a projection keeps its
     own (`content()`): neither side pays a second copy.
  4. **Each total is reported with its split.** The two feeds are not alike: the prototype's is six lines of its
     driver written for one flat model (`fw-bench.js:186-197`, a field written into a shallow clone,
     `source.js:20-26`); the engine pays the routing of `FD3`, a branch made anew and a freeze per patch. That is
     the price of D2 and the gate sees it, but a failure must be readable. So two more sides run the cheapest chain
     on each engine: **TS**, the engine with one `count` projection and no stage; **PS**, the prototype with its
     `Count` operator and no other. With T and P the totals and W the floor (the writes alone, one subscriber),
     every gated case reports: T, P, W; the copy, TS − W and PS − W; the operators, T − TS and P − PS; and the
     ratio (T − W) / (P − W) beside the gate's T / P.
     **TS and PS read no context** (ruling B2): TS is defined without a context and `setContext` is never called on
     it, in any case, the moving player included. PS's `Count` reads no parameter, so its flow never folds
     (`flow.js:114`); a TS that was given the player would fold its 50 000 elements at every step (`LC5`, `FB1`).
     The fold would then be counted in the copy (TS − W) and taken out of the operators (T − TS), and the rule on a
     failed gate would read the wrong way round.
  5. **The feed alone is the copy under the cheapest chain, on both sides** (TS against PS): a feed that is never
     flushed is a steady state on neither side (the engine's dirty set fills, the prototype's staging is never
     cleared). It is point (1) of `ME5`.
  6. **What `verify` covers** (ruling B4). Every side that a case times, on the work that case asks: the list in
     its three orders, the moving player, the terminals (`count`, `sum`, `group`), the arrivals and leavers, the
     items with a nested list. Between the sides of one variant it compares: (a) the view, or the value; (b)
     **every row the side keeps of the source**, not only the rows of the view (which are 2 % of them); (c) the
     order of the source between the sides that keep it, and the order of a `list` without a sort key; (d) the
     readers woken per step, T against P and TS against PS (the patches are counted and not compared: `OUT2` is
     not the prototype's format). The reference is plain objects, fully recomputed. **A side's checksum is read
     from what that side holds** (the engine's copy through `sourceWire`), never from the model beside it. A `sum`
     on decimal contributions is compared with the plain total within 10^-9, relative: its exactness is the tests'
     (`OP-S3`). A series whose `verify` fails stops before its first figure.
- **ME2. Passes bounded by time.** A pass lasts one measured second at least, whatever k. A figure whose range
  passes ±15 % of its median is not cited. **No cap in steps** (ruling B3): the number of steps of a pass is sized
  after a warm-up that is bounded by time too (600 ms at least; its last probe, run on warm code, gives the time of
  a step), with a margin of 1.25; only the tables of a pass stay bounded (2 × 10^6 moves). **A figure one of whose
  passes lasted under a second is not cited either**: the aggregate marks it as it marks a range, and every figure
  derived from it.
- **ME3. Memory** is read on the heap after a collection, the tables of the bench excluded. Every module (Crafter,
  the engine, the prototype) is loaded before the first reading, on every side. The prototype's table from Crafter
  ids to its own keys is no table of the bench: the prototype cannot be fed by patches without it, the engine holds
  the same thing inside its copy, and the figures of 2026-12-20 held it; it counts in the prototype's figure, and
  its size is reported beside (ruling B5).
- **ME4. No constant without a measure.** A threshold, a floor or a share enters the code only with a cost
  comparison at three points at least, in the bench results committed with it.
- **ME5. Step 0 is dropped; what is measured instead.** The rule of step 0 chose between E1 and a copy of the
  source. D2 leaves the copy alone, so the rule decides nothing and the half-day goes. In its place the measure of
  L2 reports, at N = 50 000 and with the prototype's figures rerun beside (they were taken with a copy of the
  source, so they are the right reference): (1) the feed alone per step at k = 1, 100 and 5 000 (patch applied,
  branch made anew, frozen), **measured as the copy under the cheapest chain on both sides** (TS against PS, `ME1`,
  5); (2) the memory of the copy, for items of leaves only and for items that hold a nested
  list (the prototype's shallow copy was 4.6 MB at 50 000, by Opus's correction); (3) one load of 50 000 (the
  freeze); (4) a step with arrivals and leavers in the middle of the source followed by comparisons of source order
  (`SR6`); (5) one fold of 50 000 over the copy. None is a gate of its own; the exit criteria of L2 in the plan
  stand, and the arbiter decides on the freeze, the order structure and the item value from these figures. **The
  copy is measured first and alone**, on the code of L2a, before an operator is built on it: (1) against the
  prototype's source alone and against the floor, (2), (3), and the arrivals and leavers of (4). That measure
  flatters the engine, which records nothing yet: a pass there is not a pass of the gate, a failure is a sure sign.
  **That measure ran on 2026-12-25 and its stop rule fired** (ruling M1): the copy pays about 1.7 µs per model
  patch above the writes alone, the prototype's source 0.85, at k = 100 as at k = 5 000. It is run again, whole, on
  the commit of lot L2a2 (section 19), and the same rule is read on that run.
  **It was, and measure 1 is closed** (ruling M3; `PROJ-M1-ARBITRATION.md`, section 8). On `943b866` the excess is
  0.088 ms at k = 100 for 0.051 allowed: inside the band of 0.30 × P that ruling M1 set, so the code of L2b1
  started and the excess is carried to measure 2. A third run, on `de5b4c0`, shows 0.125 ms and decides nothing:
  the side `copy` never flushes, so on a code that records dirty slots its dirty set comes to hold the whole
  source (1.6 MB more of retained heap on every case, the same 0.18 µs more per model patch at every k), which is
  the regime that ruling B6, below, already sets aside. Measure 1 is not run again on a later commit.
  Also reported with the engine: a `sum` on decimal contributions beside a `count` at the same k, the cost of the
  exact total (`OP-S3`); a `sum` above 1.25 times the `count` is a finding.
  **Which side carries each point** (ruling B6). The sides `copy` (a bare core, never flushed) and `source` (the
  prototype's source, its deltas dropped) are those of the first measure only: once the engine flushes, a copy that
  is never flushed is no steady state (`ME1`, 5), and (2) and (4) are read as (1) is, under the cheapest chain (TS,
  PS, W). (3) is the time of `load` on the side `copy`, and the time of the first flush on TS. (4) runs T with a
  `list` in source order, no sort key: with one, no comparison of source order is ever asked; the prototype's
  source keeps no order, so (4) has no P beside T, and PS beside TS. For items with a nested list the prototype
  has no reference (its rows are flat): the figure is the engine's above the writes alone, without the item values
  (TS) and with them (T).

## 19. Tests the test author writes (`packages/projections/test/`)

Every test names the clause it pins, in the title of its `it`: the reviewer lists the titles that hold none, and
the list is empty. No test stops the suite from compiling.

**The stub is inert, and a test is red on its own assertion** (delta of 2026-12-25, point 15 a). Until a lot lands,
every function of section 3 that the lot owes exists, **changes nothing, throws nothing, and answers an empty value
of its type**: `undefined` where its type allows it, else `null`, `0`, `false`, `''`, an empty array, a content
with no entry, a report with nothing in it; `define` answers a projection that stays `unbuilt` with no member;
`flush` calls no sink. So a test fails on the assertion it makes, or on the read of an answer that the stub left
empty, never on "not implemented": a stub that throws makes every test red for one reason and shows nothing. **Each
test commit is run on the code of its parent, one file at a time** (the stub for the tests of L2a and of L2b1; the
engine of the sub-lot before for those of L2b2, L2b3 and L2b4, ruling H below; the engine of L2b, on which
`rechain`, `verify`, `setCheck` and `setProbe` are still inert, for those of L2c), and the
count of red and green per file is in the commit message. **Every test that is green there is listed in its
author's report, with the assertion of it that a wrong engine would break**; the reviewer rules on each: kept, or
strengthened in a test commit. (The first revision said "red on an assertion, the module read as a namespace", and
the stub of the first tests threw: 450 tests were red on "not implemented".)

**Three lots, each with whole test files** (the split of `src/core/` is the coder's, apart from the three files this
contract names: `core/index.ts`, `core/same.ts`, `adapters/container.ts`):

| lot | what it owes | test files, green when it lands |
|---|---|---|
| the skeleton | the package, the inert stub of section 3, the boundary (`AR1`, `AR5`, `AR6`) | `boundary.test.ts` |
| **L2a**, the copy | the equality (`EQ1`); a source named by its path, its copy kept from patches, the snapshot, the frozen shared parts, the order, the hole, a Map source, `wireAt` (`SR1` to `SR4`, `SR6` to `SR9`); `define` as far as it registers a source and answers an `unbuilt` projection (`LC2`); `load`, `feed`, `reset`, `sourceState`, `sourceWire`; the route and the tables of the feed as far as they change the copy (`FD0`, `FD2`, `FD3`, `FD5`); the internal errors as far as they leave a source `unloaded` (`IE1`, `IE2`, the first half of `IE3`). The flush stays the stub's | `same`, `copy`, `copy-edges`, `copy-differential`, `copy-free`; and `exact-sum`, which tests the oracle and is green from its own commit |
| **L2a2**, the cost of the feed (ruling M1; before the code of L2b1) | no behaviour: the same copy for fewer objects and calls per patch, in `core/feed.ts`, `core/wire.ts`, `core/source.ts` and `core/index.ts` only. The route of a source kept and not built per patch; the slot and the member read from the path without an array of segments, which is made only for a path deeper than `P/<slot>/<member>`; the slot looked up once; no function made per patch; the limbo and the set of final items made at first use. If the profile of ruling M1 asks it: one new item wire per item and per batch (the permission of `SR4`); **it does not** (ruling M2), so the lot is this first part alone, `943b866`. Then measure 1 is run again, whole. Later, part B was built (`df5bae9`), measured as a cost on (5 000, 100) and reverted; the permission of `SR4` stays, unused; its tests are `copy-batch-writes*.test.ts`, `copy-batch-nested-feed.test.ts` and `wire-refused-add.test.ts` | the five files of L2a, none edited. With the permission of `SR4`, three cases are added to `copy.test.ts` in a test commit before the code; they are green before and after, and each pins what the permission must not break: two patches of one batch under one item (the wire of before unchanged and frozen, the wire after another object, deep-frozen, sharing the untouched parts); an item given by an `add` and patched in the same batch (the `value` given is not written), and an item patched, moved through the limbo and patched again; a resolver that reads `sourceWire` between two patches of the batch under one item (what it read is frozen and does not change) |
| **L2b**, the operators, in four sub-lots (below) | the item value and its identity (`FN1` to `FN4`, `SR5`), the key, the equality at the cut (`EQ2`, `EQ3`); the dirty set (`FD1`, `FD4`); the head and the cut; the terminals; the output (`OUT1` to `OUT5`); the flush (`FL1` to `FL6`, without the `swap` row), `flush(date)` (`DS3`); the fallbacks; lifecycle, hydration, atomicity; the faults of the internal errors (`IE3`, `IE4`); the recomputation (`RC1` to `RC6`); the container adapter (`AD1` to `AD4`); the names in the facts (`RP4`) | `delta-invariants`, `head`, `list-order`, `aggregates`, `group`, `corrections`, `recompute`, `feed`, `flush`, `fallbacks`, `atomicity`, `lifecycle`, `map-source`, `differential`, `differential-replica`, `internal-errors`, `source`, `adapter`, `closure`, `free-feed` |
| **L2c**, the swap and the check (**the check is withdrawn by D17, 2026-12-27: L2c is the swap, the probe and the two stages; the note at `RC7`**) | `rechain` (section 21, the `swap` row of `FL3`); `verify`, `setCheck`, the probation, `setProbe` (`RC7` to `RC11`); the two stages by hand (`DS8`) | `rechain`, `check`, `two-stages`, and the `rechain` draw of the differential rig |

L2c adds to L2b and rewrites none of it; so the code of L2b is built for six clauses of L2c, and its review answers
them one by one: `RM3`, `RM5`, `RM6`, `RM7`, `RC9`, `RC10`.

**L2b is built in four sub-lots** (ruling H, 2026-12-25; section 20, choice 47). Each goes the way of a lot: its
tests, red, in a commit of their own, run on the code of the sub-lot before; its code, by a coder who edits no test;
the blocking review of the uncommitted diff (`dev-reviewer`, on Opus, ending with `escalate`); the commit. The
order is the order of what each needs of the one before. **A sub-lot turns whole test files green and turns none
red.** What a sub-lot leaves inert is not done yet: nothing throws for it, and no test of that sub-lot reads it;
`rechain`, `verify`, `setCheck` and `setProbe` stay inert through the four (L2c), **but for the refusal of `FL6`,
which is the flush's and is owed by L2b3 for `rechain` and `verify` as for the seven others** (ruling X1: inside a
flush or a feed they throw `reentrant`; outside they stay inert). Each test author
ends his report with his questions on the contract, ruled before the code of that sub-lot. The sizes are a
judgement, in lines of `src`: the code of L2a came out at about 750 lines beside the surface of section 3, for 400
to 600 foreseen, and the same ratio is applied to the 1 100 to 1 400 foreseen for L2b.

| sub-lot | what it owes | test files, green when it lands | what it may leave inert | size |
|---|---|---|---|---|
| **L2b1**, one `list` projection, built and kept by deltas | the item value and its identity (`FN1` to `FN4`, `SR5`); the dirty set of a list source (`FD1`, `FD4`); the key (`KY1`, `KY3`); the head and the cut (`OP-H1` to `OP-H7`, `EQ2`, `EQ3`); the delta and its invariants (`DL1` to `DL3`, `IN1` to `IN4`), with `trace` at the cut; `list` at the build and on the delta path (`OP-L1` to `OP-L5`; `OP-L6` for the build); what a list hands out (`OUT1` to `OUT3`, `OUT5` and `stateOf` for a list; `content`, `held`); the flush as far as the build, the delta path and the idle row, with their report (`FL1`, those rows of `FL3`, `FL4`, `FL5`; `FB3`, `FB4`); `define` whole (`LC2`: `bad-chain` for every terminal, the context given, copied and frozen; `LC3`, `LC4`); a fault of a function, of a guard or of the sink, in a build or on the delta path, and the build that follows it (`AT1` to `AT3`, `AT5`; the kinds `threw`, `bad-row`, `bad-sort-key`, `sink`); a late hydration on a bare core (`HY2`, `HY3`: a load, then batches); `recompute` for a `list` (`RC1` to `RC5`); the adapter on its plain course (`AD1`: `define` by `pathOf`, `bad-source`; `AD2`: the successor fed, `resolve` at the batch being fed; `AD3`: the snapshot before a flush when the container stands where the feed stands and holds no step; `AD4`) | `delta-invariants`, `head`, `list-order`, `source` | `setContext` (the context of `define` stays); a `count`, `sum` or `group` projection (it stays `unbuilt`); a Map source on the delta path; the re-rank (a source that was reordered takes the row `delta` and its flag is emptied, `FL4`; the order of a `list` is not made again); what a `load` and `reset()` do to a `live` projection; `lost`, `wait`, `stale`; `dispose`; `reentrant`; the faults of the internal errors; the names; in the adapter, a batch that is not the successor and a held step | 500 to 650; 4 files, about 1 000 lines of tests |
| **L2b2**, the scalars and the groups | `count` (`OP-C1`); `sum` and its exact total (`OP-S1` to `OP-S3`; the kind `not-finite`, on a contribution and on a total); `group` (`OP-G1` to `OP-G6`, `KY2`; the kind `bad-group-key` and the one-kind rule; `trace` at `group`); the functions of the three terminals run in the head (`OP-H4`); the number handed out (`OUT4`; `replace` at `''`; the `State` and `stateOf` of a number); a Map source on the delta path (`SR8`: the two keys of a dirty slot, `FD4`); `recompute` for the three, the sums by a fresh exact pass in code of its own (`RC3`, `RC5`) | `aggregates`, `group`, `map-source` | what L2b1 leaves, less the three terminals and the Map source | 350 to 450; 3 files, about 750 lines of tests |
| **L2b3**, the context, the fallbacks, and the life of a projection | the context and its flag (`LC5`); the fold (`FB1`); the re-rank, and the order made again with what it emits (`FB2`, `OP-L6`, `OUT3`, 5); the flush whole but for the `swap` row (`FL2`, `FL3`, `FL6`: `wait`, `lost`, `stale`, `reentrant`; `FL7`: what an observer throws), `flush(date)` (`DS3`); the states and their transitions (`LC1`, `LC6` to `LC8`): a `load` and `reset()` on a `live` projection, `lost` and back, `dispose`; hydration where it meets a `live` projection (`HY1`, `HY4`); atomicity on every path, in a fold and a re-rank too, the other projections untouched (`AT1` to `AT5`); the faults of the internal errors and the misuses (`IE3`, `IE4`); the names (`RP4`) | `fallbacks`, `atomicity`, `recompute`, `flush`, `lifecycle`, `internal-errors`, `corrections` | in the adapter: a batch that is not the successor, a held step, the middle of a release, the exit of the wait | 450 to 600; 7 files, about 1 600 lines of tests |
| **L2b4**, the adapter where the feed stands, and the closing | the position of the feed (`AD2`: the number kept, a batch that is not the successor; `AD3`: no snapshot while a step is held nor in the middle of a release, the exit of the wait); the surface (`AD1`: a `FreeContainer`, an object of four members). Nothing else is new: what the closing files find is mended, each as a test commit then a fix commit | `adapter`, `feed`, `free-feed`, `closure`, `differential`, `differential-replica` | nothing of L2b | 100 to 200, and the fixes; 6 files, about 1 000 lines of tests |

**Why this cut.** L2b1 is the spine every other file stands on: the rig defines through the adapter and compares
with `recompute` (`expectCoherent`), so both are owed, on their plain course, from the first sub-lot. `aggregates`
holds `count` and `sum` in one file and `group` shares the accumulator of `sum`: the three scalars and groups come
together, second. `fallbacks` folds a `count`, a `sum` and a `group`, and `atomicity` poisons a sum on every path:
they come after every terminal. `feed`, the two differentials and `closure` ask everything at once, and
`adapter` asks the states of L2b3 (`lost`, `wait`, a build after a `reset()`): last. **L2b3 is the largest review.**
If its reviewer asks, it is cut at one seam and nowhere else: first the context, the fold, the re-rank and atomicity
(`fallbacks`, `atomicity`, `recompute`), then the states, `load` and `reset()`, `lost`, `dispose`, the reentrancy and
the internal errors (`flush`, `lifecycle`, `internal-errors`, `corrections`); the test author moves the cases that
the seam crosses, by the rule below.

**A case that needs a later sub-lot is written in a file of that sub-lot.** The moves known today, read on the
files of the first contract (`projections-wip/`); a test author who finds another moves it the same way and names it
in his report:

- `head.test.ts`: the fold of the `KY1` case is left to `corrections.test.ts` (2); "a context change folds the
  terminal functions" (`OP-H4`) goes to `fallbacks.test.ts`; the cases on `of` and on `by` (`OP-H4`), and the `sum`
  and `group` halves of the `OP-H7` case, go to `aggregates.test.ts` and `group.test.ts`; a case that used a `count`
  only to count the members reads `held` on a `list` with no `shape`;
- `delta-invariants.test.ts`: the `count` and `sum` cases of `IN4` go to `aggregates.test.ts`;
- `list-order.test.ts`: the three cases of `OP-L6` on a `reverse` of the source go to `fallbacks.test.ts` (`FB2`);
- `source.test.ts`: the identity of an untouched item (`SR5`) is read on a second projection defined later on the
  same source, which is built from the copy (`LC3`); the same at a fold goes to `fallbacks.test.ts`; "the path of
  an unloaded source is in `stale`" goes to `lifecycle.test.ts`;
- `aggregates.test.ts`: the fold half of "a count is the same after a source reverse and after a fold" goes to
  `fallbacks.test.ts`; the reverse half stays, and so does case 3 of "The sum" (a scalar ignores a reorder, with or
  without the re-rank). On the engine of L2b1 a `count` projection stays `unbuilt`, so the `count` cases of this
  file are red there like the others.

**What the rulings on the tests of L2b1 ask of them** (T1 to T5, 2026-12-25; in the test commit of L2b1, before
its code):

- T1, `delta-invariants.test.ts`: the `takeTraces()` that follow a building flush discard nothing and may stay; one
  case asserts it: after a first build, and after the build that follows a fault, no trace was received for that
  projection; and one case of `IN2` reads the `old` of the first delta after a build against the object that the
  `assign` handed for that key. The case "the trace of the cut is called once per projection and flush" asserts
  that its log is empty after the build before it goes on.
- T2, `head.test.ts`: the ten refusals stand. Added, each `bad-chain`: a chain that is `null`; a stage that is
  `null`; a terminal that is `null`; a `sortKey` that is `null`; a `dir` of `0`, `2`, `'1'` and `null` on a `list`
  with a `sortKey`; a `list` with a `dir` and no `sortKey`; a `group` whose `aggs` is absent; an aggregate that is
  `null`. Added, each accepted: `sortKey: undefined` and `dir: undefined` written out; an unknown property on a
  stage and on a terminal; a `group` with an empty `aggs`. And one case on a bare core: after a refused `define`,
  `sourceState` of its path is `undefined` and the flush reports nothing. `dir` on a `group`, with and without
  `sortKey`, is `group.test.ts`'s (L2b2).
- T3, `head.test.ts`: the two cases of a sink that throws assert `stage: null`, `key: null` and `swap: false` on the
  fault, and `path: 'fault'`, `patches: 0` in the report of that projection.
- T4, `source.test.ts`: nothing changes; `$nullable: ['nothing']` beside `nothing: null` is the wire, and the value
  keeps `nothing: null` in its place.
- T5, **what Crafter emits is a premise, and a test says its premises.** `FD6` is informative for the engine; what
  Crafter writes for a change of order is its own rule (`API.md`, choice 52, `:3201-3258`), normative there. A test
  whose expected patches depend on it asserts first, on the batch it fed (`w.batches`), what it leans on. **A
  `reverse` of four elements or more is one `reorder`** (`m = r - 1 >= 3`, `16 * m > r`; `API.md:1083-1084`): the
  case of `FL4` already asserts it, and stands. **One `move(from, to)` that passes two elements or more is one
  round trip through the limbo, of the element moved**: choice 52 gives `m = 1` and the moves form, and allows more
  round trips than `m` in general; with one element moved past two or more, the set of one is the only smallest
  one, and it is what the emitter computes (`packages/crafter/src/emit.ts:399-415`, read, not run). So the cases of
  `list-order.test.ts` that spell the single `move` of the engine (`units.move(3, 0)`, `units.move(0, 3)`) add the
  premise: the batch holds two `move` patches, from `/units/<id>` to the limbo and back. **A move past one element
  is not a premise**: which of the two neighbours goes through the limbo is not said anywhere, and no test names
  the key that moves there.

**What the rulings on the tests of L2b2 ask of them** (U1 to U6, 2026-12-25; in a test commit before the code of
L2b2, the tests being `d1ae537`):

- U1, `group.test.ts`: the two cases of the one-kind rule (`1` and `'1'` at the build; a flush that would leave
  both kinds) assert `stage: 'terminal'` and `key: null` on the fault. The cases of a `by(x)` that is no key keep
  the key of the item.
- U2, `group.test.ts`: the case of a `sortKey` that gives `NaN` asserts `key: null` beside `stage: 'terminal'`;
  one case is added, a `sortKey` of a group that throws: kind `threw`, `stage: 'terminal'`, `key: null`, `error`
  the value thrown. A test raises one terminal fault at a time: which comes first of two is not specified
  (`AT3`).
- U3, `aggregates.test.ts`, `group.test.ts`: the overflow at the build already asserts the stage; the two
  overflows on the delta path (a `sum`, a group) assert `stage: 'terminal'` beside `key: null`.
- U4, `group.test.ts`: `['cut', 'group']` and `['cut', 'group', 'sink']` stand. Added: a flush whose cut has a
  delta and whose groups emit nothing traces `cut` alone; a flush that faults at the terminal (two kinds of keys)
  is not traced, at `cut` nor at `group`. In `delta-invariants.test.ts`, the `takeTraces()` that follows the
  faulting flush of "a build is not traced" may assert that it is empty.
- U5: nothing is added. The overflows tested are overflows of the total itself (`1.7e308` twice in one sum, in
  one group) and stand; no case puts a contribution of the other sign beside them so that only a partial sum
  would leave the range; the random cases and the differential rig keep their contributions small.
- U6, `group.test.ts`: the case "the sortKey of a group receives the group key and the aggregate values" stands
  (three groups at a build, three calls) and asserts that the second argument equals the row handed out. Added,
  with a counted `sortKey`: after the build, a flush that changes the row of one group calls it once, with that
  group; a flush whose deltas leave every row equal (a field that no aggregate reads; a write and its undo)
  calls it not at all; a group that leaves is not given to it, and a group that arrives is, once.

**What the tests of L2b3 owe first** (rulings V2, V3, W1 to W4, 2026-12-25; red on the code of `de5b4c0`). The
first two groups are the two defects that the review of L2b1 found and left to this sub-lot.

- V2, `lifecycle.test.ts`, on a bare core, a `list` projection first, then one case each for a `count` and a
  `group`. For each way a copy is installed under a `live` projection: `load` on a present source; an `add` at
  `P` in a batch, alone and after a `remove` at `P` in the same batch; a `replace` above `P` whose value holds a
  collection at `P`; a node the engine holds that lands above `P` from elsewhere (`FD5`, case 3); a node it does
  not hold that lands there, answered by the resolver (case 4); `reset()` then `load`. The
  case asserts, right after the call and before any flush, `state` `invalid`, `held` 0 and `content()` throwing
  `lifecycle`; then, at the flush, one `assign` with the content of the new copy, the line `build`, no fault and
  nothing to `onFault`; then a batch under the new copy and a flush that takes the delta path and does not throw
  (this last step is what is red today: the flush throws `unknown-key`). Beside them: two installations before
  one flush give one `assign`; an ancestor that leaves and lands where it left in one batch leaves the
  projection `live`, with the same rows, and the flush gives no `assign`.
- V3, `fallbacks.test.ts`, with the cases of `FB2`, no `sortKey`: a `reverse` of the source and an arrival in one
  flush; the same with a leaver; the same with a replacement. Each asserts the premise on the batch (one
  `reorder`, ruling T5), then: the mirror equals `recompute`; exactly one `add`, or one `remove`, or one
  `replace` for the key concerned; no `move`; one `reorder`, the last patch, whose `order` is the keys of the
  content; `reranked` true. One more with a reordered source whose members keep their relative order (a `sort`
  that moves only elements the head rejects) and an arrival: no `reorder`, the `add` alone, its `after` the
  member before it; `reranked` true (ruling W2). And with a `sortKey`: equal sort keys read in the new source
  order after the re-rank.
- W1, `internal-errors.test.ts`: each fault of an internal error asserts `internal: true`, `swap: false`,
  `stage: null`, `key: null` and its kind; its projection's line is `wait` when nothing was loaded since, `build`
  when the source was loaded before the flush; an `unbuilt` projection of the source receives one too; two
  errors on one source before a flush give one fault per projection, the first.
- W2: besides V3, `reranked` is false on a fold of a reordered source, on a build, and for a `count` and a
  `group` on a reordered source (line `delta`).
- W3, `flush.test.ts`: the reentrant cases call from a stage, from a sink, from `trace` and from `onFault`; one
  case calls `flush` and `load` from a resolver during a `feed` and reads the `reentrant` error there; one reads
  `sourceWire` from a resolver and receives the copy.
- W4, `lifecycle.test.ts`: two unloaded sources are in `stale` in the order they were first defined, each once,
  whatever the number of their projections.

**What the rulings on the tests of L2b3 ask of them** (rulings X1 to X6, 2026-12-25; the tests being `d695fd9`).
No test goes and none is changed; the code of L2b3 is written on the seven files as they are. Each line below is an
assertion or a case that the rulings make sure of, added in a test commit before the code or with its review, as
the reviewer rules.

- X1, `flush.test.ts`: the table `misuses` keeps its nine rows, `rechain` and `verify` among them, in the five
  places it is used (a stage, a sink, `trace`, `onFault`, a resolver). The case from a stage already pins the
  order of the judgements: the projection is `unbuilt` there, and `verify` answers `reentrant`, not `lifecycle`.
- X2, `lifecycle.test.ts`, one case: a `define` on `/units`, a `define` on `/units` refused with `bad-chain`, a
  third: its name is `/units#1`.
- X3, `internal-errors.test.ts`: "a lost projection receives one too" reads `state` `invalid` after the `feed`.
  `lifecycle.test.ts`, one case: a `live` projection after `remove` at `P` and before the flush reads `live`,
  `held` 3 and its three rows by `content()`, and `recompute` throws `lifecycle`; the flush gives the line `lost`.
- X4, `atomicity.test.ts`: the two cases of a fault in a re-rank read `reranked: false` on the line `fault`.
- X5, `internal-errors.test.ts`: for the five rows of kind `unknown-key`, `error` is a `ProjectionInternalError`
  of kind `unknown-key`; for the rows of kind `route` the class of `error` is not asserted (`toBeInstanceOf(Error)`
  stands). Where one error gives two faults, both carry the same `error`.
- X6, `internal-errors.test.ts`, one case: two projections of one source, an internal error, the source loaded
  again, the build of the first faulting: `faults` is the internal fault of the first, its `threw`, then the
  internal fault of the second, and `onFault` received the same three in that order. `lifecycle.test.ts`, one
  case: `/a` then `/b` defined, the projection of `/a` disposed, `/a` defined again: `stale` is `['/b', '/a']`.

**What the rulings after the review of the code of L2b3 ask of the tests** (rulings Y1 to Y3, 2026-12-25). Y1 is
behaviour nothing pinned: its cases come first, in a test commit before the fix, in `flush.test.ts`, each titled
`FL7`, and they are red on the code as reviewed, but for the last, which is expected green there and is listed as
such. Each reads the error with the `thrown` of the helpers and asserts that it is the very value the observer
threw.

- *a `trace` that throws on the delta path* (finding H1): a `live` list, one write, `trace` throws once. `flush`
  throws that value; the sink received the one `replace` and holds what `recompute` gives; the projection is
  `live`; the next flush returns, with the line `idle` and no fault.
- *the same in a fold and in a re-rank*: after `setContext`, and after a `reorder` of the source.
- *a `trace` that throws at `cut` on a `group`*: the trace of `group` is still called, and the sink too.
- *the others are not touched*: two projections of one source and one of a second source, each with something
  dirty; `trace` throws for the first. The two others received their patches in that same call; the next flush is
  `idle` for the three.
- *an `onFault` that throws on an internal fault* (finding M1): two projections of one source and a `live` one on
  a second source with a dirty key; an internal error on the first source; `onFault` throws at its first call.
  `flush` throws that value; `onFault` was called twice, once per projection, each with its `Fault`; the
  projection of the second source received its patch. After a `load` the next flush builds the two, and its
  `faults` is empty: no fault is told a second time.
- *an `onFault` that throws on a fault of a function*: the projection is `invalid` as by `AT3`, a projection of
  the source defined after it received its patches, `flush` throws the value; the next flush builds.
- *two throws, the first wins*: `trace` throws `A` for one projection and `onFault` throws `B` for another, later
  in the order of `FL2`: `onFault` was called, and `flush` throws `A`.
- *a `reentrant` that an observer lets out*: `trace` calls `flush` and does not catch; `flush` throws that
  `reentrant` error when it is over, the sink having received its patches.
- *the engine is free afterwards*: right after a flush that threw so, `define`, `load`, `feed` and `flush` are
  not refused.

Y2 asks no test: what leaves is pinned by `fallbacks.test.ts` as it is, and what is allocated is read by the
reviewer (no copy of the content in a fold nor in a re-rank; no collection with an entry per member beside the
order). Y3 may be pinned by one case of `lifecycle.test.ts`, expected green on the code as reviewed and listed as
such: a
`live` projection, a batch that holds an `add` at `P` of another collection then a `remove` at `P`; right after
the `feed`, `state` `invalid` and `held` 0; at the flush the line `lost`, no call of the sink, no fault.

**What ruling Z1 asks of the tests, and where it is mended** (2026-12-25). In L2b4, as the first thing its closing
mends: a test commit, then a fix commit, reviewed with the sub-lot; in any case before L3. The code of L2b3 is
committed as reviewed. The cases, red on that code (it hands a `remove` and an `add` of one path), each on a
`group` with a `count` and a `sum`, the mirror compared with `recompute` at the end and the keys of `content()`
read in their new kind:

- `group.test.ts`, on the delta path, `by` reading a field that one batch rewrites from a number to its text on
  every item (`1` to `'1'`, `2` to `'2'`):
  - *nothing else changes*: the sink is not called; no trace at `group`; the rows that `content()` gives are the
    very objects it gave before (`IN3`);
  - *a row changes too* (a score is written in the same batch): one `replace` for that name and nothing else; one
    delta at `group`, keyed by the text, its `old` the row held before;
  - *the order changes with the kind* (groups `9` and `10`, which read `'10'` then `'9'` as texts): no `remove`
    and no `add`; the mirror reads in the new order;
  - *with a `sortKey`*: it is called once per group in that flush, with the text.
- `fallbacks.test.ts`, in a fold, a `shape` that gives the field as a number or as its text by the context:
  - *nothing else changes*: after `setContext` the flush has the line `fold` and the sink is not called;
  - *the order changes with the kind*: one `reorder` and nothing else, no `remove`, no `add`, no `move`.
- One case is already there and stays: only some of the keys change kind, and the flush faults with
  `bad-group-key` (`OP-G1`).
- For L2c, in `rechain.test.ts`: the same through a swap of the terminal whose `by` gives the text (`RM6`).

**What the rulings on the tests of L2b4 ask of them** (rulings J1 to J3, 2026-12-25; the tests being `d3b8578`).
No test goes. Added in a test commit before the code of L2b4, each red on the adapter of `c3f1d03` unless said:

- J1, `adapter.test.ts`, with the two cases of "a feed refused as reentrant", which stand as they are:
  - *the refused batch and nothing after*: the next flush has the line `build`, one `assign`, no fault, nothing
    in `stale`, and the sink holds what the container holds; the flush after it is `idle`. **This is the case
    that holds the code**: today the copy stays a batch behind and that flush says `idle`;
  - *the refusal is thrown to the caller of `feed`*, and the flush in which it happened ends as it would have
    (its report, its sink calls): already read by the helper `refused()`, kept;
  - *`reset()` of the adapter takes the container's number*: a world fed by hand, one batch of the container not
    given, `reset()`, then a flush: the line `build` and the content of the container, with no batch given; and
    the next batch of the container is then fed as the successor (the delta path);
  - *a batch never given and none after it is not seen* (expected green on today's code, and listed as such):
    one batch not given, a flush: the line `idle`, the content of before. It pins what `AD2` says the adapter
    does not do, so that nobody takes a snapshot there.
- J2, `adapter.test.ts`, one case (expected green once `AD2` is whole): a container with a listener of its own, a
  step held, the adapter attached and subscribed during the hold, the release: the adapter received the batch,
  and the next flush has the line `build`, one `assign`, the content of the container. The four cases of
  "attached while a step is held", where no listener was there at the hold, stand.
- J3, `group.test.ts`, "the order changes with the kind (9 and 10)": beside what it asserts, every patch handed
  is a `move`, there are one or two, and no path twice. The exact moves are not asserted.
- J4, `adapter.test.ts`, "two refused batches, the first given again", which stands as written (red until the
  adapter takes the highest number refused): no error at that feed, the source `unloaded`, then the flush has the
  line `build`, one `assign`, no fault, the content of the container. "a skip while the container stands further
  on" stands too, with its `wait`: nothing was refused there, and the third batch is still to come.

**The mutants and the measure do not move.** The seven mutants of L2b are run once, after the review of L2b4, on
the table below as it stands (the files a mutant names span the sub-lots); measure 2, the smoke of the engine,
follows L2b4.

**What each sub-lot keeps open for L2c.** The review of a sub-lot answers, one by one, the clauses below that name
it; a "yes, later" is not an answer.

- **`RM3`, two cut points and no more.** L2b1: the head keeps nothing between its stages; the cut holds `x` for
  every member, and beside it what the terminal derived from `x`. L2b2: a `count` holds `x` too (one reference per
  member), a `sum` and a `group` hold `x` and not the contribution alone (`OP-H4`).
- **`RM5`, a terminal built from the held `x` alone.** L2b1: the functions of a terminal are run by a step of their
  own that takes `x`; the head calls it after its last stage, and it can be called without the head. The build is
  written in two steps: the head over the copy fills the cut, then the state of the terminal is made from the
  members of the cut taken in source order. L2b2: the same for the three; an accumulator can be made from the
  members, not only moved by deltas.
- **`RM6`, two states of a terminal compared by key.** L2b1: the state of a terminal reads as a content (the keys
  in order with their rows; a number). L2b3: what a fold and a re-rank emit is **one function from two such states
  to the patches of `OUT3`, 5** (a `remove`, an `add` with `after`, a `replace` where the row differs by `EQ1`, one
  `reorder` at most), which reads nothing of how the second state was obtained: it is the function a swap will
  call. L2b2: the list of the groups goes through it as a list of items does.
- **`RM7`, the state of a projection is one value, built aside and put in place whole.** L2b1: the held rows, the
  order and the accumulators hang from one object that the projection points to. The build is a function of the
  copy, a chain and a context that answers such an object or throws its fault, and touches nothing of the
  projection until the object is put in place. **The chain and the context are arguments all the way down** (the
  head, the guards, the position that a fault names), never read from the projection inside a pass: `RC2` asks the
  same of `recompute`. A fault names a position in the chain that ran; `swap` is `false` in L2b. L2b2: no
  accumulator lives outside that object. L2b3: a fold may write into the state in place (a fault drops it, `AT3`),
  but its pass takes its chain, its context and the state it writes as arguments, so that L2c can run that very
  pass with another chain into a state built aside (`RM4`), while the state in place still serves (`RM9`).
- **`RC9`, one place after the sink call.** L2b1, L2b3: a projection that a flush changed (the delta path, the fold)
  leaves its turn by one place, after its sink was called and came back, where the engine knows that it changed;
  no path returns before it. L2c puts its one test of a number there.
- **`RC10`, one place in the build for a second computation.** L2b1: one build function for every cause, with one
  place between "the state is made" and `sink.assign`. L2b3: a projection becomes `invalid` or `lost` through one
  function, which is where L2c records the cause of the next build (`RC11`).

**The package and its boundary, first, in a commit of its own** (`AR6`): the skeleton of `packages/projections` as
P0 made the one of `packages/ravioli-next`, and `test/boundary.test.ts` with its three rules: (1) **`AR1`: every
import specifier of a file under `src/core/` is a relative path that stays inside `core/`**; (2) any other file of
`src` and of `test` names Crafter by `@warfog/crafter` only; (3) the one exception of the first version:
`test/replay-tools.ts` alone may re-export from `packages/crafter/test/replay/tools`: **the generator and the
runner of the cases (`ops`, `rng`, `exec`, the type of `schema`) and, since the delta of 2026-12-25, the reference
applier, `applyPatches` with `toUserSnapshot` (`applier.ts`)**, which `RC6` needs and the first list did not hold.
The change the first version made to `packages/ravioli-next/test/boundary.test.ts` (uncommitted) is not kept: that
package no longer holds these tests.

**What the tests written on the first contract keep** (they were uncommitted, under
`packages/ravioli-next/test/views/`, and are kept since the pause of 2026-12-20 as a copy beside the plan,
`projections-wip/`, which the port reads; the scratch engine `src/views/index.ts` is not kept: it imports the rig
and Crafter's runtime, and it throws, which the inert stub must not).

Everywhere, by rote: the files move to `packages/projections/test/`; `View` is `Projection`, `ViewInternalError` is
`ProjectionInternalError`, `Fault.view`, `Trace.view` and `FlushReport.views` are `projection` and `projections`;
the stage `project` is `shape`; the rig builds `attachContainer(container, options)` and gives it where it gave the
engine (the same `define`, `feed`, `flush`, `reset`, `recompute`); the mirror of the rig applies the profile of
`OUT2` (`path`, `value`, `from`) and its `assign` reads a `State`; the hand oracle runs on item values (the
snapshots of the live items, with ids), keyed by `idOf`.

| file | stands | what changes |
|---|---|---|
| `rig.ts`, `diff-rig.ts` | yes, and more than by rote | the rote changes; `diff-rig`: "lost while its source is alive" becomes "lost while its path still holds a collection"; the copy compared with the document after each batch (`RC6`). **The mirror and the hand oracle are rewritten** (the profile of `OUT2`; item values instead of live nodes), so the two rigs are the first work of the port and are reviewed against the copies before a test file is built on them. The sums of the hand oracle come from `exact-sum.ts`, and a drawn `sum` takes one of three contributions (below, "The sum") |
| `delta-invariants.test.ts` | yes | rote only |
| `head.test.ts` | yes | `EQ3`: the node in a row becomes a `Date` in a row; `OP-H7`: the two refusals become "a `list` with no `shape` gives the item value as its row" |
| `list-order.test.ts`, `aggregates.test.ts` | yes | patches read in the profile of `OUT2` (the `value` patch is `replace` at `''`); the cut of a `count` or a `sum` now carries a delta for a member whose `x` changed (`OP-H4`), with no patch when the number is the same. **`aggregates.test.ts`: the cases of `OP-S2` are rewritten on the sum of the delta** (the table of refused values, the running total at the safe bound, the exactness on integers, the guard behind a head): below, "The sum" |
| `group.test.ts` | yes | `OP-G1`: "`1` and `'1'` are two groups" becomes the one-kind rule and its fault; the guard of a `sum` aggregate is `not-finite` (`OP-G3`) |
| `flush.test.ts`, `fallbacks.test.ts`, `atomicity.test.ts`, `recompute.test.ts`, `corrections.test.ts` | yes | `FL3`: the dead source becomes an absent path; `load` joins the reentrant calls; correction 8 is fed on a bare core. **`flush.test.ts` gains the case of `DS3`** (the `date` of a flush reaches every sink call, of an `assign` and of a `patch`), moved from `two-stages.test.ts`: `flush(date)` is L2b's. `atomicity.test.ts`: the poison of the sum case is `NaN`, its kind `not-finite`. `recompute.test.ts`: the refusal of a decimal becomes "on decimals `recompute` gives the oracle's number; on a `NaN` it throws" |
| `lifecycle.test.ts` | mostly | `lost` is not final (`LC1`); `setContext` on a `lost` projection is allowed (`LC7`); `reset()` reloads by path, so a state replaced without a batch that keeps the path rebuilds and does not lose (`LC6`, `AD3`); the displaced source: an ancestor that moves inside its list changes nothing (`FD5`). **It gains the names** (`RP4`): `Projection.name` is the name given to `define`; with none it is `<path>#<rank>`, the rank counted from 0 over the `define` calls of that path, a disposed projection included (two projections never share a derived name) |
| `feed.test.ts` | mostly | the rows of `FD3` and `FD6` stand (the functions that call `toArray()` read arrays); the group "the source itself, and its ancestors" is rewritten on `FD5` (moved inside its list: idle; moved to another collection, removed, replaced: `lost`; a value that arrives above the path: loaded); hand-made batches carry real values. **Two cases more** (`FD6`): a root reconciled with an entry in one root transaction, as a `restore` lands (as it landed until AM22; the fork batch by which it lands since is `adapter-fork.test.ts`, AF2), is the next batch of the container and goes the delta path, with no `assign`; a held step feeds nothing, then its batch at the release, and nothing if it is undone |
| `map-source.test.ts` | mostly | the two refusals of a `list` over a Map become its tests (`SR8`) |
| `differential.test.ts`, `differential-replica.test.ts` | yes | rote, through `diff-rig` |
| `entry.test.ts` | **no** | rewritten as `copy.test.ts`, `source.test.ts` and `adapter.test.ts` (below); only "`held` counts members" and "a key written then removed is not an error" move as they are |
| `internal-errors.test.ts` | **no** | rewritten on `IE1` to `IE3`: the copy is the judge, on a bare core; the table "last event against the live item" is gone |

Old clause names: `EN1` is `SR2` and `FN2`; `EN2` is `SR2`; `EN3` is `SR6`; `EN4` is `AD4`; `EN5` is `FN1` and
`AR1`; `EN6` is `SR8`. The others kept their names.

**New files.**

- `copy.test.ts` (L2a) — what the first list gave `source.test.ts` to say of the copy, `SR1` to `SR4`, `SR6` to
  `SR9`, `FD2`, `FD3`, `FD5`, `IE1`, `IE2`, **on a bare core, with no container, read back by `sourceWire` and
  `sourceState` alone** (the flush is still the stub's): a source loaded from a hand-written wire then fed
  hand-written batches; each row of `FD3` and of `FD5`; the given values are frozen, the untouched parts of a
  touched item are the same objects, the wire of before is not rewritten (`SR4`); the order kept from `after` and
  `order` (`SR6`); a hole with a resolver, without one, and under an item (`SR7`); a move between two sources needs
  no resolver; a Map source (`SR8`); `wireAt` (`SR9`); patches at an unloaded source are ignored; each case of
  `IE1` and of `IE2` leaves its source `unloaded` and the others as they were; a late hydration (`HY2`): a copy
  loaded at batch b then fed the batches after b equals a copy fed from the start. **Identity is read on the item
  wires that `sourceWire` hands** (section 3). Added by the rulings of 2026-12-25, in a test commit before the code
  of L2a: `sourceWire` is `null` for an absent source and `undefined` for an unloaded one and for a path nobody
  reads; after a load that throws the source has the state and the copy of before, on a present source and on an
  unloaded one, and a bad wire at a path nobody reads is `lifecycle` (`SR3`); a resolver that answers `null` for
  an item leaves the source `unloaded`, one that answers a leaf at the path of the source makes it `absent`
  (`SR7`); an `add` at the path loads a map as it loads a list (`FD5`).
- `copy-edges.test.ts` (L2a) — the edge cases that the review of the code of L2a found untested (`b73b804`), on the
  ground of `copy.test.ts`. **What the rulings on L2a (2026-12-25) ask of it, in a test commit before the fix of the
  code:**
  - A, pinned as it stands: a resolver that throws, at an item, under an item and at the path of a source: `feed`
    throws that very error, every source is `unloaded`, and a load heals;
  - B, pinned as it stands for `add`, `replace` and `remove` above an unloaded source; added: a `move` that lands
    at its path or above it leaves it `unloaded` and asks no resolver (counted);
  - C: `/groups` is loaded and `/archive/g1/units` is absent; `g1` moves from `/groups/g1` to `/archive/g1` under
    a resolver that throws: the second source is `present`, its item wires are the very objects the first held
    under the `units` of `g1`, and the first holds `g1` no more; a held node that has nothing at the rest of `P`
    makes the source `absent`;
  - D: an item whose wire holds `subs: { $list: [null] }`, then a patch under that `subs`; an `add` whose `value`
    holds itself: `feed` does not throw, that source is `unloaded`, another source keeps its item wires (the same
    objects), and a load heals;
  - E: a `reorder` at the path of a source set aside (its path moved to the limbo, then the `reorder`) leaves it
    `unloaded`, not `absent`; the absent case is pinned as it stands. The kind is read where a `Fault` exists:
    `internal-errors.test.ts` (L2b) asserts `unknown-key` for both;
  - F: two ancestors leave and both land where they left: the resolver is never asked, and with or without one the
    source is `present` with the very item wires of before; the second back and the first elsewhere, in either
    order: `absent`, with or without a resolver, never asked (the two cases that expected `unloaded` change).
- `copy-differential.test.ts` (L2a) — `RC6` on the seeds of the differential rig (57 today), with their options: a
  bare core fed by `subscribe`; after each batch the copy of each source equals `wireAt` of the document kept by
  Crafter's reference applier. **A seed counts only if it compares a collection**: each seed asserts that its
  generated model holds a list of models at the start (the differential tests of L2b define their projections on
  those, and a seed with none checks nothing there either) and that one of its paths at least holds a collection;
  a seed that does not is replaced in the list of the rig, not kept with a path that is always absent. (The first
  tests asserted `views.length > 0` for each seed and never ran. Of the 31 seeds read on the stub for the rulings,
  1 to 12 and 30 to 48, seven hold no collection at all: 9, 11, 12, 35, 37, 39 and 46; the 26 others were not
  read, and how many hold a collection but no list of models was not counted.) **The test is a feeder and behaves
  as one** (`SR7`, `SR3`): its resolver answers from the document as the batch leaves it, and `undefined` for an
  item that the document does not hold; a source left `unloaded` is loaded again from the document when the
  resolver answered `undefined` at or under its path in that batch, and is a failure otherwise. What this file
  cannot show, that a node moved between two sources is carried by the engine and not asked for, is shown by
  `copy.test.ts` (`SR7`: the resolver is counted).
- `copy-free.test.ts` (L2a) — `AR2`, `FN2`, `SR9` **on a real free container**, written by sequences of
  `owner.reconcile(entry)`: a key that appears, disappears, changes kind (`remove` then `add`); the items of a list
  named by `$id`, added, removed, moved; an object under an item that gains and loses keys. A bare core is loaded
  from `wireAt` of the hydration and fed by `subscribe`; after each batch the copy equals `wireAt` of the new
  hydration. It is the feed of a client's engine, and it was never run.
- `source.test.ts` (L2b) — what is left of the first list: `FN1` to `FN4`, `SR5`, on a bare core: the item value of
  each wire form of `FN2` (a model with `$id`, a nested list, a map, a set, a reference, a date, an added key, an
  object of a free container); the value and the context are frozen and a write is a fault `threw`; **identity**
  (`SR5`): an untouched item gives the same value object at a fold, an untouched part of a touched item is the same
  object, a row that kept a part of an old value still reads the old content (`SR4`); the path of an unloaded
  source is in `stale`; a client that joins late (`HY2`, `HY3`) holds the projections of an engine fed from the
  start.
- `free-feed.test.ts` (L2b) — the same free container **through `attachContainer`** (`AD1`: a `FreeContainer` is a
  surface), a projection defined by a live list of it (so `pathOf` answers for a collection of a free container,
  section 20): after each flush each projection equals its recomputation (`RC5`) and the mirror; the key that
  holds the source disappears, or takes a leaf: `lost` (`FD5`); it holds a list again: built, by `assign`.
- `test/exact-sum.ts`, and `exact-sum.test.ts` — **the oracle of the sums**, a third computation that shares
  nothing with the engine nor with `recompute`: each double is written as a whole number of 2^-1074, the whole
  numbers are added as BigInt, and the total is rounded back to the nearest double, ties to even (with `BigInt(...)`
  calls, not literals, if the tests compile below ES2020). Its own test pins it on a table worked by hand: `0.1 +
  0.2` is `0.30000000000000004`; `2^53 + 1 + 1` is `9007199254740994`; `1e16 + 0.01 - 1e16` is `0.01`; no term is
  `0`; `-0` alone is `0`. It tests the oracle, not the engine: it is green from its own commit.
- `same.test.ts` (L2a) — `EQ1`: the core's `sameContent` and Crafter's give the same answer on the table of
  `packages/crafter/test/named/same-content.test.ts` as it stands on `dev` today (copied, since the boundary forbids
  the path) and on random plain values, cycles, accessors and leaves by identity included.
- `closure.test.ts` — `OUT5`: a second engine whose source at `''` is loaded by the `assign` of a first projection
  and fed by its `patch`; after each flush of both, the second projection equals its recomputation on the content
  of the first.
- `adapter.test.ts` (L2b) — `AD1` to `AD4`: `define` by a live collection, with and without a `name`; `bad-source`;
  the snapshot before the flush; a hole resolved from the container (an item moved in from a collection no
  projection reads); a collection moved to another path leaves the projection `lost`; `reset()` called by the
  owner reloads by path; nothing is tracked (an autorun that flushes is not woken by what the flush or a function
  read); the typing check that a Crafter `Batch` is a `FeedBatch`. **The surface** (`AD1`): by types, a Crafter
  `Container` and a `FreeContainer` are assignable to `ContainerSurface`; the adapter runs on an object that holds
  the four members only. **The position of the feed** (`AD2`, `AD3`), five cases: (1) a flush while a step is held:
  a source defined meanwhile waits (`wait`, its path in `stale`), no error, and the loaded ones are served; (2) a
  release of two batches with a flush after the first: no snapshot is taken there, and after the second the
  projection defined meanwhile is built and equals its recomputation; (3) a held step that is undone feeds
  nothing, and the next step is fed as the successor; (4) a batch skipped: `reset()`, then every projection is
  built again by `assign`; (5) attached while a step is held: the step undone and no batch after, the next flush
  builds; the step released, the flush after its batch builds. And one case for `SR4`: a replica that is given the
  very batch objects after the engine froze them applies them.
- `rechain.test.ts` — `RM1` to `RM10` (section 21): a `keep` added at the end, in the middle and at the head of a
  head; a stage removed; a `shape` changed; the same objects given again change nothing; **a terminal changed alone
  runs no function of the head** (a new `sortKey`, another `dir`, `count` to `sum`), counted; a change of family is
  an `assign`; **the output is one `patch` call that holds the difference only**: a row equal by content keeps its
  held object and gets no patch, the economy of `OUT3`, 5 holds, nothing leaves when the content is the same;
  upstream does not move: the copy of the source holds the same objects, no snapshot is asked, another projection
  of the same source is `idle`; a new operator that throws on the first, a middle and the last element, a bad sort
  key, a `sum` on a `NaN` (`not-finite`; a `sum` on a decimal is no fault any more): the chain in place stays,
  `live`, its held rows are the same objects, the sink is not called, one fault with `swap: true`, and the same
  flush still serves the dirty keys with the chain in place;
  a sink that throws on the swap; a swap with a context change, and with dirty keys, in one flush; `rechain` on an
  `unbuilt`, an `invalid` and a `lost` projection; two `rechain` before one flush; a malformed chain; after each
  swap `RC5` with the new chain.
- `check.test.ts` — `RC7` to `RC11`: `verify` on an honest projection answers `null` and changes nothing; a function
  that reads a variable which changed answers both contents, the projection is `invalid`, the next flush assigns
  and equals the recomputation; `setCheck(n)`: one comparison in `n` changing flushes, counted per projection, set
  and unset between two flushes of a running engine, one projection checked and its neighbour not; **off: the
  functions run exactly as many times as without the check** (`RC9`); the probation: a function that answers
  differently twice is caught at the build, the first three changing flushes are compared and the fourth is not,
  a `rechain` and a rebuild start it again, `probation: 0` turns it off; `onDivergence` receives the projection;
  the probe receives its entry and a time, and no clock is read without one; **the entry** (`RC11`): `cause` is
  `first`, `load`, `reset`, `fault`, `diverged` and `back` for a build that follows each, and `null` on the other
  paths; `check` is `null` with the check off, `{ ran: false, ms: null, diverged: false }` on a flush the rate
  skipped, `ran: true` with a time on one it compared, `diverged: true` on a divergence; `stages` is `null`.
- `two-stages.test.ts` — section 22, what L2 owes it: a second engine behind a hand-made connection (the messages
  of `DS4` kept in an array, one dropped, one batch replayed after a gap, a snapshot taken again): the second stage
  equals the first after each recovery. (The case of `DS3` moved to `flush.test.ts`.)

**The sum** (`OP-S1`, `OP-S2`; delta of 2026-12-25, point 13). **Three computations, one number**: the engine's
kept total; `recompute`, a fresh pass in code of its own (`RC3`); `test/exact-sum.ts`, the BigInt oracle. **Every
assertion on a sum compares with `Object.is`.** In `aggregates.test.ts` unless said, each naming `OP-S1` or
`OP-S2`:

1. prices: 1 000 random updates of 10 prices (from 0.01 to 999.99), and of 1 000; after each flush the three
   numbers are one;
2. a write then its undo, in two flushes: the second patch carries the first number again; in one flush: no patch;
3. a `reverse` and a `sort` of the source: no patch for a `sum`, the same number;
4. magnitudes: `1e32`, `1e16` and `0.01`, then the two large ones leave: `0.01` (it cannot pass if a third term is
   dropped);
5. integers past 2^53: no fault, the exact number;
6. the value is never `-0` (the two cases of the first tests stand);
7. each of `NaN`, `Infinity`, `-Infinity`, `undefined`, `'5'`: one fault `not-finite`, `stage: 'terminal'`, with
   the key; the projection is `invalid`, the sink is not called; the item mended, the next flush builds and gives
   the oracle's number: nothing of the bad value is left;
8. an overflow, `1.7e308` twice: a fault `not-finite` with no key;
9. a sum behind a head: `of(x)` on the result of a `shape` (`score / 2` is summed, where the first tests expected
   a fault);
10. `group.test.ts`: cases 1, 7 and 8 per group; after a write and its undo the row of a group is equal by `EQ1`:
    no patch;
11. `recompute.test.ts`: `recompute` on decimals gives the oracle's number; on a `NaN` it throws;
12. `atomicity.test.ts`: the poison of the sum case is `NaN`, its kind `not-finite`;
13. `rechain.test.ts`: the refused chain with a sum sums a `NaN`;
14. `diff-rig.ts`: a drawn `sum`, or `sum` aggregate, takes one of three contributions: the integer the first rig
    drew; that integer divided by 100; or, by the integer modulo 3, the integer times 1e15, divided by 100, or
    times 1e-9, so that one sum holds three scales and its accumulator spills (`OP-S3`).

The differential tests keep their options (leaves and nested nodes under an item, instance assignment of choice 62,
`replaceAt` of choice 64, an array assigned to the collection, `reverse` and `sort` of the source, moves between
collections, nested transactions kept and abandoned, refused steps, chains of two and three steps before one
flush, random chains with every terminal, a context change in one flush in ten, several projections on one source)
and their checks after each flush (`RC5`, the mirror, `IN1` to `IN3`, `DL2`, `OUT3`, `held`), plus `RC6`, and one
more draw: **a `rechain` in one flush in twenty** (a stage added, removed or changed, or another terminal of the
same family), after which the same checks hold. The second oracle (recompute then reconcile into a container) joins
in L3. By lot: at L2a the copy alone is checked after each batch (`copy-differential.test.ts`, on a container with
a schema; `copy-free.test.ts`, on a free one); at L2b the checks above after each flush, the sums of the hand oracle
taken from `exact-sum.ts`; at L2c the same with the `rechain` draw. A failing seed joins the list with its case.

**The twelve mutants** (delta of 2026-12-25, point 15 f). A test that asserts nothing passes on the stub and on a
wrong engine alike; the run on the stub shows the first, the mutants the second. Each mutant is one edit of one
engine file, made after the review of its lot by an agent that wrote neither the tests nor the code; the test file
named is run, alone; the mutant is undone by the reverse edit before the next one. One line each is kept in
`packages/projections/MUTANTS.md`: the file and line edited, the test expected red, the tests that went red. **A
mutant that turns no test red is a finding**: a test commit, then the mutant again.

| # | lot | mutant | clause | expected red in |
|---|---|---|---|---|
| 1 | L2a | an `add` at `P/<slot>` ignores `after` and puts the slot last | `FD3`, `SR6` | `copy.test.ts`, `copy-differential.test.ts` |
| 2 | L2a | a patch under a slot the copy does not hold is ignored instead of leaving the source `unloaded` | `IE1`, `IE3` | `copy.test.ts` |
| 3 | L2a | `sameContent` compares two arrays by length only | `EQ1` | `same.test.ts` |
| 4 | L2b | the equality at the cut is removed: an equal row leaves as a delta | `OP-H5`, `EQ2` | `corrections.test.ts` (3), `delta-invariants.test.ts` |
| 5 | L2b | an `add` leaves without `after` | `OUT3`, 6; `DL2` | `corrections.test.ts` (4), `list-order.test.ts` |
| 6 | L2b | a held row is not replaced after its delta left | `IN2`, `OP-H5` | `delta-invariants.test.ts` |
| 7 | L2b | a `keep` that rejects does not stop the head: the later stages run | `OP-H2`, `FB1` | `head.test.ts` (counted calls) |
| 8 | L2b | a `reorder` is emitted after a re-rank that left the order the same | `OUT3`, 5; `FB2` | `corrections.test.ts` (4), `fallbacks.test.ts` |
| 9 | L2b | the sum is kept as `total - old + cur` on plain numbers | `OP-S1` | `aggregates.test.ts` (the prices against the oracle), `differential.test.ts` |
| 10 | L2b | a projection that faults keeps its state and stays `live` | `AT3` | `atomicity.test.ts` |
| 11 | L2c | a swap keeps the new chain after a fault while it was built | `RM7` | `rechain.test.ts` |
| 12 | L2c | the check runs when the rate is 0 and no probation is left | `RC9` | `check.test.ts` (counted calls) |

## 20. Arbiter's choices, open spots, and what is not verified

**Decided here (internal), with the reason.** Choices 1 to 8 come from the revision on D1 to D5 and D8; 9 to 16
stand from the first version; 17 to 20 come from D6 and D7.

1. *The entry stage keeps a copy of each source, made of the patch values, frozen and shared by parts* (`SR2`,
   `SR4`). D2 leaves nothing else: a leaf patch carries one leaf and a function needs its item. Trade: memory of N
   items per source read (E1 promised none; the prototype's shallow copy was 4.6 MB at 50 000), against no read
   through an accessor at all (27 to 75 ns each, GLaDOS) and a fold over plain objects; the prototype's figures were
   taken with a copy, so they are closer to this design than to E1. Shared parts make the copy safe to hand out,
   which a shallow copy was not (Opus, defect 2).
2. *Step 0 is dropped* (`ME5`): its rule chose between two branches, and D2 removed one.
3. *A function receives the snapshot of its item with its ids, frozen, on both sides* (`FN2`): it is the one form
   both feeders can build, it is a form Crafter already documents, and with the ids a wire of leaves is its own
   value (no second object per item).
4. *The input is Crafter's format as it is, and a source is named by its path* (`AR2`, `SR1`). A path is the only
   name a client has; the container adapter is the only one that turns a node into a path.
5. *A node that enters without content is asked of the feeder, else the source waits for a snapshot* (`SR7`). The
   format moves a node without carrying it; keeping a copy of the whole document to cover that would double the
   model for a case that is rare.
6. *The equality is a copy of Crafter's rule in the core, pinned by a differential test* (`EQ1`). A sub-entry of
   Crafter would mean a change on a file of its hot path (`observe.ts`) and of its packaging, for sixty lines that
   choice 65 froze; a shared third module, a package for one function. The test closes the only risk of a copy.
7. *The output is in the same format, with a whole-row `replace` and a one-patch `move`* (`OUT2`, `OUT5`): one
   applier serves a source, a client's perception and a later chain of projections. A projection on a projection
   stays out of 2.0: the format is free, the scheduling and the fault rule are not. **The whole-row `replace` was
   held as provisional by the delta of 2026-12-25**, since a free container refuses a node wire in a `replace`;
   **ruling G of the same day keeps it, for good** (`OUT2`; choice 46).
8. *Inside the package (D8), the core is a directory behind an import boundary, and the adapters another* (`AR6`):
   one package to publish, and a client that imports the core pulls nothing of Crafter.
9. *The terminal's functions run in the head, and no developer function runs on an old row* (`IN4`, `OP-H4`).
10. *The held row is the only state per key of a projection, for members only, and it always holds `x`* (`SR2`,
    `OP-H4`, `Projection.held`): with `x` a terminal can be changed without the head.
11. *A patch at element level makes its key rank-dirty; a `reorder` re-ranks the projection* (`FD3`, `OP-L4`, `FB2`).
12. *No whole re-sort on the delta path* (`OUT3`, 7): it needs two constants, and none enters without a measure.
13. *`assign` for a build, `patch` otherwise, one call at most* (`OUT1`).
14. *An internal error is judged against the copy and heals by a snapshot* (`IE1`, `IE3`).
15. *The economy of the patches is fixed by what a reader sees, not by an algorithm* (`OUT3`).
16. *One test file may re-export Crafter's replay tools* (section 19).
17. *An operator is its object; a new chain is compared with the one in place position by position* (`RM1`). The
    engine cannot tell a function that changed from one that was only made again; whoever builds the chain can.
18. *Two cut points and no more: the copy of the source and the cut* (`RM3`). A change in the head runs the whole
    head once over the copy; held rows after each stage would spare the stages before the change, for `m` rows per
    stage kept for ever. Not without a measure.
19. *A new chain that faults is refused, and the chain in place goes on* (`RM7`): a developer who edits a running
    system keeps what worked.
20. *Two stages are two engines joined by `OUT5`, and the connection is another package* (`DS2`, `DS7`).
21. *The check is `recompute`, a comparison and the build; its rate and its probation are counted by the engine, per
    projection* (`RC7` to `RC10`). Nothing new is built for it, which is Daniel's condition; the count must be the
    engine's for a rate to mean "one changing flush in n" on a running system.
22. *No "checking" state: the probation is an attribute of a `live` projection* (`RC10`, `LC1`). A state would make
    readers wait for a check, or add a transition to every table, for a guard that changes no output.
23. *The reports are made outside the core, from its facts* (`RP1`): the core spells no public name (`NM2`).

Choices 24 to 29 come from the delta of 2026-12-25.

24. *A sum is the exact sum of its contributions, rounded once; it is kept by a two-term total that spills into
    partials, recomputed by a fresh exact pass, and judged in the tests by a BigInt sum* (`OP-S1` to `OP-S3`,
    `RC3`, section 19; D12). The figures are those of `PROJECTIONS-NEXT-STEP.md`, section 2.8, measured by the
    contradictor and rerun once by the arbiter of its revision 2 (`projections-sum/sum-bench.js`, the Mac, Node
    22.21.1, 10 prices from 0.01 to 999.99, 10^6 updates, checked after each one); they were not rerun for this
    delta. Subtracting the old and adding the new, on decimals: 998 589 states of 10^6 differ from a fresh
    left-to-right sum, by up to 924 units in the last place, and a write then its undo does not give the total
    back in 3.9 % of the trials. The same, made again in full every 1 024 updates: 922 864 still differ, so the
    check would need a tolerance, a second equality beside `EQ1`. Recomputing the touched group left to right:
    equal by construction, but that sum depends on the order (a `reverse` would move it and emit a patch with no
    data changed, against `FB2`), costs with the group, and needs the members of each group in order, which `OP-G2`
    excludes. The exact two-term total: 0 difference from the exact sum in 10^6 checks, 0.017 µs per changed item
    for the accumulator alone. Read to the cent every way gave the right amount: the drift is not a money error;
    what it breaks is the equality with a recomputation (`RC5`, the check of `RC7`), what is printed, and the undo.
    The refusal that stays is what no representation can hold (`OP-S2`).
25. *The container adapter follows the position of the feed and takes a snapshot only there* (`AD2`, `AD3`). A
    snapshot taken while a step is held, or in the middle of a release, holds batches still to come; the copy
    would then be ahead of the feed and heal by internal errors. One number kept by the adapter is enough, since
    Crafter's epoch never moves for a container. **Amended by AM22: no longer enough.** From lot 2 of the time
    travel Crafter's epoch moves at every `restore`, `reset` and `fork()` of an instance, and the fork batch
    bears the number of the step landed on: the adapter keeps the pair, and judges a fork batch by its `base`
    (`AD2`). The reason is in `TIME-TRAVEL-VIEWS.md`, TV18: by the number alone, each of them would be taken for
    a gap and every view built again.
26. *The adapter is typed on a read surface of four members* (`AD1`): it serves the model's container, the read
    facade of a Ravioli instance and a free container with one code, and a member that a facade gains breaks
    nothing. The check against Ravioli's own type is Ravioli's, with L4, so that this package keeps no dependency
    on Ravioli (`AR6`).
27. *A source whose path holds something that is not a list nor a map is `absent`, not an error* (`FD5`, `AD3`,
    `HY2`): in a free container a key may change kind, and the engine cannot tell that from a parent that left.
28. *The stub is inert, the tests are run on it, and those that pass on it are listed and justified; twelve named
    mutants are run per lot* (section 19). A stub that throws makes every test red for one reason, and the one
    cheap sign of a test that asserts nothing is lost.
29. *The cause of a build and the result of a check enter the probe's entry in L2* (`RC11`): both are facts only
    the engine knows, and adding them later would change a shape the tests pin. The per-stage detail waits for L5.

Choices 30 to 33 come from the rulings on the first tests of L2a (2026-12-25, after `718b328`).

30. *`sourceWire` hands the engine's own item wires* (section 3). Section 19 asks that `SR4` be read "by
    `sourceWire` and `sourceState` alone": a function that copied would hide the three things the tests must see
    (the value given is the value held, the untouched parts are shared, the wire of before is not rewritten). Only
    the envelope is free, which is where the O(N) is. Its two empty answers are those of `load` and of `resolve`:
    `null` for absent, `undefined` for "nothing to say".
31. *In `SR3`, "(`bad-source`, `lifecycle`)" read in order, the path judged first, and a refused load changes
    nothing.* `IE4` cites `SR3` under both kinds, and `SR8` already gives `bad-source` to a bad wire; `lifecycle` is
    the kind of a call made at the wrong moment (`LC7`). A map whose third element has no `$id` must not leave two
    slots loaded: `IE4` says a misuse is thrown at once.
32. *What `resolve` may answer is said per path* (`SR7`). An item that arrives by a `move` is a node, so `null`
    there is no wire: read as `undefined`, it leaves the source `unloaded`, which is right when the node came in
    and left again inside one batch (the engine holds no wire of that node, so it could not carry it to the source
    where it lands next), and is what the container adapter's resolver gives (`AD2`). At the path of a source the
    adapter may answer a leaf (a key of a free container that changed kind): read as `null`, as choice 27 reads it
    everywhere else, instead of a `bad-source` thrown from inside `feed`.
33. *A seed that compares no collection is replaced, not padded* (section 19). The guard of the first tests
    (`views.length > 0` for each seed) never ran, and a path that is always absent makes "something was compared"
    true for every seed: seven of the 31 seeds read checked one absent path and nothing of the copy.
    The test of the copy answers its resolver and reloads as a feeder owes, so that it asserts nothing the contract
    leaves to the engine; a reload it cannot justify by an unanswered hole stays a failure, or an engine that
    unloads at every difficulty would pass.

Choices 34 to 39 come from the rulings on the review of the bench (2026-12-25, after `805c335`).

34. *"Disjoint ranges" are those of the two configurations* (section 18, opening). The plan's sentence goes on
    with "the two configurations are rerun", a threshold has no range, and the rule it imports is the lot judge's
    ("a loss is a ratio above 1.05 with disjoint ranges"), which has always compared two ranges. The other reading
    (the whole range of T above 1.15 times the highest pass of P) would send to a rerun a T whose median is 1.3
    times P's as soon as P has one slow pass. A failure decides no more than work on the engine's own levers, and
    the aggregate prints the two bounds of the ratio beside its verdict, so a narrow failure is seen as one.
35. *TS reads no context* (`ME1`, 4). TS is there to price the copy, and a context is no part of a copy. With the
    player given to it, C5 would report the fold twice wrong: in the copy, where the prototype's side has none, and
    missing from the operators, which is where the rule on a failed gate looks first.
36. *`ME2` rules the driver, `ME1`, 1 does not protect its cap* (`ME1`, 1; `ME2`). "Only its driver is ported, from
    `step` to `transaction`" was written to keep the prototype's engine files unchanged, and the port had already
    added two sides to the driver. The cap of 5 000 steps is the defect that correction 6 names: at k = 1 a pass of
    the prototype lasted 6 to 22 ms. A warm-up of 200 steps is, at k = 1, a millisecond or two of cold code
    (deduced from those figures, not measured): the first pass would then carry the compilation and widen the
    range, so the warm-up is bounded by time as the pass is.
37. *`verify` reads each side where it keeps its rows, and all of them* (`ME1`, 6). A checksum of the view sees one
    row in fifty of a copy, and TS's was computed on the model: neither could tell a copy that had stopped
    following. The readers are compared by their wakes because the two engines emit different patches for the same
    change by design (correction 4).
38. *The prototype's table of ids counts* (`ME3`). Taking it out would compare the engine's copy, which is indexed
    by Crafter id, with rows that nothing could feed. It is reported apart so that a memory gate won or lost by
    less than its size is read as such.
39. *The side that carries a point of `ME5` changes when the engine flushes* (`ME5`). The bench ran `copy` and
    `source` in every series; on an engine that records dirty slots, a core that is never flushed keeps them all.

Choices 40 to 45 come from the rulings on L2a (2026-12-25, on its uncommitted code, after `b73b804`).

40. *A resolver that throws unloads every source, and its error leaves `feed`* (`FD0`; ruling A). The batch is
    sealed in the document whether the engine finished it or not: a source left `present` without the rest of the
    batch would be behind the feed with no sign of it. Dropping the asking source alone and going on would need the
    error kept aside until the batch ends, for what is a defect of the feeder's own code; reading the throw as an
    answer `undefined` would hide that defect.
41. *An unloaded source is deaf, above its path too* (`SR3`; ruling B). One way out of `unloaded`, the snapshot the
    feeder owes anyway (`FD0`, `IE3`); a patch above that could load it or make it absent would be a second, and
    "the rest of the batch is ignored for it" (`IE3`) would have exceptions. The price: a source whose parent left
    while it waited reports `wait`, not `lost`, until the feeder loads `null`, which the container adapter does
    before the flush (`AD3`).
42. *A held node that lands at or above a source loads it* (`SR7`, `FD5`; ruling C). `SR7` defines a hole as a node
    the engine does not hold, and `FD5` already loads a source from a value that arrives above it; `FD5` said "a
    hole" without that condition, and the code followed it. Asking the feeder for what the engine carries costs a
    client, which has no document to answer from (D2), a snapshot from its server, and costs the container adapter
    a whole hydration (`AD3`). The wire held is current: the emission rule addresses nothing under a node that
    waits in the limbo, the values come after the attach (`API.md`, section 6, phases 1, 2 and 4; read, not run).
43. *The engine validates no wire, and a wire that is wrong costs one source* (`IE2`, `FD0`; ruling D). It reads
    wires without a schema: one that is no wire form already ends as `unknown-key` or `route` in most places (an id
    that is no string is never found). Those that meet a `null` or never end are the same breach, and must not
    unload every source nor throw into the listener that feeds. The resolver stays apart: its error is the feeder's
    code failing, not a disagreement with the copy. Accepted: a defect of the engine inside a step is reported as
    `route` too; the `Fault` carries the error, and the differential test of the copy fails on any reload it
    cannot justify (choice 33).
44. *A `reorder` of a collection that is not there is `unknown-key`* (`IE1`; ruling E). The patch names what the
    copy does not hold, which is `IE1`'s own title and what a patch under the same path gets; `route` is a patch
    about something held that cannot be taken. A source set aside is judged as an absent one: nothing sits at its
    path while its node waits.
45. *An ancestor that left after the source was set aside does not hold it* (`FD5`; ruling F). The rule of `FD5` is
    what sits at `P` once the patch is applied: the collection left with the first node, so the return of a later
    one puts nothing at `P` and takes nothing from it. A step that changes the place of a group in its list and of
    a section in the list of that group gives exactly this batch (detach from the deepest, attach from the
    shallowest). Read to the letter, `FD5` made of it a hole: `unloaded` with no resolver, a load and a build with
    one, for a batch that changed nothing at `P`. Only the nodes that left where they land back are recognised;
    any other landing at `P` or above it ends the setting aside, held node or hole.

Choices 46 and 47 come from the rulings before the tests of L2b (2026-12-25, after the code of L2a).

46. *A replaced row leaves whole, and the change below the row is made by the sink that needs it* (`OUT2`, `OUT3`;
    ruling G). Three forms were weighed. **Key by key, by the engine.** It asks no new state (`IN2`), and that is
    all it has for it. It is not the form a free container takes: a `replace` stops at the first key that holds an
    object, and an array of a plain row has no ids, so the sink of L3 would translate it all the same. It breaks
    `OUT5`, unless a row becomes a wire with its ids, which would put the wire of one kind of container into the
    core (`AR1`) and end the rows read by identity (`IN3`). And every sink would pay a walk of every replaced row,
    the mirror of the rig and a client's plain store included, which want the row. **The whole table of RC24, by
    the engine.** That is Crafter's reconciliation written a second time, without the node it reads. **Whole, and
    the sink goes below.** It is the form the rig already applies (`test/rig.ts`, `applyMirror`), a row of `FD3`,
    and for L3 the act Crafter has: a node that takes an entry. The economy that `OUT3` asks is kept in two grains,
    the row by the engine and the field by the sink; a reader of one field of a row is spared in L3 as it is
    today. **It is internal**: what a developer sees of it is the readers that wake in the representation, which is
    the same under either form and is owed by the sink (part "Output"). Read, not run: RC22, RC24 and RC25 in
    `API.md`; `packages/crafter/src/apply.ts:300-400` (a `replace` applies to a leaf, never to a node:
    `:329`, `:395`); `core/wire.ts:110-161` of this package (how a patch under an item reads a plain object). Not
    established: the route by which the sink of L3 reaches the node in place (part "Output").
47. *L2b is cut in four by what each piece needs of the one before, and each piece turns whole files green*
    (section 19; ruling H). The code of L2a is about 750 lines beside the surface, where 400 to 600 were foreseen:
    at that ratio L2b is 1 500 to 2 000 lines, which is the "weak review" the plan cut L2 in three to avoid. A cut
    by clause families alone does not hold: the files of the first contract cross them (the operator files fold,
    re-rank and fault; every file of the rig defines through the adapter and compares with `recompute`). So the cut
    follows the files, a few cases move to the file of the sub-lot that can run them, and the first sub-lot owes
    the plain course of the adapter and `recompute` for a `list`. `count` goes with `sum` and `group`, not with
    `list`: their test file is one, and the cases of the head that used a `count` to count members read `held`.
    The mutants stay where they were, after the whole of L2b: three of the seven (4, 5 and 9) name files of two
    sub-lots. The
    estimates of the sub-lots are a judgement; the moves were read on the titles of the files of the first
    contract, not on every assertion, which is why the test author may add to the list.

Choice 48 comes from the rulings on the tests of L2b1 (2026-12-25, on its uncommitted tests).

48. *Five readings, each the one that adds nothing to the engine* (rulings T1 to T5). **A build is not traced**
    (section 3): a delta is what the cut makes when it compares, and a build compares with nothing (`FB3`); the
    build is written as the head filling the cut, then the terminal made from the cut (`RM5`), so deltas there
    would be made for the trace alone, N of them. Section 4 names the paths that carry deltas and the build is not
    one; the checker of the rig already forgets a projection that was built. What a test loses, the rows held after
    a build, it reads on the `assign`. **A chain is judged on its shape** (`LC2`): the type of section 3 is the
    list, with two edges decided. An empty `aggs` is a list of the groups and costs nothing to allow. A `dir`
    without a `sortKey` is read on a `group`, whose order then has a key, the group key, as the oracle of the rig
    and the draws of the differential rig already have it; on a `list` it would be ignored, and a field that is
    silently ignored is a trap for whoever writes the API, so it is refused. **A sink fault names nothing**
    (`AT3`): `stage` and `key` say which operator and which item to mend, and here there is none; `patches: 0`
    because the report says what a sink took. **`$nullable`** (`FN2`) is read in Crafter's contract, not chosen.
    **Crafter's premises** (section 19): the engine's answer to a batch is this contract's, the batch that a write
    gives is Crafter's; a test that mixes the two without saying it fails for the wrong package the day choice 52
    moves a threshold.

Choice 49 comes from the ruling on measure 1 (2026-12-25; `PROJ-M1-ARBITRATION.md`, beside the plan).

49. *The excess of the copy is mended before it is priced* (ruling M1; `SR4`, section 19). The plan accepts an
    excess as the price of D2 only after the levers, and none was pulled; with operators that cost what the
    prototype's do, the copy as it is puts the engine at about 1.5 times P at k = 100, the line where the plan
    goes to Daniel. The rule is kept as written: it charges the general feed to the engine by design, and it
    leaves out the dirty set that the engine does not record yet, so it flatters the copy rather than wrongs it.
    Read in the code, a patch under an item pays three things the prototype's feed does not: the reading of its
    path (two arrays and five strings where the prototype makes two strings; `core/feed.ts:24-28`,
    `core/wire.ts:11-14`), which no clause asks; lookups and functions made twice or for nothing
    (`core/feed.ts:119-130`, `:246`, `:252`; `core/wire.ts:163-169`), which no clause asks either; and a new item
    object with its freeze for every patch (`core/wire.ts:166-168`), which is `SR4`, where the prototype clones a
    row once per batch: the measure writes 2.1 members per item and per batch. The order (`SR6`) costs nothing on
    that path, and the item value (`SR5`) is not built: the first two levers of the plan have nothing to act on.
    **The permission of `SR4` is the third lever, on the engine's own objects**: what a function receives is
    frozen as before, so no write passes in silence and the lever stays internal. Its window is the batch, not
    "until the next flush": a window that only a flush closes cannot be measured on a copy that is never flushed,
    and it needs the dirty set of L2b1. Not established: the share of each of the three (a profile is asked before
    the brief of the lot); whether the clone of a frozen object takes the fast path of the engine that runs it
    (`core/wire.ts:166`); what a patch costs with several sources, or under a collection nested in an item, which
    no case of the bench measures.
    **Since, the profile** (ruling M2; PC1, `3f44857`, the side `copy` at k = 100; `PROJ-M1-ARBITRATION.md`,
    section 7). Of the ticks of the feed: the reading of the path about 17 %, the two lookups of the slot 13 %, a
    lookup in the empty set of final items 12 %, the member tested and read three times 11 %, the clone 12 % and
    the freeze 5 % at most. The clone of a frozen object does leave the fast path (`CloneObjectIC_Slow`, one
    `CreateDataProperty` per member). Clone and freeze together are under the quarter set for the permission of
    `SR4`, so it is not taken; part A removes the first four but one lookup of the slot. The collector is no
    lever: its share is the same on the prototype's side.

Choice 50 comes from the rulings on the tests of L2b2 (2026-12-25, on `d1ae537`).

50. *What the terminal finds once the deltas are in has no item to name* (rulings U1 to U6). **`key: null`** for
    the two kinds of group keys, the total and the `sortKey` of a group (`AT3`): `Fault.key` is the id of an item
    (`KY1`), and these three are found on a group or on an accumulator. Naming the last item derived would make a
    held projection and a fresh pass report two different keys for one state, and a group key is not a `Key` (it
    may be a number). **`stage: 'terminal'`** for the three: it is the operator to mend. **The traces** (section
    3): the deltas of the cut exist before a group can emit, so `cut` comes first; calling both when the result
    is whole costs nothing (the arrays are there) and spares the tests a third case, "half traced, then
    faulted". **The intermediate overflow** (`OP-S2`): the contract already says that it depends on the order of
    the additions, so a test of it would pin one implementation's order, and a comparison of a held sum with a
    fresh one there would fail for no defect. **The `sortKey` of a group** (`OP-G6`): once per emitted row is
    what `OP-H6` gives every other developer function, and what the engine does by itself if it keeps the sort
    key with the row; a group whose row is equal has the same sort key, since the function sees the key and the
    row only. Not specified, on purpose: the order in which the groups are taken, and which of two terminal
    faults is met first.

Choice 51 comes from the rulings after the reviews of L2b1 and L2b2 (2026-12-25; code read at `de5b4c0`).

51. *What the reviews left is ruled by what the contract already says, and nothing is built before its measure*
    (rulings V1 to V4, W1 to W4). **A leaver counts** (`OP-L5`): the clause promised more than the layout it
    describes can give. `core/order.ts:47-56` walks the order once when anything is taken out, a leaver as a
    re-placed member; that is the clause as it now reads. Finding a leaver without a walk needs a position kept
    per member, which a shift then has to mend for every member after it: a tree, or nothing. Whether a tree
    pays is the question `ME5` already holds for the copy's own order, so it waits for the same figures. **A
    reinstalled copy** (`LC1`): `SR3`, `FD5` and `LC1` said "loaded, and built at the flush" for each way in;
    what was missing is that they are one event and when it acts. At once, because `FL3` already says so for a
    copy that is lost ("was made `invalid` when the source lost its copy"), and because a projection that reads
    `live` while it holds the rows of a copy that is gone is what made the flush throw (`core/list.ts:74`,
    `source.rank` on a slot of the old copy). Not a fault: nothing went wrong. How the engine knows (a count of
    installations read by the projection, or the source telling its projections) is the coder's. **The red test
    of a reorder with an arrival** (`FB2`): L2b1 was allowed to leave the re-rank undone, and the wrong place of
    an arrival is that same hole seen from one more side; it belongs with the lot that fills it. **The partials
    alone** (`OP-S3`): the clause is informative and says itself that the partials give the value; the code has
    one path where the reference has two, and the second was the one that "never ran on prices" (what is not
    verified, below). Changing it now would trade a tested path for a saving nobody measured. **The four
    sentences for L2b3**: a fault that is the copy's names no operator and no item, as a sink's does (ruling
    T3); telling every projection of the source keeps an error from being lost when none was `live`;
    `reranked` says what the engine did, not what left; a resolver is the one place where a caller is inside a
    `feed`, and a flush of a copy half fed must not be possible. Not ruled here, because `RC11` already says it
    and it is L2c's: the `cause` a probe reads when a build has two reasons (a fault, then a load) is the last.

Choice 52 comes from the rulings on the tests of L2b3 (2026-12-25, on `d695fd9`).

52. *Where two rulings disagreed, the one that names the clause holds; the rest is said the way the code falls*
    (rulings X1 to X6). **`reentrant` for `rechain` and `verify`**: ruling H said that the four calls of L2c
    throw nothing through L2b, ruling W3 that two of them throw `reentrant` in a flush, and the author followed
    the later. W3 holds. `FL6` names `rechain` among its eight, and the row of L2b3 owes `FL6` whole; what H
    protects is that a test is never red on "not implemented", and a refusal that is the final behaviour is not
    that. The guard is one test at the head of nine calls: leaving two out would make L2c open the flush again
    for two lines, and would leave, on the engine of L2b, two calls that pass in silence where seven are refused.
    The ten cases of the two rows are not empty on an inert call either: they are red on the code of before, and
    when L2c fills the two calls they hold the guard in front of what was added. `reentrant` first, because a
    guard that looked at the projection or the path before it refused would have to be right about a state the
    flush is changing. **The rank** (`RP4`): "the `define` calls the engine took" already meant those that
    registered, and `lifecycle.test.ts` already pins a count that outlives a dropped source; it is only said.
    **`lost`, then `unloaded`**: `LC6` said it for `reset()`, and an internal error leaves the engine in the same
    ignorance; one rule for every way a copy is dropped is one line of code and one sentence. **`live`, then
    `absent`**: the line `lost` is the flush's, and the third row of `FL3` would swallow it if the state changed
    before. **`reranked` on a fault**: the code makes one line for a fault, with nothing in it but what was
    derived; a flag that said "the order was made again" of an order that was thrown away would be read as work
    that stands. **The `error`**: the kind of an internal fault has to come from somewhere, and it comes from the
    engine's own error when there is one; nothing is wrapped, as for a sink (ruling T3). **The two orders**:
    faults in the order they were made is what one loop over the projections gives, and two runs of the same
    steps then give the same report; a dropped path that comes back last is what a table of
    sources kept in order of insertion gives, where keeping its old place would need the dead entry kept. **Left
    unspecified, on purpose**: whether a projection defined after an internal error struck its source, and
    before the flush, receives the fault (no test reads it; the feeder of the adapter reloads at once, `AD3`).

Choice 53 comes from the rulings after the review of the code of L2b3 (2026-12-25; the uncommitted code over
`32fce1d`, read).

53. *An observer is outside the computation; a clause that forbids an allocation means its size* (rulings Y1 to
    Y3). **What `trace` and `onFault` throw** (`FL7`). The contract ruled every caller the engine has but these
    two: a function (`AT2`), the sink (`AT3`), the resolver (`FD0`). The code as reviewed let their throw out at
    once (`core/projection.ts:128`, `:141`), from a place where the state of the projection was already changed
    and its sink not yet called, so the projection stayed `live` with a row its sink never received, and the
    projections after it, the later sources and the internal faults still to tell were skipped. Three ways were
    open. *Throw at once and mend*: the running projection made `invalid`, the others left dirty for the next
    flush; but the dirty set is the source's (`FL4`), so it cannot be emptied for those that ran and kept for
    those that did not, and a fault told to half the projections would be told twice or lost. *Make it a fault of
    the projection*: a `trace` is not part of what a projection computes, and an `onFault` that throws while a
    fault is told would be a fault of a fault. *Go on, and throw when the flush is over*: one catch around each
    call of an observer and one test at the end; the engine is never left half flushed, so there is nothing to
    mend and nothing to specify about what is left. It is taken. It is thrown and not swallowed, because `trace`
    is "for the tests of the invariants": an assertion that fails inside it must fail its test. The price is the
    report of that flush, which its caller does not receive; the sinks and `onFault` received everything, and an
    owner who wants the report keeps its observers from throwing. **`FB1` in sizes.** The sentence was written
    against three habits (a row made then thrown away, the rows gathered in an array before they are compared, a
    map spread into an array), and the code of the fold took the second by way of `RM6`: two copies of the
    content, `{ key, row }` per member (`core/list.ts:59`, `:63`; `core/group.ts:94`, `:96`), then a Map, a Set
    and two arrays in the comparison (`core/diff.ts:16-23`), a Set of the members met (`core/cut.ts:205`) and a
    second walk of the copy (`core/list.ts:62`, against `OP-L6`). On a fold of 50 000 members that is some
    100 000 objects and several collections of 50 000, whatever the number of rows the pass changes; none of it
    was measured. Unlike the partials of
    `OP-S3` (ruling V4) the clause is not informative, and unlike `OP-L5` (ruling V1) it does not ask for a
    structure that is not there: the order of before and the new one are both at hand. So it is not left to the
    measure; it is mended while the sub-lot is open and the cases of `fallbacks.test.ts` stand guard. One
    array is allowed because the order made again is the state itself. **An installation, then `absent`**: the
    code keeps one flag per source, "a copy was installed or dropped in this call", and reads it when the call
    ends; asking it to see that the copy did not survive would add a rule for a state nobody reads but a test.

Choice 54 comes from the second review of the code of L2b3 and from the third run of measure 1 (2026-12-25).

54. *A patch knows a key by its name, so the economy counts names; a measure is read only in the regime it was
    built for* (rulings Z1 and M3). **One name, one member.** `OP-G1` already drew the consequence of "a patch
    names a row by the text of its key" for two groups present together: they are refused. It left the passage
    from one kind to the other, where the two are never present together and still meet in one array of patches:
    `remove /1` then `add /1`. The delta path has handed that pair since L2b2 (`core/group.ts`, `settle`: the
    emptied group is removed, the new one is placed); the fold handed a `replace` while it compared two contents
    by `String(key)`, and hands the pair since it is made from the deltas (ruling Y2). For the sink of L3 the pair
    is the one thing it cannot write: a batch that removes an id and adds it again is refused, and the readers of
    the row would be lost with the node. Three ways were open. *Refuse the flush* (a fault, as for two kinds
    together): it would make a fault of a change that is right, a `by` that goes from a number to its text, and a
    fault is something a developer sees. *Let the sink mend it*: the sink of L3 would have to pair a `remove` and
    an `add` of one path in every array it receives, for a case the engine alone can know. *Count by name in the
    engine*: `OUT3`, 1 already says that a key that leaves and comes back in one flush is a member that stays; it
    is read with the name for the key, and the terminal pairs the two groups when it hands out. It is taken: it
    is the reading that changes nothing for a developer, and it is a dozen lines where the groups are settled.
    The delta of `group` follows the patch, one for one, so that a trace still says what the sink received.
    The sort key is the exception written in `OP-G4` because the group key is an argument of `sortKey`: a value
    kept from the key of before would be the value of another key. Mended in L2b4 and not held against L2b3: its
    review found it and passed, nothing built so far reads a pair, and L3 is the first that would. **Measure 1 on
    a code that records.** The plan and `ME5` (ruling B6) both say that a copy that is never flushed is no steady
    state once the engine records dirty slots; the third run is that case, and its two signs are in the figures
    (the heap, and a cost per patch that does not move with k). What the run does not say is what the dirty set
    costs when it is emptied at every flush: that is F1, and it is asked on the commit of L2b3 with a profile of
    TS, before anything is built on a figure I would have to deduce (the estimate of ruling M2 was a fifth off).

Choice 55 comes from the rulings on the tests of L2b4 (2026-12-25, on `d3b8578`; the adapter read at `c3f1d03`).

55. *The adapter mends what it knows, and does not guess what it cannot know* (rulings J1 to J3). **The number and
    the refusal.** The adapter wrote its number before it called the engine (`adapters/container.ts:76-77`), so a
    `feed` refused as `reentrant` left the number at a batch the copy does not hold: the container and the feed
    then agree, `AD3` loads nothing since the sources are `present`, and every flush says `idle` on a copy that
    is a batch behind, until another write. Leaving the number where it was is right and is not enough: the
    container is then ahead of the feed with no step held, which `AD3` reads as "batches still to come", and none
    comes. What tells this case from a release in progress is not in the container; it is in the adapter, which
    saw the refusal. So it keeps it, and the three ends are those the tests already hold or lacked: the batch
    given again (an owner that queues what was refused and feeds it after the flush: the delta path, the cheapest),
    another batch (the reset of a batch that is not the successor, unchanged), or a flush with nothing given,
    where the adapter does once what the exit of the wait does. It cannot reset at the refusal itself: `reset()`
    is refused inside a flush too. A line `wait` or `lost` was not taken: the first waits for a batch that does
    not come, the second says that the document holds no collection there, which is false. **`reset()` takes the
    container's number** because the engine's `reset()` alone, with the container ahead, leaves every source
    `unloaded` and the adapter waiting for a batch: an owner who resets says "from the container as it is", and
    after a reset the copy holds nothing that a later batch could contradict. **A batch never given, with none
    after, is left unseen, and said so.** The one sign the adapter would have, the container ahead with no step
    held, is the sign of a release in progress; a snapshot on that sign rebuilds every projection at every flush
    made inside a release, and each batch of the release then resets again. Waiting two flushes to tell them
    apart leaves the first flush wrong all the same. The owner feeds every batch (`AD2`, first sentence); the
    case is pinned as it is, so that nobody mends it by a snapshot. **The listener of a held step**: read in
    Crafter and not run (`hold.ts`: the batch of a held step is built only if a listener was there when it was
    taken, and a release gives it to every listener there at the release); the adapter needs neither answer.
    **The moves**: `OUT3`, 4 bounds them and names none; a test that pinned which of two groups moves would pin
    the order in which the terminal happens to place them. **Two batches refused** (ruling J4): the reset of the
    first given again took that batch's number and forgot the refusal of the second, so the adapter waited, with
    the container ahead and no step held, for a batch it had already been given: the very `wait` refused above.
    It takes the highest number refused, not the container's: that much it knows, while a container further on
    still may be a release in progress. Keeping the two batches apart, to feed each on the delta path, was not
    taken: two writes from a sink inside a flush are a misuse (`IE4`), and one build mends them.

**Choices 56 to 77 come from the contract of L3 (2026-12-26) and are written in the part "Output"** ("Arbiter's
choices for L3"), after the twelve that a developer sees (`S1` to `S12`): the numbering goes on from here.
(Choices 78 to 82 and `S13` come from the relay's rulings of the same day, M1 to M3, and choices 83 and 84 from the
rulings P1 to P6 on the tests of L3a, choices 85 to 88 from the rulings P7 to P12 on the review of its code, choices 89 to 93 from the rulings P13
to P17 on the tests of L3b, choices 94 to 98 from the rulings P18 to P23 on the review of its code, and choices
99 to 102 from the rulings P24 to P29 on the tests of Crafter's half of L3d (P30 corrects the case of P29 and
adds no choice);
they are written there too.)

**Closed by Daniel (2026-12-20).** Question 11 of the plan (D5, `FN1`). Question 16 (D4: a classic computed,
recomputed then reconciled; section 0, `LC5`, `RC3`). Former `OPEN(N3)` (D3: two words). Question 1: the name is
provisional (D1, `NM1`). Question 20, the check (D9, `RC7` to `RC11`; what is published when it finds a difference
is `RP1` to `RP5`, and `OPEN(Q21)` keeps only whether it throws). Settled by D2 without a question: 14 (`FN2`: a plain value) and 15 (`FN3`: a reference
cannot be followed).

**Closed since.** Question 7 of the plan, `OPEN(Q7)`, **the other way round from its recommendation** (D12, relayed
from Daniel's side, 2026-12-25): a sum of decimals is not refused; `OP-S1` and `OP-S2` say what a sum is and the
little that stays refused. What it leaves open is `OPEN(N12)`, below.

**The five questions asked of Daniel on 2026-12-25** (`PROJECTIONS-NEXT-STEP.md`, section 4a: what a developer
writes or sees). **Each stays OPEN at its clause. The recommendations of questions 1 to 4 are provisional: they are
the engine's defaults, not answers.** None blocks L2.

| question | marker, clause | provisional recommendation | what another answer moves |
|---|---|---|---|
| 1. Is a projection declared once, beside the representation, and kept as long as the instance; or inside the representation function, which is run again at every step? | `OPEN(N6)`; `LC8`, `LC2` | declared once: it is what lets a running chain be modified and one be kept per client | the contract of L4 |
| 2. A function of a projection receives a frozen copy of its item as plain data, not the model object: does that copy keep `$id`? | `OPEN(N4)`; `FN2`, `FN3`, `KY3` | yes: a row can then name its item to an action | a handful of tests of L2 (the item values, the rows that spread an item) |
| 3. To modify a running chain, is the operator named, or is the whole chain declared again? | `OPEN(N7)`; `RM1` | by the name; a name is asked only to modify, else a label is derived (`RP4`) | the contract of L4 |
| 4. When a function of a projection throws: does that projection alone keep its content of before while the rest of the representation advances, or does the whole representation stay at the step before? | `OPEN(Q22)`; `AT6` | that projection alone; the error is never swallowed. **The working ruling since the relay of 2026-12-26** (M2, `S8`): provisional, to show Daniel before any merge | the contract of L3: it is built on the recommendation (`SK26`), and the other answer moves one rule of it, when `commit` lands |
| 5. A sum of decimal prices is accepted (D12) and its result is JavaScript's: is an option wanted that declares the number of decimals, so that a total always falls right to the cent? | `OPEN(N12)`; `OP-S1` | yes, as an optional option, written with the API (L4) | nothing in L2 |

**Open spots.** `OPEN(Q1)` to `OPEN(Q6)` and `OPEN(Q8)` to `OPEN(Q10)`: the names of section 0, and with them: the
form of a sort key and its direction (`OP-L2`, `OP-L3`), the default order and the ties (`OP-L2`), `count` and
`sum` as numbers (`OUT4`), the form of the aggregates and of a group row, the order of groups, the empty
group, the values a group key may take, **with the one-kind rule** (`OP-G1`, `OP-G4` to `OP-G6`). `OPEN(Q12)`: what
a context may hold (`LC5`). `OPEN(Q13)`: who reads the context (`OP-H4`). `OPEN(Q17)`: a `$id` in a row (`KY3`);
**ruled by the contract of L3** (`SK9`, `SK10`: the id of a row is its place and its key, a `$id` in a row is not
written), against the recommendation of the plan, so Daniel's to overrule (`S1`); **the working ruling since the
relay of 2026-12-26** (M1), to show him before any merge.
`OPEN(Q18)`: `shape` required for a list (`OP-H7`; the engine no longer needs it). `OPEN(Q19)`: the sources (`SR8`,
`AD1`; a `list` over a Map is now possible). `OPEN(Q22)`: what is shown and published on a fault (`AT6`).
`OPEN(Q23)`: codes and messages (`AT6`, section 13, `NM3`).

**New questions, to add to section 8 of the plan:**
- `OPEN(N1)`: does `keep` pass on a truthy result (as `Array.prototype.filter`) or on `true` only (as a condition
  of Ravioli)? Default here: truthy.
- `OPEN(N2)`: a `shape` that returns `null` or `undefined`: an error (default here) or an item left out?
- `OPEN(N4)` (question 2 of 2026-12-25; the recommendation is provisional): **the item a function receives is what
  `getSnapshot(item)` gives; does it keep `$id` (its own and those of the models inside it)?** Default here: yes.
  With it a row can name its item to an action, and the copy holds one object per item. Without it the value is
  exactly the user snapshot. Either way: collections are arrays and records, a date is
  `{ $custom: 'Date', state }`, a reference is `{ $ref: id }` (`FN3`).
- `OPEN(N5)`: **a third public addition in Crafter, the wire form of one node** (beside `pathOf` and
  `sameContent`; question 26). Default here: yes, named as `idOf` and `pathOf` are. Without it the container adapter
  builds the wire of the whole document for each snapshot (`AD3`).
- `OPEN(N6)` (question 1 of 2026-12-25; the recommendation is provisional): **on the model side, is a projection
  written inside the transformation function, which runs again at every step (E4, as the plan had it), or declared
  once, in place of `setTransformation`, and kept as an object?** Recommended: declared once. D6 (a chain changed
  while it runs) and D7 (one projection per subscription of a client) both need a projection that outlives a run,
  and a function made again at every run cannot be told changed from unchanged. Its context is then given at each
  step by its owner (a function of the model, or the value of a computed, D4). The engine takes both (`LC8`); it
  shapes the part "API". **Closed by Daniel on 2026-12-27, the other way round (D13): inside the transformation
  function.** What the recommendation feared, a function that cannot be told changed from unchanged, is answered
  by D14: it is not told, the functions are trusted (`VW4`). D6 on the model side is served by `VW7` (a chain
  whose shape changes is another view); D7 is the client side, not in the amendment.
- `OPEN(N7)` (question 3 of 2026-12-25; the recommendation is provisional): **how does a developer change a
  running chain (D6)?** Recommended: by operations on the projection
  that name the operator (add after, remove, replace), each operator having a name when it is declared; not by
  declaring the whole chain again and letting the system compare. Reason: the same as `N6`; a name says which
  operator is meant.
- `OPEN(N8)`: **does a client still say what it wants as data** (Jared's field selection today), **or does the
  server declare named projections that a client asks for by name?** Recommended: both halves: the rights (`keep`)
  are declared on the server, the selection of fields stays data sent by the client and becomes a `shape` on the
  server. Reason: a function cannot be sent, and every subscription Jared has today is a selection (`DS6`).
- `OPEN(N9)`: **which part of a context may a client send** (`DS5`)? Recommended: only the keys that the server's
  declaration names; the rest is computed on the server. Reason: the first stage is what the client is allowed to
  receive, so the client must not widen it.
- `OPEN(N11)`: **must a projection and its operators be named?** Recommended: no; a name is optional and a label is
  derived (the place in the representation, the operator's word and rank), so that every report names its culprit
  with nothing asked of the developer (`RP4`); a name is asked only to change an operator (`N7`).
- `OPEN(N10)`: **what may be subscribed**: a collection only (a projection, E8), or also one object and a tree of
  several collections, as a selection of Jared covers today? Recommended: decide with the inventory of Jared's
  subscriptions (lot L6), which says whether a source of one node is needed. Reason: it changes the scope of the
  engine, and no figure exists yet.
- `OPEN(N12)` (question 5 of 2026-12-25; it takes the place of question 7, which D12 closed): **a sum of decimal
  prices is accepted, and its result is JavaScript's: is an option wanted that declares the number of decimals, so
  that a total always falls right to the cent?** Two lines at `0.10` and `0.20` sum to `0.30000000000000004`, as
  `0.1 + 0.2` does anywhere in JavaScript, and one rounds when showing it; with two decimals declared the total
  would always be `0.3` (whole cents added as integers). Recommended: yes, as an optional option, written with the
  part "API" (L4); L2 does not need it and none of its tests depends on it. Without the option the sum is already
  safe: it never drifts and gives the number a sum made again gives, in any order (`OP-S1`); only a price that is
  missing, `NaN` or infinite is an error, which names the item (`OP-S2`). The option has no name yet (`NM1`).
- `OPEN(N13)` (from the contract of L3, 2026-12-26; asked of Crafter, and Daniel's where it touches V6): **one
  transaction of the representation that holds the owner's `reconcile` and the patches of the projections.**
  Crafter has none today (RC30: an owner transaction with more than one write is not built), so a representation
  that mixes a part written by the transformation and projections is written in two transactions per chain, and
  its readers wake twice where V6 says once (`SK24`). **Moved from L4 into L3 the same day (ruling M3, on the
  relay's instruction: two wakes are not a final state): it is the lot L3d.** What is asked of Crafter is written
  (`SK37`: one method of the owner, patches then an entry, one root transaction); it stays open until Crafter's
  lot lands it, and until then the named test of `SK40` is red and no version ships.
- `OPEN(N14)` (from the amendment of 2026-12-27; Daniel's): **closed the same day by D17: no.** The question
  was: now that the functions of a view are trusted and a lint rule is their check (D14), is the development
  check still built beside it (D9, `RC7` to `RC10`)? The arbiter recommended yes, as a lot V3 of 2.5 to 3.5
  days. Daniel: « Pas a l'exécution. Les lint suffit pour les reviews des agents. » Nothing is checked at run
  time; `RC7` to `RC10` are withdrawn (the note at `RC7`); `recompute` stays in the engine's own tests.

**Not verified, not measured:**
- Everything of `ME5`: the feed, the memory of the copy, the freeze, the order structure. No figure exists for
  this design; the prototype's are the nearest.
- That Crafter never writes into the value of a patch once the batch is sealed, nor into a hydration it gave
  (`SR4` freezes them in place). **Read again for the delta of 2026-12-25, not run.** The wire of a model and of a
  collection in a patch is built anew at each emission (`packages/crafter/src/emit.ts:255-278`), and the wire of a
  hydration at each call (`packages/crafter/src/snapshot.ts:49-67`): Crafter keeps no reference into them, except
  the batch itself, which it hands to the listeners as it is, keeps as `lastBatch` with `alwaysEmit`
  (`core.ts:1101`) and queues while a step is held (`hold.ts:59`); no write into a batch was found after it is
  built (`core.ts:1098-1101`). The two values a wire holds by reference are closed below. What is left is the
  other half, a listener that is given the same objects after the engine froze them: a replica freezes in place
  the value of a `frozen` leaf it receives, which does nothing to a value already frozen
  (`packages/crafter/src/apply.ts:385`, `leaf.ts:98-104`), and no write into a received patch was found by
  reading; one case of `adapter.test.ts` pins it.
- That a batch never carries a patch under a node it removes (read in `API.md`, section 6, "Emission rule", point
  5), and that a `move` out always comes before the `move` in of the same node; `FD3` and `FD5` lean on both. That
  a batch writes nothing into a node while it waits in the limbo (same rule, phases 1, 2 and 4; read for the
  rulings on L2a, not run): `SR7` leans on it for every held node, and `FD5` for an ancestor that comes back.
- Reading a wire without a schema (`FN2`, `SR9`): a `frozen` value that holds a key `$list`, `$map`, `$set` or
  `$added` is read as a wrapper. Same limit as the test tool `toUserSnapshot` of Crafter.
- Map sources: nothing was measured on a Map (plan, section 10).
- The patches of the representation's container as a feed. It is a free container, not an `observable()` one
  (`AR2`): its wire and its patches were read in `API.md` (RC23, RC24: `$added`, no `$nullable`, paths that start
  at the root); no test of Crafter was run through this engine. `copy-free.test.ts` and `free-feed.test.ts` are
  written to run it.
- That `pathOf` answers for a collection of a free container. Read in the code: the walk takes a collection by its
  owner and its key (`packages/crafter/src/index.ts:401-404`) and keeps every segment for a free container
  (`:410`); Crafter's replay test of the free container calls `pathOf` on its objects only
  (`packages/crafter/test/replay/free-replay.test.ts:205`), never on a list. `free-feed.test.ts` pins it.
- The rule of `AD2` and `AD3` on a held step: read in `API.md` (HS5, HS6, HS9, HS16) and in `hold.ts`, not run.
  The exit of the wait is deduced.
- The exact total (`OP-S1`, `OP-S3`): "equal bit for bit to a fresh exact sum after any history" rests on
  Shewchuk's theorem, on the construction read in `projections-sum/sum-bench.js:90-119` and on the checks counted
  in choice 24, not on a proof written here. The overflow rule was tried on three cases by the contradictor, not
  explored; that a total which is not finite never becomes finite again is deduced. The cost of the exact total
  inside a real engine is not measured (0.017 µs is the accumulator alone); the path that spills never ran on
  prices (0 times in 10^6 updates), so the fourth sum case and the mixed draw of the rig are what wake it, and the
  reviewer of L2b reads it line by line against `sum-bench.js:52-119`.

**Closed by reading, for the delta of 2026-12-25** (each with where it was read, on `dev` at `3576d10`; none was
run):
- **`batch.id` equals `container.batchId` while the listeners of that batch run**, in an ordinary commit: the
  number is set (`packages/crafter/src/core.ts:1248`) before the listeners are called (`:1271`). At a release it
  is not so for every batch but the last (the container already stands past them, HS9 d): `AD2` and `AD3` say
  what the adapter does then.
- **The undo of a held step gives nothing to any listener** (`packages/crafter/src/hold.ts:193-197`: the waiting
  batches are dropped) and gives the number back (`:323`). So nothing is fed and nothing is to undo in the engine
  (`FD0`, `FD6`); the first revision left open whether Ravioli delivers that undo as a batch.
- **The two values that a wire holds by reference are already deep-frozen by Crafter**: `leafWire` hands the
  `state` of a custom and the value of a `frozen` leaf as they are stored (`packages/crafter/src/leaf.ts:177`,
  `:179`); the first is frozen when it is built (`leaf.ts:129`; `API.md:1293-1294`), the second at its assignment
  (`API.md:1231`). The freeze of `SR4` changes nothing for them.
- **A `restore` and a `reset` of a Ravioli instance land as one root transaction that reconciles the model**
  (`packages/ravioli-next/src/factory.ts:1093-1097`): an ordinary batch, the next number of the same container.
  **Two epochs exist, and only Ravioli's moves there** (`DS3`): `instance.epoch` (`factory.ts:119-120`, `:554`;
  "in a new epoch", `:1053`); Crafter's `container.epoch` is the one the container was born with
  (`packages/crafter/src/core.ts:239-240`).
  **Amended by AM22: true at `3576d10`, and until lot 2 of the time travel.** Since that lot a `restore` and a
  `reset` land by Crafter's fork (`factory.ts:1378-1394`): one fork batch, which bears the number of the step
  landed on, and Crafter's epoch moves with Ravioli's (`packages/crafter/src/fork.ts:70`;
  `packages/ravioli-next/src/run-state.ts:98`). `AD2`, `FD6` and `DS3` say it.
- Section 21: the cost of a swap (one fold for a change in the head) and the memory of `x` held for `count` and
  `sum` behind a `shape`.
- Section 22: Jared's connection was read, not run (`hub.ts`, the types of the vendored `mobx-jsonpatch`, the
  protocol lines of `siClient.ts`). Its document is observed with MobX today; what feeds a first stage there is
  not settled (`DS6`). No figure exists for one projection per subscription.

## 21. Modifying a running chain (D6)

- **RM1. An operator is its object, and a chain is compared position by position.** A chain is a sequence of
  operators: the stages of its head, then its terminal. Two operators are the same when they are **the same object**
  (the `Stage`, the `Terminal`; `===`), nothing else: not their kind, not the text of their functions.
  `projection.rechain(next)` gives another chain. The engine compares it with the chain in place, position by
  position; `p` is the first position where the objects differ (an index of the head, or the terminal). Adding,
  removing and changing an operator are one case: everything from `p` on is new. Whoever builds chains keeps the
  objects of the operators that did not change (the part "API"; `OPEN(N7)`, question 3 of those asked of Daniel on
  2026-12-25: the operator named, or the whole chain declared again; provisional recommendation: named). The same
  objects again: nothing happens, nothing waits.
- **RM2. When.** `rechain` records and computes nothing, as `setContext`: the chain waits for the next flush, and a
  second `rechain` before it replaces the first. It throws at once `bad-chain` for a malformed chain (nothing is
  recorded), `lifecycle` on a disposed projection, `reentrant` inside a flush. On a projection that is `unbuilt`,
  `invalid` or `lost` the chain is replaced at once and the next build uses it: there is nothing to compare with.
  On a `live` projection the flush does **the swap** (`FL3`, `path: 'swap'`).
- **RM3. Two cut points.** What a rebuild starts from is state the engine holds already: **the copy of the source**
  (the item value of each of the N elements, `SR2`) and **the cut** (`x` for each member, `OP-H4`). There is no
  other: the head keeps nothing between its stages.
- **RM4. A change in the head** (`p` is an index of the head): one pass over the copy of the source, in source
  order, with the head of the new chain: each element once, the cut, the terminal of the new chain. It is the pass
  of a fold (`FB1`), with other functions. **Upstream does not move**: the copy of the source is not touched, no
  snapshot is asked, no feeder is called, the other projections of the source receive nothing. The stages before
  `p` do run again in that pass: they hold no state (`FN1`: functions of the item and of the context), so running
  them moves nothing, and sparing them would take held rows after every stage (section 20, choice 18).
- **RM5. A change of the terminal alone** (`p` is the terminal): **no function of the head runs**. The functions of
  the new terminal run once per member, on its held `x`, members taken in source order; the state of the terminal is
  made anew from them. The held `x` are the same objects after as before.
- **RM6. The readers see the difference, as one diff.** The new state is compared with the content the sink holds:
  - same family (a list of items before and after; a list of groups before and after; a number before and after):
    **one `sink.patch` call with the difference**, by key (by its name, `String(key)`: ruling Z1, `OP-G4`), under
    the rules of `OUT3`, 5: a `remove` for a key that
    leaves, an `add` with `after` for one that arrives, a `replace` only where the row differs by content (`EQ1`; a
    row that is equal keeps its held object, `IN3`, and gets nothing), one `reorder` at most and only if the staying
    members changed relative order; for a number, one `replace` if it differs. No difference: the sink is not called;
  - another family: `sink.assign(state)`.
  The deltas that leave the cut in a swap of the head are traced as any others.
- **RM7. The swap is all or nothing, and a refusal keeps the chain in place.** The new state (held rows, order,
  accumulators) is built aside. A fault of `AT2` raised by a developer function or a guard while it is built
  refuses the swap: **the chain in place stays, with its state untouched (the same held objects), the projection
  stays `live`, the sink is not called**, and one `Fault` is reported with `swap: true`, its stage being a position
  in the refused chain. The waiting chain is dropped; its owner gives another when it is mended. **In the same
  flush the projection then does what it would have done with no swap** (the fold, the delta path, or nothing), with
  the chain in place: a refused swap delays no change of the source. When the new state is built and it is the sink
  that throws, the rule is `AT3`: the projection is `invalid`, with the new chain, and the next flush builds it.
- **RM8. With the context.** A new operator reads the context as any other. A swap in a flush where the context
  flag is up is one pass with the new chain and the current context (a change of the terminal alone then becomes a
  pass over the source, since the head must run), and lowers the flag when it succeeds; refused, the chain in place
  folds. *An operator that changes only by a value it reads should read that value from the context*: that is a
  fold with nothing to compare by hand, and no swap (for the part "API").
- **RM9. With dirty keys.** A swap of the head covers them, as a fold does. In a swap of the terminal alone the
  dirty keys are first derived through the head, which is the same in both chains, and the cut is updated; then the
  new terminal is built from the cut. If that build is refused, the deltas of the dirty keys go to the terminal in
  place (the delta path). A fault of the head there is an ordinary fault (`AT3`), not a refusal.
- **RM10. The oracle.** After a flush that swapped: `RC5` with the chain now in place; the patches of the swap,
  replayed on the mirror, give `projection.content()`; and that content equals `recompute(projection, next)` taken
  before the flush on the same copy. The oracle of L4 reads `projection.chain`.
- **RM11. Cost, and what is not promised.** A change in the head costs one fold (N runs of the head); a change of
  the terminal costs `m` runs of its functions and one sort. No threshold decides between a diff and an `assign`:
  the family does. Changing the path of a projection is not a `rechain`: it is another projection.

## 22. A projection across server and client (D7): requirement, design, open questions

**Status: a requirement under discussion with Daniel.** This section fixes what the engine must allow and how the
arbiter sees it built. It fixes no public API and no wire format for good; the lot that builds it (L6 of the plan,
"connection") writes its own contract.

- **DS1. The requirement.** A truly distributed architecture, as Jared has today: one projection in two stages.
  **Stage 1, on the server: what this client is allowed to receive.** **Stage 2, on the client: its own
  perception** of what it received. Between them: a dated snapshot (for instance `(epoch, step)`), then patches. The
  context of each stage is computed on its side, or sent.
- **DS2. Two stages are two engines joined by `OUT5`.** Stage 1 is a projection of the server's engine (its source:
  the model or the representation, fed as section 9 says), one per subscription: a path, a chain (`keep`: the
  rights; `shape`: the fields), a context. **Its sink is a connection.** Stage 2 is a projection of a bare core on
  the client, whose source is what the connection brings: `load` for a snapshot, `feed` for patches (`HY2`), with
  the client's own chain, context and sink. Each side flushes for itself. What `OUT5` leaves open for one engine
  does not arise here: there is no order of flush to find between two machines, and a fault of stage 1 crosses the
  wire as what it already is, a build, hence an `assign`, hence a new snapshot. The source copy of the server is one
  per path whatever the number of clients (`SR2`); a subscription costs its `m` held rows.
- **DS3. The date.** `flush(date)` hands `date` to every sink call of that flush, unread: the owner of the server's
  engine gives `(epoch, step)`, `step` being `instance.stepId` (with a history, the step visited: it can go down; TIME-TRAVEL-VIEWS TV5), `epoch` naming the
  line of the document (it changes when the server starts again, restores a state or, with a history, forks). It
  is the only thing the engine does for dating. **The `epoch` of the date is its owner's, and on the model side it
  is Ravioli's** (delta of 2026-12-25, point 17). **Two epochs exist, and since AM22 they are equal on an
  instance.** (The first writing had "Ravioli's, not Crafter's", and said of Crafter's epoch that nothing moves
  it and that it does not change at a `restore`: true until lot 2 of the time travel.) Ravioli's `instance.epoch`
  is 0 at creation and one more after each `restore`, `reset` or `fork()` that landed
  (`packages/ravioli-next/src/factory.ts:165-166`; `run-state.ts:98`): it is the one this clause means, and the
  one the date takes (`factory.ts:688`). Crafter's `container.epoch` moves at the same landings, each of them
  being Crafter's fork (`factory.ts:1378`, `:2116`; `packages/crafter/src/fork.ts:70`), so `instance.epoch` is
  `instance.container.epoch` whenever a caller can read both (`TIME-TRAVEL.md`, TL21, 1;
  `TIME-TRAVEL-VIEWS.md`, TV17). The core of the engine reads neither (`FD0`). The container adapter reads
  Crafter's, the container's and that of each batch, to know its successor (`AD2`), and never Ravioli's. For the
  part "API" and for the connection (L6): the date given to `flush` takes Ravioli's epoch.
- **DS4. What a connection layer must provide** (none of it is in the engine):
  1. **streams**: one per subscription, with its owner; a stream that is asked for by another owner is refused;
  2. **a dated snapshot** to start: the `State` of the `assign`, with `(epoch, step)` and number 0;
  3. **numbering**: each message of patches carries the next number of its stream, besides `(epoch, step)`. The
     step alone does not show a loss: a step that changes nothing for a stream sends nothing;
  4. **resume**: the last messages of a stream are kept for a while after a disconnection (a count and a delay, as
     Jared's 500 batches and 30 seconds); a client that comes back gives the last number it applied and receives
     what it missed, or, if that is not all kept any more, a new snapshot;
  5. **a gap is a new snapshot**: a number that is not the next one, another `epoch`, a patch the client's copy
     cannot take (`IE3` on the client: its source is `unloaded`, its path is in `stale`) all end the same way: the
     client asks again, and a snapshot comes if the missed messages cannot;
  6. **an `assign` in the middle of a stream** (stage 1 rebuilt: a fault, a `reset`, a swap of another family) is
     sent as a snapshot;
  7. **a tick** when a stream is idle, with its last number, so that a client sees a lost tail;
  8. **the context that is sent** (`DS5`), from the client to the server;
  9. **the end**: a stream whose client stays away longer than the delay is closed and its projection disposed;
  10. **a hook on what is sent**, per stream and per message, for the trace of reads Jared keeps (who received which
      document, from when to when): the patches of a stream say it, as they do today;
  11. **no transport**: it takes and gives messages of plain JSON; a WebSocket, a GraphQL subscription or a test
      array carries them. Reconnection delays are the transport's or the application's.
- **DS5. The context, on the right side.** The context of stage 1 is computed on the server (who the client is, its
  rights), or holds values the client sends (what it looks at); a value sent is an input of the server and is set by
  `setContext` on that client's projection, which folds for that client alone. The context of stage 2 is the
  client's own and never leaves it. A value both stages read (a window on a list) is sent once and set on each
  side: the client's stage follows at once, the server's patches come after. Which values a client may send is
  `OPEN(N9)`.
- **DS6. What stage 1 replaces of Jared's connection** (`@knowledge-graph/mobx-jsonpatch`, vendored in
  `apps/server/spike/vendor/mobx-jsonpatch`; its consumer `apps/conception/src/live/hub.ts`; its client
  `apps/studio/src/realtime/siClient.ts`):
  - **replaced by a projection of stage 1**: the observer built on a field selection
    (`createSubscriptionObserver`), the first state it selects (`filterValue`), and the path taken for a person
    with closed repositories, where the whole selection is computed and compared again at every step (`closedView`
    then `diff`): that last one is exactly "recompute then diff", which a `keep` on the rights does by the change;
  - **not replaced, kept by the connection layer** (`DS4`): the session and its owner, the numbered batch per step,
    the kept batches and the resume, the tick, the delay before closing, the trace of reads, and on the client the
    detection of a gap and the request for a new state;
  - **what changes on the way**: the patches are Crafter's (paths by ids, `move`, `reorder`) and not RFC 6902 with
    positions, so the client's applier is the core's copy of a source, not the one of knowledge-graph; a selection
    is data that a client sends, a chain is made of functions (`OPEN(N8)`); a selection covers a tree, a projection
    one collection (`OPEN(N10)`); and Jared's document is observed with MobX today, so a first stage there needs
    either Jared on Crafter's batches or a feeder that makes them (not settled: it is a dependency of L6).
- **DS7. Where the connection layer belongs: in a package of its own, beside the projections.** Recommended. The
  engine has no session, no clock, no buffer and no owner, and must stay the same on both sides; the connection
  has all four, is mostly a server's concern, and is what Jared will swap for its present hub, with a measure of its
  own (the plan, L6). The dependency goes one way: the connection uses `State`, `Patch`, `Sink`, `load` and `feed`
  of the projections; the projections know nothing of it. The package of the projections owes it two things only,
  `OUT5` and `DS3`.
- **DS8. What L2 does for it now**: `OUT5` with its test, `flush(date)` (pinned in `flush.test.ts`, with L2b), and
  `two-stages.test.ts` (section 19, with L2c), which plays a connection by hand. Nothing else of this section is
  in L2.
- **DS9. Open** (section 20): `N8` (a selection as data, or projections declared on the server), `N9` (the context
  a client may send), `N10` (what may be subscribed). Also for L6, internal: whether subscriptions with the same
  path, chain and context share one projection; and what feeds a first stage in Jared (`DS6`).

# Part "Output" (lot L3)

**Written 2026-12-26 by the design arbiter, before any test of L3, on the code of L2b4 (`8d0991c`): clauses `SK1` to
`SK36`, after the two paragraphs that led to them.** Read for it, not run: Crafter's free container (`API.md`, RC11
to RC30; `packages/crafter/src/free.ts`, `apply.ts`, `index.ts:227-357`), the way Ravioli writes the representation
today (`packages/ravioli-next/src/factory.ts:483-488`, `:540-548`; `RAVIOLI-NEXT.md`, V5 to V23), and the lot L3 of
the plan. The choices are at the end of the part: those a developer sees (`S1` to `S12`) apart from the internal
ones (56 to 77).

**Added the same day, on the relay's instructions (rulings M1 to M3, at the head of this document): `SK37` to
`SK40`, the lot L3d, `S13` and the choices 78 to 82.** `S1` and `S8` are working rulings. The joint write of the
projections and of the part the transformation writes (`OPEN(N13)`) is no longer left to L4: `SK24` is rewritten,
and the section "The joint write" says what is asked of Crafter and what the output owes. All of it is
provisional, and to show Daniel before any merge.

What the revision had already fixed for it: the sink receives the profile of `OUT2` and a `State`
(`OUT5`); a whole-row `replace` is written into the node in place; the batches that the representation container
then emits are the feed of a client's engine (`AR2`), which an end-to-end test of L3 must show (model, engine, sink,
representation container, its batches, a bare core on the other side).

**The premise changed since (delta of 2026-12-25, points 9 and 14): L3 opens with a design, not with the sink the
plan described.** That sink wrote the patches of each projection into a list of the representation container,
inside a nested transaction per projection. The representation container is now a free container that its owner
writes whole (`API.md`, choice 68): the owner's only writes are `reconcile(entry)`, the whole root in one root
transaction, and `applyBatch(batch)` (`packages/crafter/src/index.ts:241-246`), and Ravioli reconciles the whole
result of the transformation once per chain (`packages/ravioli-next/src/factory.ts:547`). There is no nested
transaction per projection, no write of one key by the owner (RC30, `API.md:2906-2907`), and `applyBatch` refuses a
node wire in a `replace` (RC25, `API.md:2877-2879`). So how a projection's patches reach that container is to
design: `owner.applyBatch` is the route to read first, since it costs with the patches and not with the
representation; whether it asks one public addition of Crafter is not established. Nothing of this touches
L2: the engine hands its patches to a sink, whatever the sink is. The sentences of the part "Engine" that speak of
the sink of L3 (its nested transaction in `AT3` and in section 16, E6; an `assign` reconciled by `$id` in `FB3` and
`RC7`) describe the former sink and are to be read with this paragraph.

**The first ruling of that design is made (ruling G, 2026-12-25; `OUT2`; section 20, choice 46): the engine hands a
replaced row whole, and the sink goes below the row.** What it fixes for L3, which its end-to-end test must show:

- **A replaced row is written into the node in place, key by key.** The node keeps its id, its identity and its
  readers; only the keys that differ are written, as Crafter writes a node that takes an entry (RC17, RC19 to
  RC22). So **a reader of one field of a row is not woken by a change of another field of that row**, nor a reader
  of a row by a change of another row (`OUT3`). Never a `remove` then an `add` of the row: one batch cannot remove
  an id and add it again (`API.md:352-354`), and the readers of the row would be lost with it. The engine hands no
  such pair: a patch counts a key by its name (`OUT3`, 1; ruling Z1), a group whose key changes kind included.
- **The sink translates in any case**, whatever the route. The paths of `OUT2` are relative to the projection; its
  `move` names one path where a batch of Crafter goes through the limbo; a row is a plain value where `applyBatch`
  takes a wire with its ids. So the profile of `OUT2` was never to be handed to the container as it is, and no
  form the engine could emit would be.
- **The cost below the row is the sink's, and is bounded by the change**: one walk of each replaced row, of the
  order of what the cut paid to compare it (`EQ1`); nothing for a row that did not change.
- **Ruled (`SK2`; it was open): the route to the node in place is `owner.applyBatch`, as Crafter stands.** The sink
  builds the patches of RC24 itself. It does not read the node in place for that: it keeps the value it last wrote
  for each row (`SK20`), and reads the container only when it has no such memory to trust (`SK31`). A
  reconciliation of one node by the owner (RC30 lists "a write of one key by the owner" as not built) is not asked
  of Crafter.
- **Ruled with it (`SK9`, `SK10`; it was open): the id of a row in the representation is its place and its key.**
  The ids of a free container are one space (RC18), and the same `$id` twice in one entry is refused (RC19:
  `INVALID_VALUE`), so two projections that hold the same item cannot both name their row by the key alone. A
  developer sees it, and it departs from the recommendation made to Daniel on question 17 of the plan: it is his to
  overrule (`S1`, at the end of this part).

## The design, and what this part fixes

**Each sink writes one place of the representation, and all the sinks of one representation land together.** Ravioli
holds the owner of the representation's container (a `FreeOwner`, `factory.ts:486`). The **output** of that
container (`attachRepresentation(owner)`) makes one **sink** per **place**. During a flush a sink turns what the
engine hands it (`OUT1`, `OUT2`) into patches of Crafter (RC24) and **stages** them: it writes nothing, and reads
nothing of the container. When the flush is over the owner calls `output.commit()`: what every sink staged is **one
batch**, given to `owner.applyBatch`: one root transaction, one batch for the listeners, one wake phase. What a
sink needs of the row of before (ruling G) it keeps itself: its **mirror**, the value it last wrote for each key.

**Not fixed here** (the part "API", L4): where a developer declares a projection and names its place (`OPEN(N6)`);
every public name (`NM1`); what a developer reads of a group row (`OPEN(Q8)`; `SK8` takes a function); how Ravioli
builds the entry of its own `reconcile` around the places (`SK34` says what that entry owes); whether a `lost`
projection is emptied (`SK30`); how the retries of a projection that always faults are spaced (`AT5`).

## Internal surface of the output

`packages/projections/src/adapters/representation.ts`. As in section 3, the names are internal and the tests are
written against them. `Patch` is the core's type; `Batch` and `Hydration` are Crafter's, imported as types
(`AR5`). The four functions at the end are pure. The split of the code under these names is the coder's.

```ts
interface OwnerSurface {                       // SK2: all the output uses of a FreeOwner
  readonly container: ContainerSurface & { readonly root: unknown }   // AD1's surface, and `root` for `carried()` (SK34)
  applyBatch(batch: Batch): void
  reconcile(entry: any): void                  // SK38: the entry alone, when nothing is pending (L3d)
  writeStep?(patches: Batch['patches'], entry: () => any): void   // SK37: Crafter's joint write; absent until its lot lands (L3d)
}
interface OutputOptions { origin?: string }    // the `origin` of its batches; default 'projections'
type Form = (key: string, row: unknown) => unknown   // SK8: the value written for a row; default: the row itself

interface Output {
  sink(place: string, form?: Form): PlaceSink  // SK1
  readonly pending: number                     // patches staged and not landed yet
  commit(land?: (batch: Batch) => void): Batch | null   // SK21; `land` is owner.applyBatch unless given (SK24)
  commitWith(entry: () => unknown): Batch | null   // SK38 (L3d): the pending batch and the owner's entry, one transaction
  reset(): void                                // SK33
}
interface PlaceSink extends Sink {             // the Sink of section 3: assign(state, date?), patch(patches, date?)
  readonly place: string
  readonly state: 'unanchored' | 'anchored' | 'detached'   // SK29
  readonly family: 'list' | 'number' | null    // SK3; null until its first assign
  carried(): unknown                           // SK34: what the owner's entry gives at the place
  detach(): void                               // SK32
}
class ProjectionOutputError extends Error {
  readonly kind: 'place' | 'unwritable' | 'no-place' | 'unanchored' | 'protocol' | 'lifecycle' | 'reentrant' | 'commit'
    | 'no-joint'                               // SK38: the owner has no joint write
  readonly place: string | null
  readonly key: string | null                  // the key of the row at fault, when there is one
  readonly at: string | null                   // where in the value written for that row, as a JSON Pointer ('' is the row)
  readonly reason: string | null               // for 'unwritable': a word of SK6
  readonly cause: unknown                      // for 'commit': what the landing threw
}
function attachRepresentation(owner: OwnerSurface, options?: OutputOptions): Output

function rowId(place: string, key: string): string                    // SK9
function rowKey(place: string, id: string): string | undefined        // SK9: undefined for an id that is no row's of that place
function valueWire(value: unknown, id: string): unknown               // SK5, SK6, SK11: the wire of a value born with that id
function valuePatches(before: unknown, after: unknown, path: string, id: string): Patch[]   // SK17: below a row
```

## The place and the node

- **SK1. One output per container, one sink per place.** `attachRepresentation(owner, options?)` answers the output
  of one free container, given by its owner (RC11); the call writes nothing and reads nothing. `output.sink(place,
  form?)` answers a sink for one **place**: a JSON Pointer of one segment at least, **every segment a key of a free
  object, from the root down** (no segment is the id of an item of a list: a projection inside an item is a nested
  projection, out of 2.0, E8). The last segment is the **key** of the place; what is before it is the path of its
  **parent**. The root is no place. Refused at once, kind `place`: what is no such pointer; a key that a free object
  cannot take (`SK6`); a place equal to, under or above the place of a sink of this output that is not detached
  (by segments: `/ab` is not under `/a`).
  **`sink()` judges the text of the place and nothing else** (ruling P15): it reads nothing of the container (the
  first line of this clause, and `SK30`), so it cannot know what a segment names. **That a segment is the id of an
  item of a list, or the key of an entry of a map, is judged where the sink first reads: at the anchor, kind
  `no-place`** (`SK31`), with the place of the sink, no `key` and no `at`. It is a sink call that throws (`SK25`):
  one fault at each flush, until the owner gives the place a parent that is an object; where a developer names a
  place, the part "API" judges it sooner if it can. **`'/'` is a place**: one segment, the key `''` of the root,
  which a free object takes (`validKey`, `infer.ts:97`); so are `/a/` and `//a`. The one rule is the rule of the
  keys, and `''`, the root, is the one pointer with no segment.
  Below, `L` is the place and `R` is the path of a row, `L + '/' + <its row id, escaped>` (`SK9`).
- **SK2. The route is `owner.applyBatch`, as Crafter stands: L3 asks nothing of Crafter.** (**For L3a to L3c.**
  The lot L3d asks one method of the owner, `SK37`, and `commitWith` uses it and `owner.reconcile`, `SK38`: the
  only two other members of the owner the output calls; the list of `AR6` gains them with L3d.) All the output writes is
  one batch per commit, given to `owner.applyBatch` (`SK21`). All it reads of the container: `batchId` and `epoch`
  at a commit; `getHydration()` at an anchor (`SK31`) and at a restage (`SK21`), never on the path of a `patch`
  that does not restage; `root`, by keys, for `carried()` (`SK34`) **and for the key at the left of a place that
  is written whole from the mirror** (`SK12`, ruling P21); **and `activity`, at each `commitWith`** (AM18, B2:
  `SK38`; the member is optional on the container of `OwnerSurface`, so that a rig with a hand-made container
  does not change, and an owner that does not give it is not judged; Crafter's `FreeContainer` has it).
  Every read of the content is made inside `container.untracked` (`AD4`); `activity` is a getter over fields
  the kernel keeps (`DV25`, 2), read as it is. No other member, no `$` member. A
  type test checks that Crafter's `FreeOwner<any>` is assignable to `OwnerSurface`; the list of what the package
  uses of Crafter (`AR6`) gains `FreeOwner.applyBatch` and the types `Batch` and `Hydration`.
  **Why not `owner.reconcile`**: it writes the whole root, so the owner would give, at each flush, an array of the
  size of each projection that changed, for Crafter to walk: a cost of the size of the representation, where a
  batch costs what its patches cost. It stays the oracle of the tests. **Why not a reconciliation of one node by
  the owner**: it is not built (RC30), and one write per projection is one wake phase per projection (`SK22`).
- **SK3. What stands at a place**, by the last `assign` the sink took (`sink.family`): for a `$list` state, **a
  `List`** whose items are the rows of the projection, in its order (a `list`; the groups of a `group`); for a
  number, **that number**, a leaf at the key (`count`, `sum`). A state of the other family changes what stands
  there (`SK12`). **Until the place is the sink's, it is the owner's**: absent, or whatever its entry gave. **It
  is the sink's from the first of two moments** (ruling P18; the first writing knew the first only): a batch of
  the sink lands; or a call of the sink that does not throw anchors on a node that it keeps, a list it adopts
  (`SK31`) or a number for a number state, whether that call stages a difference or nothing: an `assign`, or a
  `patch` that restages (`SK21`; ruling P29, the text said "an `assign`"). It stays the sink's
  until the detach, through `output.reset()` too (`SK34`).
- **SK4. Identity is kept** (what this part exists for; `OUT3`, ruling G). From the moment the place is the
  sink's (`SK3`: its first batch, or the anchor that adopts) to its detach:
  1. **the `List` at the place is one object**, whatever is assigned or patched, an empty projection included. Two
     exceptions, each a `remove` then an `add` of the key: the family changes (`SK12`); the rows change kind and no
     row of the old kind stays (`SK7`);
  2. **the node of a row that is an object is one object for as long as its key is a member without a break**,
     its row an object (`SK7`, ruling P14):
     through a `replace`, a `move`, a `reorder`, and through an `assign` that still holds the key (the build after
     a fault, a load, `reset()` or a divergence). Its id never changes (`SK9`);
  3. a key that leaves is a node that dies at the commit that lands without it (RC27: `DEAD_INSTANCE` for whoever
     still holds it); the same key back **at a later commit** is another node, with the same id. **The break is
     judged at the commits that land, not at the flushes** (ruling P16; the first writing said "in a later
     flush"): a key that leaves in one flush and is back in another before one commit never left. Nothing landed
     without it and no reader saw it go (`SK22`): **its node is the same object, not dead**, written with what
     differs, and moved if its rank changed (the restage of `SK21`). It could be nothing else: one batch cannot
     remove an id and add it again. The reverse is the same rule: a key that arrives and leaves between two
     commits was never a node;
  4. below a row: an object at a key is one node while that key holds an object; a list is one node while that key
     holds a list of the same kind of items that was not empty (`SK17`).

  **Never a `remove` then an `add` of one row in one batch**: the engine hands no such pair (`OUT3`, 1; ruling Z1),
  the sink makes none, and one batch cannot remove an id and add it again (`API.md:352-354`).

## What a row may hold, and its ids

- **SK5. What a value may be.** A *value* is a row once through its form (`SK8`), or anything inside it. The sink
  reads a value once, when it writes it. **Each member is read once in that read** (ruling P10): a getter of a
  row runs once per `valueWire`, and once per `valuePatches` for the value to write (the value written before is
  read again there, `SK17`); `$custom`, `$ref`, `$opaque` and `state` are members like the others. What a getter
  throws is not caught: it is thrown as it is (`SK25`). **A value is 100 levels deep at most** (ruling P9): the
  value written for the row is at depth 0, and what stands under a key or at a position of a value at depth `d`
  is at depth `d + 1`.

| a value | is written as | a reader of the node reads |
|---|---|---|
| a string; a boolean; a finite number (`-0` as `0`) | that leaf | the value |
| `null` | `null` | `null` |
| a valid `Date`; or the date form of an item value, `{ $custom: 'Date', state: <a time> }` and nothing else (`FN2`). **A time** (ruling P6) is a number that `new Date(state).getTime()` gives back: an integer of 8.64e15 at most in absolute value; `-0` is `0` | a date | a `CrafterDate` |
| a plain object (prototype `Object.prototype` or `null`), **at a key and as an item of an array alike** (ruling P2) | a free object with its own enumerable string keys; a key that holds `undefined` is absent, **whatever its name**; its member `$id` is not written (`SK10`) | that object |
| an array | a list; its items are all strings, or all finite numbers, or all booleans, or all plain objects; it may be empty | a `List` |

  It is what an entry of the representation may hold (RC14), **less a `Map`, a `Set` and a `CrafterDate`** (a row
  is plain data, `IN3`; the record that `FN2` makes of a `$map` is an object, and the array it makes of a `$set` a
  list; the date of an item reaches a function in its form, and a developer who holds a `CrafterDate` gives `new
  Date(d.getTime())`: ruling P6), **plus the date form**, which is what a row that spreads its item carries where
  the item has a date, **plus a `$id`** (`SK10`). **And one difference that is Crafter's** (ruling P2): `reconcile`
  refuses an object of prototype `null` as the first item of an array (`packages/crafter/src/free.ts:232`, against
  its own RC14) where the sink takes it: the sink writes a wire, which has no prototype. The tests assert the
  sink's side only, and it is told to Crafter.
- **SK6. Anything else is `unwritable`**: a `ProjectionOutputError` of that kind, with the `place`, the `key` of
  the row, `at` (where in the value written for that row) and one `reason`:

| `reason` | the value at `at` |
|---|---|
| `not-plain` | a function, a symbol, a bigint; an instance of a class: a `Map`, a `Set`, a node of a container, a `CrafterDate`, a `Date` that is not valid; `undefined` as an item of an array |
| `not-finite` | `NaN`, an infinity |
| `item` | an item of an array that is `null`, a date or an array; items of two kinds: `at` is the first item of another kind than the first item |
| `key` | a key that a free object cannot take: one that starts with `$` (but `$id`, `SK10`), `__proto__`, a name that `Object.prototype` defines (RC14; `packages/crafter/src/infer.ts:97`). **`at` ends with that key** (`/a/$x`) |
| `wire` | an object that has a member `$ref`, `$opaque` or `$custom` and is not the date form of `SK5`: the forms an item value keeps as they are (`FN2`), for which a free container has no place (RC30); **a date form whose `state` is no time** (a string, `NaN`, an infinity, a fraction, beyond the range) or that has another member. `at` is the object, not its member |
| `cycle` | a value that holds itself. **`at` is where it is met again, below itself** (`/self` for `o.self = o`). An object held at two places that is not its own ancestor is two objects, and no cycle |
| `depth` | a value at depth 101 (`SK5`; ruling P9), whatever it is: `at` is that value. A cycle shorter than the bound is `cycle`; the one met first in the walk is named. **Why a bound**: with none, a very deep row is a raw `RangeError` in the sink, or passes the sink and overflows inside Crafter while the batch is applied, which is the failure of every projection of the flush (`SK27`) in the middle of a transaction. Crafter's `reconcile` has no such bound: one more declared difference (`SK5`) |
| `row` | a row written as an array (a `group` with no form, `SK8`), as a date, as `null` or as `undefined` (a form that gave it); a row of another kind than the rows that stay (`SK7`) |

  The sink judges by its own copy of Crafter's rule (`validKey` is not public), **pinned by a differential test
  against `owner.reconcile` on a real free container** (`out-values.test.ts`), as `EQ1` pins its copy of
  `sameContent`. It must judge itself: a value that Crafter would refuse at the commit would fail the batch of
  every projection (`SK27`), where a value refused inside the flush is the fault of one (`SK25`).
  **How the fault is named** (rulings P3 and P4, on the tests of L3a):
  - **`at` is a JSON Pointer from the value written for the row** (`''` is that value): a key is a segment,
    escaped; a position in an array is its number (`/l/1`). It is not an id (`SK11`).
  - **One fault, the first in the order of the walk**: the keys of an object in their own order, the items of an
    array by position, depth first. At one value: what no place could hold is named for that (`not-plain`,
    `not-finite`, `wire`, `cycle`); `item` is for a value that a key could hold and an array cannot. A key is
    judged before the value it holds; a key that holds `undefined` is not judged at all (it is absent, `SK5`), as
    Crafter reads an entry (`free.ts:400-406`).
  - **`place` and `key` are the sink's to give, not the pure functions'.** `valueWire` and `valuePatches` receive
    an id and a path, and know neither: what they throw has `place: null` and `key: null`, with `kind`, `reason`
    and `at` (`out-values` asserts the two `null`). What a sink call throws has the place of the sink and the key
    of the row (`SK25`; `out-sink` asserts them), whether the sink completes the error or throws another with
    the same `reason` and `at`: the coder's choice.
- **SK7. The rows of one node are of one kind**: all objects, or all strings, or all numbers, or all booleans. A list
  of a free container holds one kind of items and keeps it once emptied (RC14; `API.md`, "Pending types"). The sink
  keeps the kind of its list, through an empty projection too; a list it found empty at an anchor (`SK31`) has no
  kind it knows. When a call brings rows of another kind than the kind kept, or rows into a list of unknown kind:
  **if no row of before stays once the call is applied, the list is written whole** (`remove L`, then `add L` with
  the list as the call leaves it: a new `List`, `SK4`); otherwise the call is `unwritable`, reason `row`.
  **A row of before that stays is a row that is still of the kind kept once the call is applied. A key that stays
  with a value of another kind is not one** (ruling P14): the rule reads the rows as the call leaves them, by
  their kind and not by their keys. All of one kind, which is not the kind kept: the list is written whole, and a row that was an object and
  is now a leaf is a node that dies at that commit (`SK4`, 2), as a row that was a leaf and is now an object is a
  node born there, with the id of its key. Of two kinds: `unwritable`, reason `row`, **its `key` the first row the
  call writes, in the order of the call, that is not of the kind of reference**: the kind kept when a row that the
  call does not write stays, else the kind of the first row of the content as the call leaves it. *Why*: a
  content that the place would take if nothing stood there must not be refused for what stood there, or the build
  that follows the fault would be refused too, at each flush, for a row that is sound. Crafter takes the batch:
  it counts the ids of the objects only (`apply.ts:58-65`), and a list of one kind holds objects on one side of
  the change at most.
- **SK8. The form.** `form(key, row)` answers the value written for a row; the default answers the row. It is called
  once for each row the sink writes (an arrival, a replaced row, a row of an `assign` that is not the very object
  the mirror holds), never for a row that only changes place. It answers the same for the same arguments; what it
  throws is the sink's throw (`SK25`). **A `group` needs one**: its row is an array (`OP-G5`), and an array is no
  item of a list. What a developer reads of a group row is `OPEN(Q8)`, for the part "API"; the tests of L3 give
  `(key, values) => ({ key, values })`.
- **SK9. The id of a row is its place and its key** (it rules `OPEN(Q17)`). `rowId(place, key)` is `place + '/' +
  <key>`, the key escaped as a segment of RFC 6901: `/open/t1`. It is the id of the node of the row, and for a row
  that is a leaf the id of its cell. Never the key alone: an id names one node in the whole container (RC18; V17
  of `RAVIOLI-NEXT.md` already says "what is shown at two places takes two ids"), so the item `t1` held by two
  projections is two nodes, `/open/t1` and `/all/t1`. The rule depends on nothing but the place and the key: not on
  which projection was defined first, not on the machine. `rowKey(place, id)` gives the key back, and `undefined`
  for anything that is not `place + '/'` followed by one escaped segment: an id of another place, an id below a row
  (`SK11`), a rest that holds `/` or a `~` not followed by `0` or `1`. **The ids that
  begin with a place followed by `/` are that sink's**: Crafter mints `<origin>:<key>:<rank>`, which begins so only
  if the owner chose such an origin, and an entry of the owner that gives one elsewhere makes a batch fail
  (`SK27`). **What a developer sees of it** (`S1`): `idOf(row)`; `list.getById(rowId(place, key))`; the paths of
  the batches of the representation (`/open/~1open~1t1`); and, on a client whose source is that list, the key of
  each item and its `$id` (`KY1`, `FN2`).
- **SK10. A `$id` in a row names nothing** (with `OPEN(N4)`). The member `$id` of a row, and of any object inside
  it, is not written and is not an identity: no node takes its id from the content of a row. (But in a date form,
  which has `$custom`, `state` and nothing else: there a `$id` makes it `wire`, `SK6`; ruling P12.) Not refused either:
  the row of a `list` with no `shape` is the item value (`OP-H7`), which carries the `$id` of its item and of every
  model inside it under the default of `OPEN(N4)`, and two projections of one source would give the same ones. So
  this clause holds whichever way N4 is answered. A reader that needs the id of the item reads a field that the
  row gives it (`shape(x => ({ id: x.$id, ... }))`), or `rowKey(place, idOf(row))`. (Question 17 of the plan
  recommended that `idOf(row)` be the item's id and that a `$id` returned by a function be refused: the first
  cannot hold twice in one container, the second would refuse every list with no `shape`.)
- **SK11. The wire of a value born with the id `i`** (`valueWire(value, i)`; RC23): a leaf and `null`, themselves; a
  date, `{ $custom: 'Date', state: <ms> }`; an object, `{ $id: i, $added: [{ $key, value }, ...] }`, its keys in
  their order, `$added` absent when it has none, the value of the key `k` born with `i + '/' + <k, escaped>`; an
  array, `{ $list: [{ $id: j, value }, ...] }`, the item at position `n` born with **`j = i + '/~#' + n`** (written
  `i#n` below). So every id below a row is the id of the row followed by the way down, keys and positions:
  `/open/t1/address`, `/open/t1/lines/~#0`. Nothing is minted, and no table of ids is kept: the two values and the
  id of the row are enough to write a difference (`SK17`).
  **A position is never the segment of a key** (ruling P1, 2026-12-26; the first writing gave `i + '/' + n`). An
  escaped key holds `~` only before `0` or `1`, so `~#` is in no key, and an id reads back as one way down and
  only one. It must: at one key, `{ '0': {…} }` that becomes `[{…}]`, or the reverse, is a `remove` then an `add`
  (`SK17`, 4); with `i/k/0` for both, the batch removed an id and added it again, which Crafter refuses
  (`BAD_PATCH`; `packages/crafter/src/apply.ts:234-236`, `:247-249`), and the fault would have been that of every
  projection of the flush (`SK27`). The records that `FN2` makes of a map keyed by numbers have such keys. With
  it, **no batch of a sink removes an id and adds it again**: of the two sides of a `remove` then `add` (`SK17`,
  4; `SK7`; `SK12`), either one holds no object (a leaf, `null`, a date, an empty list, a list of leaves), or one
  is an object and the other a list, whose ways down differ at the first step.

## What each call writes

- **SK12. `assign(state)`.** A sink that is `unanchored` anchors first (`SK31`): it then knows what stands at its
  place. The call writes the difference between that and the state:

| at the place | the state | patches of the batch |
|---|---|---|
| nothing | any | `add L` with the whole: `{ $list: [{ $id: <row id>, value: <wire, SK11> }, ...] }` in the order of the state, or the number; `after`: the last key of the parent (a new key goes to the end, RC15), `null` when it has none |
| the rows of this sink (its mirror, or a list adopted at the anchor, `SK31`), of the kind of the rows of the state | a `$list` | the difference by key, `SK13` |
| a number | a number | `replace L` with the number when it differs (`Object.is`); nothing when it does not |
| anything else: the other family; rows of another kind (`SK7`); what the owner's entry gave (a leaf, `null`, an object, a list that is not adopted) | any | `remove L`, then `add L` with the whole, `after`: the key at its left in the parent, or `null`: the rank is kept (RC24) |

  The number of a `count` or a `sum` is always finite and never `-0` (`OP-S2`, `OUT4`). A swap of another family
  (`RM6`) is the last row.
  **A state that has not the form of `OUT1` is refused, kind `protocol`** (ruling P22), before anything is read
  of the container or staged: what is neither a number nor `{ $list: [...] }`; an entry of the list that is not
  an object (`null`, a leaf, an array); an `$id` that is not a string, or that two entries give. The engine sends
  none; it is never a bare `TypeError`, and the effect is that of any sink call that throws (`SK25`). A number
  that is not finite is `unwritable`, `not-finite`; an entry whose `value` is `undefined` is a row written as
  `undefined` (`SK6`, `row`).
  **The key at the left, when the place is written whole from the mirror** (the last row on an anchored sink: the
  other family, or rows of another kind with none staying, `SK7`; ruling P21). The sink keeps the key that was at
  the left of its place at its last anchor, and Crafter refuses an `add` whose `after` is not a key of the parent
  (`free.ts:779-782`): the owner may have let that key go since. So the sink **reads `root`, by keys, down to
  that key**: if the parent still holds it, it is the `after`; if not, `after` is `null` and the place goes to
  the head. It is one read of the depth of the place, made inside `untracked`, on this path alone; no hydration,
  and nothing on the path of an ordinary `patch` (`SK35`). The rank is kept when the neighbour is; it is not
  promised (below).
  **Two places added under one parent by one batch land in the reverse order of their calls** (ruling P23):
  each `add` names the last key that the one hydration of the flush showed, and the second goes between that key
  and the first. Crafter takes it, and it stands: **the rank of a place among the keys of its parent is not
  promised** (a record carries no order, RC15; `S12`), a test reads the keys of a parent as a set, and making
  the sinks of one flush know each other for a rank was not taken.
- **SK13. The difference by key** (an `assign` onto rows: the build after a fault, a load, `reset()`, a divergence,
  a source that is back). It is the rule of `RM6` and of `OUT3`, 5, written for the node, in this order:
  1. one `remove R` for each item of the list that the state does not hold: a row that left, and an item that is no
     row of this place (`SK31`);
  2. for each entry of the state, in order: a key the list lacks, `add R` with its wire, `after`: the row id of the
     entry before it in the state, `null` for the first; a key it holds, the patches of `SK17` when the value to
     write differs from the value written, **and none when it does not: that node and its readers are untouched**
     (a row that is the very object the mirror holds is not even walked);
  3. **one `reorder L` at most, last, and only if the rows that stay do not read in the same relative order in the
     list and in the state**; it carries the row id of every entry of the state. When one follows, the `after` of
     an `add` is still a row present at that point.

  So a rebuild writes what really differs and no more, as the sentence of `RC7` promised of Crafter's
  reconciliation; it is the sink that makes it.
- **SK14. `patch(patches)`.** Refused on a sink that is `unanchored`, kind `unanchored` (`SK25`, `SK27`). Each patch
  of `OUT2`, in the order the engine gave them; `key` is the segment read back from its RFC 6901 form:

| patch of `OUT2` | patches of the batch |
|---|---|
| `add { path: '/<seg>', value: row, after }` | `add R` with `valueWire(form(key, row), rowId(L, key))`, `after`: `rowId(L, after)`, or `null` |
| `remove { path: '/<seg>' }` | `remove R` |
| `replace { path: '/<seg>', value: row }` | a row that is an object: the patches of `SK17` between the value written and the value to write, all of them under `R`, none at `R`; a row that is a leaf: `replace R` with the leaf; in both cases nothing when the two values are the same |
| `move { from: '/<seg>', path: '/<seg>', after }` | `move R` to `/$limbo/<n>`, then `move /$limbo/<n>` to `R` with `after`: `rowId(L, after)`, or `null` (the form a free container emits, RC24; `n` is distinct in the batch) |
| `reorder { path: '', order }` | `reorder L`, its `order` the row ids in that order |
| `replace { path: '', value: number }` | `replace L` with the number |

  A member that stays may have its `move` and its `replace` in one call (`OUT3`, 1): both are written, in the
  engine's order. A `reorder` that comes with arrivals (`FB2`, ruling V3) is written last, as it came. **What the
  mirror cannot take is refused, kind `protocol`, before anything is staged**: a patch of another form; a `remove`,
  a `replace` or a `move` of a key the mirror lacks; an `add` of a key it holds; an `after` it lacks; an `order`
  that is not its keys, each once; a list patch on a number, and the reverse; **a key that two patches of the call
  name, but the `move` and the `replace` of one member that stays** (ruling P11: `IN1` gives one delta per key, and
  a row added then patched, or removed then added, in one batch is a batch that Crafter refuses). The engine sends
  none of them: it is
  how the sink says that the two disagree, and the build that follows mends it (`SK25`).
- **SK15. By terminal.** A `list`: its rows by `SK12` to `SK14`. A `count`, a `sum`: one number; `assign` then the
  `replace` at `''`. A `group`: a list as a `list` is, its rows through the form (`SK8`); a group whose key changes
  kind is one name for a patch (ruling Z1), hence one row id and one node that stays. A swap (`rechain`, section
  21): of the same family, an ordinary `patch` call (`RM6`); of another, an `assign`.
- **SK16. Nothing for nothing.** A call whose translation is empty stages nothing: the rows are the same once
  written (the form answers the same value; only a `$id` differed; a `Date` of the same time; `0` for `-0`). A
  commit with nothing staged makes no batch (`SK21`). **It is said of the translation of a call, not of the net
  change of a batch** (ruling P35, 2026-12-27): a `move` of a row to where it is, moves that undo one another and
  a `reorder` to the order in place are written as they came (`SK14`) and staged. The landing reads a step that
  changed nothing (`SK27`; `SK39`, 5).

## Below the row

- **SK17. Key by key** (`valuePatches(a, b, p, i)`: `a` is the value written before, `b` the value to write, `p` the
  path of the node, `i` its id). `b` is first read and judged whole (`SK5`, `SK6`); `a` was, when it was written.
  **`a` is read again here, and not judged** (ruling P7): the mirror keeps the row itself, not what was read of it
  (`SK20`). When `a` does not read as a value that was written (a `Map` put under one of its keys since, a getter
  that now throws, anything `SK6` names), the function throws a `ProjectionOutputError` of kind **`protocol`**,
  with no `reason` and no `at`, its `cause` what the read threw: never `unwritable`, which would name a place of
  the old value as a fault of the row being written. A fault of `b` comes first and wins. A row changed in place
  that still reads as a value gives a wrong difference, which nothing here can see (`SK35`). Then, by the kinds of
  the two (a string, a number, a boolean, a date, `null`, an object, a list of items of one kind):
  1. **two leaves of one kind**: nothing when they are the same (strings and booleans by `===`; numbers by
     `Object.is`, `0` and `-0` the same; dates by their time); otherwise `replace p` with the leaf, the date form
     for a date. `null` and `null`: nothing;
  2. **two objects**: `remove p/<k>` for each key of `a` that `b` does not give; then for each key of `b`, in its
     order: `a` lacks it, `add p/<k>` with `valueWire(b[k], i/<k>)`, `after`: the key before it in `b` (a key that
     holds `undefined` is no key, in `a` or in `b`), `null` for
     the first; both give it, this rule again at `p/<k>` with the id `i/<k>`. `$id` is no key (`SK10`);
  3. **two arrays whose items are of one same kind, `a` not empty: by position**, as Crafter follows the items that
     carry no name (RC20). For each `n` under both lengths: this rule again on the two items, at `p/<i#n, escaped>`
     with the id `i#n` (`SK11`: `i + '/~#' + n`). Then the items of `a` beyond the length of `b`, removed from the last; or the items of `b`
     beyond the length of `a`, each `add` with its wire, `after`: the id of the item before it. `b` empty: every
     item is removed and the list stays. **Two empty arrays: nothing** (ruling P5; the list stays, and keeps the
     kind it had, if it had one);
  4. **anything else: `remove p`, then `add p`** with `valueWire(b, i)`, its `after` that of a key that arrives
     (2). That is: two kinds that differ (RC17; `null` is a kind); two arrays whose items are not of one kind;
     and **an array that was empty and now holds items**: a list that held items keeps their kind once emptied,
     and the value written does not say what it held. **The two never share an id** (`SK11`, ruling P1): an object
     under the key `0` and the first item of a list are `i/0` and `i#0`.

  The top of a row is never removed by this rule: there `a` and `b` are two objects, or `SK7` applies. **The
  function holds it itself** (ruling P8): when rule 4 applies at `p`, the path it was given, it throws kind
  `protocol` and writes nothing; it has no `after` to give there, and a `remove` then an `add` of a row is what
  `SK4` forbids. A sink never asks for it: it writes a leaf row by `replace R` (`SK14`) and a change of kind of
  the rows by `SK7`. Nothing is
  patched at or under a node that the same batch added: an arrival is written whole (`API.md:352-354`); **so one
  row takes the patches of this rule once per batch at most**, which is the sink's to hold (`SK21`, ruling P11).
  **The order of the keys of a node is not promised** (a record carries no order, RC15): the keys an object keeps
  stay where they are, a new key stands after the key before it in the row, and a test reads keys as a set.
- **SK18. What a reader gains** (`OUT3`, at the grain of the field). Only what differs is written, and Crafter wakes
  only the readers of what was written (RC22): a reader of one key of a row is not woken by another key of that
  row; a reader of a row is not woken by another row; a reader of the order or of the length is not woken by a
  `replace`; a reader of `list.getById(id)` is woken by the arrival and by the leaving of that id and by nothing
  else; a row that only changes place wakes the readers of the places and of the order, not the readers of its
  keys. Inside an array of a row the grain is the position: an item inserted at its head rewrites the items after
  it, each key by key; the content is right, the economy there is that of a list followed by position.
- **SK19. What the sink does not do below a row.** It does not follow the items of an array by a `$id` they carry
  (`SK10`: no identity comes from a row), nor a list of leaves by value (Crafter's Myers, choice 60). Both would
  be a second reconciliation with a state of its own; position asks none. If a measure shows rows that hold long
  arrays, the lever is there, and it moves `SK17`, 3 alone.

## The flush: staged, then one batch

- **SK20. A call stages, and writes nothing.** `assign` and `patch` first translate the whole call: every value read
  and judged, every patch made. Then, if nothing threw, the patches join the pending batch of the output, after
  those already staged, and the mirror takes the call: for each key, the value now written (the engine's own row
  when the form is the default: a reference, not a copy). The container is not written, and not read but by an
  anchor (`SK31`). **All or nothing per call** (`AT1`): a call that throws stages nothing, and the mirror is as it
  was before the call.
- **SK21. `commit()`: one batch.** The owner calls it when the flush is over (`FL1`), outside any wake of the
  container. With nothing pending it answers `null`: no batch, no number, nobody woken. Otherwise it lands **all
  that every sink staged since the last commit, in the order of the calls**, as one Crafter batch, `{ id:
  container.batchId + 1, origin, patches }` (with `epoch` when the container's is not 0), by `land(batch)`, which is
  `owner.applyBatch` unless one is given (`SK24`), and answers that batch. It is one root transaction of the
  container (RC25). Two flushes before one commit are one batch: nothing is lost, and nothing asks for it.
  **A batch holds the patches of one call per sink at most, and a second call restages** (ruling P11, on the
  review of L3a; the first writing appended the second call to the first). Appended, the two make a batch that
  Crafter refuses, and with it every projection of the flush (`SK27`): a row or a place that the first call added
  and the second patches (`apply.ts:225`), a row or a key below it that one removed and the other adds, or the
  reverse (`apply.ts:235`, `:248`). It is not rare by design: a refused entry leaves a batch pending (`SK39`, 4).
  **Restaging**: when a sink that has patches in the pending batch is called, the call is taken as usual (its
  refusals, `SK14`; the mirror after it is the content of the projection); then, in place of the patches of the
  call, the sink reads the node at its place as an anchor does (`SK31`: the node did not move, nothing landed) and
  stages **what an `assign` of its content would write on that node** (`SK12`, `SK13`: the difference by key, the
  value written before read from the wire); its earlier patches leave the batch, those of the other sinks stay
  where they are. It is all or nothing as any call (`SK20`): if it throws, the batch and the mirror are as before
  the call. The sink stays `anchored`, and it knows the kind of the list in place, which is the kind it kept when
  its last batch landed (`SK7`): an empty list of its own is kept, not replaced as an anchor that knows nothing
  replaces it (`SK4`, 1). **The same remedy when the value written before cannot be read** (`SK17`,
  ruling P7: `valuePatches` threw `protocol` for it): the sink restages, with or without earlier patches, and that
  `protocol` is not a fault. So in one batch a sink has one translation, made against the node as it stands: no
  node is patched twice, added and patched, nor removed and added. **A row that an earlier call removed and this
  one brings back is found in the node, and keeps it** (`SK4`, 3; ruling P16): identity is judged at the commits.
  **The same holds across sinks**: the patches of a detached sink leave the batch when another sink anchors at
  its place (`SK32`, ruling P19). Cost: one hydration (shared, `SK31`) and the
  size of the projection, paid only by a flush that finds a batch that did not land, or a row changed in place.
  **The batch is legal, not canonical**: a replica takes it (`applyBatch`: the patches in order), and so does the
  copy of a source (`FD3`); it is not the batch that the emission rule would write for the same change (its
  phases, its minimal moves), and no reader of it may lean on that.
- **SK22. What a reader of the representation sees, and when.**
  - **During a flush, nothing.** The functions run, the sinks stage, the container does not move.
  - **At the commit, one step for all the projections of the flush.** `batchId` is one more. A listener of
    `subscribe` receives that one batch, as it is: it is the feed of a client's engine (`AR2`). The observers wake
    in **one phase**: a reader that read rows of three projections runs once, and never reads the `count` that a
    flush changed beside the `list` it has not changed yet.
  - Who wakes is `SK18`. A flush that changed no projection, or only into rows that are written the same, gives no
    batch and wakes nobody.
  - A projection that faulted shows what it showed, and the others advance (`SK25`, `SK26`).
- **SK23. Atomic, in two grains.** **Per projection and per flush**: the node takes the whole result of the
  projection, or nothing of it (`SK20`; `AT1`). **Per flush**: the batch lands whole or not at all (`applyBatch`
  changes nothing when it refuses, `API.md:339-340`): no reader ever sees half a flush, of one projection or of
  several. Across projections there is no all-or-nothing: one that faults does not hold the others back (`SK26`).
- **SK24. With the part that the transformation writes** (V6 of `RAVIOLI-NEXT.md`). Today the owner writes that part
  by `owner.reconcile(entry)`, a root transaction of its own (RC13). A chain in which that part and a projection
  both changed is then two transactions: two batches, two wake phases, and between them a reader sees the one new
  and the other not yet. V6 (Daniel, 2026-12-20: one transaction, the readers woken once per chain) holds for each
  half and not for the pair. **That is a defect, and not a state in which anything ships** (ruling M3, on the
  relay's instruction of 2026-12-26; the first writing of this clause left it to L4, because a representation
  that mixes the two exists only with the part "API"). It is **`OPEN(N13)`**, and it is closed in this lot: the
  joint write is asked of Crafter now (`SK37`), the output lands a chain by it (`SK38`, `SK39`), and a named test
  holds the defect in sight until both are there (`SK40`). The lots L3a to L3c neither need it nor wait for it:
  `commit()` lands by `owner.applyBatch`, and `commit(land)` stays what it was, a landing given by the owner and
  judged by the number of the container alone (`SK27`).

## Errors and faults

- **SK25. A sink call that throws** (inside the flush). It throws a `ProjectionOutputError`: `unwritable` (`SK6`,
  `SK7`: the row is the developer's); `no-place` (`SK31`); `unanchored` (`SK14`); `protocol` (`SK14`); `lifecycle`
  (`SK32`); or what a `form` threw, or a getter of a row (`SK5`, ruling P10), as it was thrown: the sink wraps
  neither, and such an error names no row. (The `protocol` of a value written before that cannot be read is not
  thrown: the sink restages, `SK21`.) **The effect is `AT3`, as it stands**: one `Fault` of kind
  `sink`, with `stage: null` and `key: null` (ruling T3), its `error` the very error, **which names the row**
  (`error.key`, `error.at`, `error.reason`); the projection is `invalid` and has the line `fault`; nothing of the
  call is staged (`SK20`), so its node and the readers of its node are as they were; the other projections land.
  The next flush builds it (`AT5`): an `assign`, written by `SK13`, only what differs. A row that is still
  unwritable faults again at each flush, reported each time.
  **For the report** (`RP3`): a fault of kind `sink` whose error is `unwritable` is the developer's, and has a code
  of its own, `PROJECTION_ROW_NOT_WRITABLE` (a provisional name, `NM3`), with the key, `at`, the value and a
  remedy; every other error of this part is `PROJECTION_INTERNAL`.
- **SK26. `OPEN(Q22)`: built on its default.** When a projection faults, **that projection alone keeps the content
  of before, and the rest of the representation advances**; the error is published, never swallowed; the
  projection is rebuilt at the next flush. Question 4 of those asked of Daniel on 2026-12-25 is still his; **the
  default is the working ruling since the relay of 2026-12-26** (M2, `S8`): the tests and the code of L3 are
  written on it, and it is shown to him before any merge. The
  other answer (the whole representation stays at the step before) moves one rule and no other: `commit` is
  withheld while a projection of the output is `invalid`, the pending batch growing until a flush with no fault.
- **SK27. A commit that does not land.** After `land(batch)`, by the number of the container:
  1. it returned, and `batchId` is the batch's: landed;
  2. it threw, and `batchId` is the batch's: **landed**. What was thrown is a reader's of the representation (a
     container with no `onError`, RC26; `apply.ts:51-52`). `commit` throws it as it is; the mirrors stand;
  3. it threw, and `batchId` did not move: **nothing landed, for any projection** (`BAD_PATCH`: a node is not what
     a mirror says, because something else wrote a place, `SK34`, or by a defect of the sink; `BATCH_GAP`). The
     output resets itself (`SK33`) and `commit` throws a `ProjectionOutputError` of kind `commit`, its `cause` the
     error;
  4. it returned, and `batchId` did not move: `commit` was called while the observers of the container woke, and
     the batch waits in Crafter's queue (`apply.ts:35-38`). The output resets itself; kind `reentrant`.

  **A batch whose net change is nothing is case 1** (ruling P35, 2026-12-27; the moves of `SK16`):
  `owner.applyBatch` moves the number to the `id` of the batch it took, whatever that batch changed
  (`core.ts:1112`, `:1267`), and the listeners receive it as it is. So 4 is a queued write and nothing else, and
  the check by the number alone stands here, where `SK39`, 5, needs the note of `SK38`. A `land` given by the
  owner (`SK24`) owes the same: the number at `batch.id` once it landed.

  In 3 and 4 the engine is ahead of the nodes: its projections are `live` and their sinks returned. **The remedy
  is the owner's: the engine's `reset()`** (the adapter's, `AD2`). The next flush builds every projection; each
  sink anchors on the node in place (`SK31`) and writes what differs; the rows that stay keep their nodes. Without
  it a sink heals alone at the first change of its projection (its `patch` is refused, `SK14`, which is a fault,
  then a build), and a projection that does not change stays one flush behind. It is never the developer's fault
  (`PROJECTION_INTERNAL`), it is always thrown, and no call is added to the engine for it.
- **SK28. Misuse**, thrown at once to the caller: `place` (`SK1`); `lifecycle`, for an `assign` or a `patch` on a
  detached sink (`SK32`; ruling P13: not for `detach()`, nor for a read); `reentrant`, for `commit` or `reset` called while a sink of this output is inside a call (from a
  `form`), **and for `assign`, `patch` or `detach()` of a sink called from inside a call of that very sink**
  (ruling P20: a call that finds its sink detached half way would anchor and stage for a detached sink, against
  P13). A `form` may detach another sink, or make one. **And `reentrant` for `assign` or `patch` of any sink of the
  output, `commit`, `commitWith` or `reset`, called while `commitWith` runs the owner's `entry`** (ruling P34;
  `SK38`): the reads, `detach()` and `output.sink()` stay allowed there, as from a `form`.
  **And `reentrant` for `commitWith` called while a transaction of the owner's container is open** (AM18, B2;
  `SK38`): judged first, with the misuses of this clause, before `no-joint`. `commit()` is not changed there:
  Crafter refuses its `applyBatch`, which is kind `commit` already.

## Lifecycle

- **SK29. The states of a sink.**

| state | means | leaves it by |
|---|---|---|
| `unanchored` | it knows nothing sure of what stands at its place: it was just made, or the output was reset (`SK33`) | an `assign` that does not throw: `anchored`; `detach()` |
| `anchored` | its mirror is the node as the pending batch will leave it | `output.reset()`, a commit that does not land (`SK27`): `unanchored`; `detach()` |
| `detached` | final | |

- **SK30. Along the life of its projection** (`LC1`):
  - **defined** (`unbuilt`): the sink is made, `unanchored`. Nothing is written and nothing is read; the place is
    the owner's (`SK3`);
  - **the first build**: `assign`. The sink anchors (`SK31`) and writes the whole, or the difference with what it
    adopts (`SK12`);
  - **`live`**: `patch` calls (`SK14`);
  - **`invalid`** (a fault, a load, `reset()`, an internal error, a divergence): the sink is not called and the node
    holds what it held. Then the build: an `assign` on an anchored sink, written by `SK13`. So a `reset()` of the
    engine, which rebuilds everything, changes in the representation only what differs, and kills no row that
    stays;
  - **`lost`** (no collection at the path of the source): the sink is not called (`FL3`), so **the node keeps the
    rows of the last flush**, until the source is back (a build) or the owner decides otherwise. Emptying it is one
    `assign({ $list: [] })` that the owner makes itself on the sink, and the mirror follows; whether Ravioli does
    is the part "API";
  - **a swap** (`rechain`): `SK15`;
  - **`dispose()`**: the engine calls the sink no more (`LC7`); the owner detaches it (`SK32`).
- **SK31. The anchor: the node in place is the judge.** An `assign` on an `unanchored` sink first reads what stands
  at its place, from `wireAt(container.getHydration().state, <the path of the parent>)`: what is not the wire of a
  free object there is `no-place` (the owner took the parent away). **The parent is reached by keys only**
  (ruling P15): the walk goes from the root one segment at a time, and each step starts from the wire of a free
  object (a record that is no list, no map, no set and no date) and takes what one of its keys holds. `wireAt`
  alone is not that walk: it passes an item of a list by its id and an entry of a map by its key (`core/wire.ts:39-50`),
  and would find a free object inside an item. A step that starts from anything else, or finds nothing, is
  `no-place`: a place inside an item of a list is refused here (`SK1`), each time the sink anchors or restages.
  Then, at the key: nothing; a number; a list; or
  anything else (`SK12`, last row). **A list is adopted when it holds one item at least and its items are of the
  kind of the rows of the state** (of any kind, for a state with no row): each entry whose `$id` is `rowId(L, k)`
  for some `k` is the row `k`, in the order of the list, and the value written for it is read from its wire as
  `FN2` reads an item (a date in its form; the `$id` members are no keys, `SK10`); every other entry is an item
  that is no row of this place, which `SK13` removes. A list that is not adopted is replaced. **One hydration at
  most between two calls of `commit`**, shared by the sinks that anchor or restage (`SK21`) in that flush: the owner writes nothing
  between the first sink call of a flush and its commit (`SK34`). So a sink never writes on a memory it cannot
  trust, as the copy is the judge for the feed (`IE1`), and a recovery keeps the identity of every row that stays.
  **Cost: `getHydration()` builds the wire of the whole representation** (`OPEN(N5)`, as in `AD3`): it is paid at a
  first build and after a reset, never on the path of a `patch`.
- **SK32. `detach()`.** The sink writes and reads nothing more. What it staged stays staged, and lands with the
  batch. **The node stays where it is, with what it holds**: an ordinary part of the representation, which the
  owner's next `reconcile` keeps or lets go by what its entry gives (`carried()` now answers `undefined`). Every
  later **call that writes** on the sink, `assign` and `patch`, throws `lifecycle`; `detach()` does nothing.
  **What is read of a detached sink is answered and never throws** (ruling P13): `carried()` answers `undefined`
  (`SK34`), `state` is `'detached'`, `place` is its place and `family` is what its last `assign` left. *Why
  `carried()` does not throw*: an owner builds its entry by asking each sink it holds, and a throw there would
  read as an entry that failed (`SK39`, 4) when the answer is plain: the place is the owner's again. The place may
  be given to another sink, which anchors on what stands there.
  **A place has one translation in a batch, whoever the sink** (ruling P19, on the review of L3b). What a
  detached sink staged lands with the batch, as said, **unless a sink anchors, before that batch lands, at a
  place equal to, under or above its own: the patches of the detached sink then leave the batch**, with the call
  that anchors and all or nothing with it (`SK20`: if that call throws they stay, and land). The new sink reads
  the node in place, on which nothing of the old patches is written, and stages the difference with its own
  content: for the node, the old sink's last flush never was. *Why*: the two translations are made against the
  same node, and put end to end they add a row twice, or remove what the first added (`free.ts:775`,
  `apply.ts:235`, `:248`): a `BAD_PATCH` at the commit, which is the flush of every projection (`SK27`). *Why not
  refuse the place until the commit*: a batch may wait for several chains (`SK39`, 4), and a projection disposed
  and defined again in between must not be an error. The sink that takes the place knows nothing of the list in
  place but what it reads: an empty list is replaced, as at any first anchor (`SK31`).
  **`detach()` called from inside a call of that very sink (from its `form`) is `reentrant`** (`SK28`, ruling
  P20): the sink is not detached, and the call goes on if the `form` catches the error; if it does not, the call
  throws it and has staged nothing.
- **SK33. `output.reset()`.** The pending batch is dropped; every sink that is not detached is `unanchored`; nothing
  is written. It is what a commit that does not land does by itself (`SK27`), and the owner's call when it wrote a
  place itself (`SK34`). It is half of a recovery: the other half is the engine's `reset()`, which makes every
  projection give an `assign`.

## With the owner, cost, and the sentences of the part "Engine"

- **SK34. The place is the sink's alone: what the owner's entry gives there.** `owner.reconcile(entry)` writes the
  whole root (RC13): a key that its entry lacks disappears (RC15), and a list given as an array is reconciled
  against the rows (RC20). So **at each place whose `carried()` is not `undefined`, the entry gives `carried()`**,
  which is what stands at the place, read from `container.root` down the keys of the place: for a list, **the
  `List` itself** (an instance: RC14, "that very node, its content not touched"; a collection given to the key that
  holds it is nothing to write, `packages/crafter/src/free.ts:626-628`); for a number, that number. And the entry
  keeps an object at every key down to the parent of the place (an object with no `$id` is the object in place,
  RC19). With that a reconcile writes nothing at or under a place, at a cost that does not depend on the size of
  the projection. `carried()` is `undefined` **until the place is the sink's** (`SK3`), and once the sink is
  detached: the entry gives what it likes there, and the first `assign` replaces it (`SK12`). **The place is the
  sink's once a batch of it has landed, or once it has anchored on a node that it keeps** (ruling P18, on the
  review of L3b): a sink made at a place that already holds its rows (a new sink after a detach, `SK32`; a new
  output on a container that was written before) adopts them, stages nothing when they are right, and no batch of
  it ever lands for that; with "once a batch has landed" alone it carried nothing, the owner's next entry left
  the key out, Crafter let the `List` go (RC15), the readers saw the rows vanish, and the next `patch` of the sink
  was a `BAD_PATCH` that failed the flush of every projection (`SK27`). The same for a number that is found
  equal. Where the anchor finds what it does not keep (nothing; a leaf, an object, a list that is not adopted,
  the other family), the place is the owner's until the batch lands, as before. An adoption whose difference is
  staged and has not landed carries the node in place: it is the node the pending patches are written for.
  **Before its first `assign` a sink carries nothing**: an owner that reconciles before the first flush of a new
  sink and wants the rows in place kept gives them itself. (**Inside a joint landing a
  batch that is landing counts as landed**, `SK38`: the entry is asked for after the patches, and carries what
  they left.) A sink that is `unanchored`
  after batches of it landed still carries what stands there: a recovery lets go of no row.
  **An entry that gives anything else at a place writes behind the sink.** It is not detected in general: a later
  batch may fail (`SK27`), or a row may read wrong until it is written again. The remedy is `output.reset()`, then
  the engine's `reset()`. Building that entry is Ravioli's, with the part "API", and a test of L4 pins it.
  **Order in a chain**: the owner's `reconcile` comes before the flush, or after the commit; never between a flush
  and its commit. **With L3d it comes inside the commit**: `commitWith(entry)` is the one write of a chain
  (`SK38`), and an owner that has a transformation makes no `reconcile` of its own beside it, but the recovery of
  `SK39`.
- **SK35. Cost, and what the measure reads.** Per `patch` call: its patches; one walk of each row that arrives or
  is replaced (`SK17`: of the order of what the cut paid to compare it, `EQ1`); for a `reorder`, the size of the
  projection, as the engine paid. No walk of the list, no read of the container (**but one read of `root` by
  keys when the call writes the place whole**, ruling P21: a path that already costs the size of the
  projection). Per `assign`: the size of the
  projection, and one hydration when the sink anchors. Per commit: one `applyBatch`. **Memory: the mirror, one
  entry per member** (its key and the value written), and nothing kept per value below a row. **A row is not
  changed once handed out** (`IN3`): the mirror reads it again at its next `replace`, and a row that a developer
  wrote into afterwards gives a wrong difference (the part "Safeguards" freezes or checks it; an anchor mends it).
  **So a replaced row costs two reads, the row written before and the row to write** (ruling P7), as the cut read
  both to compare them (`EQ1`); when the row written before no longer reads as a value, the sink restages
  (`SK21`). **The lever, if the measure of L3c shows the second read**: the mirror keeps what it read of a row in
  place of the row (one read per replace, a row changed in place can no longer mislead, and a copy of every row in
  memory). It is not taken now: the memory of the mirror is the first thing that measure reads, and `IN3` is held
  by the part "Safeguards".
  **The end-to-end measure and its gate are the plan's** (`IVM-2.0-PLAN.md`, "L3": V against R, cases A to K), run
  on the PC of `ME0`, with the lot L3c. What this design adds to read there: the memory of the mirror per member
  (if it weighs, the lever is the row of before handed beside the patches, `OUT2`, last paragraph of its ruling);
  the hydration of a first build, with the size of the rest of the representation; case I (a projection as large
  as its source) with a `reorder` at each step.
- **SK36. How the sentences of the part "Engine" read now.** The text of that part is not edited.
  - `AT3`, "L3 rolls its nested transaction back": there is none; a sink call that throws has staged nothing
    (`SK20`). Section 16, E6, "the nested transaction is L3": the two grains of `SK23`.
  - `FB3` and `RC7`, "Crafter reconciles it by `$id`": the sink writes the difference by key (`SK13`); Crafter's
    reconciliation is the oracle of the tests.
  - `AT6`: `SK26`. `KY3`: `SK9`, `SK10`.
  - `OUT2`, "the row of before beside the patches": this sink keeps its content and does not need it.
  - `FL3`, the column `patches` of the report: the patches the engine handed, not those of the batch.
  - `DS3`, `flush(date)`: the sinks of an output do not read `date`. The representation has its own numbers, and
    `commit()` answers the batch, which is what ties a step of the model to a batch of the representation.
  - **The six clauses kept open for L2c** (`RM3`, `RM5`, `RM6`, `RM7`, `RC9`, `RC10`): L3 closes none and asks
    nothing of them. For `RM6` a swap is a `patch` or an `assign` like another (`SK15`). For `RM7` a sink that
    throws on a swap leaves in the node the content of the chain of before, until the build with the new chain
    lands. For `RC9` and `RC10` the check runs in the engine once the sink call returned, that is after the
    staging and before the commit: it compares the engine's content with its recomputation and reads no node; a
    divergence gives an `assign`, written by `SK13`. That the node holds the content is the oracle of L3's own
    tests, below.

## The joint write (lot L3d; ruling M3)

**Ruled 2026-12-26 on the relay's instruction: a reader of the projections and of the part the transformation
writes wakes once per chain, and that is owed by L3, not by L4.** A working ruling: provisional, reversible, to
show Daniel before any merge. **The joint write can be moved into this lot**: what it asks of Crafter is one
method on a path the sinks of L3 already exercise, and the test that shows the defect needs no Ravioli, only an
owner written by hand. What L4 still owes is the call from Ravioli's chain and its own test of it (`SK40`).

- **SK37. What is asked of Crafter: one method of the owner of a free container** (`OPEN(N13)`). The name is
  provisional and Crafter's to settle, with its rule in `API.md`, under Crafter's own lot, tests and review (D8:
  the milestone touches Crafter through reviewed public entry points; this is one more).

  ```ts
  interface FreeOwner<T> {
    reconcile(entry: T): void
    applyBatch(batch: Batch): void
    writeStep(patches: Patch[], entry: () => T): void
  }
  ```

  1. **One root transaction of the container**, and RC13 in all that this clause does not name: called while the
     observers of the container wake it is queued and runs after the phase; from the function of a computed it
     throws `TRANSACTION_IN_COMPUTED`; it returns nothing. **A queued call that is refused goes to the
     container's `onError`** (default `console.error`), as any queued transaction that throws (T26 of `API.md`;
     ruling P26): its caller got `undefined` and is thrown nothing, the step is undone whole (point 4), and the
     outcome is read at `batchId` after the phase.
  2. **First the patches, in order**, judged as `applyBatch` judges those of a batch (the forms of RC25; and the
     applier-side rule of section 3 of `API.md`: the limbo empty at the end, no node id removed and added again,
     nothing at or under a node the same call added; ruling P32: this named RC25 for all of it). **`patches` that
     is not an array is `BAD_PATCH`**, and `entry` is not called (ruling P32). They carry no `id` and no `epoch`:
     this is a step of the container, which takes the next number, not a batch received. **An empty list is
     allowed** (ruling P28): the step is then the entry alone, as `reconcile(entry())` with `entry` asked for
     inside the transaction.
  3. **Then `entry()` is called, once, and the root takes the content of what it answers**, as by `reconcile`
     (RC13 to RC22). A read of the container made inside `entry` sees the content as the patches left it, and a
     collection read there and given back at the key that holds it is nothing to write (RC14;
     `packages/crafter/src/free.ts:626-628`).
  4. **All or nothing.** A patch that is refused, `entry` that throws, an entry that is refused: the transaction
     is undone whole, no batch, no number, nobody woken. **When a patch is refused `entry` is not called**
     (ruling P27): the patches are judged whole, the limbo included, before it is asked for. **What the patches
     throw is `BAD_PATCH`** (the wrap of `apply.ts:50-55`, here around the patches alone and inside the
     transaction, so that it holds for a queued call too). **What `entry` throws is thrown as it is, whatever it
     is, a `CrafterError` of code `BAD_PATCH` included; the refusal of its content is thrown as it is, and is
     never `BAD_PATCH`** (ruling P25). So the caller knows a refused patch by two things together: the code is
     `BAD_PATCH`, and its `entry` was not called (`SK39`).
  5. **One batch, built by the emission rule from the net change of the whole step** (RC24): it is not the patches
     given. The listeners receive that batch, and its inverse is built the same way when asked. A step whose net
     change is nothing gives no batch and no number.
  6. **One wake phase**, after the commit (RC22, RC26): a reader of a key the patches wrote and of a key the entry
     wrote runs once.
  7. **Ids.** A node that a patch adds has the ids of its wire; a node that the entry makes is minted as by any
     reconcile (`<origin>:<key>:<rank>`, RC18). **The key is that of the joint step, `batchId + 1`, and the ranks
     start at 0: the patches mint nothing** (ruling P24).
  8. **Not asked**: more than one entry, patches after the entry, a transaction of the owner with a function of
     writes (RC30 keeps "a transaction of the owner that holds more than one reconcile" as not built). An entry
     that names by `$id` a node the patches of the same call added or removed is reconciled against the content
     the patches left, and no test of this document leans on it. **A write of the owner made from inside `entry`**
     (`reconcile`, `applyBatch`, `writeStep`) **is not specified** (ruling P32): `entry` reads, and answers.
     **Nor is a `writeStep` called while a transaction of the container is open** (AM18, B2). Today it is a
     nested level (`core.ts:548`): the function runs at once, `entry` is called, and no batch and no number
     come until the outer step commits, or never if it is undone. No rule of Crafter's says it, and the
     output does not lean on it: `commitWith` refuses before it calls the method (`SK38`).

  **Why the patches come first, and the entry as a function.** A sink translated its calls against the container
  as it stands (its mirror, or the node read at the anchor, `SK31`): its patches must meet that very content. A
  reconcile takes any entry on any content. And the entry must carry at each place what the patches leave there
  (`SK34`): for a first build that `List` does not exist before the patches, and a number carried from before
  would write the old number back; so the entry is asked for inside the transaction, after them. The other order
  fails on an ordinary chain: an `add L` names in `after` a key of the parent read at the anchor, and an entry
  that lets that key go in the same step makes the patch a `BAD_PATCH`.

  **What it touches in Crafter** (read at `9adfb4b`, not run):
  - **Code: `packages/crafter/src/index.ts`, plus three lines of `free.ts`** (rulings P31 and P32; this said
    "`index.ts` only", then "one line of `free.ts`"). In `index.ts`, of the order of 20 lines: the member of
    `FreeOwner` (`:241-246`) and its body beside `reconcile` (`:315-321`), which is `core.transaction` around
    `core.applyPatches(patches)` then `core.freeReconcile(entry())`, with the wrap of point 4 around
    `applyPatches` alone, inside the function of the transaction (rulings P25, P26), and the check that
    `patches` is an array (ruling P32). In `free.ts`, **a collection that leaves its key is released once**:
    `freeRelease` (`:560`) drops it with no test of the step, so that a collection the patches of the step made
    and the entry lets go is dropped as any other (the differential found it); and `freeCollKey` (`:629`, `:638`)
    releases the collection in place only when its kind code is that of the entry's value, the relayout having
    released it otherwise (the core review asked for it: no scan per release).
  - **The step is not changed.** No line of `transaction`, `rootStep`, `prepare`, `seal` or `wake`
    (`core.ts:531`, `:1040`, `:1062`, `:1226`, `:1256`) moves: the joint write is a root transaction like a
    reconcile, which builds its batch and wakes once.
  - **What is new is a path, not code: the emission after applied patches.** `applyPatches` (`apply.ts:67`) has
    one caller today (`apply.ts:49`), always in the step of a batch received, where `prepare` builds no batch
    (`core.ts:1093-1094`). In a joint step the emission (`core.ts:1096`) reads for the first time what the
    replica's writes left (`freeBuild`, `freePut`, `freeTake`, `free.ts:760-809`; `fromWire` with the ids of the
    wire; the moves through the limbo; the cell written at `apply.ts:398-402`), with the writes of a reconcile
    after them on the same nodes (two layouts of one object in one step). Those writes go through the kernel's
    own primitives (`putSlot`, `insertCell`, `removeCell`, `setLink`, `attach`), so it is expected to hold. **It
    is the risk of the lot**, and a differential pins it (below).
  - **The hold is neither a route nor touched.** A held step withholds its batch from the listeners, and its
    observers wake at its commit all the same (`hold.ts:107`): two steps, held or not, are two wake phases. And a
    free container has no `hold` (RC12, RC29; `hold.ts` drives a container with a schema only).
  - **`API.md`**: RC12 names three writes of the owner where it names two; RC30 keeps its list; the rule and its
    choice are Crafter's to number.

  **The tests asked of Crafter's lot** (its files and its titles): one batch and one reader run for a patch and
  an entry that both change something, the reader never seeing one without the other; the content, the order and
  the ids equal those of a twin that took `applyBatch` then `reconcile`, **the ids up to the step key of what the
  entry minted** (the twin's reconcile is its second step: `batchId + 2` there, `batchId + 1` here, the ranks
  equal; ruling P24); **after each joint step a replica fed by
  `subscribe` has the hydration of the source, ids included, and the inverse replays, on each form of RC24 and
  on random draws** (the differential of the emission); **the twin and the replay of the inverse are compared
  without `$keys` on a `$map` that is empty** (ruling P31: a kind of keys that the patches fix and the entry
  empties in the same step is not fixed, where the twin, which commits between the two, keeps it; and an inverse
  does not unfix a kind; the replica is compared whole); **a collection that the patches add and the entry lets
  go in the same step is dead at the commit, with its objects** (ruling P31); **a collection that leaves its key
  is released once, an object of it named at a key read before being alive at its new place; a live list of
  numbers given at a key that holds another collection leaves that one dead; `patches` that is not an array is
  refused as a patch is** (ruling P32, which also asks a case of the bench, `collkinds`, under G4 (c) of
  `API.md`); `entry` reads what the patches left, and a list that a
  patch of the call added, given back at its key, is nothing to write; a refused patch leaves nothing, of the
  entry either, and `entry` was not called (P27); a refused entry leaves nothing, of the patches either, and its
  code is not `BAD_PATCH`; `entry` that throws, the same, what it threw being the very value, a `CrafterError` of
  code `BAD_PATCH` among them (P25); queued while the observers wake, and a queued call that is refused, by a
  patch and by its `entry`, to `onError` (P26); `TRANSACTION_IN_COMPUTED`; a net change of nothing, no batch and
  no number; an empty list of patches, with an entry equal to the content and with one that changes something
  (P28).

  **Size and risk.** Crafter: about 20 lines of `src`, a dozen tests, one rule of `API.md`. The risk is low in
  what the method does and **medium in the emission after applied patches**: if the differential finds it wrong,
  the mend is in Crafter's emission or in its free writes (`emit.ts`, `free.ts`), a change of its core with its
  own review, and L3d waits for it with `SK40` red. No hot path of Crafter gains a line. **The differential
  found it wrong in the free writes, not in the emission: the release of a collection in `free.ts`, three lines,
  rulings P31 and P32** (the line of P31 scanned the collections dropped in the step at each release; the core
  review had it replaced before the commit).
- **SK38. `output.commitWith(entry)`: the one write of a chain.** For an owner whose representation has a part
  written by the transformation. It calls it when the flush is over, as `commit` (`SK21`): outside any wake, and
  never while a sink is inside a call (`reentrant`, `SK28`). `entry` is a function that answers the owner's entry,
  `carried()` at each place (`SK34`). **`entry` reads and answers: a sink call that writes, `commit`, `commitWith`
  and `reset` are `reentrant` while it runs**, on both paths below (ruling P34; `SK28`). The error that `entry`
  lets out is its own fault (`SK39`, 4).
  **Called while a transaction of the owner's container is open (`activity` is `'transaction'`), `commitWith`
  throws kind `reentrant` at once, whatever is pending** (AM18, B2): `entry` is not called, nothing is read,
  taken or written, the pending patches and the mirrors stand, the sinks stay `anchored`. It is judged first,
  with the misuses of `SK28`: the order is `reentrant`, then `no-joint`, then the rest. *Reason*: there
  `writeStep` is a nested level, which calls `entry` and moves no number, and since ruling P35 that read as a
  landing that changed nothing; the outer step undone, the patches were undone with it and nothing told the
  output. Before P35 the same call was `reentrant` with a reset: a loud refusal had become silence. **It is
  outside the contract twice** (`SK1`: one output per container, so no second output lands inside the step
  of the first; `SK37`, 8) **and no path of Ravioli reaches it**: its `entry` only reads (choice 105), and it
  lands at rest or makes the landing wait (`DV25`). `waking` is not changed: it stays case 5 of `SK39`, with
  the refusal of ruling P33. An owner whose container gives no `activity` is not judged (`SK2`).
  - **Nothing pending**: `owner.reconcile(entry())`, and it answers `null`. One transaction, the transformation's
    part alone; what it throws is thrown as it is.
  - **Patches pending**: the batch of `SK21` is made (`id`, `origin`, `epoch`, the patches in the order of the
    calls) and landed by **`owner.writeStep(batch.patches, entry)`**: one root transaction, one batch for the
    listeners, one wake phase for the readers of the rows and of the rest. It answers the batch it made, and
    `null` when the step ran and changed nothing (`SK39`, 5; ruling P35). **The
    batch the listeners receive is Crafter's own for the step** (`SK37`, 5), which holds the change of the entry
    too; the two have the same `id`, and the one answered says what the projections wrote. **The function given
    to `writeStep` is the output's own, around the owner's `entry`: it notes that it was called** (ruling P25),
    which is the moment the patches are applied, and what `SK39` reads to tell a refused patch. **It works only
    while that `commitWith` runs** (ruling P33): called once it is over (Crafter had queued the step, `SK39`, 5),
    it calls nothing of the owner and throws kind `reentrant`, so that the queued step is undone whole.
  - **While `entry` runs, a sink that has patches in the batch being landed carries as a sink whose batch has
    landed** (`SK34`): `carried()` reads the root as the patches left it, so the `List` of a first build and the
    new number of a `count` are carried, and the reconcile writes nothing at or under a place.
  - **An owner with no `writeStep`**: a `ProjectionOutputError` of kind `no-joint`, thrown before anything is
    written; the pending batch and the mirrors stand. **At every call, with nothing pending too, and before
    `entry` is called** (ruling P33; the order is `reentrant` of `SK28`, then `no-joint`, then the rest). **The
    output never lands the pair in two transactions**: there is no such fallback, in this method or beside it.
  - An owner with no transformation part keeps `commit()`. One owner uses one of the two for the life of its
    output but in the recovery of `SK39`.
- **SK39. A joint landing that does not land.** After `owner.writeStep`, by the number of the container, as
  `SK27`:
  1. it returned, and `batchId` is the batch's: landed, the patches and the entry;
  2. it threw, and `batchId` is the batch's: **landed**; what was thrown is a reader's (RC26), thrown as it is;
     the mirrors stand;
  3. it threw `BAD_PATCH`, `batchId` did not move, **and `entry` was not called** (the note of `SK38`; ruling
     P25: a refused patch never calls it, `SK37`, 4): **a patch did not apply, and nothing landed, of the entry
     either.** The output resets itself (`SK33`) and throws kind `commit`, its `cause` the error. The remedy is
     the owner's and has one act more than in `SK27`: **it lands its entry alone, `owner.reconcile(entry())`**, so
     that a defect of the output never holds the transformation's part back (a sink that is `unanchored` still
     carries, `SK34`); then the engine's `reset()`; the next flush builds and lands by `commitWith`. In such a
     chain a reader of both may run twice: it is the one case, it is `PROJECTION_INTERNAL`, and it is always
     thrown;
  4. it threw anything else, **or `entry` was called**, and `batchId` did not move: **the entry is at fault**
     (Crafter refused it, or `entry` threw, whatever the code: a `BAD_PATCH` that `entry` itself threw is here,
     ruling P25; `SK37`, 4). Nothing landed. **The patches stay pending, the mirrors stand and the sinks stay
     `anchored`**; the error is thrown as it is (for Ravioli it is the error of V21, told as V21 says). The
     patches land with the next `commitWith` that succeeds, in one batch with what the flushes between staged
     (`SK21`: a sink that is called again in them restages, ruling P11; one that is not keeps its patches). So **the representation is whole as it was, the rows included** (`S13`), and when it moves it
     moves once. The same holds when the transformation itself failed and the owner has no entry to give: it
     does not call `commitWith`, and the pending batch waits. The pending batch then grows with the changes of
     the chains that fail; an owner that wants the rows shown without the rest calls `commit()`, which is its
     choice and leaves V21 true of the transformation's part only;
  5. it returned, and `batchId` did not move. **Two things read so, told apart by the note of `SK38`, as 3 and 4
     are** (ruling P35, 2026-12-27; this point read both as a queued write, and said that no sink stages a step
     whose net change is nothing, `SK16`: one does, by its moves):
     - **`entry` was not called**: `commitWith` was called while the observers of the container woke
       (`reentrant`), as `SK27`, 4; the output resets itself. **The step that waits in Crafter's queue lands
       nothing** (ruling P33): when it runs, after the phase, the function of `SK38` throws kind `reentrant`,
       Crafter undoes the step, the patches with it, and the container's `onError` receives that error. The
       container is as the wake left it;
     - **`entry` was called: the step ran, and its net change is nothing** (patches that leave every row where it
       is: a `move` of a row to where it is, moves that undo one another, a `reorder` to the order in place; and
       an entry equal to the content). Crafter has no batch for such a step, and its number stays. **It is a
       landing that changed nothing**: nothing is thrown, no listener receives a batch, nobody wakes, and
       `commitWith` answers `null`. The sinks are as after any landing: `anchored`, nothing pending, the mirrors
       standing; the next landing takes the number that this one did not. **This reading is made of a root
       step only** (AM18, B2): inside an open transaction of the container a nested `writeStep` also calls
       `entry` and moves no number, and it is not a landing; `commitWith` never gets there, since it refuses
       first (`SK38`).
- **SK40. The named test, and the rule of release.**
  - **The test**, in `out-joint.test.ts`, under this very title: ***"SK40: a reader of a projected row and of a
    field written by the transformation function wakes once per step"***. A real free container whose input
    gives a field `title`; a sink at `/open` that holds the row `t1`; an `autorun` of the container that reads
    `root.title` and a field of the row `/open/t1`, counted. One step changes both: a `patch` that replaces the
    row, and an entry with another `title` that carries the place, landed by `commitWith`. **The reader ran once
    more, exactly; in that run it read the two new values; `batchId` moved by one; a listener received one
    batch.**
  - **It is written with the tests of L3b** (the stub of the surface has `commitWith`, inert: it lands nothing and
    answers `null`), so it is red on its own assertion from the first test commit of the sink. **It is alone in
    its file until the test commit of L3d** (ruling P17): the file has one test and one red, which a report reads
    at a glance; the other cases of `out-joint` name Crafter's method and tell its codes apart, which Crafter's
    lot settles first. (On the stub it is red on the read of a row that no sink wrote, which section 19 allows;
    from the code of L3b on it is red on its first `expect`: one run where two are asked.) **It stays red
    when L3b and L3c land**: it is the one file of L3 allowed red then, and each of their reports says so. It
    turns green with L3d and by nothing else.
  - **It is never skipped, marked `todo`, deleted, nor rewritten to expect two runs or to land by two
    transactions.** A change of its title or of its assertion is a ruling of the arbiter, written here.
  - **No version ships while it is red.** Nothing of `packages/projections` is published, tagged or merged into
    `release` or `master`, and no version of Ravioli in which a representation can hold a projection, while (a)
    this test is red, skipped or absent, or (b) **its twin of L4** is: the same sentence through a Ravioli
    instance (a model, a transformation function, a projection declared by the public API, one chain that
    changes both, a reader of both counted), which the contract of L4 owes as its first test, with the call of
    `commitWith` from Ravioli's chain (`factory.ts:540-548` today). A merge between the working branches of the
    milestone is not a release. The release checklist of the plan gains this line; until it has it, this clause
    is the rule.

## Tests of L3, and its lots

The rules of section 19 hold: each test names its clause in its title; the stub is inert (every name of the
surface above exists, changes nothing, throws nothing, and answers an empty value of its type; `commit` answers
`null` and lands nothing); the tests are red on their own assertion, run on the code of their parent, one file at a
time, on the PC of `ME0`; the code by a coder who edits no test; the blocking review of the uncommitted diff. The
files are in `packages/projections/test/`.

**The stub of the output, owed before the test commit of L3b** (ruling P17; the tests of L3b were written with
no `attachRepresentation` in `src`: every one red for one reason, the import). One commit of `src`, before the tests and
by someone who edits no test, adds to `packages/projections/src/adapters/representation.ts`, beside what L3a
exports:
- **`attachRepresentation(owner, options?)`**, and the types **`OwnerSurface`, `OutputOptions`, `Form`, `Output`,
  `PlaceSink`** as the surface above writes them (`ProjectionOutputError` and its kinds are there since L3a);
- **an output that does nothing**: attaching reads and calls nothing of the owner; `sink(place, form?)` answers a
  sink for any place and refuses none; `pending` is `0`; `commit(land?)` and `commitWith(entry)` answer `null` and
  call neither `land`, nor `entry`, nor the owner; `reset()` does nothing;
- **a sink that does nothing**: `place` is `''`, `state` is `'unanchored'` and never moves, `family` is `null`,
  `carried()` answers `undefined`; `assign`, `patch` and `detach` return and keep nothing of what they are given;
- **nothing throws**, a `place` refusal no more than the rest.

A test then fails on its `expect`, on the `expect` of the helper that wants a `ProjectionOutputError`, or on the
read of what a `commit` that answered `null` did not give; the tests green on it are listed and justified by
their author (section 19). The coder of L3b replaces the stub whole, but `commitWith`, which stays as the stub has
it until L3d.

**Every file but the first two of L3c runs on a real free container of
Crafter and calls the sink by hand**, with states and patches written in the test: the engine is not needed to say
what a sink writes.

**Four lots** (three, and L3d since ruling M3), each with whole files, each reviewed. **Order**: L3a, L3b, then
L3c and L3d in either order; **Crafter's half of L3d depends on nothing of this package and may start at once**,
beside L3a. The file `out-joint` is written with the tests of L3b, with its named test alone (ruling P17), and
stays red until L3d (`SK40`); L3b leaves `commitWith` inert.

| lot | what it owes | test files, green when it lands | size (lines of `src`, a judgement) |
|---|---|---|---|
| **L3a**, the values | what a value may be and what is refused (`SK5`, `SK6`); the ids and the wire (`SK9` to `SK11`: `rowId`, `rowKey`, `valueWire`); below the row (`SK17`: `valuePatches`); the error class. Four pure functions: no output, no sink | `out-values` | 150 to 220 |
| **L3b**, the sink and the output | the place and the node (`SK1` to `SK4`, `SK7`, `SK8`); each call and each patch (`SK12` to `SK16`); the staging and the one batch (`SK20` to `SK24`); the errors of a call and of a commit (`SK25`, `SK27`, `SK28`); the states, the anchor, `detach`, `reset`, `carried` (`SK29` to `SK34`) | `out-sink`, `out-identity`, `out-flush`, `out-lifecycle` | 280 to 380 |
| **L3c**, with the engine, and the gate | nothing new in `src` but what its files find, each mended by a test commit then a fix commit; the bench of the plan's measure | `out-atomicity`, `end-to-end`, `out-differential` | 0 to 60, and the bench |
| **L3d**, the joint write (ruling M3) | **in Crafter, first, as a lot of Crafter**: `writeStep` on the owner of a free container, its rule in `API.md`, its tests, its review (`SK37`). **Then here**: `commitWith`, `carried()` inside a landing, the kind `no-joint`, the landing that does not land (`SK38`, `SK39`); the joint draw of the differential rig | Crafter's own; here `out-joint`, and the joint draw of `out-differential` | Crafter: about 20, and a dozen tests; here 40 to 70 |

**The files, and the cases each one names.**

- `out-values.test.ts` (L3a) — `SK5`, `SK6`, `SK9` to `SK11`, `SK17`. A value is checked by writing it: a replica
  made from a hydration takes one `add` of `valueWire(value, id)`, then the patches of `valuePatches`, by
  `applyBatch`.
  - *each row of the table of `SK5`*: the replica's `getSnapshot` reads the value as a twin reconciled with the
    same value does; a `Date` and the date form read as one date; `-0` reads `0`; a key that holds `undefined` is
    absent;
  - *judged as Crafter judges* (the differential of `SK6`): on its table and on random plain values, `valueWire`
    throws `unwritable` exactly where `owner.reconcile({ v: value })` throws `INVALID_VALUE`, but for the
    differences that `SK5` declares: a `Map`, a `Set` and a `CrafterDate` are refused here; the date form and a
    `$id` are taken here; and an object of prototype `null` as an item is taken here, with no assertion on
    Crafter's side (rulings P2, P6);
  - *each `reason` of `SK6`, with its `at`*: at the top, under a key, at a position; the first fault in the order
    of the walk; a bad key before the bad value it holds, and not at all when it holds `undefined`; a date form
    whose `state` is no time; `place` and `key` are `null` (rulings P3, P4, P6);
  - *a `$id` is not written*: at the top and inside; the node has the id it was given, not the `$id` of the value;
  - *the ids of `SK11`*: an object at a key, an item at a position, a key that holds `/` and `~`; `rowId` and
    `rowKey` there and back, for a key that is empty, that holds `/`, that holds `~`; `rowKey` of an id of another
    place, and of an id below a row, is `undefined`;
  - *key by key*: one leaf differs, one `replace`, of that key; a key arrives; a key leaves; a key changes kind,
    `remove` then `add`; `null` to a value and back; a date of the same time, nothing; of another, one `replace`;
    `0` for `-0`, nothing; an object inside is walked and keeps its id;
  - *arrays by position*: the same length; it grows; it shrinks; it is emptied and the list stays; it was empty
    and fills, replaced; empty and still empty, nothing (ruling P5); its items change kind, replaced; objects
    inside are walked;
  - *a position is no key* (ruling P1): at one key, an object that holds objects under `0` and `1` becomes a list
    of objects, and the reverse: `remove` then `add`, Crafter takes the batch, and the ids are `i/k/0` on one side
    and `i/k/~#0` on the other; the random pairs draw the keys `0` and `1`;
  - *nothing for the same value*: `valuePatches(a, a copy of a)` is empty; so is `a` against `a` with another
    `$id`;
  - *never a `BAD_PATCH`, and the content of a `reconcile`*: on random pairs `(a, b)`, a replica born with `a` and
    given `valuePatches(a, b)` reads by `getSnapshot` as a twin reconciled with `a` then with `b`.
  - **Added by the rulings P7 to P10 and P12, on the review of L3a** (a test commit, red on the code of `929c766`
    but where said, then the fix):
    - *"SK17 the value written before is read, not judged"* (P7): `a` with a `Map` under a key, with a `NaN`, with
      a bad key, with a getter that throws, each against a `b` that is writable: kind `protocol`, `reason` and
      `at` `null`, `cause` what the read threw; the same `a` against a `b` that is unwritable: `unwritable`, with
      the `at` of `b`;
    - *"SK17 the top is never removed"* (P8): at the path given, an object for a leaf and the reverse, two leaves
      of two kinds, `null` for an object, an empty array for one that holds items: kind `protocol`, no patch; the
      same pairs under a key are the `remove` then `add` of rule 4;
    - *"SK5 SK6 a value is 100 levels deep at most"* (P9): a value whose deepest leaf is at depth 100, made of
      objects, and one made of arrays of one object, is written, lands on the replica by `applyBatch` and reads
      back as the twin; one level more is `unwritable`,
      `reason: 'depth'`, its `at` the pointer of the value at depth 101, from `valueWire` and from `valuePatches`
      (for `b`); a cycle is still `cycle`; an `a` too deep is `protocol` (P7);
    - *"SK5 a member is read once"* (P10): counted getters under a plain key, under `$custom` and `state` of a
      date form, under `$ref`: each runs once per `valueWire`, and once per `valuePatches` in `b`; *"what a
      getter throws is thrown as it is"*: the very value, from `valueWire` and from `valuePatches` in `b` (already
      green on `929c766` for a plain key: it pins);
    - *"SK6 SK10 a date form that carries a `$id` is `wire`"* (P12; already green: it pins).
- `out-sink.test.ts` (L3b) — `SK1`, `SK3`, `SK7`, `SK8`, `SK12` to `SK16`.
  - *each row of `SK12`*: a first `assign` on nothing; on a leaf, on `null`, on an object and on `[]` that the
    owner's input gave (the rank of the key is kept); a number on a number; the other family;
  - *"SK12 a state that has not the form of OUT1 is protocol, and stages nothing"* (ruling P22): `null`, a
    string, `{}`, `{ $list: {} }`, `{ $list: [null] }`, `{ $list: [5] }`, an entry with no `$id`, an `$id` that
    is a number, the same `$id` twice: each is a `ProjectionOutputError` of kind `protocol` with the place, on a
    new sink (no hydration, the sink stays `unanchored`) and on an anchored one (`pending` and the mirror as
    before);
  - *"SK12 SK7 a place written whole from the mirror names a key that its parent still holds"* (ruling P21): a
    parent with a key `a` before the place; rows that are strings, landed; the owner reconciles an entry that
    carries the place and gives no `a`; a `patch` that leaves objects only: the `add` of the place has `after:
    null`, the commit lands; with `a` still there, `after` is `a`; no hydration in either;
  - *"SK12 two places added under one parent in one flush both land"* (ruling P23): the snapshot holds both and
    what the parent held, the keys read as a set; a replica fed by the batch has the hydration of the container;
  - *each patch of `SK14`*: an `add` at the head, in the middle and at the end; a `remove`; a `replace` of an
    object row (every patch is under the row, none at it) and of a leaf row; a `move`, by the limbo; a `reorder`;
    the `replace` of a number; a `move` and a `replace` of one row in one call; a `reorder` with arrivals in one
    call;
  - *each refusal of `SK14`* is `protocol`, and stages nothing; **a key named twice in one call** (ruling P11): two
    `replace` of one key, a `replace` of a key the call added, an `add` of a key the call removed; a `move` and a
    `replace` of one member is taken;
  - *a row changed in place after it was written, then replaced* (rulings P7, P11): a `Map` put under a key of the
    row the mirror holds, then a `patch` that replaces that row: no fault, the sink restages, the batch lands, the
    node reads the new row, every other row is the same object, one hydration; and the same row changed in place
    into a value that still reads gives the wrong difference that `SK35` declares (not asserted);
  - *what a getter of a row throws* (ruling P10): the sink call throws that very value, nothing is staged; a getter
    is run once per row written;
  - *a row too deep* (ruling P9): `unwritable`, `reason: 'depth'`, with the `place`, the `key` and `at`;
  - *the difference by key* (`SK13`): an `assign` onto rows with leavers, arrivals, changed rows and rows that are
    the same; the batch holds a patch for the first three and none for the last; a `reorder` only when the rows
    that stay changed relative order; a state that is equal makes no batch;
  - *a group* (`SK15`): with the form of `SK8`; a key that changes kind keeps its node; with no form, `unwritable`
    with `reason: 'row'`; with no aggregate;
  - *the kind of the rows* (`SK7`): rows that are strings; emptied, then strings again, the same `List`; strings,
    then objects with none staying, another `List`; both kinds together, `unwritable`;
  - *"SK7 a key that stays and changes kind is no row that stays"* (ruling P14), by `patch` and by `assign`: the
    one row `t1`, a string, replaced by an object: `remove L` then `add L`, another `List`, the row reads; two
    rows that are objects, both replaced by strings: the same, and the two nodes are dead; `t1` and `t2` objects,
    `t1` replaced by a string: `unwritable`, reason `row`, key `t1`, nothing staged; a string row replaced by a
    number beside a string that stays: the same refusal;
  - *the family changes*: a number, then a list, then a number;
  - *two sinks hold the same key* (`SK9`): two nodes, `/open/t1` and `/all/t1`; `list.getById(rowId(place, key))`
    finds each;
  - *the places refused* (`SK1`): each case, kind `place`;
  - *"SK1 the place `/` is the key `''` of the root"* (ruling P15): the sink is made, an `assign(1)` and a commit
    give the snapshot `{ '': 1 }`; `/a/` under a parent `a`; a second sink at `/` is refused, one at `/a` is not.
- `out-identity.test.ts` (L3b) — `SK4`, `SK18`: the readers are `autorun` of the container, counted.
  - *a reader of one key of a row is not woken by another key of that row*; *nor by another row*;
  - *a reader of the order is not woken by a `replace`*; *a row that moves wakes the readers of the order, not
    those of its keys*;
  - *a reader of `getById` wakes when its id arrives and when it leaves, and at nothing else*;
  - *the node of a row is the same object* after a `replace`, a `move`, a `reorder`, and after an `assign` that
    still holds its key;
  - *a row that leaves is dead* (`DEAD_INSTANCE`); *the same key back is another object with the same id*;
  - *the `List` is the same object through an empty projection*;
  - *below the row*: an object at a key is the same object while the key holds an object; a list that empties and
    fills is another.
- `out-flush.test.ts` (L3b) — `SK20` to `SK24`, `SK27`, `SK28`.
  - *nothing moves before the commit*: after the sink calls, `batchId`, the snapshot and the readers are as before;
  - *one batch for three sinks*, its patches in the order of the calls; *one phase*: a reader of the three runs
    once; `id`, `origin`, and `epoch` on a container whose epoch is not 0;
  - *nothing staged*: `commit` answers `null`, the number does not move;
  - *two flushes, one commit*: one batch, **and Crafter takes it** (ruling P11; each case lands by `commit` with no
    `BAD_PATCH`, the node reads the content, and the rows that stay are the same objects): a row added by the
    first and replaced by the second; added then removed (no patch for it); removed then back, **and its node is the
    object it was, not dead, read with the new value** (ruling P16); a key below a row
    added by the first and patched by the second; a first build then a `patch`; a `count` built then replaced; an
    empty list of the sink in place, filled by the first and changed by the second, is the same `List`. A sink
    that the second flush does not call keeps its patches as they were staged; one hydration at most for the
    sinks that restage; a restage that throws leaves `pending` and the mirror as before the call;
  - *the batch on a replica*: after each commit a replica fed by `subscribe` has the hydration of the container,
    ids included (RC25);
  - *a call that throws stages nothing*: an unwritable row first, in the middle and last in a call; `pending` and
    the mirror are as before (the `assign` that follows writes the right difference);
  - *a commit that does not land* (`SK27`, 3): the owner reconciles a shorter array over a place, then a `patch`
    removes a row that is gone: `commit` throws kind `commit` with its `cause`, the container did not move, every
    sink is `unanchored`; each then takes an `assign` and a commit: the nodes are right and the rows that stay are
    the same objects;
  - *a reader that throws* (2), on a container with no `onError`: the batch landed, `commit` throws that very
    value, the sinks are `anchored`;
  - *`commit` from a reader of the container* (4): `reentrant`, the sinks are `unanchored`;
  - *"SK28 SK32 detach, assign and patch of a sink from its own form, inside its call, are reentrant"* (ruling
    P20): the `form` catches what each throws, kind `reentrant`; the call ends as any other, the sink is
    `anchored` and its rows are staged; a `form` that lets the error out: the call throws it, nothing is staged
    and the sink is as before; a `form` that detaches another sink is not refused;
  - *`land` given*: it receives the batch; the number judges.
- `out-lifecycle.test.ts` (L3b) — `SK29` to `SK34`.
  - *the states*: made `unanchored`; `anchored` after an `assign`; a `patch` before any `assign` is `unanchored`
    and stages nothing;
  - *the anchor*: no parent, `no-place`; *"SK31 SK1 a place whose parent is not reached by keys is `no-place` at
    the anchor"* (ruling P15): on an input `{ items: [{ $id: 'i1', x: 1 }] }`, the sinks at `/items/i1/open` and at
    `/items/open` are made with no throw and no hydration; the `assign` of each throws `no-place` with its place,
    the sink stays `unanchored`, nothing is staged; the same through an entry of a `Map`, if a free container
    takes one in its input; it adopts its rows (their nodes are kept), removes the items that are not
    its own, replaces a list of another kind and an empty one; **one hydration for three sinks that anchor in one
    flush**, counted, and none for a `patch`;
  - *`detach`*: the node stays; what was staged lands; `assign` and `patch` throw `lifecycle`, `detach()` again
    does nothing, and the reads answer (ruling P13: `carried()` is `undefined`, `state` is `'detached'`, `place`
    and `family` as they were); another sink at the same place adopts the rows;
  - *`output.reset()`*: `pending` is 0, the sinks are `unanchored`, nothing is written;
  - *`carried()`*: `undefined` before the first commit and after `detach`; the `List` itself; the number;
  - *"SK34 SK31 a sink that adopted what stands at its place carries it before any batch of it lands"* (ruling
    P18): on an input that holds the rows `/open/t1` and `/open/t2` and a number, a sink at each place takes an
    `assign` of the same content: `pending` is 0, `carried()` is the `List` in place, and the number; the owner
    reconciles an entry that carries both: no batch; then a `patch` of the sink and a commit land, and the rows
    are the objects they were. The same for a new sink after a `detach` (`SK32`); for an adoption that stages a
    difference, before its commit (the `List` in place); after `output.reset()`. And the place that held `'mine'`
    still carries `undefined` until its batch lands. **And a `patch` that restages on a list its `assign` did
    not keep, and keeps it** (rulings P29, P30): the input holds at `/open` the row `t1`, an object; an `assign`
    whose row `t1` is a text (not adopted: a `remove` and an `add` pending, `carried()` is `undefined`); a `patch`
    that replaces `t1` by the object of the input: `pending` is 0, `carried()` is the `List` of the input, and
    `commit()` answers `null`; then an entry that carries it writes nothing at or under the place, the `List` and
    the row are the objects of the input, and a `patch` of the row and a commit land. The owner writes nothing
    between a sink call and a commit, in this case as in every other of this file (`SK31`, `SK34`);
  - *"SK32 SK21 a sink that anchors at the place of a detached sink takes its pending patches out of the batch"*
    (ruling P19): a sink that staged the `add` of a row, detached; a new sink at the place takes an `assign` that
    holds that row: the commit lands with no throw, the batch holds one `add` of the row, the rows that stay are
    the same objects; the old sink staged a `remove` and the new state holds the row: nothing is pending and the
    row is the object it was; a new sink above the place (`/p` after `/p/a`); **a new sink whose `assign` throws
    leaves the old patches pending, and they land**; a new sink that is never called, the same;
  - **a reconcile whose entry carries writes nothing under a place**: its batch holds no patch at or under the
    place, the rows are the same objects, and the next `patch` of the sink lands;
  - *`lost`*: with no call the node keeps its rows; an `assign({ $list: [] })` made by hand empties it, and the
    `assign` that follows fills it.
- `out-atomicity.test.ts` (L3c, through the engine and `attachContainer`) — `SK23`, `SK25`, `SK26`: a `shape` that
  gives an unwritable row, in a build, on the delta path and in a fold, for the first, a middle and the last item:
  one fault of kind `sink` whose error has the `key`, the `at` and the `reason`; that node is as before, the
  other projections of the flush are written, in one batch; the row mended, the next flush writes the difference
  and no row that stays is another object; a row that stays unwritable faults at each flush; and the type test of
  `SK2`.
- `end-to-end.test.ts` (L3c) — the chain the revision asked for: a model container; `attachContainer`; a `list`
  sorted, a `list` with no `shape`, a `count`, a `sum` and a `group`, each with a sink of one output on a real free
  container; **on the other side a bare core**, loaded from the hydration of the representation and fed by its
  `subscribe`, with projections of its own on the projected lists. After each step, flush and commit: (a) the
  snapshot at each place is the content of its projection, written by its form; (b) the copy of the client equals
  `wireAt` of the hydration (`RC6`); (c) each projection of the client equals its recomputation (`RC5`), and its
  keys are the row ids (`SK9`); (d) one batch per flush at most. And a client that joins late (`HY3`).
- `out-differential.test.ts` (L3c) — the seeds and the draws of the rig of L2 (`diff-rig.ts`), a sink for each
  projection. After each flush and commit, **the second oracle, recompute then reconcile** (section 19): a twin
  free container reconciled with, at each place, `recompute(projection)` through its form and read as `SK5` reads it
  (the `$id` members dropped, a date form given as a `Date`), each row that is an object carrying `$id:
  rowId(place, key)`. The two containers have the same snapshot, the same order and, for the rows that are objects,
  the same ids (`idOf`); never a `BAD_PATCH`; a replica fed by the batches has the hydration of the container; a
  row whose content did not change is the same object as before the flush. **Not compared**: the ids below a row
  and the ids of the cells, which a twin written by `reconcile` mints its own way.
  **The joint draw (L3d)**: the same seeds with a part beside the places that the owner writes (a few keys, an
  object, a list with `$id`, drawn again at each step), every flush landed by `commitWith`. The same oracle, the
  twin reconciled with that part too; and **one batch per step at most, never two**.
- `out-joint.test.ts` (L3d; red until L3d) — `SK34`, `SK38` to `SK40`. A real free
  container, the sinks called by hand, the owner's entry written in the test with `carried()` at each place.
  **With the tests of L3b: the named test, and it alone. Every other case below is the test commit of L3d**
  (ruling P17), run on the code of L3b, after Crafter's lot.
  - ***the named test of `SK40`***, under its title, word for word;
  - *a first build in a joint landing*: nothing at the place before; an `assign`, then `commitWith`: the `List` is
    there in that one step, `carried()` called inside `entry` answers it, and the batch of the step holds one `add`
    of the place and no `remove`; a `count` beside it carries its new number;
  - *the rows are the same objects*: after a joint landing that changed one row and the entry, every other row is
    the object it was, and a reader of another row did not run (`SK18`);
  - *equal to the two writes*: a twin that lands `commit()` then `owner.reconcile(entry)` has the same snapshot, the
    same order and the same row ids;
  - *the batch on a replica*: a replica fed by `subscribe` has the hydration of the container after each joint
    landing, ids included;
  - *nothing pending*: the entry is reconciled alone, one batch, and `commitWith` answers `null`; an equal entry,
    no batch;
  - *an entry that is refused* (`SK39`, 4; a `Map` whose keys are of two kinds, the same `$id` twice; ruling
    P33: this said "a `Map` in it", which RC14 takes), and *`entry` that throws* (an
    `Error`; **a `CrafterError` of code `BAD_PATCH`, which is case 4 and not 3**, ruling P25): the
    error as it is, the container did not move, `pending` is what it was, the sinks are `anchored`; a second
    flush, then `commitWith` with a good entry: **one batch holds both flushes and the entry**, and the reader of
    the named test ran once;
  - *a patch that does not apply* (`SK39`, 3; the owner reconciled a shorter array over a place): kind `commit`
    with its `cause`, nothing landed and **`title` did not change**; every sink is `unanchored`; the owner
    reconciles its entry alone, each sink takes an `assign`, `commitWith`: the nodes are right and the rows that
    stay are the same objects;
  - *a reader that throws* (2), on a container with no `onError`: landed, thrown as it is, the sinks `anchored`;
  - *`commitWith` from a reader of the container* (5): `reentrant`, the output reset; **and the queued step lands
    nothing**: `entry` never called, the container as the wake left it, one `reentrant` to `onError`; then the
    recovery lands (ruling P33);
  - *a step that ran and changed nothing* (5; ruling P35), under the title *"SK39 (5) SK38 %s, with an entry
    equal to the content: no error, no batch, nothing changes"*, one row each: a move of a row to where it is,
    moves that undo one another, a reorder to the order in place. `entry` called once, no batch, `batchId` and
    the content as they were, the reader not run again, the rows the same objects, the sink `anchored`, `pending`
    0; the next landing is one batch, one number more. **Owed**: `commitWith` answered `null`;
  - *an owner with no `writeStep`*: `no-joint`, nothing written, `pending` kept, `entry` not called; **and with
    nothing pending, the same** (ruling P33);
  - *a call that writes or lands, made inside `entry`* (ruling P34): a `patch` there is `reentrant` and changes
    nothing, when the entry then throws (case 4: the patches pending and the mirror as before), when it answers
    (case 1: the landing as without it) and when it lets the error out; the same for an `assign` of another
    sink, `commit`, `reset` and `commitWith`; and with nothing pending;
  - *one projection faults, the others and the entry land in one step* (`SK26`): a sink call that threw staged
    nothing, and the reader of the named test ran once;
  - and the type test: Crafter's `FreeOwner<any>` has `writeStep` and is assignable to `OwnerSurface`.

**Fifteen mutants** (five, 18 and 19 for L3d, 20 for ruling P1, 21 and 22 for the rulings P7 and P11, 23 and 24
for the rulings P18 and P19, 25 for ruling P33, 26 for ruling P34, 27 for ruling P35), by the rule of section 19 (one edit of one file of `src`, after the review of its lot, by an
agent that wrote neither; a mutant that turns nothing red is a finding):

| # | lot | mutant | clause | expected red in |
|---|---|---|---|---|
| 13 | L3a | `valuePatches` writes every key of the row, not those that differ | `SK17`, `SK18` | `out-values`, `out-identity` |
| 14 | L3b | a replaced row is written as `remove R` then `add R` | `SK4`, `SK14` | `out-identity`, `out-sink` |
| 15 | L3b | `rowId` answers the key alone | `SK9` | `out-sink` (two sinks, one key) |
| 16 | L3b | a call that throws leaves the patches it had made in the pending batch | `SK20` | `out-flush` |
| 17 | L3b | an `assign` onto rows writes the whole list again (`remove L`, `add L`) | `SK13`, `SK4` | `out-identity`, `out-lifecycle` |
| 18 | L3d | `commitWith` lands by `owner.applyBatch` then `owner.reconcile`: two transactions | `SK38`, `SK40` | `out-joint` (the named test), `out-differential` (the joint draw: two batches) |
| 19 | L3d | inside a landing `carried()` answers as before it: `undefined` for a first build, the old number for a `count` | `SK34`, `SK38` | `out-joint` (a first build in a joint landing) |
| 20 | L3a | the item at position `n` is born with `i + '/' + n` (ruling P1) | `SK11`, `SK17` | `out-values` (the wire of an array; a position is no key; the random pairs, by a `BAD_PATCH`) |
| 21 | L3a | `valuePatches` judges the value written before as it judges the value to write (ruling P7) | `SK17` | `out-values` (the value written before is read, not judged) |
| 22 | L3b | a second call of a sink appends its patches to those it has pending (ruling P11) | `SK21` | `out-flush` (two flushes, one commit: a `BAD_PATCH`) |
| 23 | L3b | `carried()` answers only once a batch of the sink has landed (ruling P18) | `SK34`, `SK3` | `out-lifecycle` (a sink that adopted carries before any batch of it lands) |
| 24 | L3b | the patches of a detached sink stay in the batch when another sink anchors at its place (ruling P19) | `SK32`, `SK21` | `out-lifecycle` (a sink that anchors at the place of a detached sink: kind `commit`) |
| 25 | L3d | the function given to `writeStep` calls the owner's `entry` whenever it is called, `commitWith` over or not (ruling P33) | `SK38`, `SK39` (5) | `out-joint` (`commitWith` from a reader: the queued step lands) |
| 26 | L3d | a sink call is not refused while an `entry` runs: `SinkImpl.call` looks at its own call alone (ruling P34) | `SK28`, `SK38` | `out-joint` (a patch from inside `entry`, cases 4 and 1) |
| 27 | L3d | `commitWith` reads case 5 by the number alone: a step that ran and changed nothing resets the output and throws `reentrant` (ruling P35) | `SK39` (5) | `out-joint` (a step that ran and changed nothing: the three rows) |
| 38 | L3d | `commitWith` does not refuse inside a transaction of the container (AM18, B2; the number goes on from 37, in the table of the amendment of 2026-12-27) | `SK38`, `SK28` | `out-joint` (*"SK38 SK28 commitWith inside a transaction of the container is reentrant…"*) |

## Arbiter's choices for L3

Each with its reason in a line. The first list is what a developer who uses the library sees, whatever the public
names end up being; the second is internal and continues the numbers of section 20.

**Seen by a developer (`S1` to `S13`).** Each is ruled. Three were marked as Daniel's to overrule: the first departs
from a recommendation made to him, the two others stand on a question of his that is not answered. **Since the
relay of 2026-12-26 (rulings M1 to M3): `S1` and `S8` are working rulings, `S7` is rewritten, and `S13` is added.
All four are provisional and reversible, and are shown to Daniel before any merge**; a working ruling means that
the tests and the code of this branch are written on it and wait for no answer.

- **S1** *(working ruling, relay of 2026-12-26; provisional, to show Daniel before any merge; it was "Daniel's to
  overrule")*. **The id of a row in the representation is its place and its key, `/open/t1`,
  not the id of its item** (`SK9`): it is what `idOf(row)` answers and what `getById` takes. *Reason*: an id names
  one node in the whole representation (RC18; V17), and two projections of one collection are the ordinary case;
  an id that depended on which projection came first would be worse than a longer one. Question 17 of the plan
  recommended the item's id as the visible rule and said itself that Crafter does not allow it twice. The other
  ways: ids scoped by list in Crafter (a change of its core); one projection only allowed to hold an item.
- **S2.** **A `$id` in a row is neither an identity nor an error: it is not written** (`SK10`). The id of the item is
  read from a field the row gives, or by `rowKey`. *Reason*: a list with no `shape` carries the `$id` of its items
  and must be writable; an identity taken from the content would collide between two projections.
- **S3.** **A row holds what any entry of the representation holds** (`SK5`, `SK6`): text, finite numbers, booleans,
  `null`, dates, plain objects, arrays of one kind; no `Map`, no `Set`. A reference or an opaque value of the item,
  spread into a row, is an error that names the row and the place in it. **A row is 100 levels deep at most**
  (ruling P9): a deeper one is the same error, with the reason `depth`. *Reason*: one rule for the
  representation, whoever writes it; a free container has no references (RC30). The bound is the one difference:
  Crafter has none, and a value too deep ends there in an overflow of the stack that names nothing.
- **S4.** **The rows of one projection are of one kind** (`SK7`): all objects, or all text, numbers or booleans.
  *Reason*: a list of the representation holds one kind (RC14).
- **S5.** **A row is the same object for as long as its item stays in the projection, and a reader of one field
  wakes for that field only** (`SK4`, `SK18`); a row that leaves is dead; a rebuild kills no row that stays.
  **A row leaves when a step of the representation lands without it** (ruling P16): one that goes and comes back
  before anything was shown (while the transformation fails, `S13`) is the same object, and a row whose kind
  changes, an object for a text or the reverse, is another (ruling P14).
  *Reason*: ruling G; it is what a list followed by `$id` gives today (V15); a reader holds what it was shown.
- **S6.** **Inside a row an array is followed by position, and an array that was empty is a new list when it
  fills** (`SK17`). *Reason*: nothing inside a row has a name (S2); the content is right, and position needs no
  second reconciliation. **The id of an item inside a row says its position, `/open/t1/lines/~#0`** (`SK11`,
  ruling P1 of 2026-12-26; it was `/open/t1/lines/0`): a developer meets it by `idOf` of such an item and in the
  paths of the batches, and nowhere else.
- **S7** *(ruling M3, relay of 2026-12-26; provisional, to show Daniel before any merge)*. **Everything a chain
  changes in the representation, the rows of every projection and the part the transformation function writes,
  changes in one step: one batch, and a reader of both runs once** (`SK22`, `SK38`). *Reason*: V6 says once per
  chain, and a reader that ran twice would see, between the two, rows of the new step beside fields of the step
  before. **As Crafter stands it is two transactions** (`SK24`): that is a defect held in sight by a named test,
  red until Crafter's owner has the joint write (`SK37`, `OPEN(N13)`, the lot L3d), **and no version ships while
  it is red** (`SK40`). The first writing of this choice accepted the two wakes until L4; the relay did not. The
  one chain in which a reader may still run twice is the recovery from an internal error of the output, which is
  always thrown (`SK39`, 3).
- **S8** *(working ruling, relay of 2026-12-26; provisional, to show Daniel before any merge; his question 4 of
  2026-12-25)*. **A projection that faults keeps alone the content of before;
  the rest of the representation advances; it is rebuilt at the next step** (`SK26`). *Reason*: the default of
  `AT6`; the other answer is one rule at the commit.
- **S9.** **A projection whose source collection is gone keeps showing its last rows** (`SK30`), and its report says
  `PROJECTION_SOURCE_GONE`; **a projection that is disposed leaves its rows in the representation** until the
  owner's next reconcile lets the key go (`SK32`). *Reason*: the engine does not call a sink it has nothing for,
  and which keys the representation has is its owner's to say. Emptying either is one call, for L4 to decide.
- **S10.** **Two errors.** A row that cannot be written is the developer's: a code of its own, with the row, the
  place in the row and a remedy (`SK25`). A batch that does not land is never his: it is thrown, and the
  representation heals by a rebuild that kills no row that stays (`SK27`). *Reason*: D10; an error of the layer
  must not read as an error of the code.
- **S11.** **On a client, the key of an item of a projected list is the id of its row** (`/open/t1`), and so is its
  `$id` (`SK9`). *Reason*: `KY1` as it stands: a client knows an item by its slot.
- **S12.** **The order of the keys of a row's node is not promised** (`SK17`), **nor the rank of a projection
  among the keys of the object that holds it** (`SK12`, ruling P23: two projections first shown in one step stand
  in the reverse order of their writing). *Reason*: a record carries no order (RC15), and promising one would
  make the sink keep it.
- **S13** *(new with ruling M3; the arbiter's, Daniel's to overrule; provisional, to show him before any merge)*.
  **When the transformation function fails in a chain, the projected rows of that chain are not shown either:
  the representation stays whole as it was, and the rows land with the next chain whose transformation succeeds,
  in that one step** (`SK39`, 4). *Reason*: V21 says that nothing of a failed run is shown and that the
  representation is whole as it was; one transaction is all or nothing; and rows of the new step beside fields
  of the step before is the very sight that `S7` forbids. *The other answer*: the rows advance alone and only the
  transformation's part stays behind (as a projection that faults stays behind alone, `S8`); it moves one rule,
  `SK39`, 4, which then lands the patches by `owner.applyBatch`.

**Internal (choices 56 to 98).**

56. *The route is `owner.applyBatch`; nothing is asked of Crafter for L3* (`SK2`). A batch costs what its patches
    cost; D8 keeps the milestone off Crafter's calendar.
57. *One batch per flush for the whole output, not one write per projection* (`SK21`). One wake phase (V6), one
    message per step for a client, and the form a joint write will take (`N13`).
58. *The sink keeps a mirror, and does not read the node at each `replace`* (`SK20`). Ruling G; the wire of one node
    is not public (`N5`), and a hydration per flush costs with the representation.
59. *A sink with no mirror to trust reads the node in place before it writes* (`SK31`). The node is the judge, as
    the copy is for the feed; a recovery then keeps the identity of the rows.
60. *The ids are derived from the place, the key and the way down; nothing is minted* (`SK9`, `SK11`). The same on
    every machine, and no table of ids to keep.
61. *Below a row a list is followed by position* (`SK17`, `SK19`). No state and no second reconciliation; the
    economy inside a nested array is the price, and a measure may ask for more.
62. *An array that was empty is replaced when it fills* (`SK17`, 4). A list keeps the kind of the items it held,
    and the value written does not say it.
63. *The sink keeps the kind of its rows, and writes the list whole only when no row of before stays* (`SK7`). The
    `List` must stay one object through an empty projection.
64. *A `move` goes through the limbo* (`SK14`). It is the form a free container emits; one patch more.
65. *The batch is legal, not canonical* (`SK21`). `applyBatch` and `FD3` take patches in order; sorting them into
    the phases of the emission rule would be work for no reader. A replica and a bare core pin it.
66. *The sink judges the values itself, by a copy of RC14 pinned by a differential test* (`SK6`). A refusal must
    come inside the flush to be the fault of one projection.
67. *A call is translated whole before anything of it is staged* (`SK20`). `AT1`, with no undo to write.
68. *A commit that does not land resets the output and is healed by the engine's `reset()`; the engine gains no
    call* (`SK27`). It is a defect or a write behind the sink, never a developer's function; the heavy remedy
    exists already.
69. *An `unanchored` sink refuses a `patch`* (`SK14`). Patches written on a node that is a flush behind would land
    wrong and silent.
70. *`date` is not read, and `commit` answers its batch* (`SK36`). The representation has its own numbers (`DS3`).
71. *A new key stands after the key before it in the row* (`SK17`). It needs no memory of the order of the node.
72. *A place is made of keys only* (`SK1`). A place under an item is a nested projection (E8).
73. *`detach` and `reset` write nothing* (`SK32`, `SK33`). One writer decides which keys the representation has.
74. *The landing is an argument of `commit`* (`SK24`). The day Crafter joins a reconcile and patches, one function
    changes.
75. *A form per sink, and no default for a `group`* (`SK8`). Its row is an array, and what a developer reads of it
    is `Q8`.
76. *The oracle compares snapshots, order and row ids, not hydrations* (the tests). A twin written by `reconcile`
    mints the ids below a row its own way.
77. *Three lots, the first with no container in its code* (the tests). The values are the part most likely to be
    wrong, and the cheapest to test alone; the part "Engine" is not edited (`SK36`).
78. *The joint write is a lot of L3, L3d, and not a condition of L4* (ruling M3; `SK24`). The defect can be shown
    and closed on a free container with an owner written by hand; L4 adds the call from Ravioli's chain and its
    own test. It amends choice 56: L3a to L3c still ask nothing of Crafter, L3d asks one method.
79. *One method of the owner, patches then an entry given as a function, and not a transaction of the owner with a
    function of writes* (`SK37`). The narrowest thing that closes V6: about 20 lines beside `reconcile`, no line
    of the step. The patches first because they were made against the content as it stands; the entry as a
    function because it must carry what the patches leave.
80. *The batch of a joint step is Crafter's emission, not the patches of the sinks* (`SK37`, 5; `SK38`). One step
    has one batch, and only the emission knows the net change of both halves; choice 65 holds for `commit()`.
81. *The landing of a chain is a method of the output, `commitWith`, and the output has no two-transaction
    fallback* (`SK38`). The order, what `carried()` answers inside a landing and what a refusal leaves are one
    contract, tested here without Ravioli; a fallback would be the defect again, silent. It leaves choice 74 as
    it is: `commit(land)` stays for an owner that lands by itself.
82. *A refused entry leaves the patches pending; a refused patch resets the output and the owner lands its entry
    alone* (`SK39`). The first is the developer's error in the transformation, and V21 already says what is shown;
    the second is a defect of the output, which must not hold the transformation's part back. The two are told
    apart by Crafter's code, `BAD_PATCH` or not.
83. *A position has a segment that no key can have, `~#n`* (`SK11`; ruling P1 on the tests of L3a). An id must
    read back as one way down: one batch cannot remove an id and add it again, and a key `0` beside a position 0
    did just that. The mark is on the position, always, and not on the keys that look like numbers: one rule
    with no case. It amends choice 60 in nothing but the form.
84. *A `CrafterDate` is refused in a row, and a date form is judged as Crafter judges it* (`SK5`, `SK6`; ruling
    P6). A row is plain data and the adapter imports Crafter's types only (`AR5`); a form that Crafter would
    refuse in an `add` must be refused inside the flush, as the fault of one projection.
85. *The value written before is read, not judged, and the mirror keeps the rows by reference* (`SK17`, `SK21`,
    `SK35`; ruling P7 on the review of L3a). It was judged when it was written: judging it again gives its fault,
    if a row was changed in place since, to the value that replaces it. A value that no longer reads is a
    `protocol` error of the pure function, and the sink answers it by writing its content again from the node in
    place, with no fault: the row that replaces is sound. A mirror that keeps what it read would spare the second
    read and cost one tree more per row; it is the lever named in `SK35`, for the measure of L3c to ask for.
86. *A value is 100 levels deep at most* (`SK5`, `SK6`; ruling P9). A recursion with no bound ends in a
    `RangeError` that names neither the row nor the place, at a depth that the engine and the stack decide. 100 is
    far above any row a screen shows and far below the stack of any engine; it is Crafter's wire that says whether
    it is too high (the test of `out-values` lands such a value). A declared difference with Crafter, which has
    no bound.
87. *A batch holds one translation per sink; a sink called again before it lands writes its content again from
    the node in place* (`SK14`, `SK21`; ruling P11). Crafter refuses a patch at or under a node that the same
    batch adds, and an id removed then added or added then removed (`apply.ts:225`, `:235`, `:248`): two
    translations put end to end fall under each of the three. Composing the two into one was not taken: it is
    a second diff to get right, for a path that a failed transformation opens and nothing else. It withdraws the
    concatenation that `SK21` said, which was wrong in the contract.
88. *What a getter of a row throws is thrown as it is* (`SK5`, `SK25`; ruling P10). A member is read once, so a
    getter cannot give two answers to one read; its throw is the developer's code failing, not a value refused,
    and wrapping it would dress it as a fault of the output. The price: it names no row.
89. *A read of a detached sink answers; only a write throws* (`SK28`, `SK32`; ruling P13 on the tests of L3b).
    `carried()` is asked while an entry is built: a throw there is an entry that failed, for a question whose
    answer is known.
90. *The kind of the rows is judged on the content the call leaves, not on the keys* (`SK7`; ruling P14). The
    other reading refuses for ever a content that the same place would take empty: the build after the fault is
    an `assign` of that very content onto those very keys.
91. *What a place names is judged at the anchor, not at `sink()`* (`SK1`, `SK31`; ruling P15). A sink is made
    before anything stands at its place, and what stands above it may change; the anchor is the one moment the
    sink reads, and it reads again at each recovery. `sink()` keeps the faults of the text. `'/'` is taken
    because the rule of the places is the rule of the keys, with no case.
92. *Identity is judged at the commits that land* (`SK4`, `SK21`; ruling P16). It is the only reading that one
    batch can write (an id is not removed and added again), and the one a reader lives: between two commits the
    container does not move.
93. *The stub is a commit of `src` before the tests of the lot, and `out-joint` has one test until L3d* (ruling
    P17). The first is section 19, which the tests of L3b had no stub to be run on; the second keeps the one red
    allowed through L3b and L3c countable, and leaves Crafter's lot to name its method before a dozen tests
    write it down.
94. *A place is the sink's when the sink knows the node there as its own, by a batch or by an adoption*
    (`SK3`, `SK34`; ruling P18 on the review of L3b). "Once a batch landed" confused two things: that the node
    is the sink's, and that the sink wrote it. A sink that finds its rows right writes nothing and must still
    say "carry this". Carrying whatever stands at the place from the first `assign` on was not taken: what the
    anchor does not keep is replaced by the batch, and until it lands the owner's entry still says what is there.
95. *One translation per place in a batch, whoever the sink: the patches of a detached sink leave when another
    anchors there* (`SK32`, `SK21`; ruling P19). It is P11 across two sinks. Refusing the place until the commit
    was not taken: a batch may wait several chains (`S13`), and a projection defined again must not fail for it.
    Dropping the patches at `detach()` was not taken either: a sink disposed after its last flush shows that
    flush.
96. *A sink is not detached, assigned or patched from inside its own call* (`SK28`; ruling P20). Deferring the
    detach to the end of the call was not taken: one more state for a call that nothing needs.
97. *The key at the left of a place is checked in `root` when the place is written whole from the mirror*
    (`SK2`, `SK12`, `SK35`; ruling P21). Without the check a key that the owner let go is a `BAD_PATCH` for the
    whole flush; a restage would find the true neighbour at the price of a hydration of the whole
    representation, for a rank that is not promised.
98. *The rank of a place among the keys of its parent is not promised* (`SK12`, `S12`; ruling P23), and a
    state that is malformed is `protocol` like a patch that is (`SK12`; ruling P22).
99. *The ids of a joint step are those of the two writes up to the step key of what the entry minted* (`SK37`,
    7; ruling P24). One step has one key, so the two cannot be equal there; the ranks are, because applied
    patches mint nothing. Giving the entry's nodes the key `batchId + 2` to equal the twin was not taken: a key
    is the number of the step that made the node (RC18), and the next step would mint with it again.
100. *What `entry` throws is never rewritten, and a refused patch is told by its code and by `entry` not having
    been called* (`SK37`, 4; `SK39`; rulings P25, P27). The code alone left one case wrong, a `BAD_PATCH` thrown
    by the transformation, and the output already owns the function it gives (`SK38`): one note in it, nothing
    asked of Crafter.
101. *The joint write follows the transaction where the clause is silent* (`SK37`, 1, 2; rulings P26, P28): a
    queued call that is refused goes to `onError`, as T26 says of any; an empty list of patches is a step with
    no patch. Neither adds a line or a code to Crafter.
102. *A place is the sink's by a batch or by an anchor that keeps, whichever call anchored* (`SK3`; ruling P29).
    The anchor is the moment, not the name of the call: a `patch` anchors when it restages (P11).

**Open, and whose it is.** `OPEN(N13)` (Crafter, **for L3d** since ruling M3; it was "for L4"): one method of the
owner of a free container, patches then an entry in one root transaction (`SK24`, `SK37`); the name `writeStep` is
provisional and Crafter's. `OPEN(Q22)` (Daniel): `SK26` is built on its default, the working ruling (M2, `S8`).
`OPEN(Q8)` (the part "API"): the form of a group row (`SK8`). `OPEN(N5)` (Crafter): the wire of one node would
spare the hydration of an anchor (`SK31`). `OPEN(Q17)` is ruled here, by S1 and S2, the working ruling (M1) unless
Daniel overrules S1; `OPEN(N4)` stays his (`FN2`), and moves nothing of this part (`SK10`). **To show Daniel before
any merge**: `S1`, `S7`, `S8`, `S13`, and the bound of `S3` (100 levels, ruling P9: the arbiter's, his to move), and the sentence added to `S5` (rulings
P14 and P16: when a row is the same object), and the half sentence added to `S12` (ruling P23: the rank of a
projection among the keys of its parent).

**Not verified, not measured.** Nothing of this part was run. Read in Crafter, on the worktree at `8d0991c`: that
`applyBatch` takes each form of `SK14` and of `SK17` on a free container (`apply.ts:222-410`, `free.ts:662-838`);
that a collection given to the key that holds it is nothing to write (`free.ts:626-628`, and `:293-295` for the
walk in place); that a batch refused changes nothing and one whose reader throws has landed (`apply.ts:47-55`);
that `validKey` is `infer.ts:97`. Not read to the end: how the readers of a list wake at a `move` through the limbo
back to the same place (the tests of `out-identity` say it). No figure exists for the mirror, for an anchor, nor
for a commit.

**For the joint write (`SK37` to `SK40`; read at `9adfb4b`, nothing run).** Read: that `applyPatches` has one
caller, in a received step (`apply.ts:49`, `:67`); that a received step builds no batch and a local one emits
from the net change (`core.ts:1093-1101`); that `owner.reconcile` is `core.transaction` around `freeReconcile`
(`index.ts:315-320`) and that `transaction` is queued while the observers wake (`core.ts:538-541`); that the
observers of a held step wake at its commit (`hold.ts:107`, `:153`) and that `hold` is on a container with a
schema only (`index.ts:157`). **Not verified, and owed by Crafter's lot**: that the emission is right after the
writes of `applyPatches`, alone and followed by a reconcile on the same nodes (the differential of `SK37`); that
no path of `freeReconcile` raises `BAD_PATCH` (`SK39` tells a refused patch from a refused entry by that code:
`freeReconcile` fails by `INVALID_VALUE`, `free.ts:363-380`, and `badPatch` is read in the wire functions only,
`free.ts:662-838`, not followed to the end); that a read of `container.root` made inside an open transaction
answers the `List` a patch of that transaction added. **For the rulings P1 to P6 (read, nothing run; the tests of
`out-values` were never run)**: that Crafter refuses an id removed and added in one batch (`apply.ts:234-236`,
`:247-249`, `:308-316`) and counts the ids of objects only (`apply.ts:58-65`); that an id is text that Crafter
never parses, a path segment being unescaped whole (`apply.ts:81`); that `itemRT` takes `Object.prototype` only
(`free.ts:232`) where `kcOf` and `isRec` take `null` too (`free.ts:93-94`, `leaf.ts:57-61`); that a key that holds
`undefined` is skipped before its name is judged (`free.ts:400-406`, `:540-546`); that `dateFromForm` refuses a
state that `new Date(state).getTime()` does not give back (`date.ts:111-115`), which makes a `BAD_PATCH` of an
`add` (`free.ts:669-671`). **For the rulings P7 to P12 (read at `929c766`, nothing run)**: that `valuePatches`
judges the value written before (`representation.ts:248`), that a top that changes kind gives a `remove` and an
`add` at the path given, that the read has no bound of depth, that a member `$ref`, `$opaque` or `$custom` is read
twice; that Crafter refuses a patch at or under a node the batch adds and an id that goes and comes back
(`apply.ts:225`, `:235`, `:248`). **Not verified**: that Crafter's wire takes a value 100 levels deep (the test
of `out-values` says it; if it does not, the bound comes down to what it takes, and the test with it); that the
batch of a sink that restaged is taken in each case of "two flushes, one commit" (`out-flush` says it); the cost
of the two reads of a replaced row (the measure of L3c). **For the rulings P13 to P17 (read, nothing run; the
tests of L3b were read uncommitted, on the code of `ca3eae3`)**: that `wireAt` passes an item of a list by its id
and an entry of a map by its key (`core/wire.ts:39-50`); that `validKey` takes `''` (`infer.ts:97`); that Crafter
counts, in a `remove` and an `add`, the ids of the objects only, so that a list of leaves written in place of a
list of objects with the same keys is taken (`apply.ts:58-65`, `:234-250`). **Not verified**: the form of the
wire of a free object in a hydration, by which the anchor tells it from a collection and a date (the tests of
`out-lifecycle` say it); that a free container takes the key `''` at its root through a batch, and a `Map` in its
input; that the named test of `SK40` is red on the stub by a read and not by its `expect` (read, not run).
**For the rulings P18 to P23 (read, nothing run; the code of L3b read uncommitted on `ffb2740`)**: that
`carried()` answers on `landed` or a landing only (`representation.ts:632-635`); that `detach` leaves the chunk
of the sink in the batch and `sink()` looks at the sinks that are not detached only (`:637-642`, `:971-981`);
that Crafter refuses an `add` at a key the object holds and an `after` that is no key of it (`free.ts:762`,
`:775`, `:779-782`). **Not verified**: that no other path than the two of `SK3` makes a node the sink's; that
the patches of a detached sink under or above the new place are told by segments as `SK1` tells places (the
test of `out-lifecycle` has one case above, none under a list).
**For the rulings P24 to P29 (read at `8aba80c`, nothing run; `free-write-step.test.ts` read uncommitted, never
run but red on its stub)**: that `newId` is called from `reconcile.ts`, `nodes.ts`, `build.ts:66`, `:210` and
`free.ts:386` only, none of them reached from `applyPatches`, `fromWire` or the wire functions of `free.ts`
(`:663-838`), and that the rank restarts at each root step (`core.ts:856-860`); that the text `BAD_PATCH` is in
neither `reconcile.ts` nor the walk of `free.ts` (`:363-650`), its one thrower there (`:107`) being called from
the wire and patch functions; that a queued step that throws goes to `onError` (`core.ts:1315-1326`); that the
limbo is judged at the end of `applyPatches`, and that the checks of `prepare` on a received batch are under
`if (received)` (`core.ts:1073-1082`); that a sink marks the place its own after `assign`, a number `patch` and a
row `patch` alike (`representation.ts:744`, `:815`, `:966`). **Not verified**: that the first node an entry
mints after applied patches has rank 0 (the twin of `free-write-step` says it); that the case added to
`out-lifecycle` for P29 is green on `6479b6b` (**it was red: the sequence was illegal, ruling P30; the case of
P30 is read the same way, on `translate` and `anchor`, `representation.ts:501-566`, `:768-798`, `:820-967`, and
not run: that a row equal to the one in the node writes nothing is taken from the first case of the same test**);
that `isLanding` (`representation.ts:1056-1058`), which reads
`batchId`, answers inside `entry` of a joint step, where the number has not moved yet: the note of `SK38` is the
moment to read instead, and it is the code of L3d.
**Not decided here**: the name `writeStep`, and the number
of its rule and of its choice in `API.md`. **Not edited**: `API.md`, `RAVIOLI-NEXT.md` (V6, V21 stand as they
are; `S13` reads V21 for the rows), the plan and its release checklist (`SK40` is the rule until it has the line).

# Part "Declaration" (lot L4)

**Written 2026-12-26 by the design arbiter, on the relay's order of 03:39, before any test and any line of L4:
clauses `DV1` to `DV33`. Design only: nothing run, no test, no code. `DV25` was amended the same day, on its
review (ruling I8).** **Amended 2026-12-27 (D13, D14, D16): the section "The amendment of 2026-12-27" below
comes first and prevails; its table says, clause by clause, what stands of `DV1` to `DV33`.** Read for the part: this document (the parts "Engine" and "Output", the rulings P33 and P34, the stub of the part "API"); `RAVIOLI-NEXT.md` ("Declaration: the
builder", F1 to F7; S1, S5c, S7, S8, S15, S16; V1 to V23; RS11); `packages/ravioli-next/src/factory.ts` at
`cc487a3` (`setRepresentation`, `:230-246`; the creation, `:479-492`; `transform`, `:518-528`; `present`,
`:540-549`; the head of a call, `:658-664`; `submit`, `:721-728`; `finish`, `:975-1000`), `read-container.ts` and
`index.ts`; the entry of `packages/projections` (it exports nothing) and its two adapters; Crafter's
`FreeContainer` and `activity` (`packages/crafter/src/index.ts:160-163`, `:251-263`; `API.md`, AC1 to AC5); the
plan (`IVM-2.0-PLAN.md`: its revision, "L4", section 8); the five questions of 2026-12-25
(`PROJECTIONS-NEXT-STEP.md`, 4a).

**Every choice of this part is provisional, and every name with it.** It is what the developer of an app will
write, so Daniel sees it before any test of L4 is written. Each choice is settled here with its reason, so that
nothing waits; the ones that only he can answer are listed at the end with a recommendation, and the text is built
on that recommendation. The names are those of `NM1`, to which this part adds its own: it spells them, in its
examples and its clauses, because a declaration cannot be shown without them; the table of `NM1` stays the one
place that decides them, and the naming is still set aside (Daniel, 2026-12-21).

**What this part settles.** Where a projection is declared (`OPEN(N6)`, on its recommendation: once); the public
form of each operator, on the defaults of the part "Engine" (`OPEN(N1)`, `N2`, `Q4`, `Q5`, `Q8`, `Q9`, `Q10`,
`Q12`, `Q13`, `Q18`, `Q19`); how a projection stands in the representation beside what the transformation
function writes, and how the two land together (`SK34`, `SK38`); **the point ruling P34 left open: every function
of the app runs before `commitWith`, none inside `entry`** (`DV20`); **the test ruling P33 owes, with a finding:
one case that P33 took as covered is not** (`DV25`); what is refused, when and under which code; the tests and
the lots. **What it does not settle** (`DV33`): the check of development and its defaults (it waits for L2c),
modifying a running chain (`OPEN(N7)`, `N11`), the client side (`OPEN(N8)` to `N10`), the decimals of a sum
(`OPEN(N12)`).

**In 2.0, or after: in 2.0, beside the alpha.** Three decisions of Daniel, all of 2026-12-20, in order. In the
morning: 2.0 ships with the representation by reconciliation only, and the incremental operators come after 2.0.
About 18:35: the incremental framework is integrated into 2.0, **and that replaces the morning's decision**
(`IVM-2.0-PLAN.md`, "Decision it follows"; `ROADMAP.md:365`). In the evening: the projections are a milestone of
their own, run beside the milestone "Alpha 2.0" (D8; `ROADMAP.md:361`). So L4 belongs to 2.0, and to no alpha
released so far: `2.0.0-alpha.0` to `alpha.4` hold nothing of it, and the entry of `packages/projections` exports
nothing. Two texts still carry the morning's sentence and are aligned in the commit that lands this part, not
here: `RAVIOLI-NEXT.md`, "Representation", first bullet ("come after 2.0"), and the heading under which
`ROADMAP.md` keeps both entries ("After 2.0"). **Which version first carries a declaration is written nowhere: it
is Daniel's** (question 7, below). The rules of release are `SK40` and `DV33`.

## The amendment of 2026-12-27: a view inside the transformation (`VW1` to `VW14`)

**Written 2026-12-27 by the design arbiter, on Daniel's decisions D13, D14 and D16, relayed that day, before any
test and any line of L4. Design only: nothing run, no test, no code.** It replaces the declaration on the
factory by a value of the result, and says what that changes below; the table "What each clause of this part
becomes" is the reading key for `DV1` to `DV33`, which are marked where they stand. The lint rule is
`VIEWS-LINT.md`; the join is `VIEWS-JOIN.md`. Every name stays provisional (`NM1`).

**In five lines.** (1) A view is written where its list is shown: `open: view(data.todos).where(…)`, a key of
the result of `setRepresentation`, beside plain values. (2) The transformation still runs in full once per
chain; a view it returns again is kept, and only the rows of the items that changed are computed. (3) The
functions are written in place and are trusted: a new function object never makes a list be read again. (4) The
whole source of a view is read again in two cases only: the view appears, or the value of its `with` changes.
(5) Everything lands in one write of the representation, as today.

### What a developer writes

```ts
import { createContainer } from '@warfog/ravioli-next'
import { view } from '@warfog/ravioli-next/views'       // the views have their own entry (AM20, `VIEWS-ENTRY.md`)

// the model: { title, todos: a list of { text, done, due }, player: { x, y }, units: a list of { name, x, y, hp, team } }
// `due` is a number, a time in milliseconds: a sort key is a text or a number (`OP-L3`), not a date
// `byTeam` (`groupBy`, `sum`) is not in the minimum version (`VW15`)
const app = createContainer(Model)
  .addActions({ /* as today */ })
  .setRepresentation(({ data, controlStates }) => ({
    title: data.title,                                                    // the current method: plain values,
    lastThree: data.todos.toArray().slice(-3).map(t => ({ text: t.text })),   // computed again, reconciled
    canEdit: controlStates.includes('editing'),

    open: view(data.todos)                                                // a view: kept from run to run
      .where(t => !t.done)
      .map(t => ({ id: t.$id, text: t.text, due: t.due }))
      .orderBy('due'),
    openCount: view(data.todos).where(t => !t.done).count(),              // a number

    near: view(data.units)                                                // what a row needs from elsewhere
      .with({ px: data.player.x, py: data.player.y })                     // goes through `with`, a value
      .where((u, c) => Math.abs(u.x - c.px) < 50 && Math.abs(u.y - c.py) < 50)
      .map((u, c) => ({ name: u.name, dx: u.x - c.px, dy: u.y - c.py })),

    byTeam: view(data.units)
      .groupBy(u => u.team, g => ({ units: g.count(), hp: g.sum(u => u.hp) }))
      .orderBy('hp', 'desc'),                                             // rows { key: 'red', units: 12, hp: 340 }
  }))
  .create(input)

app.representation.open.at(0).text      // a List of rows { id, text, due }
app.representation.openCount            // a number
```

What happens when a value changes: a todo is ticked, the functions of `open` and `openCount` run for that todo
alone; the title changes, no function of a view runs; the player moves, `near` is read again in full (its `with`
changed), the other views are not; a control state changes, the transformation runs as it always does and the
views are kept.

### The rules

- **VW1. A view is a value of the result, at a key of its root** (D13). `view(collection)` starts a chain
  (`VW2`) and answers an inert, frozen object: it computes nothing and keeps nothing but what it was given.
  **Ravioli recognises a view by its place**: after each run of a transformation it reads the keys of the root
  of the result, and a value that is a chain is a view whose place is that key (`/open`, the place of `SK1`).
  Every other value of the result is the current method, unchanged (V10 to V17): the two live side by side in
  one result, in any number. The transformation is the default one or one bound to a control state (V18).
  **In this lot a chain stands at a key of the root, and nowhere else** (`DV14` stands): under an object, in an
  array, in a row, in a `Map`, it is an invalid result (V21), `PROJECTION_BAD_PLACE`, **whenever the result
  holds one** (M7: a chain in a row of an empty array is not there to be refused; the types refuse it whatever
  the data, `VW12`). Ravioli reads the keys of the root and no deeper: a chain below is found by the landing,
  which refuses what is not plain data; on that failure, and only then, Ravioli walks the result, and a chain
  found in it makes the error `PROJECTION_BAD_PLACE` with its place. A
  static representation (V4) that gives a chain at a key of its root makes `create` throw the same code: a
  static result is not a container. **In every message the place is a JSON Pointer, each key escaped** (AM18,
  B7: `~` as `~0`, `/` as `~1`), for a static result as for the result of a transformation: a chain at the
  key `a/b` is named `/a~1b`. *Reason for the root*: the root always exists, so no place can lack its
  parent when the rows are written; the other places are a lot of their own (`VW14`).
- **VW2. The chain keeps its words** (`DV5` to `DV11`, unchanged but for the entry):

  ```
  view(collection) [.with(value)] { .where(fn) | .map(fn) }*
      [ .orderBy(key, dir?) | .count() | .sum(fn) | .groupBy(by, aggregates?) [.orderBy(key, dir?)] ]
  ```

  **`with(value)` takes a value, not a function** (`DV12`, reworded): the transformation computes it at each
  run, from anything it reads (`data`, `controlStates`, a computed of the model: D4). **It is a plain object**
  (M9: the joined objects of the lot V2 stand beside its fields, `JN3`), whose values are plain data: text,
  numbers, booleans, `null`, plain objects and arrays of them; **a key given as `undefined` is absent** (S4, as
  V10 reads it); anything else (a value that is not an object, an object of the model, a function, a class
  instance, a `Date`: give its time) is `PROJECTION_BAD_CONTEXT`, thrown by the method. `where`
  and `map` receive it as their second argument. The lot V2 adds one word, `join` (`VIEWS-JOIN.md`). **The
  minimum version has `where`, `map`, `orderBy` and `count`**; `sum` and `groupBy` are a later lot (`VW15`).
- **VW3. Which view it is: its transformation, its place, its shape.** After a run, each chain of the result
  is matched with the views the instance holds. It is **the same view** when the transformation that ran is the
  one that returned it last time (V19), the place is the same, and the shape is the same. **The shape of a
  chain** is everything of it that is not a function: the path of its collection in the model; whether it has a
  `with`; the words of its head, in order; its end, with the name of the field and the direction of an
  `orderBy`, the names and kinds of the aggregates of a `groupBy`. Otherwise the chain is a view that appears
  (`VW5`), and the view that stood there, if any, disappears (`VW6`).
  **How Ravioli reads it** (ruling of 2026-12-27, on the review of the tests of V1a). At run time a view is a
  frozen object that is a `Chain` of section 3 (`head`, `terminal`: `define` takes it as it is, `LC2`) and
  carries beside it `source` (the collection given to `view`), `context` (the value of `with`, `undefined` with
  none) and **`shape`, a text: the words of the chain kept as data**, since the compiled chain loses them (the
  field name of an `orderBy` is inside `sortKey`). Two chains have the same `shape` when they have the same
  words, in the same order, with the same arguments that are not functions: a `with` or none; the stages; the
  end, and for an `orderBy` its field name, or that it was given a function, and its direction (`'asc'` written
  or not is one direction). No function is in it, nor the value of `with`, nor the collection. Its format is
  the package's own, written with the engine's kinds (`NM2`) and never with a public word; **Ravioli compares
  it with `===` and reads nothing in it**. So the same view is: the same transformation, the same place, the
  same path (`pathOf(source)`, read by Ravioli) and the same `shape`; the lot V2 puts the name of each join in
  `shape`, and Ravioli reads the path of each joined collection (`JN8`). **Ravioli recognises a view by
  `isChain(value)`**, of the owner's entry (choice 104), never by its members: true for the objects that `view`
  and the words of a chain answered, and for nothing else, so a plain object `{ head, terminal }` returned by
  a transformation is plain data. These five members are internal names; the public type of a chain shows its
  words only, and `isChain` types them for an owner.
  **With joins** (lot J0, 2026-12-27; owed by J2). A view carries one member more, **`links`**: a frozen list,
  in the order written, of frozen `{ name, source, key }`, `source` being the collection given to `join`, as
  it was given (a `CollectionLink` of section 3: the adapter's `define` takes the view as it is, and reads
  the paths, `AD1`); a view with no join has an empty list, or none. **`shape` gains the names of the joins,
  in order**, and nothing else of them but what the next paragraph says: neither the `key`, nor the
  collection. **Ravioli reads the path of
  each joined collection at each run, as it reads the main one**, and judges it by the rule of `VW8` (in
  the minimum version: a list). So the same view is also: the same joins, under the same names, each on the
  same path (`VIEWS-JOIN.md`, `JN8`); in the minimum version anything else is `PROJECTION_VIEWS_CHANGED`
  (`VW15`). The `key` of a kept view is that of the run in which it appeared, as every function (`VW4`).
  **With a fourth argument** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK8`, which rules). A `join` given
  a `by` makes a frozen link of four members, `{ name, source, key, by }`, `by` the function given. **A
  `join` of three arguments, or with `undefined` as its fourth, makes the link of before: three members, and
  no `by` at all.** **`shape` gains, for each join, whether it has a `by`**, and nothing of the function:
  the shape of a chain none of whose joins has one is the text it was, to the character, and two chains
  that differ by the function of a `by` alone have one shape. So the same view is also: each join with a
  `by`, or with none, as it had. A join with a `by` and the same join without are two views: in the minimum
  version, `PROJECTION_VIEWS_CHANGED` (`VW15`). The `by` of a kept view is that of the run in which it
  appeared, and a later chain's is never called (`VW4`). Ravioli still compares `shape` with `===` and reads
  nothing in it, and the adapter's `define` still takes the view as it is: a link goes to the engine with
  every member it has (`JK12`).
- **VW4. The functions are trusted** (D14). **The functions of a view are those of the run in which it
  appeared** (`LC2`: the functions kept are those given to `define`). A transformation makes its functions again
  at each run; for a view that is kept, Ravioli neither compares them with those in place, nor calls them, nor
  gives them to the engine. So a function written in place costs what a function declared outside costs, and
  nothing is read again because a function is new.
  **What is trusted is `FN1`**: a function of a view reads its item and the value of `with`, and nothing else.
  The engine still enforces what it can: the item and the context are frozen plain copies (`FN2`), so a write
  throws, and nothing of another object can be read *through* the item (a reference is `{ $ref: id }`, `FN2`,
  `FN3`). **What it
  cannot see is what a function reads through its closure**: a variable of the transformation (the function
  kept holds the value of the run in which the view appeared), another object of the model (it is read only
  when the item itself changes), a variable of a module, the clock, a random draw. **A view whose function does
  that is wrong in silence**: its rows stay what that function gave when their item last changed. The check
  Daniel chose for it is the lint rule (`VIEWS-LINT.md`), **and it is the only one: nothing checks a view at
  run time** (D17).
  *Why the first functions and not the latest*: under `FN1` the two give the same rows; when `FN1` is broken,
  the latest would mix rows computed at different runs, which no rule describes, and would ask the engine for a
  way to take functions without computing, which it has not (`RM1` to `RM4`: a new function is a swap, one pass
  over the source).
- **VW5. What reads the whole source of a view again.** Three things a developer does (the third added by
  ruling M2), and nothing else of his:
  1. **the view appears**: at creation; or at a later run that gives a chain where the instance held no view
     that matches (`VW3`): a condition that turned, a transformation that was switched, a shape or a collection
     that changed. It is built: one pass over its source (`FB3`);
  2. **the value of its `with` differs by content** from the one in place (`EQ1`, `LC5`): one pass, with the
     functions kept and the new value (`FB1`);
  3. **an action replaces the collection, or an object above it** (`data.board = { … }` under a view of
     `data.board.cards`): the source is loaded from the value that arrives and the view is built (`FD5`, the row
     "a strict prefix"; `LC1`). It is the same view: one pass, **and a row whose item stays is the same
     object**. An array assigned to the collection itself is not this case: it is read patch by patch (`FD6`),
     and only the items that differ are computed.

  **Not a reason**: a function that is a new object; a run in which nothing of the source changed; a change
  anywhere else in the model; a control state that changes without switching the transformation; a `restore`
  or a `reset`, which are ordinary batches (`DV24`; since AM22 fork batches, followed by their changes all the
  same). Unchanged, and not the developer's doing: a view that
  faulted is built again at the next chain (`VW11`), the engine rebuilds after an internal error (`DV31`), and a
  source that is reordered makes its sorted views be ordered again with no function run (`FB2`).
- **VW6. A view that disappears.** A run whose result gives no chain at a place that held a view (the key is
  absent, or holds a plain value, or `null`): the view is disposed (`LC7`), its state in the engine is dropped,
  and what was shown at the place follows V12 in the same write: the list leaves and its rows are dead, their
  readers released, or the plain value takes the place. If a chain stands there again at a later run it is a
  view that appears: built, with rows that are new objects.
- **VW7. A view that moves, or changes.** A place is part of what a view is (`VW3`) and of the id of its rows
  (`DV16`). **Moved to another key**: the view at the old key disappears, a view appears at the new one; it is
  read once, its rows are new objects, and the readers of the old rows are released. Two views that swap their
  keys are both built. **Changed at its place** (another shape, another collection, another transformation
  after a switch): the view in place is disposed and the new one built in the same chain; **when both show a
  list, a row whose item is in both is the same object**, written with what differs (`SK31`, ruling P19; V20
  says it for a switch), and when one shows a list and the other a number the place is replaced (V12). D6 on
  the model side is this: no handle and no operator name is needed to change a chain.
- **VW8. The source** (`DV4`, reworded). `collection` is a `List` or a `Map` of the model of this instance
  whose items are models; a plain array, a collection of another instance or of the representation, a `Set`, a
  `Map` whose items carry no id, a collection that is dead: `PROJECTION_BAD_SOURCE`, a failure of the
  transformation (V21). **Ravioli reads its path at each run** (`pathOf`): the same path is the same source
  (`SR1`: the object that holds it may be replaced, the view follows), another path is another view (`VW3`).
  **The collection need not exist at creation**: the function decides at each run
  (`board ? view(board.cards)… : null`). `DV30` can no longer arise on the model side: a collection that left
  cannot be given.
- **VW9. The run, in order** (`DV20`, its step 2 replaced). When a chain is over and a step stands in it:
  1. **the transformation** that V19 chooses runs and answers its result. If it throws, the run stops here
     (`DV26`);
  2. **the chains of the root are taken out and judged, all of them, then matched** (`VW3`): a place, a source
     or a chain that is refused is a failure of the transformation (V21), **and nothing was disposed or
     defined**. Then the views that disappear are disposed, those that appear are defined (their path, their
     chain with its functions, their place, their context), and the context of each view that is kept is given
     (`LC5`);
  3. **the flush**: the functions of the views run, once per changed item at most (`OP-H6`); a view that
     appeared is built; a view whose context changed is read again;
  4. **the landing** (`VW10`).

  Every function of the app has run before the landing starts (`DV20`, unchanged). At creation the same four
  run in `create` (`DV23`): the container of the representation is made from the first result without its
  chains, and the rows land by the first landing.
- **VW10. One write** (`DV21`, `DV22`, unchanged). A chain lands by one `output.commitWith(entry)`: one
  transaction of the representation's container, one batch, one wake phase. `entry` is Ravioli's own: the
  result of the transformation with, at each key that holds a view, what the view carries (`SK34`). **Whatever
  the chain did to the views lands there with the rest**: rows that changed, a view read again, a view that
  appeared, disappeared, moved or changed, a switch of transformation. **An instance that never held a view
  lands by `owner.reconcile`, as today; from its first view on, every landing is `commitWith`, for the life of
  the instance** (M5; `SK38`: one owner uses one of the two), and the listener on the model stays as long. The
  twin of `SK40` keeps its title, word for word, and its rule of release; its view is now a key of the result.
- **VW11. Errors** (`DV28` and `DV29`, replaced; `DV27`, `DV31` stand). There is no builder call and no
  declaration function, so nothing is thrown at a declaration. Every refusal below is a failure of the
  transformation (V21): nothing of the run is shown, the views are as they were, the error is an error of the
  chain; at creation it makes `create` throw (V22).

| when | what | code |
|---|---|---|
| inside the transformation, thrown by the method | a word given what is not a function (for `orderBy`, nor a field name); a `dir` that is neither `'asc'` nor `'desc'`; aggregates that are not the record of `DV11` | `PROJECTION_BAD_CHAIN` |
| inside the transformation, thrown by the method | a `with` whose value is not plain data | `PROJECTION_BAD_CONTEXT` |
| step 2 of `VW9` | a chain that is not at a key of the root (`VW1`) | `PROJECTION_BAD_PLACE` |
| step 2 of `VW9` | the source (`VW8`) | `PROJECTION_BAD_SOURCE` |
| `create` | a static representation that gives a chain | `PROJECTION_BAD_PLACE` |

  **A view that faults is a failure of the transformation too** (AM11: the relay's ruling on objection M3, for
  consistency with what a plain array does today; it replaces `DV29` and the working ruling `S8` on the model
  side). A fault of a view in the flush (a function that throws, `PROJECTION_FUNCTION_THREW`; a `map` that
  gives no row, `PROJECTION_BAD_ROW`; a sort key, `PROJECTION_BAD_SORT_KEY`; a row that cannot be written,
  `PROJECTION_ROW_NOT_WRITABLE`; and the others of `DV29`'s list): **nothing of that step is shown**, the
  representation is whole as it was, the other views included, and the error is told once, as V21 tells it,
  with the code of the fault and the place of the view. Ravioli does not call the landing: what the other
  views staged waits, as in `DV26` (its second item), and lands with the next chain that lands, in one batch.
  **A landing that waited for the end of a wake phase (`DV25`, 2 and 4) is dropped with it** (AM18, B1): when
  an earlier chain of the same phase had succeeded and its landing waits, nothing of that phase is shown, that
  chain included, and it lands with the next chain that lands. "Nothing of that step is shown, the other
  views included" is kept whole, where `DV25` said "the developer sees what he sees today": this clause wins,
  and `DV25` says why the earlier chain cannot be shown alone.
  The view that faulted is built again at the next chain; **while its function still throws, nothing new is
  shown**, exactly as a plain array whose function throws at each run. **At creation `create` throws** (`DV23`,
  V22). So moving a list from a plain array to a view does not change what a failure shows, a key that holds
  a view is never absent, and nothing is retried apart from the ordinary run of the next chain.
  `PROJECTION_DECLARATION_THREW` and `PROJECTION_PLACE_WRITTEN` are withdrawn with `DV3` and `DV19`: what a
  transformation throws is V21, and a key cannot hold a view and a plain value at once.
- **VW12. Types** (`DV13`, reworded). The item of a function is inferred from the collection given to `view`,
  with no annotation; `with` types the second argument, `map` the row, `groupBy` the group row. The type of
  `instance.representation` comes from the return type of the transformation, as today (V13): a key whose value
  is a chain of rows is a `List` of those rows, a chain that ends in `count` or `sum` is a `number`; with bound
  transformations it is the union of theirs. **The type of an item is the type of what the function receives**,
  the plain copy of `FN2`, in which a reference cannot be followed: it asks one mark in Crafter's types, `Ref`
  (`VIEWS-JOIN.md`, `JN-T8`: a second types-only mock-up holds, with the holes it lists; there is no fallback
  at run time, D17). **The forms, one type test each** (B2): a leaf is itself; a model inside the item is its
  fields, read-only; a `list` is a read-only array, with no method of Crafter's; a `map` is a record; a `set`
  is an array; a `reference` is `{ $ref: string }` and nothing of its target; a date is `{ $custom: 'Date',
  state: number }`; a `custom` is `{ $custom: string, state }`; `$id` is on the item (and on a joined object).
  Not typed, and named as limits in the README: an `opaque` (typed as the developer's own type; the copy holds
  `{ $opaque: name }`), the `$id` of a model inside the item, and a reference field that a hand-written
  interface did not mark. **Two writings are refused by the types** (AM13): a chain anywhere but at a key of
  the root (the type of the representation gives an error type there: M7), and a list with no `map` whose
  item holds a reference (M1: such a row cannot be written, `S3`, and at run time it would fault by the data,
  at the first item whose reference is set; an `opaque` in the item is the same at run time and is not seen
  by the types). **Both refusals show in the type of the representation, which is Ravioli's, and are V1b's**
  (ruling of 2026-12-27: `RepOf` and `Free<R>`, `factory.ts:110`, `:288`). A chain alone is neither right nor
  wrong: `view(data.entities).where(f)` is a list at a key, a number after `count()`, and the start of a longer
  chain. So they are tested in `ravioli-next/test/types/view.types.ts`, not in the type tests of V1a, and the
  type that maps a result to what is shown is not exported by the first entry of the projections (`NM1`). V1b
  adds to `packages/projections` the mark, at the type level only, by which that mapping reads a chain (its
  rows, its end), exported as a type: a type is no key of an entry.
  **Three limits of that mapping, documented** (AM18, B8; no change of `src`).
  (1) *The types look for a chain eight objects down, and no deeper.* A chain below that is not seen by the
  types: the result is typed as plain data, with no error type. **At run time it is refused all the same**
  (`VW1`: the walk has no depth): never a wrong row. Named in the README with the limits above; pinned by
  the row `'nine objects down'` of the table of `view-places`.
  (2) *A recursive result type compiles.* The mapping goes down only where a chain is below, and is not
  expanded until a key is read. Pinned by one type case, *"VW12 AM13 a chain under an object of a recursive
  result type: an error type at every level, and the compiler ends"*, whose exact type is asserted on a line
  with no `@ts-expect-error` (such a line would swallow an error of depth, TS2589). If `tsc` reports TS2589
  there, the mapping takes the depth counter of (1) and ends as plain data at depth 0: the coder's, three
  lines.
  (3) *The mark of a chain is one symbol per build.* An app that takes `view` from a separate
  `@warfog/projections` and `createContainer` from the standalone bundle has two symbols, and two sets of
  chains at run time: the chain is not recognised, and the result is refused by the container (a function in
  it), loudly. It is outside choice 103 (`view` is taken from Ravioli: its views entry, or the standalone
  bundle). **Since the views entry (AM20; `VIEWS-ENTRY.md`, VE7 to VE10; this point ended "Nothing now").**
  Every chain also carries a mark that is the same in every build: an own property, not enumerable, whose key
  is a `Symbol.for` (VE7). `isChain` does not read it, and it is looked for only while the views are not
  loaded (the main entry imported alone; `view` taken from the projections, or from another copy of the
  package). There, a result that the container refused and that holds a marked chain gives an error that
  names the place of the chain and the import to write, the container's error as its `cause` (VE8); a static
  representation is tested at its root keys (VE9). Two limits stay, with no code (VE10): a `count()` with no
  `where` and no `map`, on a source that is no collection of a model, lands as plain data while the views are
  not loaded; and where they are loaded, a chain of another copy of the projections is refused by the
  container, as above. The sentence of the README, when a version is published: "import `view` from
  `@warfog/ravioli-next/views`" (it read "from the package you import `createContainer` from").
- **VW13. Cost, and what does not change** (`DV32`, reworded). **An app that does not load the views entry
  pays nothing** (AM20; `VIEWS-ENTRY.md`, VE3, VE6): no module of the projections is loaded, no key of a
  result is tested, a step is the `owner.reconcile` of before the views. Once the entry is loaded, by any
  module of the program (the slot is one per copy of the package, VE4), an instance that has no view pays one
  test per key of the root of each result, and nothing else: no engine, no output, no listener on the model,
  the same `owner.reconcile` (this clause read "an app that writes no view pays one test per key": the test
  was not what it paid, the load of the projections by the main entry was; the head of `VIEWS-ENTRY.md`).
  From the first view on: the model's container has one listener more, so it builds a batch
  at each step; and each run costs, per view, the few objects of its chain, one `pathOf`, the comparison of
  its shape and the comparison by content of the value of its `with`. The transformation still runs in full:
  what a view shows is no longer computed there. **The functions kept hold the whole scope of the run in
  which the view appeared** (the first result, `data`'s wrappers of that run): it stays alive as long as the
  view. **What a view costs when it appears** (M6): the adapter loads its source from a hydration of the whole
  model (`AD3`; the wire of one node is `OPEN(N5)`, asked of Crafter since L2: a named debt of this lot), and
  the output anchors on the representation (`SK31`); then one pass. In the minimum version this is paid once,
  at creation. A view under a condition that turns pays it at each return, and the same view written in two
  bound transformations is two views, built at each switch (`VW3`): both are refused in the minimum version
  (`VW15`), and when their lot comes the README's "when not" gains the two lines and the grid two cells. The
  measure of a view against the plain array is the grid of
  `VIEWS-COST-ARBITRATION.md` (section 8.2), run once on the engine as it is wired here, before any publication
  (the condition written in the README of `packages/projections`).
- **VW14. Not in this amendment.**
  - **A view under an object of the result, or in a row of a list**: refused (`VW1`). The rows of a view are
    written before the rest of the result, so a view that appears under an object that appears in the same
    chain has no parent to stand in; it needs its own design, and is a later lot. (m4: the output already
    takes a place under an object, `SK1`; only a parent that appears in the same chain is in the way, and
    adoption is a known way, `SK34`, ruling P18. The README says "at a key of the root only": Daniel was not
    asked.)
  - **A check at run time**: not in this amendment and not later (D17; `OPEN(N14)` is closed).
  - **The join**: the lot V2, `VIEWS-JOIN.md` (D16).
  - **The swap of a running chain** (`rechain`, L2c) and the handle of a projection (L4d): not needed on the
    model side (`VW7`); they stay the engine's and the client side's.
  - **The client side** (L4e), **the decimals of a sum** (`OPEN(N12)`): as `DV33` says.
  - **The graph of `VIEWS-GRAPH-STUDY.md`** (an object of the model returned as it is, V10 and V17 amended,
    references in the representation): not decided by Daniel, not carried, not withdrawn. V10 and V17 stand.
- **VW15. The minimum version, built first** (AM10, the relay's ruling after the contradiction). **One rule:
  what it does not do, it refuses with a message that names the later lot; it never shows a wrong row.** Its
  proof of use is the example shown to Daniel, whole, inside `setRepresentation`, on a model whose `prefab` is
  a `reference`: `view(data.entities).join('prefab', data.prefabs, e => e.prefab).map((e, { prefab }) => ({
  name: e.name, prefab: prefab?.name ?? '…' }))`: an entity, the name of its prefab, a prefab that is absent.

| in the minimum version | refused meanwhile, and how | the later lot |
|---|---|---|
| **the views of an instance are those of its creation** (R1): each run of the default transformation gives the same views, at the same keys, with the same shapes; they are defined once, in `create` | a run whose result gives a view that was not there at creation, lacks one that was, or gives one with another shape or collection; a view in a transformation bound to a control state: a failure of the transformation (V21), `PROJECTION_VIEWS_CHANGED` (new), "the views of an instance are fixed at its creation in this version: write this list as a plain array". So `cond ? view(…) : null` is refused, loudly | **V1d**: `VW6`, `VW7`, the second half of `VW3`, "absent at creation" of `VW8`, the three points "not verified" below, objections M4 and M6, and S1 with them |
| `view`, `with(object)`, `where`, `map`, `orderBy`, `count`; in the lot V2, `join` | `sum`, `groupBy`: the methods throw `PROJECTION_BAD_CHAIN`, "not in this version" (R5; `OPEN(Q8)` is not answered) | **V1e** (named 2026-12-27): a small lot, with Daniel's answer |
| every refusal thrown as a `CrafterError` with its code and a message that ends with the remedy (R2) | the structured `report` of `RP2` for the codes of this part | with the lot of the reports |
| the Crafter mark `Ref` and the types of `VW12` (**R4 is refused**: the example joins on a reference field, and without the mark `e.prefab.name` compiles and reads `undefined`) | | |
| the lint rules on one parser and one configuration format, with their command (`VIEWS-LINT.md`, `LN1`) | the option `entries`; a chain kept in a variable is reported, not followed | V1L, second part |
| the join on lists, found by `$id`, several joins, a list joined to itself (`VIEWS-JOIN.md`, `JN16`). **And a join found by a field of the target, by a fourth argument** (reworded 2026-12-28, AM21: it stood in the next column, "a join found by a field (question B1)", until Daniel answered B; its lot came after the minimum version and leaves the join by the id as it was: `VIEWS-JOIN.md`, `JK1` to `JK14`) | a `Map` as the joined collection (`PROJECTION_BAD_SOURCE`), with a fourth argument as without (`JK1`) | `VIEWS-JOIN.md` |
| | the grid of `VW13` and the measures of the join: **before any publication**, not before the first use from a vendored copy (R6, R10) | one session on the PC of `ME0`; the measures of the join were run alone on 2026-12-28 (`1e7b62b`; `VIEWS-JOIN.md`, `JN14`), and are run again in the session of the grid if it is run on another commit |

  **The messages of the minimum version** (ruling of 2026-12-27, on the review of the tests of V1a; R2).
  *"Names the later lot"* is read: the message says `in this version`. It never carries the code of a lot,
  which a developer does not know; the lot is named in the table above. A message says first what was given
  (the word, and the kind of value: "`where` was given a number"), in words that are not pinned, **and ends
  with its sentence below, which is pinned**; the backticks are in the message, as in the messages of the lint
  (`VIEWS-LINT.md`, `LN8`). The sentence of `RP3` for `PROJECTION_BAD_CHAIN` ("see `obtained`") waits for the
  reports of `RP2`, which this version does not build. **The wording is a proposal: a developer reads these
  sentences, so they are Daniel's to change.** The tests are built on them meanwhile; a change is one edit of
  `names.ts`, of this table and of the tests.

| code | case | lot | the message ends with |
|---|---|---|---|
| `PROJECTION_BAD_CHAIN` | `where`, `map` given what is not a function | V1a | "`where` takes a function: give the function itself, not its result." (and the same with `map`) |
| `PROJECTION_BAD_CHAIN` | `orderBy` given neither a function nor a text | V1a | "`orderBy` takes the name of a field of the row, or a function of the row: give one of the two." |
| `PROJECTION_BAD_CHAIN` | a direction that is neither `'asc'` nor `'desc'` | V1a | "The direction of `orderBy` is 'asc' or 'desc': give one of the two, or none for 'asc'." |
| `PROJECTION_BAD_CHAIN` | `sum` | V1a | "`sum` is not in this version: compute the total in the transformation and return it as a plain value." |
| `PROJECTION_BAD_CHAIN` | `groupBy` | V1a | "`groupBy` is not in this version: compute the groups in the transformation and return them as a plain array." |
| `PROJECTION_BAD_CONTEXT` | a `with` given what is not a plain object of plain data | V1a | "`with` takes a plain object whose values are plain data: give the fields you need, not the object itself." (the sentence of `RP3` says "the context", a word no developer writes, and does not say that `with(7)` wants an object) |
| `PROJECTION_BAD_PLACE` | a chain below the root; a static representation that gives a chain | V1b | "A view stands at a key of the root of the representation in this version: move it there, or write this list as a plain array." |
| `PROJECTION_BAD_SOURCE` | the source (`VW8`) | V1b | "A view reads a list or a Map of models of this instance: give that collection, or write this list as a plain array." |
| `PROJECTION_VIEWS_CHANGED` | R1 | V1b | "The views of an instance are fixed at its creation in this version: write this list as a plain array." |

  **The sentences of the faults of the flush** (ruling of 2026-12-27, on the review of the tests of V1b;
  `VW11`). The same rule as above: the message says first what happened, in words that are not pinned, **and
  ends with its sentence below, which is pinned**. The first part names the view by its key of the root
  (`VW11`: "the place of the view"), the word at fault with its rank when the fault has one (`map[0]`, `DV27`),
  the `$id` of the item when the fault names one, and what was found: the message of what was thrown, the kind
  of the value, where it stands in the row. `cause` is the value a function threw (`DV27`). The sentences of
  `RP3` for these codes say "projection" and "operator", which no developer writes, and point at `obtained`,
  which this version does not build: they wait for the reports of `RP2`. One sentence serves the three words
  whose function may throw: the first part names the word. **The wording is a proposal, as the table above:
  a developer reads these sentences, so they are Daniel's to change, and he has not seen them.** The tests are
  built on them meanwhile; a change is one edit of `names.ts`, of this table and of the tests.

| code | case | the message says first (not pinned) | the message ends with (pinned) |
|---|---|---|---|
| `PROJECTION_FUNCTION_THREW` | a function of `where`, of `map` or of `orderBy` throws, a write into its frozen item included (`FN1`) | the key of the view, the word, the item, the message of what was thrown | "A function of a view must not throw: make it handle every value it is given, and if it wrote into its item or into the value of `with`, return a new value instead (both are frozen)." |
| `PROJECTION_BAD_ROW` | a `map` returns `null` or `undefined` (`OP-H3`) | the key of the view, the item, which of the two was returned | "`map` returns a row for each item, never null or undefined: return a row, or leave the item out with a `where` before the `map`." |
| `PROJECTION_BAD_SORT_KEY` | the field or the function of `orderBy` gives what is neither a text nor a number, or gives NaN (`OP-L3`) | the key of the view, the item of the row, the field when a name was given, the kind of value found | "`orderBy` sorts by a text or a number other than NaN: make the field or the function give one for every row." |
| `PROJECTION_ROW_NOT_WRITABLE` | a row holds what the representation cannot (`SK5`, `SK6`, `SK7`): a function, NaN, an instance of a class, a reference or an opaque of an item that no `map` rewrote (M1) | the key of the view, the item of the row, where in the row (`at`), the kind of value found there | "A row of a view holds text, finite numbers, booleans, null, dates, plain objects and lists of one kind: return only those from `map`, or add a `map` that does." |
| `PROJECTION_INTERNAL` | never the developer's (`DV31`): a patch that does not apply (`DV26`), an internal error of the engine or of the output | the neutral kind, and the message of the error underneath; no view is named | "This is not an error of your code: the views were built again; send this message to the maintainers." |

  **What the tests of `view-errors` owe for them**: each case of a fault of the flush asserts the sentence of
  its code where it asserted the code alone (the table of faults, the fault at creation, the case of `DV31`);
  the cases of the four faults of a view assert that the message holds the key of the view; nothing else of
  the first part is asserted.

  **A result that is not a plain object, on an instance that has views** (AM18, B6; `VW9`, V10). The result
  is given to the landing as on an instance with no view, and the container refuses every such value
  (`undefined`, `null`, an array, a text, a `Map`, an instance of a class, the model itself) with its own
  error: nothing of the run is shown, the next chain lands. **One value it does not refuse: the root of the
  representation itself**, which it takes as "nothing to write". With views that would be a run whose views
  were not flushed and nothing told: stale rows in silence, which the one rule of this clause forbids. **So
  a result that is the root of the instance's own representation is `PROJECTION_VIEWS_CHANGED`**, with its
  sentence, named at the first view: it lacks every view of the creation. Judged when the result is taken
  (step 2 of `VW9`), by identity, before anything is flushed or landed. On an instance with no view nothing
  changes.

  **The sentences of the join** (ruling of 2026-12-27, lot J0; `VIEWS-JOIN.md`, `JN9`; owed by J2). The same
  rule as the two tables above: the message says first what was given or what happened, in words that are
  not pinned, **and ends with its sentence below, which is pinned**. **The wording is a proposal: a developer
  reads these sentences, so they are Daniel's to change, and he has not seen them.** The tests of J2 are
  built on them meanwhile; a change is one edit of `names.ts`, of this table and of the tests.

| code | case | the message says first (not pinned) | the message ends with (pinned) |
|---|---|---|---|
| `PROJECTION_BAD_CHAIN` | the first argument of `join` is not a text, is not an identifier, or is `__proto__`; thrown by the method | the kind of value given, or the text | "`join` takes first the name of the joined object, an identifier such as 'prefab': the functions that follow read the object under that name." |
| `PROJECTION_BAD_CHAIN` | two joins of one chain under one name; thrown by the second `join` | the name | "Each `join` of a view has its own name: rename one of the two." |
| `PROJECTION_BAD_CHAIN` | the name of a `join` is a key of the value of `with`; thrown by the `join` | the name | "A `join` and a key of `with` cannot have the same name: rename one of the two." |
| `PROJECTION_BAD_CHAIN` | the third argument of `join` is not a function; thrown by the method | the kind of value given | "`join` takes a function as its third argument, which gives the reference or the id of the object to find: give the function itself, not its result." |
| `PROJECTION_BAD_SOURCE` | the collection of a `join` is not a list of models of this instance: `null`, `undefined`, a plain array, a `Set`, a collection of another instance or of the representation, a dead one; **and a `Map`, in this version**. Step 2 of `VW9` | the key of the view, the name of the join, the kind of value given | "A `join` reads a list of models of this instance in this version: give that list, or write this list as a plain array." |
| `PROJECTION_BAD_JOIN_KEY` (new) | the function of a `join` gives what is neither a reference, a text, `null` nor `undefined` (`LK2`, the fault `bad-link-key`) | the key of the view, the word (`join[0]`), the item, the kind of value given | "The function of a `join` returns a reference of its item, the id of the object to find as a text, or null when there is nothing to find: return one of these." |
| `PROJECTION_FUNCTION_THREW` | the function of a `join` throws (`AT2`) | the key of the view, the word (`join[0]`), the item, the message of what was thrown | the sentence of the table above, unchanged |
| `PROJECTION_BAD_CHAIN` | the fourth argument of `join` is neither a function nor `undefined` (`null` included); thrown by the method | the kind of value given | "`join` takes a function as its fourth argument, which gives the text by which an object of the collection is found: give the function itself, or leave it out to find by id." |
| `PROJECTION_BAD_JOIN_KEY` | the fourth argument of a `join` gives what is neither a text, `null` nor `undefined` (`LK3`, the fault `bad-link-by`) | the key of the view, the word (`join[0]`), the `$id` of the record, the kind of value given | "The fourth argument of a `join` returns a text for each object of the collection, or null for an object that is never found: return one of these." |
| `PROJECTION_FUNCTION_THREW` | the fourth argument of a `join` throws (`AT2`) | the key of the view, the word (`join[0]`), the `$id` of the record, the message of what was thrown; `cause` is the value thrown | the sentence of the table above, unchanged |

  **The fourth argument of `join`: the last three rows** (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK7`,
  which rules). No code is added: a fourth argument that gives what it may not is told under the code of
  the third. **Its two sentences are a proposal, as the others: Daniel's to change.** The two sentences of
  the third argument are not reworded. A fault of the fourth argument names no item of the view: its
  message holds the `$id` of the record of the joined collection that the function was given. **One bad
  record stops the view, whether a row names it or not**: the function runs for every record. Each is a
  failure of the transformation (`VW11`), and at creation `create` throws. The tests are
  `view-join-by.test.ts` (`JK14`); a change of a sentence is one edit of `names.ts`, of this table, of
  `JK7` and of those tests.

  **A `join` after a `where` or a `map`, and a `with` after a `join`, are not methods** (ruling of the lot J0):
  the chain that `where`, `map` and `join` answer has no such member, as a chain has no `with` after a `where`
  since V1a (`VW2`; the test "with is first and once"). The types refuse both (`VIEWS-JOIN.md`, the table of
  rulings under `JN-T8`); at run time the call is JavaScript's own `TypeError`, thrown inside the
  transformation, so a failure of the transformation as any other (V21). `JN9` listed the two under
  `PROJECTION_BAD_CHAIN`: one rule for the grammar is kept, the one V1a built.
  **The name of a join is an identifier name of JavaScript** (a letter, `_` or `$`, then letters, digits, `_`
  or `$`; a reserved word is accepted, since a member may bear one), and not `__proto__`. The tests pin
  `'prefab'`, `'_p'`, `'$p'` and `'p2'` as accepted, and `''`, `'a b'`, `'1a'`, `'a-b'`, `'__proto__'`, a
  number and `undefined` as refused; a letter outside ASCII is not tested.
  **A fault `bad-link-source` cannot reach a developer through Ravioli**, which judges the collection first;
  if it ever does, it is told as `PROJECTION_INTERNAL`.
  **The message of a bad joined collection holds the name of the join** (ruling of 2026-12-27 on the tests
  of J2, AM19): the text given as the first argument of `join`, as it was written, beside the key of the
  view. A view may have several joins, and the name is what the developer wrote and looks for; the message
  may give the word (`join[0]`) too. The tests of this code assert that the message contains the key of the
  view and that name, each as a text, and the sentence; nothing else of the first part. The faults of the
  function of a join (`PROJECTION_BAD_JOIN_KEY`, `PROJECTION_FUNCTION_THREW`) name the word, by `RP4`.
  **The word in a message** follows `RP4`: a `join` counts in the index of the words after it.

### What each clause of this part becomes

| clause | after the amendment |
|---|---|
| `DV1` | **replaced** by `VW1` (D13): no `addProjection` |
| `DV2`, `DV3` | **withdrawn**: no builder call, no declaration function. The warning of `DV3` is `VW4` |
| `DV4` | **replaced** by `VW8`: the path is read at each run; "in the model at creation" goes |
| `DV5` to `DV11` | **stand**; the entry is `view`; the last sentence of `DV5` is `VW4` |
| `DV12` | **reworded** by `VW2`: `with` takes a value; a function is refused where a value was |
| `DV13` | **reworded** by `VW12` |
| `DV14` | **stands**: a key of the root (`VW1`) |
| `DV15` | **replaced** by `VW1` and `VW3`: a view belongs to the transformation that returns it, so it may be bound to a control state; with no transformation there is no view |
| `DV16` to `DV18` | **stand**; the place is the key |
| `DV19` | **withdrawn**: it cannot arise |
| `DV20` | **stands**, its step 2 replaced (`VW9`): there is no context function |
| `DV21`, `DV22` | **stand** (`VW10`) |
| `DV23` | **stands**, read with `VW9` |
| `DV24`, `DV25`, `DV27`, `DV31` | **stand** |
| `DV26` | **stands**; the refusals of `VW9`, step 2, are failures of the transformation too |
| `DV28` | **replaced** by `VW11` |
| `DV29` | **replaced** by `VW11` (AM11): a fault of a view is a failure of the transformation, nothing of the step is shown. Its list of faults and its way of telling the error stand. The fault "a context that cannot be made" goes: the value is judged in the transformation |
| `DV30` | **no longer reachable** on the model side (`VW8`); the engine's state `lost` is untouched |
| `DV32` | **reworded** by `VW13` |
| `DV33` | its first item is **withdrawn** (D17); "bound to a control state" and "absent at creation" are lifted; the rest stands |
| `DC1` to `DC3`, `DC5`, `DC9` | **replaced** as their clauses are. `DC13` is moot. `DC16` is **withdrawn as written and reworded** (D17): no version that exports `view` is published without the lint rule. The others stand |
| choices 103 to 112 | 103 stands for `view`; **107 is withdrawn** (no context function); the others stand |
| the questions for Daniel | 1 is **answered** (D13). 2: its first half goes, its second stands (a key of the first level). 4 is moot. 3, 5, 6, 7 stand |
| the lots L4a to L4c, their files, the mutants 27 to 32 | **replaced** by the lots V1a to V1c below; the mutants stand under the new file names |

### What it replaces of `VIEWS-GRAPH-STUDY.md`

The study of 2026-12-26 (beside the plan, not in the repository) proposed `live(...)` under a strict rule. D14
replaces that rule, and with it what rested on it. Its section numbers and rule names are the study's.

**Replaced by D13 and D14:**

| point of the study | now |
|---|---|
| R4 (a): a list is kept only while each function is the same object as at the run before | **gone**: functions are never compared (`VW4`) |
| R4: "read plainly at its first run", "built at the first run where (a) and (b) hold" | a view is built at the run in which it appears, creation included (`VW5`) |
| R4: the plain reading as the second way to compute a list; N3 (the ids stamped on both ways); A6 (the fallback reads the model's list); A7 (a list never kept costs plain code) | **one way**: the engine. A `with` that changes is the engine's own pass (`FB1`), as `DV12` had it. Its cost against the plain array is the README's ("a step that rewrites the whole list: write the plain array") |
| 2.3, step 2: the chains matched by (a) and (b) | matched by transformation, place and shape (`VW3`) |
| 2.1, 2.4: the functions declared outside the transformation, and "one annotation is owed" for them | functions written in place, inferred, no annotation (`VW12`) |
| section 0, points 2 and 3; section 4, H1, H3, H4, H19 in the column "R, live": "when the engine cannot prove it may reuse, it reads the model again", one hole left (H19) | **the engine proves nothing about a function.** H1 passes with functions in place. H3 and H4 (a captured value, another node) and H19 (a clock, a random draw) are no longer read again: they are refused by the lint rule, and wrong in silence where the rule does not see (`VIEWS-LINT.md`, `LN7`); a call it cannot read is reported for a reviewer (`LN11`) |
| section 3 (form T) and A7: reuse would need the text of the function to be parsed | moot: neither the identity nor the text of a function is asked |
| 5.4, last item: `OPEN(N6)` answered by R4 (a) | answered by D13 and D14 |
| section 8, open points 1 and 2 (the natural line is never kept; a derived member read turns a list to plain reading) | gone: the natural line is kept; a derived member is not in an item value (`FN3`) |
| section 10, choice 2 ("functions declared outside") and choice 3 (the check, on in development) | choice 2: the word is `view`, functions in place. Choice 3 is **refused by Daniel** (D17): no check at run time |
| section 7: the lot G3, the gate before it, their sizes | the lots below |

**Not carried, by the arbiter's ruling (AM5, AM6), because they rested on "the engine proves":**

| point of the study | now | reason |
|---|---|---|
| R4 (c), ruling 5.3: a function receives the node; a read outside the item is seen by a scope that runs in production; "one more read asked of Crafter"; the hook "the value of a slot" in the core | **a function receives a frozen plain copy** (`FN2`; D2 and D5 stand unamended) | with a copy, nothing can be read through the item, so the rule of text Daniel chose can be the whole check; with a node, `e.team.name` reads another object and no rule of text sees it. No change of Crafter, of the core or of its tests |
| the gate M2 (the cost of that scope) and the measure M3 (nodes as the engine's values) | **not owed** | there is no scope to measure, so no measure that can stop the lot |
| R5: one failure for everything, `DV29` goes | **taken after the contradiction** (AM11, `VW11`): a view that faults is a failure of the transformation | the relay's ruling: the same rule as the rest of the representation |
| H5, its two other expressions: `i === me.equipped`, and a derived member of the item | under the copy: a reference is `{ $ref: id }`, so the ids are compared (`i.$id === c.equipped`, the id given through `with`); a derived member is not in the item value (`FN3`) and is refused by the type | m3 |
| R4b: a chain in a row of a plain `map` is allowed | refused in this lot (`VW1`) | `VW14` |
| the words `live(collection, context?)`, `filter`, `sortBy`, `toArray()` | `view(collection).with(value)`, `where`, `orderBy`; no `toArray()` | the words of this part, as put to Daniel |

**Kept from the study**: one function, run in full, bound or not to a control state; the context compared by
content; a view matched by its place; a view under a condition is disposed and built as the condition turns
(H13); the functions run on the changed items only; one `commitWith`, one batch, one wake phase; the id of a row
is its place and the id of its item; a chain is not an array; the client side is out (A5); the whole surface is
shown, not one line of it (A8). **Not in this amendment, and neither accepted nor withdrawn**: the graph (R2,
R3's `$id` given as a node, V10 and V17, the lots G1, G2, G4, G5, the measures M1, M4, M5).

### Tests and lots of the amendment

The rules of section 19 hold for each lot: this contract; **a contradictor**, who reads the amendment,
`VIEWS-LINT.md` and `VIEWS-JOIN.md` and whose points the arbiter rules; **the tests, red, by a test author who
is not the coder**; the code, by a coder who edits no test; **the review by Opus of the uncommitted diff**;
then the commit. All of it on `wip/views-k`; **nothing goes into `dev`**. Each test names its clause in its
title. Days are a judgement.

**After the contradiction (2026-12-27): the minimum version first.** The table below it is the full version,
with its figures raised where objection M13 was right (the three points "not verified", a published package,
the engine clauses of the join). Days are a judgement; the contradictor reads the arbiter's figures as low.

| lot of the minimum version (`VW15`) | what it owes | test files | days |
|---|---|---|---|
| **V0** | the rulings on the contradiction, the three contracts amended (done with this commit) | none | 0.5 |
| **Crafter's types** | the mark `Ref` (as in the table below; R4 is refused) | Crafter's `test/types` | 1 to 2 |
| **V1a**, the chain | `names.ts`; `view`, `with(object)`, `where`, `map`, `orderBy`, `count`; the refusals thrown by the methods, each ending with its sentence (`VW15`); the types of `VW12` with its forms (**its two refusals are V1b's**: ruling of 2026-12-27, `VW12`); `rowId`, `rowKey`; the second entry, with `isChain` and the `shape` of a chain (`VW3`, choice 104) | `api-chain`, `api-names`, `types/api.types` | 1 to 1.5 |
| **V1b**, in the representation, with its errors (R1, R2) | `VW1`, `VW4`, `VW5`, `VW8` to `VW11`, on a fixed set of views: the chains taken out of the first result and defined in `create`; at each run, the same set or `PROJECTION_VIEWS_CHANGED`; the context; the flush; `commitWith`; the held step and the jumps (`DV24`); the landing that waits (`DV25`); what does not land (`DV26`, and a view that faults, `VW11`); **the two type refusals of AM13**, in the type of the representation (`VW12`); the two entries of the projections wired into `ravioli-next` and the maker of the errors (choice 104) | `view-joint` (the twin of `SK40` first), `view-places`, `view-fixed`, `view-context`, `view-reader-call`, `view-equivalence`, `view-errors`, `types/view.types` | 2.5 to 3.5 |
| **V1L**, the lint rules, first part (R3) | `VIEWS-LINT.md`: the two rules, the messages, one parser, one configuration format, the command; the cases of the join | `pure-view-function`, `unverified-view-function`, `names`, `command` | 2.5 to 3 |
| | **lot 1, minimum** | | **7.5 to 10.5** |
| **V2**, the join, minimum (`VIEWS-JOIN.md`, `JN15`) | J0 (the engine clauses rewritten: done, AM17), J1 (the engine), J2 (the word, the types, Ravioli); lists only, found by `$id` | `join`, `view-join`, `types/view-join.types` (the cases: `VIEWS-JOIN.md`, `JN17`) | 4.5 to 6.5 as first written; **5.5 to 7.5** after J0 (J1, 3.5 to 4.5; J2, 1.5 to 2: `JN15`) |
| | **both lots, minimum** | | 12 to 17 as first written; **13 to 18** |

*After J0* the figures of the full version below that hold the lot V2 are one day higher at both ends; they
are not written again here.

*Against the contradictor's figure for the minimum (9 to 12.5)*: his table takes R4 (1 to 1.5 days), which
cannot be taken while the example shown to Daniel joins on a reference; and it starts from the arbiter's first
figures, which he himself reads as low. With R4 refused his arithmetic gives 10 to 14.

**The full version** (everything of `VW1` to `VW14` and of `VIEWS-JOIN.md`): lot 1, **11.5 to 16.5** (the
minimum, and: V1d, views that come and go, bound transformations and the three points "not verified", 2 to 3;
the reports of `RP2`, 0.5 to 1; `sum` and `groupBy`, 0.25 to 0.5; the second part of the lint, 0.5 to 1; the
grid with its two cells more, 0.5 to 1); lot 2, **5.5 to 8** (the minimum, and: a `Map` as the joined
collection, 0.25 to 0.5; the sweep of `JN14`, 0.5 to 1), and 1 to 1.5 more if a join is found by a field
(question B1); both, **17 to 24.5**, or 18 to 26 with the join by a field. The table below is the first
writing of the full version, kept for its test files.

| lot | what it owes | test files | days |
|---|---|---|---|
| **V0** | the contradiction of the three files and its rulings (the second types mock-up of `JN-T8` is done) | none | 0.5 to 1 |
| **Crafter's types** | the mark `Ref` on the value type of a `reference` field, at the type level only (`VIEWS-JOIN.md`, `JN-T8`): `Ref` exported, its line of `API.md` (and section 8: a hand-written interface writes its reference fields `Ref<X>`), Crafter's type tests that compare a reference value exactly rewritten, the declaration emit checked, a core review | Crafter's `test/types` (`positive`, `recursion`, and what else compares a reference value) | 1 to 2 |
| **V1a**, the chain (`packages/projections`) | `names.ts` (`NM1`); `view` and the words of `VW2`, which make a `Chain` of section 3; `with(value)`; the refusals thrown by the methods; the types of `VW12`; `rowId` and `rowKey`; the second entry (choice 104) | `api-chain`, `api-names`, `types/api.types` (the files of L4a, with `view`, a value for `with`, and the item typed as `JN-T8` settles) | 1 to 1.5 |
| **V1b**, in the representation (`packages/ravioli-next`) | `VW1`, `VW3` to `VW10`: the chains taken out of a result, judged then matched; views defined and disposed during the life of an instance; the context; the flush; `commitWith` and the entry; creation; the held step and the jumps (`DV24`); the landing that waits (`DV25`); what does not land (`DV26`, with views that come and go) | `view-joint` (the twin of `SK40` first), `view-places`, `view-lifecycle`, `view-context`, `view-reader-call`, `view-equivalence`, `types/view.types` | 3 to 4.5 |
| **V1c**, the errors (in the minimum version there is no V1c: `view-errors` is V1b's, and the reports wait) | `VW11`, `DV27`, `DV29`, `DV31`, with their reports | `view-errors` | 1 to 1.5 |
| **V1L**, the lint rules (`packages/eslint-plugin-ravioli`) | `VIEWS-LINT.md`, `LN1` to `LN11`: the rule, its messages, and the report of what it cannot verify | `pure-view-function`, `unverified-view-function`, `names`, `command` | 3 to 4 (both parts) |
| the measure | the grid of `VW13`, once, on the PC of `ME0`, before any publication | a record | 0.5 |
| | **lot 1, the views in `setRepresentation` with their lint rules** | | 9.5 to 14.5 as first written; **11.5 to 16.5** after the contradiction (above) |
| **V2**, the join | `VIEWS-JOIN.md` (J0 to J2 and its two measures) | `join`, `view-join`, `types/view-join.types`, the lint cases | 5 to 7 as first written; **5.5 to 8** |
| | **both lots** | | 14.5 to 21.5 as first written; **17 to 24.5** |
| ~~V3, the development check~~ | **not built** (D17: no check at run time) | | 0 |
| *later* | a view under an object or in a row (`VW14`); counting the items that name a row (`VIEWS-JOIN.md`); the brand of `JN-T5` | | 2 to 3; 1.5 to 2.5; 1 to 1.5 |

**The lint rule is a lot of its own, run beside V1a to V1c, and published with them.** *Why apart*: it is
another package and another tool, it shares no code with Ravioli but the table of names that one test compares
with `names.ts` (M13), and it needs only the names of `VW2`, so a second coder can write it while the first
wires the views. *Why together*: Daniel chose trust with a check; a
version that exports `view` without the rule is the option he did not choose (`LN10`).

**The files of V1b, and the cases each one names.**

- `view-joint.test.ts` — `VW9`, `VW10`, `DV20` to `DV24`, `DV26`. The twin of `SK40`, first, under its title;
  the cases of `projection-joint` as "Tests of L4" lists them, the view being a key of the result; and *"VW10 a
  view that appears, a view that disappears and a field, in one chain: one batch, one wake"*.
- `view-places.test.ts` — `VW1`: *"a chain at a key of the root is a view, beside plain values"*; *"a chain
  under an object, in an array, in a row: PROJECTION_BAD_PLACE, whatever the data, and nothing of the run is
  shown"*; *"a static representation that gives a chain: create throws"*; *"a result with no chain lands by
  reconcile: no engine, no listener on the model"* (`VW13`).
- `view-lifecycle.test.ts` — `VW3` to `VW8`, every case counting the runs of each function. *"VW4 a function
  made again at each run: after the build, no function runs while no item changes"*; *"VW4 the functions of a
  later run are never called"*; *"VW5 one item changes: its functions run once, no other"*; *"VW5 a restore and
  a reset read nothing again"*; *"VW6 a view under a condition: it disappears, its rows are dead and their
  readers released; it comes back, built, with new rows"*; *"VW7 a view moved to another key is built once at
  the new key"*; *"VW7 another orderBy at the same place: built once, and a row whose item is in both is the
  same object"*; *"VW3 V20 a switch of bound transformation: the views of both are built once, the rows of a
  place both show are the same objects"*; *"VW5 the object above the collection is replaced: the same view, built
  once, and a row whose item stays is the same object"* (M2; it read "not read again", which the engine
  contradicts); *"VW5 an array assigned to the collection: only the items that differ are computed"*; *"VW8 a
  collection absent at creation, given later"*. **In the minimum version this file is `view-fixed.test.ts`**:
  the cases of `VW4` and `VW5` above, and *"VW15 a view that was not there at creation, a view that is
  missing, another shape, a view in a bound transformation: PROJECTION_VIEWS_CHANGED, nothing of the run is
  shown, and the next run that gives the same set lands"*; the cases of `VW6`, `VW7` and of the switch wait
  for V1d.
- `view-context.test.ts` — `VW2`, `VW5`: *"an equal value of with runs no function"*; *"a changed value reads
  the view again, once, in one batch, and no other view"*; *"the value of a computed reaches a view by with"*
  (D4); *"a value that depends on the control states"*.
- `view-reader-call.test.ts` — `DV25`, the cases of `projection-reader-call`.
- `view-equivalence.test.ts` — on random steps, the snapshot of the representation equals that of a twin whose
  transformation writes the same lists with plain arrays (the ids apart); one batch per chain at most; with
  views that come and go under a random condition.
- `view-errors.test.ts` (V1b in the minimum version, whose lots have no V1c: the errors land with the views,
  without the reports of `RP2`; V1c in the first writing of the full version) — one case per row of `VW11`,
  each fault of the flush with its sentence (`VW15`); *"VW9 a refused chain: the other views are as they
  were, nothing was disposed"*; the cases of `DV31` of `projection-errors`; *"VW11 a function of a
  view throws in a chain: nothing of the step is shown, the field beside it included; the error is told once;
  at the next chain, the function mended by the data, the step of before and the new one land in one batch"*;
  *"VW11 a function that still throws: nothing new is shown, told once per chain"*; *"VW11 a view that faults
  at creation: create throws"*; *"VW11 with a second view that changed in the same chain: its rows land with
  the next chain that lands, once"*; *"VW1 a chain in a row of a plain array: PROJECTION_BAD_PLACE with its
  place"*. For V1d (M4): *"an invalid result in a run where a view leaves and another appears: the
  representation is as it was; at the next run that lands, one batch, and a row of a view present before and
  after is the same object"*.

**The cases of V1d in the files of V1b are `it.todo` lines, not refusal tests** (ruling of 2026-12-27, on the
review of the tests of V1b). They are three: in `view-joint`, *"VW10 a view that appears, a view that
disappears and a field, in one chain: one batch, one wake"*; in `view-equivalence`, the views that come and go
under a random condition; in `view-errors`, the case of M4 above. Each is written `it.todo`, under its title
of this list followed by ` (V1d)`, with no body, and the lot V1d makes it a test. No refusal is tested in its
place: that a set of views that changes is refused is one behaviour, pinned once, by the table of changes of
`view-fixed` and by the case of `view-errors` that reads its sentence.

**The example shown to Daniel is not a case of V1b** (confirmed 2026-12-27). It is the first case of
`view-join.test.ts`, lot V2 (`VIEWS-JOIN.md`, `JN13`, `JN16`); `view-joint` holds one `it.todo` that points at
it, removed when that case is written. **The minimum version is both lots, lot 1 and V2: nothing is shown to
Daniel as the minimum version before J1 and J2 have landed.**

**The tests of AM18** (the rulings on the review of the code of V1b; written by a test author from
`_perf-ravioli/VIEWS-V1B-RULINGS.md`, which keeps the steps and the assertions of each; committed as `6e6ab64`
before the code, `f15e8c3`). The colour is the one read on `02458cf`, the code of before; the author's report
has four red there, 3, 6, 8 and 9, as ruled.

| # | file | title (start) | on `02458cf` | ruling |
|---|---|---|---|---|
| 1 | `view-reader-call` | *"DV25 VW11 a view that faults while a landing waits: nothing of that wake phase is shown, told once; the next chain that lands shows all of it in one batch"* | green (pin) | B1 |
| 2 | same | *"DV25 DV26 a result that is invalid while a landing waits: both promises resolve, the refusal goes to console.error, nothing of that wake phase is shown; the next chain that lands shows all of it in one batch"* (an instance with no `onError`) | green (pin) | B1, B3 |
| 3 | `projections/test/out-joint` | *"SK38 SK28 commitWith inside a transaction of the container is reentrant: entry not called, the patches pending, the sink anchored; the outer step undone, the next commitWith lands them"* | **red** | B2 |
| 4 | `view-errors` | *"DV31 an internal error of the engine in a flush where no view faults: PROJECTION_INTERNAL is told once, and the chain lands"* | green (pin) | B3 |
| 5 | same | *"DV31 a landing that the output refuses for another reason than a patch: PROJECTION_INTERNAL is told once, nothing of the chain is shown, and the next chain shows both in one batch"* | green (pin) | B3, B5 |
| 6 | same | *"DV31 VW11 an internal error of the engine and a view that faults in the same flush: both are told, nothing of the step is shown"* | **red** | B4 |
| 7 | same | *"V10 VW9 a later result that is %s: refused as on an instance with no view, nothing of the run is shown; the next chain lands"* (seven rows; the code of each is the code of a twin with no view) | green (pin) | B6 |
| 8 | same | *"VW15 a later result that is the root of the representation itself: PROJECTION_VIEWS_CHANGED, nothing is shown stale in silence"* | **red** | B6 |
| 9 | `view-places` | *"VW1 V4 a static representation that gives a chain at a key that holds a slash: the message names the place as a pointer"* | **red** | B7 |
| 10 | same | the row `'nine objects down'` of the table `below` | green (pin) | B8 |
| 11 | `types/view.types` | *"VW12 AM13 a chain under an object of a recursive result type: an error type at every level, and the compiler ends"* | green expected | B8 |
| 12 | `boundary` | *"choice 104 each @warfog package named in dependencies has the version of its package in this repository"* | green (pin) | B9 |

A row of test 7 that turns red is a value the container takes: it comes back to the arbiter. A test of
`view-*` that turns red on the refusal of B2 means that Ravioli lands somewhere inside a transaction of the
representation, which was not found by reading: it comes back too. **The arbiter ran nothing**: that the eight
pins are green and that the four red turned green on `f15e8c3` is for the reports of the runs to say.

**Four mutants more** (the numbers go on from 32), **and one with AM18** (37; mutant 38 is in the table of the
part "Output"):

| # | lot | mutant | clause | expected red in |
|---|---|---|---|---|
| 33 | V1b | a kept view is built again when its chain carries new function objects | `VW4`, `VW5` | `view-lifecycle` (counted runs) |
| 34 | V1b | a view is matched by its place alone | `VW3` | `view-lifecycle` (another `orderBy`; a switch of transformation) |
| 35 | V1b | a view that disappears keeps its state, and its rows stay | `VW6` | `view-lifecycle` |
| 36 | V1b | the views are disposed and defined one by one as the chains are judged | `VW9` | `view-errors` (a refused chain) |
| 37 | V1b | a view that faults keeps the landing that waited: the earlier chain of the phase is shown with rows of the step that faulted (AM18, B1) | `DV25`, `VW11` | `view-reader-call` (test 1 of AM18: red on `title` and on the count) |

**Not verified.** Nothing of the amendment was run. Read, not derived again, and owed by V1b: the recovery
cases of `SK39` and the adoption of `SK31` with views that are defined and disposed during the life of an
instance (the part "Output" was written for projections that live as long as it); that a sink detached in a
chain leaves nothing pending that the entry contradicts (ruling P19); that the container adapter can be
attached, and a source loaded, at the first view that appears after creation (`AD3`, ruling J1). **These three
are owed by V1d, not by the minimum version**, whose views are defined once, in `create`. **Owed by the
minimum version, and derived here from `DV26` and case 4 of `SK39`, not from a run**: that a chain whose flush
ran and whose landing was not called (a view that faulted, `VW11`) leaves the patches of the other views
pending, and that they land whole with the next landing; the first tests of `view-errors` settle it, and if
they do not hold the arbiter writes the clause of the part "Output" that is missing. Not verified at all: the
types of `VW12` beyond the two mock-ups (the two refusals of AM13); the cost of `VW13`; every size and every
day of the tables.

## What a developer wrote before the amendment

**Replaced by "What a developer writes" above (D13).** Kept so that `DV1` to `DV33` can be read against their
examples.

A list and a number, beside what the transformation function shows:

```ts
import { createContainer, project } from '@warfog/ravioli-next'

// the model: { title, todos: a list of { text, done, due } }
const todoApp = createContainer(Todos)
  .addActions({ /* as today */ })
  .addProjection('open', ({ data }) =>
    project(data.todos)
      .where(t => !t.done)
      .map(t => ({ id: t.$id, text: t.text, due: t.due }))
      .orderBy('due'))
  .addProjection('openCount', ({ data }) => project(data.todos).where(t => !t.done).count())
  .setRepresentation(({ data }) => ({ title: data.title }))

const app = todoApp.create(input)
app.representation.title              // from the transformation function
app.representation.open.length        // a List of rows { id, text, due }, ordered by `due`
app.representation.open.at(0).text
app.representation.openCount          // a number
```

Rows that depend on something else than their item: the context, made again at the end of each chain:

```ts
.addProjection('near', ({ data }) =>
  project(data.units)
    .with(({ data }) => ({ px: data.player.x, py: data.player.y }))
    .where((u, c) => Math.abs(u.x - c.px) < 50 && Math.abs(u.y - c.py) < 50)
    .map((u, c) => ({ name: u.name, dx: u.x - c.px, dy: u.y - c.py })))
```

Groups, and a sum:

```ts
.addProjection('byTeam', ({ data }) =>
  project(data.units)
    .groupBy(u => u.team, g => ({ units: g.count(), hp: g.sum(u => u.hp) }))
    .orderBy('hp', 'desc'))                 // rows { key: 'red', units: 12, hp: 340 }
.addProjection('total', ({ data }) => project(data.cart).sum(l => l.price * l.qty))   // a number
```

## The declaration

**`DV1` to `DV4` are replaced or withdrawn by the amendment of 2026-12-27 (`VW1`, `VW3`, `VW8`): a view is a
value of the result of `setRepresentation`. They are kept below as first written.**

- **DV1. A projection is declared once, on the factory, beside the representation** (`OPEN(N6)`; question 1 of
  2026-12-25, not answered: built on its recommendation). `factory.addProjection(place, declare)` is a builder
  call, as `setRepresentation` is. The projection lives as long as the instance: it is built in `create`, kept
  right at the end of each chain (`DV20`), and neither declared again nor disposed. It is not written inside the
  transformation function. *Reason*: a function made again at each run cannot be told changed from unchanged
  (`LC2`, E4), and a chain that is changed while it runs (D6) or kept per client (D7) is an object that outlives
  a run. *The other answer* (inside the function of `setRepresentation`, as the plan first had it) moves this
  whole part.
- **DV2. The builder call.** F1 to F7 of `RAVIOLI-NEXT.md` hold for it: a new factory, the one it was called on
  unchanged, both frozen, the types built by layers (`DV13`). `place` names one key of the representation
  (`DV14`); `declare` is a function. Judged at the call, and thrown by it: a place that is not a string, that is
  empty, that a free object cannot take as a key (`SK6`, `key`), or that this factory already declares
  (`PROJECTION_BAD_PLACE`); a `declare` that is not a function (`PROJECTION_BAD_CHAIN`). Declaring a place twice
  is an error, not a replacement: a place is a name, as an acceptor's is.
- **DV3. The declaration function runs once per instance, in `create`.** `declare({ data })`: `data` is the model
  itself (V2), as created; it answers a chain (`DV5`). It runs after the control states are computed and before
  the first run of the transformation; nothing it reads is tracked; a write throws `WRITE_OUTSIDE_STEP`, as in a
  transformation. **What it reads of the model is read once**: it is there to name the collection, and nothing
  else. A value that changes from step to step is given by `with` (`DV12`), and a function of the chain that
  reads `data`, or any variable that is not its item or its context, breaks the rule of `FN1`: it is the
  commonest mistake, it is silent, and the check of development is what finds it (`DV33`). It receives no
  `controlStates`: read once, they would be that very mistake. What it throws makes `create` throw
  (`PROJECTION_DECLARATION_THREW`, `DV28`).
- **DV4. The source is a collection of the model, known by its path.** `project(collection)` takes a `List` or a
  `Map` of the model of this instance, whose items are models (`OPEN(Q19)`, `SR8`). Ravioli reads its path once,
  at `create` (`pathOf`, `AD1`), and the source is whatever collection stands at that path from then on (`SR1`):
  the object that holds it may be replaced, the projection follows. **The collection is in the model when the
  instance is created.** A collection that is absent then (under an object that is `null`) cannot be named, and
  `create` throws; a collection that leaves later is `DV30`; one that moves to another path is one that left.
  Refused at `create`, `PROJECTION_BAD_SOURCE`: what is not a collection of this instance's model (a plain array,
  `undefined`, a collection of another instance or of the representation), a `Set`, a `Map` whose items carry no
  id. A list of leaves is refused by the types only. *Reason*: the path is all the engine keeps (`AR1`), and the
  function that names it needs the objects above the collection to exist. *The other answer* (a source that may
  be absent at creation, or that is found again where it moved) asks that the source be named apart from the
  chain, by a function Ravioli can call again; it moves `DV3` and `DV4` and no other clause.

## The chain

- **DV5. One chain, read from left to right, never changed in place.**

  ```
  project(collection) [.with(fn)] { .where(fn) | .map(fn) }*
      [ .orderBy(key, dir?) | .count() | .sum(fn) | .groupBy(by, aggregates?) [.orderBy(key, dir?)] ]
  ```

  It is the scope of E8, word for word: a head of `where` and `map` in any number and order, then one end. With
  no end the projection is the list of its rows in the order of the source. Each call answers a new chain and
  changes none (as F1); a chain does nothing until `declare` answers it. What the grammar excludes does not
  compile (a stage after an end, two ends, a `with` that is not first), and at run time the method is not there.
  **The functions kept are those of the declaration, for the life of the instance** (`LC2`).
- **DV6. What a function receives** (D5, `FN1` to `FN3`; `OPEN(N4)` on its default). Its item as plain data,
  deep-frozen: what `getSnapshot(item)` gives, **with `$id`** on the item and on each model inside it; a list
  inside it is an array, a map a record, a reference `{ $ref: id }`, a date `{ $custom: 'Date', state: <ms> }`.
  Never the object of the model: no method of Crafter, no reference to follow. And the context, when the chain
  has one (`DV12`), for `where` and `map` only. It reads nothing else and writes nothing: a write throws (the
  value is frozen) and is a fault of the projection (`DV29`).
- **DV7. `where(fn)`.** `fn(item, context)`; the item passes when the result is truthy, as `Array.prototype.filter`
  (`OPEN(N1)` on its default). After a `map` it receives the row of that `map` (`OP-H1`).
- **DV8. `map(fn)`.** `fn(item, context)` answers the row. **A list needs none** (`OPEN(Q18)`: not required): the
  row is then the item as `DV6` gives it, its `$id` not written (`SK10`). A result that is `null` or `undefined`
  is an error, not an item left out (`OPEN(N2)` on its default; a `where` leaves an item out). A row holds what
  the representation holds (`S3`), and the rows of one projection are of one kind (`S4`); a reference or an
  opaque value of the item, spread into a row, is `PROJECTION_ROW_NOT_WRITABLE`, which names the row and the
  place in it.
- **DV9. `orderBy(key, dir?)`** (`OPEN(Q4)`, `Q5`). `key` is a function of the row, or the name of one of its
  fields; it gives a text or a number other than `NaN` (`OP-L3`); never a comparator. `dir` is `'asc'`, the
  default, or `'desc'`. Rows with equal keys read in the order of the source, whatever `dir`; with no `orderBy`
  the list is in the order of the source. It does not receive the context (`OPEN(Q13)`: compute with `map`
  first).
- **DV10. `count()` and `sum(fn)`** end a chain with a number (`OPEN(Q6)`). `fn(row)` gives a finite number,
  decimals included (D12); the total is the exact sum, rounded once (`OP-S1`): `0.1 + 0.2` reads
  `0.30000000000000004`, as anywhere in the language. A value that is missing, `NaN` or infinite is an error
  that names its item (`PROJECTION_SUM_NOT_FINITE`). No option declares a number of decimals in this part
  (`DV33`).
- **DV11. `groupBy(by, aggregates?)`** (`OPEN(Q8)`, `Q9`). `by(row)` gives the key of the group: a text or a
  number, one kind per projection (`OP-G1`). `aggregates` is a function called **once, when the chain is
  declared**, with an object that has the two words of `DV10`: `g => ({ units: g.count(), hp: g.sum(u => u.hp)
  })`. It answers a flat record whose values are what `g.count()` and `g.sum(fn)` answered, and nothing else: it
  names the aggregates, it is not run per group. **The row of a group is `{ key, ...aggregates }`**; an aggregate
  may not be named `key`. With no `aggregates` the row is `{ key }`. The groups read by key, ascending, or by the
  `orderBy` that follows (a field of the group row, or a function of it), groups with equal keys by group key; a
  group with no member has no row. *Reason*: the form recommended to Daniel by question 8 of the plan; no name
  is exported for it, and it leaves room for the members of a group later.
- **DV12. `with(fn)`: the context** (**reworded by `VW2`, 2026-12-27: `with` takes a value, computed by the
  transformation at each run; what follows is the first writing**) (`OPEN(Q10)`, `Q12`, `Q13`; `LC5`). Once, right after `project(...)`.
  `fn({ data, controlStates })` receives what a transformation receives (V2) and answers plain data: text,
  numbers, booleans, `null`, plain objects and arrays of them. **Ravioli runs it at the end of each chain in
  which a step stands, before the flush** (`DV20`), and at `create`; nothing it reads is tracked. The result is
  compared by content with the context in place (`EQ1`): equal, nothing happens; different, the projection is
  computed again over its whole source, once, for that chain (`FB1`). **It is where a computed meets a
  projection** (D4): `with(({ data }) => ({ rate: data.rate }))`, `rate` a computed of the model. A value given
  where a function is asked does not compile and is `PROJECTION_BAD_CHAIN`: read once at `create`, it would be
  the mistake of `DV3`. A result that is not plain data (an object of the model, a class instance, a function, a
  `Date`: give its time) is `PROJECTION_BAD_CONTEXT`; that fault, and a context function that throws, are faults
  of its projection (`DV29`).
- **DV13. Types, by layers.** The type of an item is that of its snapshot, with `$id`, read-only (`FN2`); `with`
  types the context, `map` the row, `groupBy` the group row. The factory that `addProjection` answers knows one
  key more of the representation: a `List` of the rows (as `Free<Row[]>`, V13), or `number`. A name that no
  layer declares does not compile, on the chain as on `instance.representation`. Type tests, positive and
  negative, are owed with L4a and L4b.

## In the representation, and to a client

- **DV14. A place is one key of the root of the representation.** `addProjection('open', …)` shows the
  projection at `representation.open`: the place `/open` of `SK1`. Not a path: a projection under an object of
  the representation is not in this part. *Reason*: the root always exists, so no place can lack its parent
  (`no-place` cannot arise), the entry of `DV21` is one level, and the types of `DV13` are an intersection.
  *The other answer* (a pointer, `SK1` takes one) moves this clause and the types.
- **DV15. With a transformation, without one, with a static one.** (**Replaced by `VW1` and `VW3`, 2026-12-27: a
  view belongs to the transformation that returns it.**) With one or several transformations (V18 to
  V20): the representation holds what the chosen transformation gives, and each projection at its place,
  **whichever transformation runs**: a projection is not bound to a control state. With none: the factory still
  has a representation container of its own (V5 holds, V3 does not), and the representation is the projections
  alone. With a static representation (V4) and a projection: `create` throws `INVALID_DECLARATION`; the static
  value is not a container.
- **DV16. What stands at the place, and how it is read.** For a list and for groups, a `List` of the rows; for
  `count` and `sum`, the number. It is read as any Crafter tree (V13: `at`, `length`, iteration, `getById`) and
  observed with the functions of `instance.representationContainer` (V5). Nobody writes it but Ravioli. **The
  id of a row is its place and the id of its item** (`S1`, a working ruling to show Daniel): `idOf(row)` is
  `/open/<id of the item>`, and the row of a group is `/byTeam/<key>`. Two helpers are public, under
  provisional names: `rowId(place, id)` gives the id of a row, so that `representation.open.getById(rowId('open',
  todoId))` finds it; `rowKey(place, idOf(row))` gives the id of the item back. A row that must name its item to
  an action carries the id in a field of its own (`map(t => ({ id: t.$id, … }))`).
- **DV17. Identity, and who wakes** (`S5`, `SK18`: unchanged, said for the developer). A row is the same object
  for as long as its item stays in the projection; a reader of one field of a row wakes for that field only, a
  reader of a row not for another row, a reader of the order not for a change of fields; a row that leaves is
  dead. A reader of a position (`at(0)`) wakes whenever its occupant changes, which an ordered projection does
  often.
- **DV18. To a client.** The representation's container emits one batch per chain (`DV21`), which holds the
  change of the rows and of the rest. A replica made from `getHydration()` and fed by `subscribe` follows it
  with neither the model, the transformation nor the engine (V5); nothing in the wire says that a list is a
  projection. The paths name a row by its id (`/open/~1open~1t1`). A client that takes a projected list as the
  source of a projection of its own knows each item by the id of its row (`S11`); the public way to build one
  there is not in this part (`DV33`).

## With the transformation function: the landing

- **DV19. The place is the projection's alone.** (**Withdrawn 2026-12-27: the view is the value of its key, so
  it cannot arise.**) A result of the transformation that gives a key which is a
  place is a failure of the transformation (V21), `PROJECTION_PLACE_WRITTEN`, judged by Ravioli before anything
  is flushed. When the transformation is declared after the projection, it does not compile either. *Reason*:
  `SK34`: an entry that gives anything at a place writes behind the sink; a silent winner, either way, would
  hide a mistake.
- **DV20. When, and in which order** (V6, V7; **it settles the point ruling P34 left to this part**). Nothing of
  a projection runs during a step: the batches of the model are fed to the engine as they leave (`AD2`), which
  computes nothing (`FL1`). **When a chain is over and a step stands in it** (V6, V7: every batch has left, every
  record is journaled), Ravioli does this, once, in this order:
  1. **the transformation** that V19 chooses runs, as today. If it fails (it throws, or `DV19`), the landing of
     that chain stops here (`DV26`);
  2. **the context functions** run, in the order of their declarations (`DV12`) (**replaced by step 2 of `VW9`,
     2026-12-27: the chains of the result are judged and matched; there is no context function**);
  3. **the flush**: the functions of the chains run, each once per changed item at most (`OP-H6`), and the sinks
     stage (`SK20`). The date given is `(instance.epoch, instance.stepId)` (`DS3`); nothing reads it in this lot;
  4. **the landing** (`DV21`).

  Then the errors of the chain are told and the promise of the call settles (S15), then the queue has its turn.
  A chain in which no step stands runs none of the four (V7). **Every function of the app has run before the
  landing starts: none runs inside `entry`.** *Why before* (`SK39`, 4, allowed both): (a) inside `entry` the
  function would run in the open transaction of the representation, after the patches: a read of
  `instance.representation` there would show the rows of the new step beside the fields of the step before, the
  sight that `S7` forbids, where today it reads the state of before the chain, as a reaction does (V9); (b) no
  code of an app can then meet the `reentrant` of ruling P34, and no test is owed for it; (c) a transformation
  that throws is known
  before anything is staged, so nothing waits pending: only an invalid result, which Crafter alone judges, takes
  the path of `SK39`, 4; (d) it is what Ravioli does today (`factory.ts:547`). *Its price*: the result is held
  from the return of the transformation to the landing, while the functions of the chains run; one of them that
  wrote into it would change what is shown, and would already break `FN1`.
- **DV21. One landing per chain: `output.commitWith(entry)`, and nothing else** (`SK38`). `entry` is a function
  of Ravioli's own: it answers an object with the keys of the transformation's result and, at each place,
  `carried()` (`SK34`); with no transformation, the places alone. It reads and answers, and calls nothing of the
  app. So a chain is one transaction of the representation's container, one batch, **one wake phase for the
  readers of the rows of every projection and of the part the transformation writes** (V6, `S7`). A chain that
  changes only that part writes nothing at or under a place, at a cost that does not follow the size of the
  projections (`SK34`); a chain that changes only rows wakes no reader of that part; a chain that changes
  nothing gives no batch. A factory that declares no projection keeps `owner.reconcile` as it is (`DV32`).
- **DV22. The twin of `SK40`, and the rule of release.** The first test of L4 is, in
  `projection-joint.test.ts` and under this very title: ***"SK40 through Ravioli: a reader of a projected row
  and of a field written by the transformation function wakes once per step"***. A model with a `title` and a
  list; a projection declared by `addProjection`; a transformation that gives `title`; an `autorun` of
  `instance.representationContainer` that reads `representation.title` and a field of a projected row, counted;
  one action whose step changes both. The reader ran once more, exactly; in that run it read the two new
  values; `representationContainer.batchId` moved by one; a listener received one batch. The rules of `SK40`
  hold for it: never skipped, never rewritten to expect two runs, and **no version ships while it is red,
  skipped or absent**.
- **DV23. At creation.** In `create`, after the control states: the declarations (`DV3`), the first run of the
  transformation (V8), the context functions, the first build of every projection, and their landing. **The
  representation that the reactions of creation receive, and that `create` returns, shows the rows.** Whatever
  fails there makes `create` throw (`DV28`, as V22). The run at the end of the chain of the creation (V8) is an
  ordinary landing.
- **DV24. A held step, an undo, a jump.** While a step is held the representation shows the rows of before the
  chain (V7): its batch is withheld (`AD3`), and nothing is flushed before the chain is over. Undone, its batch
  is never given (`FD0`): no function ran for it, no reader woke. A `restore` and a `reset` are one batch of the
  model (`FD6`; "an ordinary batch" until AM22, **a fork batch since**, which the adapter takes as its successor
  by its `base`: `AD2`): the projections follow by their changes, they land with the transformation's part
  when the chain of the arrival is over (RS11), and a row whose item is in both states is the same object.
  **A `fork()`** (with a history; `TIME-TRAVEL.md`, TL11) **is a fork batch with no patch**: it feeds no change,
  and no function of a view runs for it (`TIME-TRAVEL-VIEWS.md`, TV16, TV18).
- **DV25. A call started by a reader of the representation never meets a landing** (ruling P33 owes its test to
  this part; V23). Four cases, **a finding in the second, and one more in the fourth** (ruling I8). **One rule
  under them all: Ravioli asks for a landing only while the representation's container does not wake, and it
  reads that before every landing** (the read of case 2).
  1. *A reader that a landing woke, the landing made inside its chain* (an `autorun`, a listener of
     `subscribe`): the chain is not over, the instance is busy, the call waits its turn (S7) and is a chain of
     its own, with its own landing. Read, not run: `present` runs inside `finish`, before the instance goes back
     to rest (`factory.ts:722`, `:976`, `:787`); T40 of `representation-errors.test.ts` pins it for a
     transformation, and L4 pins it with a projection. **A landing that waited (case 2) is not made inside a
     chain: case 4.**
  2. *The first run of an `autorun` of the representation's container* (and a `restore` or a `reset` called
     there). **Ruling P33 took this as covered ("read, not run"); it is not.** `activity` answers for one
     container (`API.md`, AC4), and Ravioli reads the model's (`factory.ts:658`, `:1042`): the instance is at
     rest, so the step is taken at once, and its landing is asked for while the representation's container
     wakes. Today that is harmless: Crafter queues `owner.reconcile` and runs it when that first run is over
     (RC13). With `commitWith` it is case 5 of `SK39`: `reentrant`, the output reset, a `PROJECTION_INTERNAL`
     for an ordinary program (an effect that loads when its list is empty). **Ruled: the developer sees what he
     sees today.** The step is taken at once; **the landing waits for the end of that wake phase and is made
     then, once for all the chains that ended during it, before the call that started the phase returns**; what
     it throws goes where the errors of a queued reconcile go today (the `onError` of the instance, else
     `console.error`: the promise of the call has settled). For it Ravioli must know that the representation's
     container wakes: **one read is asked of Crafter, `activity` on `FreeContainer`**, as `Container` has it
     (choice 70; three fields the kernel keeps, `index.ts:160-163`), under a lot of Crafter's with its rule and
     its tests (D8: one more reviewed public entry point). **Ravioli reads it before every landing; `waking`
     makes that landing wait.** *Why the read*: it is the field by which `transaction` itself queues
     (`core.ts:538`, `index.ts:162`), so it answers for every wake, case 4 and any that no list names, and it
     costs a getter. *Refused: a facade of Ravioli's over `representationContainer`* (today the raw container,
     `factory.ts:487`) *that counts the callbacks of `autorun`, `subscribe` and `tracker` in progress.* It asks
     nothing of Crafter, but it is a second account of what the kernel already knows, kept in step by hand: a
     wake it does not count is silent until it is a `PROJECTION_INTERNAL`, and the list of cases has now missed
     one twice (ruling P33, then this clause); it wraps every run of every reader of an instance that declares
     a projection; and its count is back to 0 between two readers of one phase (`core.ts:1282-1288`), so it
     does not tell the end of a phase, and the queued write below is owed all the same. The signal of the end
     of the phase is a queued write of the owner (T26), as on the model's side (`factory.ts:345`): the coder's;
     **`repError` takes its token, makes the landing and tells nobody** (`factory.ts:531-534`), as the model's
     side does with `PARK` and `JUMP_CANCELLED` (`:457-458`). *If Crafter's lane refuses the read*: an empty
     `writeStep` whose entry throws a token says the same (thrown at once when nothing wakes, queued
     otherwise). **Its price is paid at every landing, wake or not**: one root transaction opened and undone,
     which moves the step number and the validation tick of the container (`core.ts:857`, `:921`), so every
     computed of the representation checks its sources again at its next read (`observe.ts:246-260`); and
     whether `applyPatches([])` leaves a free kernel at rest as it was is not read.
  3. *The function of a computed of the representation's container*: not changed by this lot. The write of the
     representation throws `TRANSACTION_IN_COMPUTED` there, today as an error of the chain, with L4 as case 4
     of `SK39` (the rows wait and land with the next chain). That the call itself throws ("Transactions" of
     `RAVIOLI-NEXT.md`) becomes possible with the read of 2, and is Ravioli's lane's.
  4. *A reader that a landing which waited woke* (an `autorun`, a listener of `subscribe`, the `onInvalidate`
     of a tracker). **Case 1 does not cover it** (found by the review of this clause, ruling I8). The landing
     of case 2 is made from Crafter's queue (`core.ts:1315-1330`), when Ravioli is back to rest
     (`factory.ts:787`), and its commit opens a wake phase of its own (`core.ts:1269`). A reader woken there
     that calls an action is not made to wait: its step is taken at once, and its landing is asked for while
     the container wakes: case 5 of `SK39` again. Today it is harmless, as in case 2: the queued `reconcile`
     wakes its readers the same way, and the `reconcile` of the new chain is queued in its turn. **Ruled as
     case 2, by the same read: the step is taken at once; its landing waits for the end of that phase, and is
     made before the outermost call returns** (Crafter empties its queue before it does, `core.ts:1319`). What
     that chain flushes meanwhile stages for that landing: a reader that a landing woke may stage (ruling
     P34). **Ravioli does not hold the instance busy around a landing that waited.** *Reason*: held busy, the
     call would wait its turn where today its step is taken: a change of what a developer sees, for a program
     that did nothing new, and a second mechanism where the one read already answers.

  **The chains that end during one wake phase land together or not at all** (AM18, B1, on the review of the
  code of V1b; `VW11` wins over "the developer sees what he sees today", which is true of a phase whose chains
  all land and gains this exception). Inside one wake phase (cases 2 and 4), chain X ends well: its flush ran,
  its landing waits for the end of the phase. Chain Y then ends in the same phase, and fails.

| Y fails | what waits | what is shown after the phase |
|---|---|---|
| before its flush: the transformation throws, or a chain is refused at step 2 of `VW9` | nothing is flushed (choice 106); what waits is kept | **X, whole**: its field and its rows |
| in its flush: a view faults (`VW11`) | dropped | **nothing of the phase**: the representation as it was before X |
| at the landing: its result is invalid (`DV26`, second item) | Y's result took the place of X's in what waits; the one landing is refused (`SK39`, 4) | **nothing of the phase** |

  **The rule.** The landing that waits is one landing for all the chains that ended during the phase: it
  shows the state of the last chain that flushed, whole, or nothing. When a chain of the phase fails once its
  flush has begun, nothing of the phase is shown: the representation is whole as it was before the phase, the
  error is told as it is today (once, as V21 tells it, for a fault; to `onError`, else `console.error`, for
  what the landing throws: the promises of both calls have settled), and everything lands with the next chain
  that lands, in one batch. A chain that fails before its flush leaves what waits as it is.
  *Why X cannot be shown alone.* The rows are not kept per chain. Y's flush restaged the sinks it touched
  (ruling P11), so the pending patches are those of X and Y together, and a landing made with X's field would
  carry rows of Y's step: the other views one step ahead of the view that faulted and of the field. That is
  a sight the model never had, which `VW11` and `VW15` ("it never shows a wrong row") both forbid; X's field
  with the rows of before X is a mixed sight too (`VW10`: one write).
  **A developer can see it, in one corner**: two or more calls made at once from a reader of the
  representation, the later one failing in a view or by its result. With plain arrays X would show; with
  views it shows one good chain later. Nothing wrong is shown meanwhile and nothing is lost. **So it is
  Daniel's, as a proposal; the code is what is recommended, and nothing waits for his answer.** To be read
  to him as it is:

  > A rare case with views. A reaction of the screen (an `autorun` on the representation) calls two actions
  > at once, the first time it runs. The first action succeeds. The second fails inside a view (a function of
  > `where` or `map` throws) or returns a result that cannot be shown.
  >
  > - With plain arrays, today: the screen shows the result of the first action, and the error of the second
  >   is reported.
  > - With views, in this version: the screen shows neither. It stays as it was, the error is reported the
  >   same way, and the result of the first action appears with the next action that succeeds. Nothing wrong
  >   is ever shown and nothing is lost.
  >
  > The reason: the rows of the two actions are computed together, so the first cannot be shown without rows
  > of the second, which would be a half-updated screen. We refuse that.
  >
  > **Do you accept this for the first version?** Recommended: yes. Showing the first action alone is
  > possible later; it is a piece of work of its own in the engine, not sized yet.

  *If he refuses*: showing X whole needs the rows of X apart from those of Y: a copy of what the sinks hold
  (their mirrors and their pending patches) taken at each landing that waits, a landing made from it, then
  every view built again. It is a lot of its own, of the output and of the engine, not opened and not sized;
  it is not V1d.
- **DV26. When the landing does not land.**
  - **The transformation fails** (it throws; `DV19`): nothing is flushed and nothing lands; the representation
    is whole as it was, **the rows included** (`S13`, V21). The engine keeps what the batches changed, and the
    rows land with the next chain whose transformation succeeds, in that one step.
  - **Its result is invalid** (V10, V17: found by Crafter, inside the landing): case 4 of `SK39`. The same
    sight; the patches wait pending. **When the landing is one that waited for the end of a wake phase**
    (`DV25`, 2 and 4), what it throws goes to `onError`, else to `console.error`, not to a promise (they have
    settled), and nothing of the phase is shown, an earlier chain that succeeded included (AM18, B1; `DV25`,
    the table). **A result that is the root of the representation itself** is not found by Crafter: on an
    instance that has views Ravioli refuses it first (`VW15`; AM18, B6).
  - **A patch does not apply** (case 3 of `SK39`: a defect of the layer, never the developer's): Ravioli lands
    the transformation's part alone, resets the engine, flushes and lands again, at once; a reader of both may
    run twice in that chain, the one case; `PROJECTION_INTERNAL` is told.
  - **A reader throws when it is woken**: V23, unchanged; the landing has landed.

## Errors

- **DV27. One form** (D10; "General form" of `RAVIOLI-NEXT.md`: one error type). Every error of a projection is
  a `CrafterError` whose `code` is one of `RP3`, whose `report` is the object of `RP2` (the name of the
  projection is its place, `RP4`; an operator that has no name is its word and its rank, `where[1]`), and whose
  `cause` is the value a function threw, when one did. The message ends with the remedy of its code.
- **DV28. At the declaration and at creation: thrown.** (**Replaced by `VW11`, 2026-12-27.**)

| when | what | code |
|---|---|---|
| the builder call | a place that is not a string, is empty, is no key of a free object, or is declared twice | `PROJECTION_BAD_PLACE` (new) |
| the builder call | `declare` is not a function | `PROJECTION_BAD_CHAIN` |
| `create` | a static representation and a projection in one factory | `INVALID_DECLARATION` (Ravioli's) |
| `create` | `declare` threw anything that is not an error of this table | `PROJECTION_DECLARATION_THREW` (new), with its `cause` |
| `create`, inside `declare` | an operator given what is not a function (for `orderBy`, nor a field name); a `dir` that is neither `'asc'` nor `'desc'`; a `with` given a value; aggregates that are not the record of `DV11` | `PROJECTION_BAD_CHAIN`, thrown by the method |
| `create` | `declare` answered what is not a chain | `PROJECTION_BAD_CHAIN` |
| `create` | the source (`DV4`) | `PROJECTION_BAD_SOURCE` |
| `create` | the first transformation gives a key that is a place | `PROJECTION_PLACE_WRITTEN` (new) |
| `create` | the first build faults | the code of the fault (`DV29`) |

- **DV29. In a chain: the projection alone stays behind, and the error is told** (**replaced 2026-12-27 by
  `VW11`, AM11: a view that faults is a failure of the transformation, and nothing of the step is shown. The
  list of faults and the way the error is told stand; "keeps the content of before, the others land" goes.**)
  (`S8`, a working ruling; the second half of `OPEN(Q22)`). A fault of a projection (a function that throws,
  `PROJECTION_FUNCTION_THREW`; a `map` that gives no row, `PROJECTION_BAD_ROW`; `PROJECTION_BAD_SORT_KEY`;
  `PROJECTION_BAD_GROUP_KEY`; `PROJECTION_SUM_NOT_FINITE`; a row that cannot be written,
  `PROJECTION_ROW_NOT_WRITABLE`; a context that cannot be made, `PROJECTION_BAD_CONTEXT` or
  `PROJECTION_FUNCTION_THREW` on `with`): that projection keeps the content of before, the others and the
  transformation's part land, and it is rebuilt at the end of the next chain. **The error is an error of the
  chain** (S15), as a transformation that fails is (V21): told once per projection and per chain, to `onError`
  when the option is given, and the promise of the call resolves; otherwise it rejects the promise of the call
  that started the chain. The steps stand. **A projection that still faults is rebuilt, and told, at the end
  of each chain** (`AT5`: no spacing): a fault is a defect to mend, and each report names it.
- **DV30. A source that is gone** (`SK30`, `S9`). (**No longer reachable on the model side, 2026-12-27: `VW8`.**)
  When the model holds no collection at the path any more, the
  projection **keeps showing its last rows** (a number, its last value), `PROJECTION_SOURCE_GONE` is told once,
  as an error of the chain in which it left, and the projection is built again when a collection stands at the
  path. *Reason*: a collection that leaves under a declared projection is far more often a mistake than an
  intent, and an empty list would hide it. *The other answer* (the list is emptied and nothing is told) is one
  `assign` of an empty state by Ravioli (`SK30`): it moves this clause alone. Daniel's (question 4).
- **DV31. Never the developer's**: a landing that does not land for a patch (`DV26`), and every internal error
  of the engine (section 13): `PROJECTION_INTERNAL`, always told, the projections rebuilt, no row that stays
  killed (`SK27`).
  **"Always told" holds beside a fault of a view** (AM18, B4). When a flush reports an internal fault and a
  fault of a view, both are told: the faults are read whole first, the internal error is told, then the
  fault of the view is thrown as `VW11` says. Nothing of the step is shown (the rule of the view); the order
  of the two errors is not specified. (The code of V1b threw the fault of the view and dropped the other.)
  **An internal error in a flush where no view faults** is told once and the chain lands. **A landing that
  the output refuses for another reason than a patch** (a kind other than `commit`: a landing asked while
  the container wakes or inside a transaction, which Ravioli's own reads exclude) is told once as
  `PROJECTION_INTERNAL`, nothing of the chain is shown, and the next chain shows both in one batch: **the
  recovery of `DV26` (the transformation's part landed alone, at once; choice 110) is made for kind `commit`
  only**, since a second landing made at once would meet the same refusal (AM18, B3; ruled as it is coded).
  **To tell the two, Ravioli reads the `name` and the `kind` of the error the output threw** (AM18, B5;
  choice 104).

## Cost, and what does not change

- **DV32.** A factory that declares no projection is what it is today, to the line: no engine, no output, no
  listener on the model, `owner.reconcile` at the end of a chain; the suites of `ravioli-next` do not change.
  With a projection: the model's container has one listener more, so it builds a batch at each step (the cost
  that lot L1 of the plan meant to spare; out of this round); the transformation still runs in full once per
  chain (it is smaller: what a projection shows is no longer computed there); the flush costs with what
  changed, and a changed context costs one pass over the source of its projection. The measure is the plan's
  (the cases A to K through the public declaration, against the same representation written with plain
  arrays), run with L4b on the PC of `ME0`; by the rule of the alpha it is a record, not a gate.

## Not in this part

- **DV33.** Written with their own lots, each with its contract:
  - (**withdrawn 2026-12-27 by D17: no check at run time, in development or anywhere. This item is not
    built; what a version must ship with is the lint rule, `DC16` as reworded.**)
    **the check of development, and its defaults by mode** (D9, `RC7` to `RC11`; the table the profiler asks
    for): it waits for L2c, whose `verify`, `setCheck` and `setProbe` are inert stubs today. **No version ships
    a declaration without it, on by default in development and in tests** (lot L4d): a function that reads a
    variable outside its item and its context is silent without it (`DV3`);
  - **modifying a running chain** (D6, `OPEN(N7)`, `N11`), and with it the handle of a projection on the
    instance and the names of the operators: L4d, after L2c. Nothing here closes it: an operator has no name in
    this part, and the reports use the derived ones (`RP4`);
  - **the client side** (a perception built outside any container, `AD5`, `HY2`; the two stages, `OPEN(N8)` to
    `N10`): L4e, with L6;
  - **the decimals of a sum** (`OPEN(N12)`, Daniel's): it cannot be an option of the builder alone. Cents are
    exact only as integers divided once, when the total is written, and the output has a form for a row, not
    for a number (`SK8`). If Daniel wants it: a small lot, one sentence of the part "Output" and the option;
  - a projection under an object of the representation (`DV14`), bound to a control state (`DV15`), on a source
    that may be absent at creation (`DV4`); and what E8 excludes.

## Tests of L4, and its lots

**Replaced by "Tests and lots of the amendment" above (2026-12-27): the lots are V1a to V1c, V1L and V2. The
cases below stand where the amendment keeps their clause, under the new file names.**

The rules of section 19 hold: the contract, then the tests (red, by a test author, on an inert stub of the names
below), then the code by a coder who edits no test, then the blocking review of the uncommitted diff; each test
names its clause in its title; one file at a time, on the PC of `ME0`.

**Three lots here, and two announced.** L4a depends on nothing of Ravioli and may start at once. L4b needs L4a
and Crafter's read (`DV25`, 2).

| lot | what it owes | test files, green when it lands | size (lines of `src`, a judgement) |
|---|---|---|---|
| **L4a**, the chain (in `packages/projections`) | the names in one module (`NM1`); `project` and the methods of `DV5` to `DV12`, which make a `Chain` of section 3, the form of a group row and the context function; the refusals of the methods; the types of `DV13`; `rowId` and `rowKey` by place name; the second entry of the package (choice 104) | `api-chain`, `api-names`, `types/api.types` | 220 to 300; 1 to 1.5 days |
| **Crafter's read** (a lot of Crafter, beside L4a) | `activity` on `FreeContainer`, with AC1 to AC5 said for it | Crafter's own | about 5, and three tests |
| **L4b**, the declaration and the landing (in `packages/ravioli-next`) | `addProjection` (`DV1` to `DV4`); the place and the types (`DV14` to `DV16`); the feed, the four acts of `DV20`, `commitWith` and Ravioli's `entry` (`DV21`); creation, the held step, the jumps (`DV23`, `DV24`); the landing that waits (`DV25`); what does not land (`DV26`) | `projection-joint` (the twin of `SK40` first), `projection-declaration`, `projection-context`, `projection-reader-call`, `projection-equivalence`, `types/projection.types` | 200 to 280; 2 to 2.5 days |
| **L4c**, the errors | the codes of `DV28` to `DV31` with their reports (`src/report.ts` of the projections for these codes; L5 completes it: the bounds of `RP5`, the codes of the check and of the tracked reads); how each is told | `projection-errors` | 120 to 180; 1 to 1.5 days |
| *L4d*, the check and the running chain | `DV33`; after L2c; its own contract | | not sized here |
| *L4e*, the client side | `DV33`; with L6; its own contract | | not sized here |

**The files, and the cases each one names.**

- `packages/projections/test/api-chain.test.ts` (L4a) — `DV5` to `DV12`. Each case declares a chain and reads
  the `Chain` it makes, then runs it on a bare core against the plain function a developer would write.
  - *"DV5 each call answers a new chain and changes none"*; *"DV5 a chain with no end is the list in source
    order"*; *"DV5 what the grammar excludes is not a method"* (a stage after an end, two ends, a second `with`,
    a `with` after a stage);
  - *"DV7 where passes on a truthy result"*; *"DV8 a list with no map hands the item"*; *"DV8 where after map
    receives the row"*;
  - *"DV9 orderBy by a function, by a field name, asc and desc; equal keys in source order whatever dir"*;
  - *"DV10 count and sum make a number"*;
  - *"DV11 the aggregates function is called once, at the declaration"*; *"DV11 the row of a group is { key,
    ...aggregates }, and { key } with none"*; *"DV11 the groups read by key, or by the orderBy that follows"*;
    *"DV11 an aggregate named key, a value that g did not make: PROJECTION_BAD_CHAIN"*;
  - *"DV12 with takes a function, once, first; a value is PROJECTION_BAD_CHAIN"*; *"DV12 only where and map
    receive the context"*;
  - *"DV28 each method refuses what is not a function"*, one row per method.
- `packages/projections/test/api-names.test.ts` (L4a) — `NM1`: *"the entry exports the names of names.ts and
  nothing else"*; *"no other file of src spells a public name"*; *"DV16 rowId and rowKey, there and back, for a
  key that holds / and ~"*.
- `packages/projections/test/types/api.types.ts` (L4a) — `DV13`: the item is its snapshot with `$id`, read-only;
  `with` types the context; negative: a `where` with a third parameter, an `orderBy` that reads the context, a
  field name the row has not, `sum` of a text, a list of leaves as a source, a stage after `count()`.
- `packages/ravioli-next/test/projection-joint.test.ts` (L4b) — `DV20` to `DV24`, `DV26`.
  - ***the twin of `SK40`***, under its title, word for word (`DV22`), first in the file;
  - *"DV20 P34 the transformation and the context functions run before the landing: read from them, the
    representation shows the rows of before the chain"* (it is the test of the point P34 left open);
  - *"DV20 V6 a step and the two steps its reactions propose: one landing, one batch, each function once per
    changed item"*; *"DV20 V7 a proposal rejected, one with no net change, a discarded call: no function of a
    projection runs, no batch"*;
  - *"DV21 SK34 a chain that changes only the transformation's part writes nothing at or under a place, and the
    rows are the same objects"* (the test `SK34` owes: the entry Ravioli builds); *"DV21 a chain that changes
    only rows wakes no reader of the transformation's part"*; *"DV15 no transformation: the representation is
    the projections alone"*; *"DV15 the projection is shown whichever bound transformation runs"*;
  - *"DV23 V8 at creation the rows are there for the reactions of creation and when create returns"*;
  - *"DV24 V7 while a step is held the representation shows the rows of before; undone, no function ran and no
    reader woke; released, one landing"*; *"DV24 RS11 after a restore and after a reset: one landing, and a row
    whose item is in both states is the same object"*;
  - *"DV26 S13 the transformation throws: nothing of the chain is shown, the rows included; the next chain
    shows both in one batch"*; *"DV26 an invalid result: the same"*; *"DV19 a result that gives a key which is
    a place: PROJECTION_PLACE_WRITTEN, and the same sight"*.
- `packages/ravioli-next/test/projection-reader-call.test.ts` (L4b) — `DV25`: **the test ruling P33 owes.**
  - *"DV25 V23 P33 an action called by a reader of the representation that a landing woke waits its turn: a
    chain of its own, a second batch, never reentrant, nothing to onError"*, for an `autorun` and for a listener
    of `subscribe`;
  - *"DV25 P33 an action called from the first run of an autorun of the representation: the step is taken, its
    landing is made when that run is over and before autorun returns; one batch, never reentrant"*; the same
    for two actions called there (one landing), and for a `restore`;
  - *"DV25 P33 an action called by a reader that a landing which waited woke: the step is taken at once, its
    landing is made when that phase is over and before the outermost call returns; a batch of its own, never
    reentrant, nothing to onError"* (`DV25`, 4), for an `autorun`, a listener of `subscribe` and the
    `onInvalidate` of a tracker. The first run of an `autorun` calls a first action; a second reader, set
    before it, calls a second action once, when the landing of the first wakes it, and reads right after its
    call: the model shows the second step, the representation does not yet;
  - *"DV25 an action called from a computed of the representation: TRANSACTION_IN_COMPUTED is an error of the
    chain, and the next chain lands the rows"*: a pin of what is, not a rule (`DV25`, 3); its author first
    asserts, on a factory with no projection, that the step is taken there today, and the case moves if
    Ravioli's lane rules that the call itself throws.
- `packages/ravioli-next/test/projection-declaration.test.ts` (L4b) — `DV1` to `DV4`, `DV14` to `DV16`: F1 to F7
  for `addProjection` (a new factory; two extensions of one piece do not see each other; frozen); *"DV3 declare
  runs once per instance, with the model as created"*; *"DV4 the source is a path: the object above the
  collection is replaced, the projection follows"*; *"DV16 idOf(row) is the place and the id of the item;
  getById(rowId(place, id)) finds it; two projections of one collection are two rows"*; and the type test that
  `ReadContainer` is a `ContainerSurface` (`AD1`).
- `packages/ravioli-next/test/projection-context.test.ts` (L4b) — `DV12`: *"the context function runs once per
  chain in which a step stands, before the flush"*; *"an equal context runs no function of the chain"*; *"a
  changed context computes the projection again, in one batch"*; *"the value of a computed reaches a projection
  by its context"* (D4); *"a context that depends on the control states"*.
- `packages/ravioli-next/test/projection-equivalence.test.ts` (L4b) — for each model of the rig, on random
  steps: the snapshot of the representation equals that of a twin instance whose transformation writes the same
  lists with `filter`, `map`, `sort` and `reduce` (the ids apart); one batch per chain at most.
- `packages/ravioli-next/test/projection-errors.test.ts` (L4c) — one case per row of `DV28`, with its code and
  the place in its report; *"DV29 a function that throws: that projection keeps its rows, the others and the
  transformation's part land, the error is told once, to onError, and rejects the call without it"*; *"DV29 it
  is rebuilt at the next chain, only what differs is written"*; *"DV29 a context function that throws is a fault
  of its projection alone"*; *"DV30 a source that leaves: the last rows stay, PROJECTION_SOURCE_GONE once; it
  comes back: built again"*; *"DV26 SK39 (3) a patch that does not apply: PROJECTION_INTERNAL, the
  transformation's part is shown, the rows are right when the chain is over"*.
- `packages/ravioli-next/test/boundary.test.ts` gains: `@warfog/projections` is imported by its entry and by
  its owner's entry, and by nothing deeper.

**Six mutants** (the rule of section 19; the numbers go on from 26):

| # | lot | mutant | clause | expected red in |
|---|---|---|---|---|
| 27 | L4b | the chain lands by `output.commit()` then `owner.reconcile` | `DV21`, `DV22` | `projection-joint` (the twin) |
| 28 | L4b | Ravioli's `entry` is the transformation's result alone, with no `carried()` | `DV21` | `projection-joint` (only the transformation's part changes) |
| 29 | L4b | the transformation is called inside `entry` | `DV20` | `projection-joint` (the transformation runs before the landing) |
| 30 | L4b | the flush runs at each step, not when the chain is over | `DV20`, `DV24` | `projection-joint` (three steps; a held step) |
| 31 | L4b | the landing does not wait when the representation's container wakes | `DV25` | `projection-reader-call` (the first run of an autorun; a reader woken by a landing that waited) |
| 32 | L4a | a method of the chain changes the chain it was called on and answers it | `DV5` | `api-chain` |

## Arbiter's choices for L4

**Seen by a developer (`DC1` to `DC16`).** Each is ruled, provisional, and shown to Daniel before any test.

- **DC1.** A projection is declared once, on the factory (`DV1`). *Reason*: `LC2`, D6, D7.
- **DC2.** The declaration function runs once, and receives the model alone (`DV3`). *Reason*: it names a
  collection; anything else it read would be read once.
- **DC3.** The collection is in the model at creation, and is known by its path (`DV4`). *Reason*: the path is
  all the engine keeps. A limit, with its lever written.
- **DC4.** A place is one key of the root, named once, and the transformation may not write it (`DV14`, `DV19`).
  *Reason*: no parent to lack, and no silent winner.
- **DC5.** A projection is shown whichever transformation runs (`DV15`). *Reason*: it lives as long as the
  instance; a place that came and went with a control state would be built and dropped with it.
- **DC6.** A list needs no `map`; `where` passes on a truthy result; a `map` that gives nothing is an error
  (`DV7`, `DV8`). *Reason*: the defaults of the engine; less to write, and a plain array behaves so.
- **DC7.** A sort key is a function of the row or the name of a field, never a comparator; `'asc'` or `'desc'`
  (`DV9`). *Reason*: a key gives a total order; a comparator may be inconsistent and break a list in silence.
- **DC8.** Groups: `groupBy(by, g => ({ … }))`, rows `{ key, … }` (`DV11`). *Reason*: the form recommended by
  question 8 of the plan. Its trap is said: the function names the aggregates, once.
- **DC9.** The context is a function of the model and of the control states, run at the end of each chain;
  plain data; read by `where` and `map` (`DV12`). *Reason*: declared once, a context cannot be a value.
- **DC10.** A function receives a frozen plain copy of its item, `$id` kept (`DV6`). *Reason*: D2, D5; with
  `$id` a row can name its item to an action.
- **DC11.** Every function of the app runs before the landing, the transformation first (`DV20`). *Reason*:
  the four of `DV20`.
- **DC12.** One form of error; thrown at the declaration and at creation, an error of the chain afterwards; a
  projection that still faults is told at each chain (`DV27` to `DV29`). *Reason*: D10, V21, V22.
- **DC13.** A source that is gone keeps its last rows and is told once (`DV30`). Daniel's to overrule.
- **DC14.** An action called from the first run of an autorun of the representation, or by a reader that a
  landing which waited woke, does what it does today (`DV25`, 2 and 4). *Reason*: a lot must not change what a
  program that declares no projection sees, nor make an ordinary program an internal error.
- **DC15.** `rowId` and `rowKey` are public (`DV16`). *Reason*: `S1` makes the id of a row a composed text; a
  developer must not have to know how it is escaped.
- **DC16.** No version ships a declaration without the check of development (`DV33`). *Reason*: the one
  mistake the declaration invites is silent without it. (**Withdrawn as written, 2026-12-27, by D17: there is no check
  of development. It reads now: no version that exports `view` is published without the lint rules,
  `VIEWS-LINT.md`, `LN10`. *Reason*: the same mistake, and the lint rule is the one check Daniel chose for
  it.**)

**Internal (choices 103 to 112).**

103. *The chain is built in `packages/projections`, outside the core, and Ravioli re-exports the entry of that
     package.* A client builds chains with the same words and no Ravioli (`AD5`); an app has one import; no
     public name of the projections is spelt in Ravioli but `addProjection`, which is Ravioli's.
     **Amended 2026-12-27 (AM20; `VIEWS-ENTRY.md`; the relay's decision, reversible): the re-export is made
     by a second entry of Ravioli, `@warfog/ravioli-next/views`, and no longer by the main one.** "An app has
     one import" is no longer true: an app that uses views writes two, `createContainer` from the main entry
     and `view` (with `rowId`, `rowKey` and the types of a chain) from the views entry; the main entry loads
     no module of the projections (VE1 to VE3). An app on the standalone bundle still has one (VE14). What
     stands: the chain is built outside the core, and an app takes `view` from Ravioli (`VW12`, 3). **Beside
     the three names of the re-export (VE1), two things of the projections are spelt in Ravioli, in
     `view-slot.ts`, because they are needed when nothing of the projections is loaded**: the key of the mark
     of a chain (VE7; a test pins that the two spellings agree) and, in the one sentence of VE8, the word
     `view`. That sentence is Ravioli's, under the code the container gives such a result (`INVALID_VALUE`):
     no code and no sentence of `names.ts` is spelt (choice 104).
104. *The package gains a second entry, for an owner* (`@warfog/projections/owner`: `attachContainer`,
     `attachRepresentation`, their types). Its first entry exports the public names only (`NM1`), and Ravioli
     needs the adapters; the boundary test of `ravioli-next` allows these two entries and nothing deeper.
     **Ruled 2026-12-27 (review of the tests of V1a): the owner's entry is open, under one rule: it exports what
     an owner needs, and no key of the first entry** (`NM1`; so not the adapter's `rowId` and `rowKey` either).
     With V1a: `attachContainer`, `attachRepresentation`, `isChain` (`VW3`), and their types. With V1b, as its
     tests ask: the maker of the errors a developer sees. **Ravioli spells no code and no sentence** (choice
     103): a fault of the flush (`Fault`), an error thrown by a landing, and Ravioli's own refusals (`VW9`, step
     2; named by neutral kinds, as the faults of section 3 are) are turned into the `CrafterError` of `VW11` by
     one function of the package, outside the core (`RP1`), with the codes and the sentences of `names.ts`.
     **Ruled 2026-12-27 (review of the tests of V1b): that function is internal, and no test pins its
     signature** (this sentence read "its signature is pinned by the first tests of `view-errors`"). Those tests
     go through `create`, the actions and `onError`: they pin what a developer receives (a `CrafterError`, its
     code, the sentence its message ends with, the key of the view, `cause`), which is the contract, and they
     cannot pin a function they never call. Its name, its arguments and the neutral kinds Ravioli gives it are
     the coder's, read at the review, and change with no test; no test of `packages/projections` is owed for
     them. **What stays pinned, by two tests that read the sources**: no file of `packages/projections/src` but
     `names.ts` spells a code (`api-names`, `NM1`: written); and **no file of `packages/ravioli-next/src` spells
     a code of the projections**: owed with V1b, one case of `boundary.test.ts`, *"choice 104 no file of src
     spells a code of the projections"* (no `PROJECTION_` followed by a capital in the sources read without
     their comments, as the case of `NM1` reads them). Without it, a refusal that Ravioli made with
     `ravioliError` and its own copy of a sentence would pass every test of `view-errors`. Since the package
     makes the errors, `ProjectionOutputError` is not exported for
     `SK25` (`unwritable` read as `PROJECTION_ROW_NOT_WRITABLE`): that reading is made inside the package, and
     neither error class is exported until a test of V1b needs one. **How the entry resolves**: `package.json`
     has `exports` (`.` to `dist/index`, `./owner` to `dist/owner`, each with its `types`), and `typesVersions`
     (`owner` to `dist/owner.d.ts`), because TypeScript 4.7 under `moduleResolution: node` does not read
     `exports`. Inside the repository a consumer maps both specifiers as it maps Crafter (`paths` in its
     tsconfig files, to `src` and to `dist` for the build; `moduleNameMapper` in jest): that wiring is the first
     commit of V1b.
     **Ruled 2026-12-27 (review of the code of V1b, AM18). B5: Ravioli reads the `name` and the `kind` of an
     error the output threw, and that is allowed.** This choice forbids a code and a sentence in Ravioli, not
     those two strings. Ravioli must know more than the error to make: it chooses the act (land the entry
     alone and build again; reset and tell; or V21), so a neutral kind given to the maker of the errors
     would not remove the reading, it would move it behind a second answer of the owner's entry. The two
     strings are pinned through the real output by two tests of `view-errors` (the case of `DV26`, kind
     `commit`; the case of another kind, `DV31`): if the package renames the class or a kind, one is red.
     When the owner's entry is next opened for another need (the reports of `RP2`, or a need of V2), the
     reading moves into the package as a neutral answer; no lot owes it before.
     **B9: the exact version of `@warfog/projections` in the `dependencies` of `ravioli-next` stays.** With
     yarn 1 a prerelease version of a workspace is matched reliably by its exact number only, and the
     lockfile check passes as it is. What keeps the line in step is a test of `boundary.test.ts`, *"choice
     104 each @warfog package named in dependencies has the version of its package in this repository"*: a
     bump that forgets the line is a red test with a plain message, before any install. **`@warfog/crafter`
     is not declared there, and that is for the lot of the publication**: it is so since the package exists
     (`paths`, `moduleNameMapper` and the aliases of the bundle resolve it; `packages/projections` does not
     declare it either), every package is `private`, and what is used first is the vendored standalone
     bundle, which holds the three. How the three packages name one another (dependencies, peers, or the
     bundle alone) is decided once, when one of them is published; the test covers the line the day it is
     added. *(Settled in 2.0.1: the packages are published, and `@warfog/crafter` is an exact dependency of
     `@warfog/projections` and of `@warfog/ravioli-next`.)*
105. *`entry` is a closure of Ravioli's over a result it already holds* (`DV21`). It closes the open point of
     ruling P34 with no test owed for a call from inside `entry`.
106. *A chain whose transformation failed is not flushed* (`DV26`). The engine holds the changes at no cost;
     flushed, each such chain would stage patches that the next must restage with a hydration (ruling P11).
107. *A context that cannot be made is raised as a fault of kind `sink`, by a sink of Ravioli's around the
     place's* (`DV29`). The engine has no way to leave one projection out of a flush; a sink that throws is the
     one it has (`AT3`), and it gives exactly `S8`.
108. *One read is asked of Crafter, made before every landing; the probe is the fallback; a facade that counts
     callbacks is refused* (`DV25`, 2 and 4; ruling I8). Choice 70 exists so that no layer opens a transaction
     to learn where a container is; the read is the kernel's own field, a facade is a copy of it kept by hand,
     and the probe costs every landing.
109. *At creation the rows land by one `commitWith` in `create`* (`DV23`). The container is made from the first
     result, as today; `batchId` of the representation is then not 0 when `create` returns, which nobody could
     have observed.
110. *The recovery of `SK39`, 3, is made at once, in the same chain* (`DV26`). A projection one chain behind
     with nothing to show for it is worse than a reader that runs twice, once, on a defect that is told.
111. *The chain first, with no Ravioli in its tests* (the lots). The words and the types are what Daniel may
     change; they are the cheapest part to redo, and L4b does not spell one of them.
112. *The name of a projection, for the engine and the reports, is its place* (`RP4`, `DV27`).

**Open, and whose it is.** Daniel's, each built on its recommendation: `OPEN(N6)` (`DV1`), `OPEN(N4)` (`DV6`),
`OPEN(Q8)` (`DV11`), `OPEN(N12)` (`DV33`), what a source that is gone shows (`DV30`), the limits of `DV4` and
`DV14`, the version (`DV33`); and from L3, still to show him: `S1`, `S8`, `S13`. Crafter's: `activity` on
`FreeContainer` (`DV25`). The later lots': `OPEN(N7)`, `N11` (L4d); `OPEN(N8)` to `N10` (L4e, L6). The words
themselves stay set aside (`NM1`).

**Questions for Daniel** (the same, in plain words and in French, in `_perf-ravioli/L4-FOR-DANIEL.md`):
1. A projection is declared once, on the factory, and not inside the function of the representation.
   Recommended: yes (`DV1`).
2. In this first version the collection must exist when the instance is created, and a projection is shown at a
   key of the first level of the representation. Recommended: yes, both (`DV4`, `DV14`).
3. The copy of the item that a function receives keeps `$id`. Recommended: yes (`DV6`).
4. A projection whose collection has left the model keeps its last rows and the error is told, rather than
   showing an empty list in silence. Recommended: yes (`DV30`).
5. Groups are written `groupBy(by, g => ({ … }))` and read `{ key, … }`. Recommended: yes (`DV11`).
6. An option that declares the decimals of a sum. Recommended: yes, later, as a small lot (`DV33`).
7. Which version first carries a declaration. Recommended: an alpha of 2.0, once L4a to L4c, the check (L2c,
   L4d) and the safeguards (L5) have landed; none before.

**Not verified.** Nothing of this part was run. Read, at `cc487a3`: that `present` runs inside `finish` while
the instance is busy, and that a call made then is queued (`factory.ts:722`, `:976`, `:787`); that Ravioli reads
the `activity` of the model's container only (`:658`, `:1042`) and that `activity` is of one container (AC4);
that `FreeContainer` has no `activity` (`index.ts:251-263`) and that the kernel keeps its three fields
(`:160-163`). **Not verified**: that the first run of an `autorun` of a free container counts as a wake for a
transaction asked there (read on `core.ts:538`, `:1336-1337`, not run: the test of `DV25`, 2, says it, and if
it does not the case does not exist; read a second time by the review, ruling I8, still not run); that the
commit of a landing made from Crafter's queue wakes its readers while Ravioli is at rest (`DV25`, 4: read on
`core.ts:1269`, `:1315-1330` and `factory.ts:787`, not run: its test says it); that a chain may flush and stage
inside the wake of a landing (ruling P34 says so; `representation.ts:679`, `:1081`; never run through Ravioli);
what `applyPatches([])` does on a free kernel at rest (the probe of `DV25`, 2, only); that a queued write of the
owner can serve as the signal of the end of that phase from inside Crafter's queue, and that a landing asked
from `repError` there is a root step taken at once, as the parked step is on the model's side (`core.ts:1033`,
`:1321-1325`; `factory.ts:457`, `:734-740`); that `pathOf` answers for
a collection reached through `instance.model` in `create`, before any step; that the types of `DV13` hold on
the TypeScript of the repository (the builder by layers, a `Rep` that is a union of bound transformations);
what `test 16b` and "Transactions" ask of a computed of the representation (`DV25`, 3, was not read to the
end); every size and every day of the table.

# Part "API" (lot L4)

**The part "Declaration", above, is the contract of the lots L4a to L4c: what a developer writes on the model
side. This part keeps what is not written yet** (`DV33`: the lots L4d and L4e), and the notes left for it.

Written at first as "to write with L4, after Daniel's answers to section 8 of the plan". What the revision
already fixes for it: `NM1` (one module for the public names); the type of an item is the type of its snapshot, not of its instance (`FN2`,
`N4`); a public way to build a perception on a client, outside any container (`AD5`, `HY2`); computed and projection
are two words, joined by the context (D3, D4, `LC5`); a projection is an object that outlives a run and whose chain
can be changed (`N6`, `N7`, section 21); the two stages of section 22 (`N8` to `N10`).

Added by the delta of 2026-12-25: the date given to `flush` takes **Ravioli's** epoch, `instance.epoch`, not
Crafter's (`DS3`; the two are equal on an instance since AM22, and the date still takes `instance.epoch`); the option of `sum` that declares a number of decimals, if Daniel wants one (`OPEN(N12)`); the
one table of the defaults by mode that the profiler asks for (development and tests: the check and the profile at
rate 1; production: both at 0; `RC8`, `RC11`); the model-side adapter is given `instance.container`, the read
facade, and a test on Ravioli's side checks that its type is a `ContainerSurface` (`AD1`).

Added by ruling M3 (2026-12-26; provisional, to show Daniel before any merge): **the joint write is no longer a
condition of L4, it is the lot L3d. What L4 owes of it**: Ravioli's chain lands by `output.commitWith(entry)` and
by nothing else (`SK38`; today `owner.reconcile(this.transform())`, `factory.ts:547`), with the recovery of
`SK39`; **its first test is the twin of the named test of `SK40`**, the same sentence through a Ravioli instance,
and no version ships while either is red; what a developer sees when the transformation fails is `S13`.
**Written since, in the part "Declaration"**: the landing (`DV20`, `DV21`), the twin (`DV22`), what does not
land (`DV26`).

**What is left for this part** (`DV33`): the check of development and the table of its defaults by mode, and
modifying a running chain with the handle of a projection (lot L4d, after L2c); the client side (lot L4e, with
L6); the decimals of a sum, if Daniel wants them.

# Part "Safeguards" (lot L5)

To write in full with L5. What the revision already fixes for it: a write from a function is refused by the freeze
(`FN1`); on the model side a function receives no node, so **any** tracked read of the model container during a
function is an undeclared read; on a client there is nothing to track, and the check (`RC7` to `RC10`) is the only
guard. **Since D14 (2026-12-27) the first safeguard of a view function is a lint rule, with its own contract,
`VIEWS-LINT.md`: it reads the text and builds no report of `RP2`. Since D17 (the same day) it is the only one:
nothing checks a view function at run time, so the check (`RC7` to `RC10`) is withdrawn with its two codes of
`RP3`, and the tracked runs of L5 (`PROJECTION_UNDECLARED_READ`) are a check at run time of the same kind and
are not built either (the arbiter's reading of D17). What a function does that fails stays reported: a write to
a frozen value, an exception, a bad row.** And, by D10, the form of everything a safeguard says:

- **RP1. One report per finding, made for an agent.** Every fault (`AT2`), every divergence (`RC7`), every undeclared
  read and every refusal of `define` or `rechain` gives **one plain JSON object**, the same wherever it is published
  (the callback of the owner, the journal, the `report` property of the `CrafterError` thrown in tests). It must be
  enough to mend the code without reading the engine's. The core gives the facts (`Fault`, `Divergence`, the names);
  the report is made outside the core (`src/report.ts`), with the public names of `NM1`.
- **RP2. The schema.**

```ts
interface Report {
  readonly code: string            // stable: a code of the table below; the `code` of the CrafterError
  readonly during: 'define' | 'build' | 'flush' | 'swap' | 'check'
  readonly projection: { readonly name: string; readonly source: string }             // RP4; the path of its source
  readonly operator: { readonly name: string; readonly kind: string; readonly index: number | 'terminal' } | null
  readonly item: { readonly id: string; readonly path: string } | null                // the source's path + '/' + slot
  readonly at: string | null       // where in the row the two values differ, as a JSON Pointer ('' is the whole row)
  readonly expected: unknown       // RP5; absent when the code has none
  readonly obtained: unknown       // RP5: the value at fault (a row, a key, an item value, the path that was read)
  readonly differences: number     // for a divergence: how many keys differ; the report shows the first in order
  readonly truncated: boolean      // RP5
  readonly cause: string | null    // the message of the exception a function threw
  readonly remedy: string          // one sentence, from the table, with the names filled in
  readonly kept: boolean           // true: the chain or the content in place still serves (a refused swap)
}
```

  **With links (lot J0, 2026-12-27).** `projection.source` stays the path of the main source. A link is an
  operator: `kind` is `link`, `index` is its index in `chain.links`, and its `name` is derived as `RP4` says
  (`join[0]`). `item` is the item of the main source whose `key` ran, or whose row was being derived: its
  path is the main source's. The schema gains no member for the linked path in this lot: the reports are not
  built in the minimum version (`VW15`), and when they are, the linked path is one member more of `operator`.

- **RP3. The codes, each with its remedy.** The names are provisional (`NM3`, `OPEN(Q23)`); the list and the
  sentences are the contract. `<with>` and the operator words stand for the public names of `NM1`.

| code | raised by | `expected` / `obtained` | remedy |
|---|---|---|---|
| `PROJECTION_DIVERGED` | `RC7`, `RC8`, `RC10` | the recomputed row (or number) / the held one, at `at` | "A function of this projection reads something that is neither its item nor its context (a captured variable, another object, the clock): pass that value through `<with>`." |
| `PROJECTION_UNSTABLE` | `RC10`, at the build | the second answer / the first | "This function gives two answers for the same item and context: take the changing value out of it and pass it through `<with>`." |
| `PROJECTION_UNDECLARED_READ` | the tracked runs of L5 | none / the path read | "This function reads `<path>`, which is not in its item: pass that value through `<with>` and read it from the second argument." |
| `PROJECTION_FUNCTION_THREW` | `AT2`, `threw` | none / the item value | "This function threw on this item: make it accept the value shown in `obtained`; if it wrote into its item or its context, return a new value instead (both are frozen)." |
| `PROJECTION_BAD_ROW` | `OP-H3` | a value / `null` or `undefined` | "This operator returned no value for this item: return one, or leave the item out with a `<where>` before it." |
| `PROJECTION_BAD_SORT_KEY` | `OP-L3` | a text or a number / the key | "A sort key is a text or a number other than NaN: compute one in the operator before the sort." |
| `PROJECTION_BAD_GROUP_KEY` | `OP-G1` | a text or a number, all of one kind / the key | "A group key is a text or a number, and one projection uses one kind: turn the key into a text." |
| `PROJECTION_SUM_NOT_FINITE` | `OP-S2`, `not-finite` | a finite number / the value (the contribution, with its item; or the total, with none) | "A sum takes finite numbers and this value is not one (a missing field, a division by zero): give a number, or leave the item out with a `<where>` before the sum." |
| `PROJECTION_BAD_JOIN_KEY` (lot V2) | `LK2`, `bad-link-key`; and `LK3`, `bad-link-by`, for the fourth argument of a join (reworded 2026-12-28, AM21; `VIEWS-JOIN.md`, `JK7`: no code is added) | a reference, a text, `null` or `undefined` / the value the function gave, with its item. For `bad-link-by`: what the fourth argument may give is a text, `null` or `undefined` (`JK4`), and the fault names the record it was given, by its `$id`, not an item (`JK7`); its members in a report of `RP2` are for the lot of the reports to say | "The function of this join gives a reference of its item, the id of the object to find, or null: return one of these." (in the minimum version, the sentence of `VW15`). For `bad-link-by`: the sentence of `VW15` for the fourth argument |
| `PROJECTION_BAD_CONTEXT` | `LC5`, `OPEN(Q12)` | plain data / the kind of value found | "The context holds plain data: give the fields you need, not the object itself." |
| `PROJECTION_BAD_SOURCE` | `LC2`, `AD1`, `OPEN(Q19)` | a list or a Map of a model / what was given | "A projection reads a list or a Map of a model: give the collection; for anything else use a classic computed." |
| `PROJECTION_BAD_CHAIN` | `LC2`, `RM2` | none / the operator | "This chain is malformed at this operator: see `obtained`." (with the reports; in the minimum version, the sentences of `VW15`: ruling of 2026-12-27) |
| `PROJECTION_SOURCE_GONE` | `LC1`, `lost` | none / the path | "No collection is at this path any more: define the projection on the collection where it is now." |
| `PROJECTION_ROW_NOT_WRITABLE` | `SK6`, `SK7`: a fault of kind `sink` whose error is `unwritable` (`SK25`) | what a row of the representation may hold (`SK5`) / the value at `at`, with the key of the row and the `reason` | "A row written into the representation holds text, finite numbers, booleans, null, dates, plain objects and lists of one kind: change what this projection gives at `<at>`." |
| `PROJECTION_INTERNAL` | section 13, a sink that throws anything else; a batch that does not land (`SK27`) | none / the kind | "This is not an error of your code: the projection was rebuilt; send this report to the maintainers." |
| `PROJECTION_BAD_PLACE` | `DV2` (part "Declaration"), at the builder call | a name that is a key of the representation and that no other projection has / what was given | "A projection is shown at one key of the representation, a name that no other projection has: give another name." |
| `PROJECTION_DECLARATION_THREW` | `DV3`, at `create` | none / none; `cause` has what was thrown | "The declaration of this projection threw when the instance was created: it runs once, on the model as created; the collection it reads must exist then." |
| `PROJECTION_PLACE_WRITTEN` | `DV19`: at `create`, thrown; in a chain, a failure of the transformation (V21) | none / the key | "The transformation function gives the key `<place>`, which a projection holds: remove the key from what the function returns, or give the projection another name." |

  The three last rows are added by the part "Declaration" (`DV28`); as every code, their names are provisional.
  **In the minimum version the five codes of a fault of the flush** (`PROJECTION_FUNCTION_THREW`,
  `PROJECTION_BAD_ROW`, `PROJECTION_BAD_SORT_KEY`, `PROJECTION_ROW_NOT_WRITABLE`, `PROJECTION_INTERNAL`) **end
  with the sentences of `VW15`** (ruling of 2026-12-27); the remedies of this table wait for the reports of
  `RP2`.

  A fault raised while a new chain was tried carries `during: 'swap'` and `kept: true`, and its remedy ends with "The
  chain in place was kept."
- **RP4. Names, given or derived.** A projection and an operator always have a name in a report. **Given**: the
  `name` of `define`, the `name` of a stage or of a terminal. **Derived when none is given**: for a projection, its
  place in the representation on the model side (the part "API" passes it as the name), else `<path of its
  source>#<rank among the projections of that path>` (the rank is the number of `define` calls the engine took for
  that path before this one, from 0, a disposed projection counted: two projections never share a derived name;
  the container adapter passes the `name` it is given, `AD1`; `lifecycle.test.ts` pins both forms); for an
  operator, `<its public word>[<its index>]`, as `where[1]`. **In such a name the index of an end is the number
  of stages before it** (`view(c).where(f).orderBy(g)`: `orderBy[1]`): the position of the word in the chain,
  `with` not counted, as the lint writes it (`VIEWS-LINT.md`, `LN8`; ruling of 2026-12-27); `operator.index` of
  `RP2` stays `'terminal'`, and whether a `join` counts is the lot V2's to say, once for both.
  **Said by the lot V2 (J0, 2026-12-27): a `join` counts.** The index of a word is its position among the words
  of the chain, from 0, `with` not counted and every `join` counted, in the messages of the lint and in those
  of the run time alike: `view(c).join(a).join(b).where(f).map(g).orderBy(k)` is `join[0]`, `join[1]`,
  `where[2]`, `map[3]`, `orderBy[4]`. *Reason*: one rule, "the position of the word as it is written", which a
  reader checks by counting on the line; and it is what the lint already prints (`chains.ts`: one counter
  over the words, `with` skipped), so no code of the lint changes. In the facts of the engine a link is `stage:
  'link'` with `link: i`, and a stage keeps its index in the head (`AT3`): the name is made outside the core,
  `join[i]` for a link, the number of links plus its index for a stage, the number of links plus the number
  of stages for an end. **The message of a fault in `names.ts` owes this index** (J2): as the code of V1b
  stands (`02458cf`, `wordAt`), it writes the rank of a stage among the stages of its word (`map[0]` for the
  first `map` after a `where`, and `orderBy` with no index), where this clause and the lint write `map[1]`
  and `orderBy[2]`. No test of V1b pins that part of a message (`VW15`).
  **What the rank counts** (ruling X2): the projections
  the engine registered at that path before this one, named or not, disposed or not. A `define` that throws
  registered nothing (`LC2`) and is not counted. The count is the path's and lasts as long as the engine: it goes
  on when the source was dropped with its last projection and the path is defined again (`LC7`), and `reset()`
  does not touch it; without that, two projections would share `<path>#0`. Nobody is forced to name anything to get a usable
  report; a name is needed only to change an operator of a running chain (`OPEN(N7)`). Whether names become
  compulsory is `OPEN(N11)`.
- **RP5. Bounded values.** `expected` and `obtained` are plain JSON copies, cut so that a report stays small: a text
  is cut at 200 characters; an array or an object at 20 entries; the depth at 4; a value that is not JSON (a
  function, a class instance, a node) is written `{ "$type": "<its kind>" }`; the whole report stays under 4 000
  characters of JSON, the values being cut further until it does. Anything cut sets `truncated`. For a divergence
  the report shows the first key that differs and, in `at`, the first place of its row where the two differ, with
  the two values at that place: not the two contents.
- **RP6. Tests of L5**: one per code, with its remedy sentence, its names (given and derived) and its `at`; the
  bounds of `RP5`; the same object in the callback and on the error; nothing is built when nothing is found.
