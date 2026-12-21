# Crafter against MobX: full measurement

Core measured: `9555427` (build by `bench/build.sh`). node v22.21.1, mobx 6.15.0, Mac only, every run through `lourd.sh`.

## What was run

- Main measure (the one asked for): median of 5 passes, 1 000 steps per case, 200 / 2 000 / 50 000 nodes, with `--no-stop`.
  Tables: `crafter-vs-mobx-n200.md`, `-n2000.md`, `-n50000.md` (and `.json`). Each table has 0 readers and N readers (autoruns), the three variants (MobX, Crafter without subscriber, Crafter with a batch subscriber), the ratio, and the wake counts (autorun re-runs over the timed steps).
- No pass came close to 30 minutes; no case had its step count reduced.
- Readers: the bench gives each autorun a different element, so the count is capped by the number of elements: 50 at 200 nodes, 500 at 2 000, 1 000 at 50 000 (not 1 000 everywhere).
- Wake counts are right: 1000 / 1000 / 1000 (MobX / Crafter / Sub) on "element field" and "map value" with readers (every timed step renames an element that has a reader), 0 everywhere else (the other operations touch no read name). Same in the three sizes.
- Supplementary steady-state run (not asked, added because of the finding below): one pass, 50 000 steps per case, 100 steps for "list reverse". Tables: `steady-state-n*.md`.
- Profiles (`node --cpu-prof` through `lourd.sh`, Crafter only, 50 000 nodes, 0 readers, one case each): `profiles/*/*.cpuprofile`.

## Important caveat: 1 000 steps measures a cold JIT

`bench.js` warms up with 6 steps only. At 1 000 steps, the small operations (a few microseconds) are still partly in interpreted code. On "root field" at 50 000 nodes, a 400 000-step run gives 0.5 us for Crafter, against 4.9 us in the 1 000-step median. The 50 000-step run gives about 1.0 us (Crafter) against 0.3 us (MobX). So the ratios of the main tables above 2x on small cases are inflated by warm-up; the steady-state tables are the better view of the cost per write. Both are kept.

## Medians, 1 000 steps (Crafter / MobX; Sub = with batch subscriber), 0 readers

| case | n=200 | n=2 000 | n=50 000 |
|---|---|---|---|
| root field | 3.3 / 1.2 us = 2.69x | 3.8 / 0.8 = 4.44x | 4.9 / 0.8 = 5.86x |
| element field | 3.6 / 1.7 = 2.20x | 3.2 / 2.1 = 1.56x | 5.1 / 1.7 = 3.12x |
| push / pop | 6.8 / 6.1 = 1.11x | 6.6 / 4.5 = 1.47x | 7.4 / 4.5 = 1.63x |
| map value | 3.0 / 0.8 = 3.53x | 2.9 / 0.8 = 3.43x | 2.9 / 1.0 = 2.97x |
| set member | 3.4 / 0.5 = 6.52x | 3.8 / 1.1 = 3.33x | 4.0 / 1.1 = 3.82x |
| step without change | 0.7 / 0.4 = 1.59x | 0.7 / 0.4 = 1.57x | 0.6 / 0.5 = 1.40x |
| list reverse | 21.3 / 2.6 = 8.21x | 207 / 13.8 = 14.99x | 34.4 ms / 295 us = 116.5x |
| insert at head | 4.8 / 4.9 = 0.98x | 4.7 / 3.3 = 1.41x | 11.1 / 9.6 = 1.15x |
| move one element | 3.9 / 1.0 = 3.79x | 4.0 / 1.3 = 3.06x | 13.1 / 10.8 = 1.22x |
| creation | 0.24x | 0.24x | 0.27x |

With readers (50 / 500 / 1 000), see the tables; same picture, the case over 2x being root field (0.4 us MobX, nothing to wake), element field (2.1 to 2.9x), map value (up to 2.4x at 1 000), set member (up to 2.7x) and list reverse.

## Medians, steady state (50 000 steps), 0 readers

| case | n=200 | n=2 000 | n=50 000 |
|---|---|---|---|
| root field | 1.0 / 0.3 = 4.09x | 1.0 / 0.2 = 4.21x | 1.0 / 0.3 = 3.70x |
| element field | 1.1 / 0.4 = 2.50x | 1.2 / 0.4 = 2.81x | 1.1 / 0.4 = 2.53x |
| push / pop | 2.9 / 2.4 = 1.19x | 2.8 / 2.4 = 1.16x | 3.3 / 2.7 = 1.20x |
| map value | 1.0 / 0.3 = 3.25x | 1.0 / 0.3 = 2.88x | 1.1 / 0.3 = 3.47x |
| set member | 1.2 / 0.3 = 4.01x | 1.9 / 0.8 = 2.20x | 2.4 / 1.6 = 1.57x |
| step without change | 0.3 / 0.2 = 1.39x | 0.3 / 0.2 = 1.46x | 0.3 / 0.2 = 1.42x |
| list reverse | 35 / 2.7 = 12.9x | 215 / 12.1 = 17.7x | 32.7 ms / 279 us = 117x |
| insert at head | 2.0 / 2.3 = 0.85x | 2.2 / 2.4 = 0.89x | 7.5 / 7.6 = 0.99x |
| move one element | 1.7 / 0.7 = 2.51x | 2.0 / 1.0 = 2.03x | 11.5 / 9.8 = 1.17x |

## Cases above 2x MobX (1 000-step main tables, 0 readers) and top self time of the profile

Profiles taken at steady state (400 000 steps; 100 for list reverse), 50 000 nodes. Self time, whole run (creation included, ignore `fromInput`, `buildSlot`).

- root field (and every small write): `clearTouched` 122 ms, `emit` 84 ms, `prepare` 64 ms, GC 44 ms, `wake` 22 ms. The fixed cost of a step (touched-list clearing, batch emission, preparation) dominates; one write is about 1 us against 0.3 us for a MobX action.
- element field: GC 241 ms, `emit` 101 ms, `esc` (leaf.js, path escaping) 98 ms, `clearTouched` 48 ms, `writeSlot` 44 ms. Path string building (`esc`, `emit`) and the garbage it makes.
- map value: GC 233 ms, `emit` 119 ms, `esc` 105 ms, `clearTouched` 86 ms, `get` (nodes.js) 42 ms.
- set member: `insertCell` (core.js:766) 596 ms and `add` (nodes.js:459) 518 ms, then GC 174 ms, `clearTouched` 156 ms, `emit` 150 ms. Insertion into the set is the dominant cost (and the one that grows with size, see below).
- list reverse (n/2 `swap`, no sort in the API): `linkAfter` 3 088 ms and `unlinkCell` 2 873 ms, then `emit` 325 ms. Each swap relinks cells; the work is linear in the list length, with a constant about 100x MobX's single `replace`. This case compares n/2 swaps with one native replace, so the ratio is a property of the bench (no sort primitive) as much as of the core.
- A 1 000-step profile of root field (interval 100 us, `profiles/root-field-cold`) is dominated by model creation, which confirms the warm-up caveat.

Cases at 2x or more in the main tables, 1 000 steps: root field, map value, set member, move one element (n=200 to 2 000 only), list reverse, element field (n=200, n=50 000), and with 0 readers push / pop is under 2x everywhere. At steady state, root field, element field, map value, set member (n=200, 2 000), list reverse and move one element (n=200, 2 000) stay over 2x. Insert at head, push / pop and step without change are under 2x.

## Does the cost of a write grow with the model size (200 to 50 000) and the number of autoruns (0 to 1 000)?

Judged on the steady-state tables (the 1 000-step ones carry JIT noise), Crafter column only.

| case | with size | with autoruns |
|---|---|---|
| root field | no (1.0 / 1.0 / 1.0 us) | no (1.0 / 1.0 / 0.9 us with 50 / 500 / 1 000) |
| element field | no (1.1 / 1.2 / 1.1 us) | +0.2 us when there are readers (they wake), then flat (1.4 / 1.3 / 1.3) |
| map value | no (1.0 / 1.0 / 1.1 us) | +0.2 us with readers, then flat |
| push / pop | no (2.9 / 2.8 / 3.3 us; MobX 2.4 / 2.4 / 2.7) | no |
| step without change | no (0.3 us) | no |
| set member | yes: 1.2 / 1.9 / 2.4 us (MobX 0.3 / 0.8 / 1.6 also grows); `insertCell` is the cost | no |
| insert at head | yes: 2.0 / 2.2 / 7.5 us, but MobX does the same (2.3 / 2.4 / 7.6): shifting an array, same slope | no |
| move one element | yes: 1.7 / 2.0 / 11.5 us, MobX too (0.7 / 1.0 / 9.8): same absolute growth (about +10 us) | no |
| list reverse | yes, linear in the list length by construction (n/2 swaps): 35 us / 215 us / 32.7 ms; MobX 2.7 / 12 / 279 us | no |

Conclusion: the writes that touch a field (root, element, map value, no change) and push / pop do not grow with the model size or with the number of autoruns; the wake of an autorun is paid only for the autoruns that read the changed element (wake counts exact). The structural list writes and the set add do grow with size (list position index and cell insertion at the head or in the middle), by the same absolute amount as MobX for insert at head and move, more for set member and reverse.

## Verdict, according to the night rule (Crafter more than 2x slower than MobX on a case: stop and document)

Over 2x, documented: root field, element field, map value, set member, list reverse, move one element (small sizes). Nothing was fixed in `src/`. The dominating items to look at first: the per-step fixed cost (`clearTouched`, `prepare`, `emit`), path building (`esc`) and garbage in the emitted batch, `insertCell` in sets, and the cell relinking cost in `swap` (`linkAfter`, `unlinkCell`).

## Bench defect corrected

`median.js` did not print the wake counts; the table now has a "wakes MobX / Crafter / Sub" column. No change to `bench.js`.
