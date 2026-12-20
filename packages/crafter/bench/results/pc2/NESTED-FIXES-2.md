# Nested transactions: confirmation measure of fixes 9, 10, 11 (`NESTED-ARBITRATION-2.md`), `ee01a39` against `efe9d0d` (PC2, 2026-12-20)

Asked after `NESTED-ARBITRATION-2.md` section 6 ("fix 9 to 11, then one short measure"), then re-aimed by the coordinator: the tip measured is
**`ee01a39`** (its `src/` is that of `454ff1c`: fixes 9 to 11 of `ed2a2a5` and the reference reverse index), against `efe9d0d`, with `c0d72c8` (the
build of before the lot) as the base and a second copy of it (`build-c0d72c8-twin`) for the noise. Criteria: **old** = `spec/API.md` at `64b63e1`;
**new** = `2970d6d` with the C1 figures validated by Daniel and **C2 withdrawn** (`5ebcbe0`): `refx10000Refuse` is judged, not exempted.

**PC2 figures** (Ryzen 3 PRO 4350G, WSL `jared-poste`, Node v22.23.5), an independent series: never to be compared with GLaDOS nor with the figures of
`NESTED-FIXES.md`. Every process under `flock ~/crafter.lock nice -n 10`, one at a time, run after the walker series
(`WALKER.md`), scripts and results in `/root/crafter-walker/`. `efe9d0d` and `c0d72c8` are the builds already on PC2 (`/root/crafter-nested/build-*`,
`efe9d0d` checked byte for byte against a fresh compile); `ee01a39` compiled on the Mac by the same recipe (`tsc ... --useDefineForClassFields`)
and sent by `tar | ssh ... tar -x`. Full tables: `NESTED-FIXES-2-tables.md` (output of `bench/nested-arb2-agg.js`).

## Protocol

- `bench/nested.js` (root variants of M2 added: `push5Root`, `map5Root`, `unshift1Root`, `relabel64Root`, `set1Root`, the same body in a root transaction of the same
  build), K = 1 and K = 8, **10 passes**, the order of the three builds rotated at each pass (`bench/nested-arb2-run.sh`, modes `n1`, `n8`); the case list is the
  one of `arb2/nest-run.sh` plus the root variants, `refx10`, `refx10000`, `rewrite`, `refuseOwn`.
- A1: `branch replace identical`, `push / pop`, `insert at head` at 50 000 nodes (`sw-run.sh`, `SET=big`), and the eleven cases that kill or look up a node at
  2 000 nodes (`SET=coll`), 10 passes, with the twin; `--warm 20000 --windows 5 --steps 1000`; loss rule of `judge-agg.js` (LOSS = ratio above 1.05 and the pass
  ranges apart).
- A3: `bench.js --bytes` after M1 (`--min-semi-space-size=256 --max-semi-space-size=256`, warm 20 000 steps, windows of 4 000 steps, 2 000 for `branch replace`, a
  guard that refuses a window above half the young generation: added to `bench.js`), 3 passes (figures within 1 % from pass to pass).
- A4: bytecode length of `putSlot` by `--print-bytecode`.
- Not run: the root transaction at most +25 ns on 20 000-step windows with two copies of the build of before (the plain-write cases of A1 above stand in for it, and
  see "what is found" below); the fix-5 case (`flat.js refuse`); the whole of the 47 no-nesting cases.
- Bench changes (bench only, `src/` and `test/` untouched): `nested.js` (root variants), `bench.js` (bytes guard, `--semi-mb`; the two cases of choice 64), new
  `nested-arb2-run.sh`, `nested-arb2-queue.sh`, `nested-arb2-iso.sh`, `nested-arb2-agg.js`.

## Verdict

**The lot is still not accepted at `ee01a39`, under the old criterion as under the new one. But not for the cases of the fixes: fixes 9, 10 and 11 do what the
arbitration predicted on the cases they were written for. What fails is the plain write path (first write, `empty`, `action5`) and the bytes of the creating
cases, and the cause is not in these three fixes: it comes in with the walker commit `513bbca`** (see "what is found").

| criterion | limit | `efe9d0d` (K = 1 / K = 8, medians / fastest) | `ee01a39` | old | new |
|---|---|---|---|---|---|
| `empty`, over before | +90 ns | +84 / +95 ; +90 / +96 | **+223 / +237 ; +232 / +250** | MISS | MISS |
| first write of an own slot (`keepOwn`) | 35 ns (K = 1), 60 (K = 8) | 17 / 19 ; 17 / 20 | **310 / 312 ; 349 / 336** | MISS | MISS |
| `action5`, over before | +300 ns | +209 / +188 ; +221 / +216 | **+753 / +685 ; +767 / +749** | MISS | MISS |
| `rewrite`, per write | 20 ns | 1.8 / 4.3 ; 4.1 / 5.2 | 9.6 / 11.9 ; 30.8 / 17.7 | met | met (K = 8: medians only for the fastest passes) |
| `refuseOwn` - `keepOwn` | 40 ns | -3.8 us ; -2.4 us | -4.2 us ; -2.2 us | met | met |
| refused - kept, `reverse500` | old 0.2 us ; new 7.7 us | +22.5 us ; +22.2 us (was MISS) | **+5.7 / +4.7 us ; +5.6 us** | MISS (0.2) | **met** (7.7) |
| refused - kept, `map5` | old 0.2 ; new 0.5 us | +1.6 / +1.9 ; +1.4 / +1.0 us (MISS) | -1.2 / -0.1 us ; -1.4 / -1.2 us | **met** | **met** |
| refused - kept, `across100` | old 0.2 ; new 3.2 us | +2.0 / +0.04 ; +1.3 / +1.0 | +2.7 / +3.6 us ; +1.4 / +1.3 us | MISS | K = 1: met on medians (3.6 fastest over 3.2: passes range over 15 us); K = 8 met |
| refused - kept, `refx10000` (judged, C2 withdrawn) | old 0.2 ; new 0.245 us | **+13.8 / +14.0 us** (MISS) | **+148 / +134 ns ; +55 / -43 ns** | **met** | **met** (the reverse index of `454ff1c` removes it) |
| refused - kept, the other eight cases (`push5`, `move1`, `unshift1`, `set1`, `relabel64`, `across1`, `refx10`) | old 0.2 ; new 0.2 + 15 per unit + 60 per created | all negative or within +90 ns | all negative or within +30 ns | met | met |
| `push5` kept, per unit (12 units, 70 ns of level off), against the **same body at the root** (new) | 120 ns | +3 / -2 ; +64 / +51 | +47 / +55 ; +21 / +88 | - | **met** |
| `push5` kept, per unit, against the **build of before** (old) | 120 ns | 117 / 137 ; **205** / 131 | **130** / 122 ; **143** / 151 | MISS (both builds; efe met on medians at K = 1) | - |
| `push5Root`, `map5Root`, `unshift1Root`, `relabel64Root`, `set1Root` references | 120 ns | the other four kept cases against their root variant are met | met (unshift1: fastest passes only) | - | met |
| A1, `branch replace identical`, 50 000 nodes | LOSS above 1.05 with passes apart | **1.063 (LOSS)**; twin 1.001 | **1.045** (ranges touch: not a LOSS) | met | met |
| A1, `push / pop`, `insert at head`, 50 000 nodes | | 1.046, 0.976 | 1.026, 0.999 | met | met |
| A1, the coll set, 2 000 nodes | | no LOSS | **`types x1 create` 1.240 (LOSS)**; `move one element` 1.086 and `person add / delete` 1.055 (slow?, ranges overlap) | **MISS** | **MISS** |
| A3, bytes, creating cases (`+0` / `+28`; `branch replace` `+616`) | +28 / +616 | push / pop +251, insert at head +210, nullify +213, person +148, types create +94, `branch replace` +2 987 | push / pop **+225**, insert at head **+241**, nullify **+417**, person **+258**, types create **+768**, `branch replace` **+1 442**, `set member` +48, `move one element` +57 | MISS | MISS |
| A4, bytecode of `putSlot` | 460 | 389 | 389 | - | met |

### What fixes 9, 10 and 11 deliver (all as predicted, K = 1 and K = 8)

- **Fix 10** (`abandon`): `reverse500` refused minus kept 22.5 -> 5.7 us (new bound 7.7: met); `map5`, `unshift1`, `push5`, `relabel64` refused are now below their
  kept case; the cost of undoing a cell found back by a fit over the nine cases: **about 11 to 13 ns per cell, header or link touched** (`reverse500` 11.3 ns per unit,
  `across100` 13.4 and 6.9; at `efe9d0d` 42 to 45), under the 15 ns of C1.
- **The 60 ns per cell created or removed of C1 is not found**: the refused creating cases are cheaper than the kept ones (-0.2 to -1.0 us per created cell, the
  fitted coefficient is negative), because a refusal does not publish what a kept level does. The term is an upper bound that nothing reaches.
- **The reference reverse index (`454ff1c`)**: `refx10000` kept 22.8 -> 2.06 us, refused 36.7 -> 2.2 us; refused minus kept +13.8 us -> +0.15 / +0.05 us.
  Judged, as Daniel asked: met under the old limit (0.2 us) and under the new one.
- **Fix 9** (the id of a dead node leaves the index): `branch replace identical` at 50 000 nodes 1.063 (LOSS) -> 1.045; bytes of `branch replace` +2 987 -> +1 442
  (the prototype measured +626); `push / pop` bytes by 200 below what `513bbca` has.
- **Fix 11**: `empty` and `action5` are not where the fix brought them (see below): the +45 to +55 ns it gives are hidden by +500.
- `push5` kept against the root of the same build is met (47 / 55 ns, K = 1; 21 / 88, K = 8); against the build of before (old comparator) it misses on the medians at
  K = 8 for both builds (205 for `efe9d0d`, 143 for `ee01a39`) and at K = 1 for `ee01a39` (130).

### What is found, and is not in these three fixes: the walker `513bbca` costs plain writes and allocations

Isolated in four series on PC2 (bench only): `e9598d3` (the parent of the walker) and `efe9d0d` are the same on the write path; `513bbca` is not.

| nested.js K = 1, 4 passes, ns per root transaction (medians) | `e9598d3` | `efe9d0d` | `513bbca` (the walker) | `ed2a2a5` | `ee01a39` |
|---|---:|---:|---:|---:|---:|
| `flat200` (200 plain writes of 200 distinct nodes) | 38 770 | 38 326 | **68 884** | 68 921 | 71 158 |
| `keepOwn` | 40 322 | 39 271 | **69 605** | 67 510 | 69 089 |
| `action5` | 1 481 | 1 486 | **2 076** | 2 028 | 2 004 |
| `empty` | 633 | 605 | **768** | 763 | 769 |

Plain writes of one node per step (`bench.js`, `root field`, `element field`, `map value`, `step without change`, 2 000 nodes, 5 passes) show **no loss** for `513bbca`
against `e9598d3` (0.93 to 1.02): the judge as it stands cannot see it. The cost appears when one transaction writes many nodes: +150 ns per distinct node written
(`flat200`: +30 us for 200 writes), first write of a slot 35 -> 310 ns. Bytes: `513bbca` against `e9598d3`, `push / pop` +187, `insert at head` +198, `types x1 create` +768,
`move one element` +55 per step. The `ee01a39` figures above are these (the three fixes and the index remove from them, they do not remove the walker's). For the arbiter:
the budgets "first write 35 / 60", "`empty` 90", "`action5` 300" and the creating bytes (0 / +28) are missed by the walker, not by the nested lot; the walker's rule H22 ("nothing is paid
without a replacement") is not met on the write path of a transaction that writes many nodes, which the permanent bench does not cover (a case `flat200` of `nested.js`
would).

## Cases not run, limits

- K = 16; 47 no-nesting cases; the root transaction at +25 ns on 20 000-step windows; the fix-5 case. The `rewrite` row is the per-write figure of `nested-agg.js` (200 writes).
- The `push5` old comparator is the build of before run inline through `c.step` (the shim of `nested.js`); the figures of `efe9d0d` differ from the arbitration's (181 / 158 ns per
  unit) by the pass mix of this series: 117 and 205.
- The refused-cost units are those of `nested-agg.js` (`UNITS`); the new bounds are the arbitration's figures for `reverse500`, `across100`, `map5` and 0.2 us + 15 per unit + 60 per
  created cell for the rest.
