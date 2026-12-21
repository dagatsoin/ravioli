# `custom signal`: profile of the one case out of target

Source: `BENCH-COMPLETION.md` (case `custom signal`: 4.8 us at n = 2 000, 4.6 us at n = 50 000, MobX 1.1 / 1.0 us; target MobX + 2 us).
Code under test: `3f5d88b` (build `~/crafter-builds/cs-3f5d88b`, GLaDOS, Node v22.23.4, every node under `flock ~/crafter.lock nice -n 10`).
Protocol: `node --expose-gc bench/bench.js --crafter <build> --nodes 2000 --warm 20000 --windows 5 --steps 1000 --rotate --no-stop --variants crafter --only "custom signal" --readers 0`, one process, `--cpu-prof` (50 us interval, 40 windows x 5 000 steps for the profile), `--trace-deopt`, `--trace-gc`.
Nothing in `src/` was touched; the two trial builds below are patched copies of the compiled `slots.js` and `leaf.js`.

## 1. Is the case fair?

The two sides do the same thing for the user (one value of a nested object changes inside one step, no observer, no subscriber on the `crafter` column) but not the same work, and the difference is the contract, not a bench artefact.

- MobX (`bench.js` line 385): `runInAction(() => { state.gauge.n = s; })`: one write to a nested observable, an `Object.is` against the old number, nothing else. There is no listener, no known state, no copy, no deep comparison.
- Crafter (`bench.js` line 214): `c.step(() => { r.gauge.set(s); })`, with `Gauge.set(n) { this.n = n; if (this.ls) this.ls({ n }); }`. The object calls Crafter's listener with the whole state; the spec (`spec/API.md`, section on `custom`) requires a copy of that state as the known state (copy-on-write leaf, restored by rollback) and a deep JSON equality at commit. MobX has no equivalent of that work.
- Both sides change the value at every step (s grows), so the equality never short-circuits as "same state". The state is tiny (`{ n }`), so this is the favourable case for Crafter: the cost of the JSON path grows with the size of the state (section 3).
- The signal arrives inside an explicit `c.step`, so no implicit root step is opened (`signal()` takes the `this.depth > 0` branch and calls `write()` directly). The implicit-step path (signal outside a step, which adds a `rootStep`, about the 1.1 us of a root field step) is not measured by this case.

Verdict: the case is a fair measure of "one internal change of a custom object", and the +2 us rule applies; but the MobX figure is a floor that no implementation of the spec can reach (MobX does not keep a known state).

## 2. Where the time goes (before, `3f5d88b`)

Same-session medians of this case: 3.4 us (11 runs of 2 000 / 7 windows; the reference table had 4.8 us, GLaDOS was noisier that day; the ratios below hold for either). The profile (self time, 220 000 steps, 787 ms in the step path, about 3.6 us per step, profiler included):

| stage (path of one signal) | where | self time per step | share |
|---|---|---|---|
| listener call from the object | `slots.js` listener closure (`subscribeObj`) | 0.11 us | 3 % |
| implicit step | none (explicit `c.step`, `depth > 0`) | 0 | 0 % |
| signal: compare + copy + record (`write`) | `signal` / `write` in `slots.ts` ~line 197-212: `JSON.stringify(cur.state) === JSON.stringify(state)` (2 stringify), `JSON.parse(JSON.stringify(state))` (1 stringify + 1 parse), `new CRec`, `handOver` | 1.67 us (`write`) + 0.15 us (`signal`) | 46 % + 4 % |
| journal | `putSlot`: `$old`, `$touched`, `modelsTouched`, `bump` (no channel: no reader) | 0.03 us (inlined part in `write`) | about 1 % |
| commit | `prepare` 0.16 us, `clearTouched` 0.25 us, `seal` 0.10 us, `rootStep` 0.04 us, `computeChanged` 0.03 us (no channel: skipped) | 0.58 us | 16 % |
| `hasNet` (no subscriber) | `hasNet` self 0.12 us | 0.12 us | 3 % |
| state comparison inside `hasNet` | `sameLeaf` in `leaf.ts` line 60: `JSON.stringify(a.state) === JSON.stringify(b.state)` (2 stringify) | 0.75 us | 21 % |
| wake-up | `wake`: `batch === null`, no pending, no changed channel: returns at once | 0.05 us | 1 % |
| step wrapper and bench | `step` (index), bench closures | 0.17 us | 5 % |

Isolated cost of the JSON operations on a state `{ n }` (`micro.js`, Node 22 on GLaDOS, ns per call): stringify 237, parse 291, stringify + parse 546, two stringify and a compare 450-459, bigger state `{ n, a, b: [1,2,3], c: { d } }`: stringify 546, parse + stringify 1 842. The path does the equivalent of **5 stringify + 1 parse** per signal: 450 (compare in `write`) + 546 (copy) + 459 (`sameLeaf`) = **about 1.45 us of the 3.4 us (43 %)**; the profile attributes 1.9 us (about 55 %) to `write` plus `sameLeaf`, where the rest of `write` is the allocation of the record and the closure. A "JSON.stringify" is therefore present, three times over, and is the dominant cost.

Garbage collection: the `(garbage collector)` slice of the profile (17 %) is mostly the 40 explicit `global.gc()` calls the bench makes before each window (outside the timed windows). The scavenges during the steps: 95 of 0.14-0.19 ms, about 14 ms in 220 000 steps = 0.06 us per step (1.3 %), about 860 bytes allocated per step. GC is not the cause.

Deopts (`--trace-deopt`): two eager bailouts in the first 100 ms (`resolve` "wrong map", `fromInput` "insufficient type feedback") and five "marking dependent code" at start-up (`rootStep`, `step`, `signal`); none in the steady state of the windows. Not the cause.

Cause: **the state of the custom object is compared and copied with `JSON.stringify` / `JSON.parse` five times per signal where one is enough**: twice in `signal()` (`slots.ts` ~line 205-211, compare against the known state, then the copy), twice in `sameLeaf()` (`leaf.ts` line 60, called by `hasNet` at commit; also by `computeChanged` when a reader exists, which would make it four stringify per signal with a reader). The strings of the known state are recomputed every time although the record is immutable.

## 3. Fix proposed

Files: `src/leaf.ts` (class `CRec`, function `sameLeaf`) and `src/slots.ts` (`signal`).

1. `CRec` keeps the JSON text of its state: a field `js: string | null` and a method `json()` that computes it once (`JSON.stringify(this.state)`) when it was not given. `sameLeaf` for `custom` becomes `a instanceof CRec && b instanceof CRec && a.json() === b.json()`.
2. `signal()` stringifies the signalled state once: `const js = JSON.stringify(state); if (cur.json() === js) return; new CRec(obj, ..., js)`. 5 stringify + 1 parse become 1 stringify + 1 parse (trial build `cs-fix1`).
3. Optionally, `CRec.state` becomes lazy: the record is built from `js` alone and `state` is a getter that does `JSON.parse(js)` on first read (the parse happens only when a patch is emitted or a snapshot / hydration is read). With no subscriber and no reader the parse never happens (trial build `cs-fix2`).

Trial (copies of the compiled `slots.js` and `leaf.js` on GLaDOS, no commit in `src/`, same protocol, n = 2 000, alternating builds, one process per run):

| build | `crafter` (no subscriber), us per step | `crafterSub` (batch subscriber), us per step |
|---|---|---|
| `cs-3f5d88b` (before) | 3.5, 3.4, 3.4, 3.4, 3.8, 3.4, 4.3, 3.8 (median 3.4-3.5) | 4.1, 4.2, 4.3 |
| `cs-fix1` (1 + 2) | 2.6, 2.7, 2.6, 2.8, 2.9, 2.9 (median 2.7) | 3.4, 3.4, 4.5 |
| `cs-fix2` (1 + 2 + 3) | 1.2, 1.5, 1.5, 1.3, 1.6, 2.4, 2.2 (median 1.5, one run 2.9) | 3.5, 3.3, 4.5 |

Against MobX 1.1 us (rule: +2 us, so at most 3.1 us): `cs-fix1` gives +1.6 us (inside the target, with little margin), `cs-fix2` gives +0.4 us for the case as benchmarked (no subscriber). With a subscriber the batch must be built (the lazy parse then happens) and the gain is the 0.7-0.9 us of the stringify only; the `crafterSub` column was not part of the target (it is 4.9 us in the reference). The gain scales with the size of the state: for a state of a few fields and an array the five stringify and the parse cost about 3-4 us instead of 1.45 us, so a bigger state wins more. Not measured: n = 50 000 (the case does not depend on n; the reference shows 4.6 against 4.8 us).

## 4. Risks for the contract

- Equality semantics unchanged: the comparison is still the equality of `JSON.stringify` texts, so key order, `NaN`/`undefined` handling and the "deep JSON equality" of the spec are the same; the cached text is the text of the signalled state, and `JSON.stringify(JSON.parse(js)) === js` for JSON data.
- Staleness of a cached text: a record built from a state the caller keeps mutating (`makeCustom` / `wireCustom` with the input's `state`, `apply.ts` line 338 with `p.value.state`) would keep the text computed at first use. The record is documented as immutable, and `signal()` already copies; if that guarantee is doubtful for the input path, compute `js` eagerly at construction there (one stringify at creation, not on the hot path).
- With the lazy `state` (point 3): the known state is parsed from the text, which makes it immune to later mutation of the signalled object (stricter than today). Cost moves to the first read (snapshot, emission, `getHydration`, rollback `hydrate(previous known state)`); a reader that reads `state` after every signal pays the parse as before. `CRec.state` becomes a getter, so every `rec.state` read site (emit, snapshot, `leafWire`, rollback, `apply.ts`) goes through a call; they were not audited one by one, and the full jest suite was **not** run on the patched build (only the bench), so the tests of `test/named/custom-subscribe.test.ts` must be run on the real change.
- Rollback restores previous `CRec` objects as they are: the cached text goes with the record, no extra case.
- A `signal` with a state that `JSON.stringify` cannot serialise (returns `undefined`, for example `undefined` itself) already failed in `JSON.parse(undefined)`; with the single stringify it fails at the comparison instead (`cur.json() === undefined` is false, then `JSON.parse(undefined)` throws): same error class, to be checked by a test if the spec names one.

## 5. Files

- Profiles and micro-benchmark on the Mac: `/Users/warfog/dev/_perf-ravioli/cs-prof/` (`p2.cpuprofile` before, `p3.cpuprofile` for `cs-fix1`, `analyze.js`, `micro.js`); patched compiled files in `/Users/warfog/dev/_perf-ravioli/cs-fix1/` and `cs-fix2/` (and on GLaDOS under `~/crafter-builds/cs-fix1`, `cs-fix2`).
