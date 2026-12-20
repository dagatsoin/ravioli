# Nested transactions: cost of the `transaction` lot (choice 61), measured on PC2

Report of the bench cases added for choice 61 (`spec/API.md`, choice 61 point 4 and section 4 "Cost"; list of cases in
`TRANSACTION-REVIEW-FABLE.md` section 4 and `TRANSACTION-REVIEW-OPUS.md` S2). Driver `bench/nested.js`, no-nesting cases through
`bench/bench.js` (shim and `--bytes`), runners `bench/nested-run.sh` and `bench/nested-extra-run.sh`, tables made by
`bench/nested-agg.js` from the result files of the passes.

**These figures are an independent series (PC2). They are never to be compared with GLaDOS figures.**

## Machine and protocol

- **PC2**, `ssh jared-pc2`, Windows with WSL2 (`jared-poste`, kernel 6.18.58.1-microsoft-standard-WSL2), **AMD Ryzen 3 PRO 4350G**
  (`lscpu`: 4 cores, 8 threads, x86_64), **Node v22.23.5**. Every process under `flock ~/crafter.lock nice -n 10`, nothing else of
  mine in parallel; load average 1.1 to 1.7 during the run (the bench process itself), nothing else on the machine.
- Builds, compiled on the Mac with the repository's `tsc` (`--module commonjs --target ES2019 --useDefineForClassFields`, public entry
  `src/index.ts`, as `bench/judge/judge.sh` does), from `git archive` of each commit, then sent to WSL by `tar | ssh ... tar -x` on
  stdin (no `scp`, no approval): **before = `c0d72c8`** (no `transaction`: `c.step`), **mid = `714e414`** (choice 61),
  **tip = `02a307b`** (computed review fixes on top of choice 61, so the tip carries two lots: the difference between mid and
  tip is not the transaction lot).
- **10 passes**, the order of the three builds rotated from pass to pass (`c0d72c8 714e414 02a307b`, then `714e414 02a307b c0d72c8`,
  then `02a307b c0d72c8 714e414`, ...); one process per build, per K and per set. Each figure below is the **median over the 10
  passes of the per-pass median** (a per-pass median is 5 windows after 3 warm windows and a forced gc); the bracket is the **min
  and max of the 10 pass medians**.
- Nested cases at K = 1 and K = 8 model types (4 096 field nodes spread over K types, as `atomic/arbiter/real.js`). The no-nesting
  cases of `bench.js` at `--nodes 2000` only (not 50 000), the protocol of `bench/judge/judge.sh` (`--warm 20000 --windows 5
  --steps 1000 --rotate`, one case group per process); variants `crafter`, plus `crafterSub` for the main cases.
- Shim for the build of before: `bench.js` gives the container the method `transaction` (same call depth: container then core
  `step`) and `nested.js` uses `c.step` when there is no `transaction`, so a nested call runs inline and a kept case does the same
  writes on both sides. `refuse` does not exist there: refused and failed cases are not run on `c0d72c8`.
- **Not done**: a `before2` build (the same commit compiled twice) to measure the gap of two identical builds, so "within the gap of
  two identical builds" (A2) is replaced by "the pass ranges overlap"; `bench.js` at 50 000 nodes and with 1 000 readers; the bytecode
  size of `putSlot`, `touchCell`, ... (A4).

## Verdict against the acceptance criterion of choice 61

1. **Bytes per step: not met.** With no nesting the criterion is "equal, plus 8 bytes per cell, collection and computed created,
   nothing else". The resolution of this measure is about 30 bytes per step (cases that cannot differ move by up to 25), so the 4-byte
   average of a push cannot be seen, but several cases are far outside it:
   - at `714e414` (choice 61 alone): `branch replace` (+598 to +624 bytes, expected +88), `computed chain x3` (+703), `computed chain x2`
     (+352); `person add / delete` +37 (expected +4);
   - at `02a307b` (tip): the same, and in addition `types x1 / x8 create` +449 / +441 (equal at `714e414`), `push / pop` +320,
     `insert at head` +169, `person add / delete` +310, `reference nullify` +222, `branch replace one field changed` +956,
     `branch replace all changed` +922, `branch plain one field changed` +183: these come from the commit after choice 61.
   - Inside a nested level (reported, no figure in the criterion): +192 bytes for `action5`, +2.6 KB for 100 first writes of fields
     (about 26 bytes per first write), +2.1 to +2.5 KB for 5 pushes (about 450 bytes per push), 0 for an empty nested transaction.
2. **No cost without a nested level: met within what this machine can resolve, not proved at 2 %.** Not one of the 47 timed cases of
   `bench.js` (n = 2 000) loses more than 5 % with non-overlapping pass ranges, at either build. The write-dense cases are within 2 %
   on the medians at K = 1 (`root field` +1.7 % / +6.2 %, `types x1` +1.8 % / +3.7 %: ranges overlap), but at K = 8 the flat cases of
   `real.js` show wide passes (`flat200` 71.7 us for before, 96.3 us for `714e414`, 76.2 us for the tip, ranges 68-98 / 72-123 /
   69-100 us): the K = 8 write path is bimodal on PC2 and 2 % cannot be told from the noise. `nullify`: a target removed with 1 000 and
   10 000 `nullify` referrers is **+26 % to +28 % slower** without a subscriber (limit 20 %: **missed** at both builds) and +10 % to +14 %
   with one (met).
3. **Inside a nested level: most budgets of section 4 are missed** (table B1 below): the first write of a slot costs +64 ns (K = 1) and
   +149 ns (K = 8) at the tip against 35 and 60 ns; an empty nested transaction +74 / +92 ns against 60; `action5` +298 ns at K = 1 (met)
   and +402 ns at K = 8 (limit 300); the extra cost of a refusal over `action5` is about 0.7 us against 0.2 us; `rewrite` is met at
   K = 1 and just missed at K = 8 (23 ns per write against 20). Collections: a header or link first touched in a level costs about
   450 to 500 ns (limit 120) for a push, a move, a set member, a map key, a node moved across lists; cost per element does not grow
   (`relabel64`, `across100`, `reverse500` are met). Computed values: no cost (met). A proposal of ten acceptors costs +12 us
   (limit 9.4 to 10.9 us).

In short: the lot passes on time without nesting (to the resolution of PC2) and on the computed and element-wise cases, and
fails on the bytes, on the nullify removal without a subscriber, and on the per-collection / per-first-write budgets of the nested level.
Details and the figures behind each line follow. B2 and B5 figures are "estimates, not measured targets" in the review: they go back
to the arbiter, as the review says.

## B. Nested cases (ns per root transaction)

Median (min-max) over 10 passes. Both K tables list every case. For the cases the build of before cannot run (`-`) the figure is
compared with the kept case of the same build. One iteration is one root transaction; the "iter" cases (lists, maps, sets, links,
references) time the root transaction alone and undo the net change with an untimed root transaction.

### K = 1

| case | c0d72c8 | 714e414 | 02a307b |
|---|---:|---:|---:|
| flat10 | 2,114 (1,944-2,361) | 2,247 (2,053-3,950) | 2,165 (2,007-3,480) |
| flat200 | 36,439 (33,757-37,418) | 37,620 (34,814-65,931) | 36,925 (34,619-59,208) |
| keepOwn | 35,985 (34,698-37,918) | 44,818 (41,256-73,458) | 42,389 (39,566-73,061) |
| keepSame | 23,543 (22,695-24,727) | 28,643 (26,811-43,656) | 28,872 (26,329-43,980) |
| throwOwn | - | 43,311 (39,780-86,960) | 43,984 (39,361-75,184) |
| throwSame | - | 32,570 (30,240-42,199) | 33,715 (31,610-44,215) |
| refuseOwn | - | 40,672 (37,371-70,049) | 40,885 (37,900-70,410) |
| refuseSame | - | 30,078 (28,282-41,617) | 29,863 (27,675-39,854) |
| rewrite | 9,972 (9,715-11,650) | 12,402 (11,487-14,493) | 12,538 (11,101-15,682) |
| alt2 | 12,512 (12,141-13,480) | 23,284 (21,844-26,783) | 22,723 (21,380-25,794) |
| action5 | 1,271 (1,218-1,338) | 1,648 (1,513-2,221) | 1,569 (1,511-2,018) |
| action5throw | - | 4,681 (4,355-6,449) | 5,867 (5,760-6,658) |
| action5refuse | - | 2,452 (2,226-3,172) | 2,292 (2,247-2,771) |
| empty | 501.4 (482.1-587.3) | 567.7 (545.8-817.5) | 575.8 (550.4-744.4) |
| emptyRefuse | - | 1,368 (1,308-1,569) | 1,334 (1,318-1,537) |
| flatAfter10 | 2,184 (2,066-2,321) | 2,189 (2,112-3,577) | 2,253 (2,090-3,567) |
| flatAfter200 | 37,295 (35,257-40,166) | 39,090 (36,855-61,429) | 38,806 (36,493-65,998) |
| push5 | 44,658 (42,689-46,784) | 47,347 (46,233-48,181) | 46,226 (44,622-47,992) |
| push5Refuse | - | 107,170 (105,968-111,056) | 106,411 (105,007-108,562) |
| move1 | 730 (707.1-1,143) | 1,221 (1,111-1,318) | 1,200 (1,081-1,295) |
| move1Refuse | - | 1,959 (1,842-2,258) | 2,219 (2,086-2,556) |
| unshift1 | 10,118 (9,517-11,090) | 10,655 (10,224-11,079) | 10,624 (9,993-10,867) |
| unshift1Refuse | - | 40,278 (39,516-41,502) | 39,986 (39,686-40,615) |
| relabel64 | 584,454 (568,236-598,654) | 590,104 (575,707-640,239) | 583,609 (570,836-606,489) |
| relabel64Refuse | - | 650,771 (630,962-681,777) | 642,200 (632,074-659,840) |
| reverse500 | 14,290 (13,469-14,728) | 44,831 (43,789-47,641) | 44,315 (42,301-45,448) |
| reverse500Refuse | - | 61,659 (59,598-63,284) | 60,796 (59,205-64,266) |
| map5 | 15,153 (13,944-15,298) | 16,645 (15,531-16,856) | 16,392 (15,826-16,778) |
| map5Refuse | - | 17,607 (17,371-17,816) | 17,793 (17,418-17,999) |
| set1 | 3,091 (3,001-3,232) | 3,551 (3,493-3,765) | 3,557 (3,499-3,856) |
| set1Refuse | - | 4,204 (4,057-4,305) | 4,214 (4,100-4,272) |
| across1 | 4,686 (4,529-4,875) | 5,621 (5,496-5,821) | 5,631 (5,448-5,773) |
| across1Refuse | - | 5,991 (5,796-6,226) | 5,994 (5,884-6,202) |
| across100 | 105,953 (104,055-109,901) | 98,638 (93,475-103,521) | 99,496 (95,506-101,405) |
| across100Refuse | - | 99,179 (95,267-106,362) | 100,263 (97,628-146,817) |
| refx10 | 1,878 (1,830-2,113) | 2,114 (2,015-2,203) | 2,116 (2,032-2,170) |
| refx10Refuse | - | 2,719 (2,670-2,925) | 2,764 (2,688-2,866) |
| refx10000 | 22,567 (22,352-23,101) | 22,928 (22,695-24,705) | 23,018 (22,649-26,922) |
| refx10000Refuse | - | 37,585 (37,230-38,490) | 37,560 (37,256-38,054) |
| computed100root | 63,773 (62,738-65,780) | 61,286 (56,145-79,317) | 59,594 (56,676-75,824) |
| computed100keep | 64,071 (62,789-67,627) | 60,076 (56,232-77,809) | 59,254 (56,398-76,148) |
| computed100refuse | - | 62,324 (56,693-79,448) | 59,520 (56,396-75,842) |
| computed100rootAr (100 autoruns) | 97,214 (93,972-97,978) | 95,543 (88,828-113,793) | 92,336 (88,204-116,564) |
| computed100keepAr | 97,905 (94,841-98,881) | 94,878 (90,013-114,322) | 92,361 (88,363-112,149) |
| computed100refuseAr | - | 60,723 (57,224-93,000) | 59,570 (56,368-76,216) |
| proposal10 (no subscriber, K = 1) | 12,500 (12,130-12,905) | 25,686 (23,831-29,383) | 25,789 (25,082-26,418) |
| alt2x500000 (1 000 000 writes) | 56,433,800 (55,948,965-57,072,035) | 138,175,366 (133,234,967-146,828,799) | 137,898,200 (133,613,067-145,242,732) |
| innerx10000 (10 000 levels) | 1,262,510 (1,240,890-1,300,035) | 3,258,305 (2,990,605-3,356,330) | 3,268,075 (3,087,590-3,391,760) |

### K = 8

| case | c0d72c8 | 714e414 | 02a307b |
|---|---:|---:|---:|
| flat10 | 4,056 (3,915-5,792) | 5,583 (3,945-8,844) | 4,381 (4,007-7,436) |
| flat200 | 71,720 (67,794-98,175) | 96,299 (71,689-122,844) | 76,236 (68,908-100,304) |
| keepOwn | 70,809 (68,281-101,463) | 110,861 (79,037-152,224) | 85,736 (75,224-114,164) |
| keepSame | 48,412 (47,689-61,330) | 69,425 (55,298-97,981) | 58,923 (53,000-72,426) |
| throwOwn | - | 115,610 (82,021-164,876) | 87,631 (79,911-119,892) |
| throwSame | - | 69,778 (60,281-105,333) | 72,332 (60,332-86,723) |
| refuseOwn | - | 110,207 (77,141-153,756) | 84,633 (76,992-112,934) |
| refuseSame | - | 70,307 (57,919-115,440) | 64,392 (60,317-75,115) |
| rewrite | 22,479 (21,918-23,642) | 28,632 (23,758-38,339) | 27,163 (24,463-32,144) |
| alt2 | 24,291 (22,821-25,301) | 38,100 (35,543-54,083) | 37,483 (34,595-39,983) |
| action5 | 2,289 (2,178-2,783) | 2,970 (2,562-4,572) | 2,691 (2,559-3,098) |
| action5throw | - | 6,003 (5,364-7,526) | 7,103 (6,935-7,635) |
| action5refuse | - | 3,697 (3,279-4,192) | 3,399 (3,275-3,900) |
| empty | 795.6 (748.7-989.4) | 995.7 (822.7-1,044) | 887.5 (831.1-1,222) |
| emptyRefuse | - | 1,732 (1,602-1,877) | 1,666 (1,596-1,882) |
| flatAfter10 | 4,144 (3,931-8,328) | 5,312 (4,059-5,657) | 4,225 (3,970-5,760) |
| flatAfter200 | 72,783 (68,196-140,000) | 84,616 (70,502-100,354) | 73,959 (70,507-119,081) |
| push5 | 44,792 (43,139-47,393) | 46,872 (45,904-53,085) | 47,071 (45,161-47,996) |
| push5Refuse | - | 107,017 (105,147-113,503) | 106,943 (104,992-107,830) |
| move1 | 720.5 (690.7-821) | 1,172 (1,088-1,549) | 1,152 (1,058-1,426) |
| move1Refuse | - | 2,020 (1,880-2,296) | 2,188 (2,006-2,235) |
| unshift1 | 10,185 (9,513-10,735) | 10,722 (9,786-11,287) | 10,396 (9,543-10,839) |
| unshift1Refuse | - | 40,330 (39,908-41,477) | 40,157 (39,728-42,281) |
| relabel64 | 585,074 (574,041-603,313) | 589,582 (577,404-608,188) | 588,967 (577,940-613,494) |
| relabel64Refuse | - | 644,679 (638,975-677,827) | 642,187 (631,766-650,019) |
| reverse500 | 14,136 (13,617-14,534) | 44,714 (42,683-48,314) | 44,703 (44,143-45,426) |
| reverse500Refuse | - | 60,944 (59,452-66,394) | 62,046 (60,028-63,715) |
| map5 | 15,020 (13,563-15,381) | 16,474 (15,585-17,294) | 16,805 (15,771-17,060) |
| map5Refuse | - | 17,865 (17,278-18,578) | 17,855 (17,320-18,523) |
| set1 | 3,063 (2,954-3,121) | 3,565 (3,486-4,128) | 3,572 (3,464-3,720) |
| set1Refuse | - | 4,229 (4,048-5,584) | 4,279 (4,029-4,550) |
| across1 | 4,712 (4,567-4,854) | 5,768 (5,470-6,266) | 5,674 (5,508-5,845) |
| across1Refuse | - | 6,014 (5,823-6,946) | 6,004 (5,824-6,115) |
| across100 | 109,654 (104,477-114,094) | 100,822 (91,685-117,877) | 100,013 (93,347-109,818) |
| across100Refuse | - | 102,639 (93,234-145,727) | 99,146 (95,859-127,146) |
| refx10 | 2,233 (2,118-2,346) | 2,401 (2,315-3,045) | 2,437 (2,385-2,557) |
| refx10Refuse | - | 2,932 (2,852-3,007) | 2,963 (2,880-3,090) |
| refx10000 | 23,131 (22,616-23,223) | 23,370 (22,906-24,385) | 23,084 (22,996-23,687) |
| refx10000Refuse | - | 38,696 (37,725-40,900) | 37,876 (37,595-39,905) |
| computed100root | 73,317 (72,016-95,543) | 82,887 (66,520-92,325) | 68,323 (67,119-92,753) |
| computed100keep | 73,107 (72,445-95,673) | 83,093 (66,376-85,599) | 68,509 (67,388-94,531) |
| computed100refuse | - | 84,813 (65,876-94,504) | 68,623 (66,465-87,853) |
| computed100rootAr (100 autoruns) | 109,243 (105,531-131,546) | 117,530 (99,415-125,805) | 102,149 (99,232-122,113) |
| computed100keepAr | 109,182 (105,196-131,995) | 107,084 (98,376-121,308) | 102,584 (99,883-129,130) |
| computed100refuseAr | - | 68,568 (65,220-85,898) | 68,333 (66,640-98,093) |
| proposal10 (no subscriber) | 12,306 (11,752-13,072) | 25,009 (23,598-30,118) | 24,245 (23,493-25,702) |
| proposal10 (one batch subscriber) | 26,645 (26,196-27,469) | 39,941 (37,943-40,501) | 38,645 (37,528-41,947) |
| alt2x500000 | 106,970,067 (104,687,600-111,863,602) | 207,629,665 (196,347,567-222,373,899) | 204,873,345 (197,130,121-212,283,963) |
| innerx10000 | 2,316,160 (2,241,220-2,522,560) | 4,796,105 (4,557,130-6,114,575) | 4,711,985 (4,592,491-5,102,320) |

The `keepOwn`, `keepSame`, `refuse*` and `throw*` figures include 100 root writes (own slots) or a nested transaction on the same
slots, as in `real.js`. The refused-by-throw cases cost 5.9 us (K = 1) and 7.1 us (K = 8) at the tip for `action5throw`, the order of
magnitude the review expected (5.5 to 7 us); a refusal by return value costs 2.3 / 3.4 us for the same case.

### Criteria of the review (section 4 B1 to B5), against the build of before

"Measured" is the build's figure minus the figure of `c0d72c8` for the same case; each line is a median of 10 passes. At K = 8 the
`714e414` figures are inflated by the wide passes of the write path (`flat200` itself is +34 %: ranges overlap), the tip ones are
steadier (`flat200` +6.3 %).

| criterion | bound | K = 1 `714e414` | K = 1 `02a307b` | K = 8 `714e414` | K = 8 `02a307b` |
|---|---:|---:|---:|---:|---:|
| B1 first write, own slots (keepOwn / 100) | 35 / 60 ns | 88 MISS | 64 MISS | 401 MISS | 149 MISS |
| B1 first write, slots the root wrote (keepSame / 100) | 35 / 60 ns | 51 MISS | 53 MISS | 210 MISS | 105 MISS |
| B1 `action5` | 300 ns | 377 MISS | 298 ok | 681 MISS | 402 MISS |
| B1 `rewrite` per write | 20 ns | 12.2 ok | 12.8 ok | 30.8 MISS | 23.4 MISS |
| B1 `empty` | 60 ns | 66 MISS | 74 MISS | 200 MISS | 92 MISS |
| B1 `action5refuse` - `action5` | 200 ns | 805 MISS | 723 MISS | 728 MISS | 708 MISS |
| B1 `refuseOwn` - `keepOwn` per slot (K = 8) | 40 ns | | | -6.5 ok | -11 ok |
| B2 push5, per pushed item | 120 ns | 538 MISS | 314 MISS | 416 MISS | 456 MISS |
| B2 move1 | 120 ns | 490 MISS | 470 MISS | 452 MISS | 431 MISS |
| B2 unshift1 | 120 ns | 538 MISS | 506 MISS | 537 MISS | 211 MISS |
| B2 relabel64, per insert | 120 ns | 88 ok | -13 ok | 70 ok | 61 ok |
| B2 reverse500, per element | 120 ns | 61 ok | 60 ok | 61 ok | 61 ok |
| B2 map5, per key | 120 ns | 298 MISS | 248 MISS | 291 MISS | 357 MISS |
| B2 set1 | 120 ns | 461 MISS | 467 MISS | 502 MISS | 509 MISS |
| B2 across1, per move (2 per iteration) | 120 ns | 467 MISS | 473 MISS | 528 MISS | 481 MISS |
| B2 across100, per move | 120 ns | -37 ok | -32 ok | -44 ok | -48 ok |
| B2 computed100 kept minus at the root, per value (0 and 100 autoruns) | 120 ns | -12 / -7 ok | -3 / 0 ok | 2 / -105 ok | 2 / 4 ok |
| B2 cost per element: across100 per move / across1; relabel64 per insert / unshift1 | 1.5 x | 0.2 / 0.9 ok | 0.2 / 0.9 ok | 0.2 / 0.9 ok | 0.2 / 0.9 ok |
| B2 refused / kept (kept build), at most | 3 x | 3.8 (unshift1) MISS, rest <= 2.3 | 3.8 (unshift1) MISS, rest <= 2.3 | 3.8 MISS | 3.9 MISS |
| B3, B4, B5 | see below | | | | |

Reading the B2 lines: the "per unit" figure is the whole extra cost of the nested level in that case divided by the number of cells
or links touched (5 for `push5`, 5 for `map5`, 2 for `across1`, 1 for `move1`, `unshift1`, `set1`), so it contains the fixed cost of the
level (about 60 to 90 ns, from `empty`) and of the first touch of the collection header (the `lv` stamp and the log entry). The
long operations (`relabel64`, `reverse500`, `across100`) have the cost spread over many units and are within 120 ns: the cost is
**per collection first touched in a level, not per element**, about 400 to 500 ns, K-independent. `reverse500` is 3.1 times slower in
a nested level than inline (14.1 us before, 44.3 us after), 61 ns per element.

**B3, references.** In a process that runs the references cases alone (`refto`, 10 passes, K = 1), a reference written to a target
(`refTo`) costs, against before: +84 ns at 10 referrers and +131 ns at 10 000 (`714e414`), +83 / +88 ns (tip): **the cost of the level does
not depend on the referrers** (gap 47 ns at `714e414`, 5 ns at the tip: met), and written at the root with no nesting at all it costs
the same as before (`refToRootx10000` 56.9 us for the three builds; `refToRootx10`: before 1,205 ns, `714e414` 1,034, tip 1,026).
The raw "10 % between 10 and 10 000 referrers" of the review text cannot hold for any build, the build of before included: a write to a
target with 10 000 referrers costs 14.8 us in a nested level against 1.2 us with 10 (12 times) in the build of before, and the
retarget away from such a target (`refx10000`) 22.6 us against 1.9 us (12 times, the copy of the referrers of the old target).
**In the full nested run, however, the same `refTox10000` case is +5 us at both builds against before** (13.7 us before, 19.0 us after),
because it runs after the kept and refused `refx10000` cases, which the build of before does not run (no refusal): the undo of a
refused retarget away from a 10 000-referrer target seems to leave that target slower for the writes that follow (unproved: no
test isolates it). Left to the arbiter. Also in the full run, the refused `refTox10000` is 68 us against 2 us at 10 referrers (the
undo of a reference written to a target with many referrers looks O(referrers); not measured in isolation).

| `refto` process, K = 1 | c0d72c8 | 714e414 | 02a307b |
|---|---:|---:|---:|
| refToRootx10 (no nesting) | 1,205 (992-1,334) | 1,034 (986-1,129) | 1,026 (989-1,123) |
| refToRootx10000 (no nesting) | 56,877 (56,431-57,525) | 56,925 (56,695-57,605) | 56,882 (56,565-58,439) |
| refTox10 (nested) | 1,216 (1,143-1,278) | 1,300 (1,255-1,368) | 1,299 (1,206-1,927) |
| refTox10000 (nested) | 14,774 (14,555-15,220) | 14,905 (14,712-15,284) | 14,862 (14,710-15,079) |

**B4, the guard of the log.** `alt2x500000` per write against `alt2` per write: 1.19 (`714e414`) and 1.21 (tip) at K = 1 (limit 1.2:
**at the limit**), 1.1 at K = 8 (met). `innerx10000` per level against `empty` plus two writes: 0.4 (met; a level inside one nested
level is cheaper than the `empty` case, which opens the root level). Memory, after a forced gc inside the level (`guard` runs,
K = 1): 1 000 000 writes leave 23 KB alive at both builds (864 B for before), and 10 000 nested levels leave 175 KB (2.5 KB for
before): the log is bounded by the slots, not by the writes. Without a gc the heap grows by 17.8 MB over the 1 000 000 writes and 2.8 MB
over the 10 000 levels, i.e. garbage (the log growing and being compacted), against 9 to 15 KB for before.

| guard, K = 1 | c0d72c8 | 714e414 | 02a307b |
|---|---:|---:|---:|
| alive after gc, alt2x500000 (bytes) | 864 (864-2,176) | 23,280 (23,280-23,328) | 23,280 (23,280-23,328) |
| alive after gc, innerx10000 (bytes) | 2,512 (544-2,512) | 174,552 (172,864-174,832) | 174,832 (172,864-174,832) |
| heapUsed growth with no gc, alt2x500000 (bytes) | 9,320 | 17,811,016 | 17,811,088 |
| heapUsed growth with no gc, innerx10000 (bytes) | 8,880 | 2,789,080 | 2,791,368 |

**B5, the proposal of Ravioli** (K = 8, root, one kept group, 10 acceptors of 5 writes, 3 refuse; before runs the 7 kept ones inline):
12.3 us before, 25.0 us at `714e414`, 24.2 us at the tip: **+12.7 / +11.9 us against a bound of 10.9 / 9.4 us** (7 x 300 ns + 60 ns +
3 x (5 plain writes of 481 / 381 ns + 500 ns)): missed by 17 % and 27 %. With one batch subscriber: 26.6 us, 39.9 us, 38.6 us
(+13.3 / +12.0 us). The bound is an estimate of the review.

## A. With no nesting

### Time (`bench.js`, n = 2 000, warm protocol, ns per step, median and min-max of the 10 pass medians)

None of these cases loses more than 5 % at either build with ranges that do not overlap. Medians only here (ranges in the pass
files); the verdict column is the rule of the review (A1: more than 5 % and ranges apart; A2: write-dense cases above 2 % with ranges apart).

| case | c0d72c8 | 714e414 | 02a307b | 714e414 vs before | 02a307b vs before |
|---|---:|---:|---:|---:|---:|
| root field | 445 | 453 | 473 | +1.7 % | +6.2 % |
| element field | 680 | 677 | 696 | -0.5 % | +2.3 % |
| push / pop | 8,495 | 8,445 | 8,786 | -0.6 % | +3.4 % |
| map value | 812 | 821 | 850 | +1.1 % | +4.7 % |
| set member | 2,397 | 2,534 | 2,443 | +5.7 % | +1.9 % |
| set member (rotating) | 2,230 | 2,294 | 2,273 | +2.8 % | +1.9 % |
| step without change | 197 | 225 | 199 | +14.4 % | +1.3 % |
| insert at head | 8,990 | 9,202 | 9,155 | +2.4 % | +1.8 % |
| move one element | 1,326 | 1,339 | 1,390 | +1.0 % | +4.8 % |
| main, one batch subscriber: root field | 615 | 602 | 658 | -2.1 % | +6.9 % |
| main, one batch subscriber: push / pop | 11,544 | 11,389 | 11,496 | -1.3 % | -0.4 % |
| main, one batch subscriber: move one element | 6,538 | 6,585 | 6,627 | +0.7 % | +1.4 % |
| list reverse | 9,815 | 9,973 | 9,984 | +1.6 % | +1.7 % |
| list sort | 29,046 | 28,572 | 29,280 | -1.6 % | +0.8 % |
| types x1 field write | 437 | 445 | 453 | +1.8 % | +3.7 % |
| types x4 field write | 455 | 480 | 515 | +5.6 % | +13.3 % |
| types x8 field write | 854 | 875 | 873 | +2.5 % | +2.2 % |
| types x16 field write | 918 | 915 | 924 | -0.3 % | +0.7 % |
| types x1 / x4 / x8 / x16 create | 6,893 / 7,661 / 8,038 / 8,281 | 6,917 / 7,600 / 8,087 / 8,269 | 7,018 / 7,849 / 8,402 / 8,453 | -0.8 to +0.6 % | +1.8 to +4.5 % |
| reference write | 1,075 | 1,088 | 1,118 | +1.3 % | +4.0 % |
| reference retarget | 1,783 | 1,842 | 1,887 | +3.3 % | +5.8 % |
| reference nullify (add / delete target) | 6,811 | 6,976 | 6,815 | +2.4 % | 0.0 % |
| person add / delete | 5,341 | 5,461 | 5,547 | +2.2 % | +3.8 % |
| frozen write / custom signal / opaque write | 786 / 2,953 / 547 | 782 / 3,039 / 602 | 752 / 3,101 / 534 | -0.5 / +2.9 / +10.1 % | -4.3 / +5.0 / -2.3 % |
| computed write | 1,135 | 1,143 | 1,139 | +0.7 % | +0.4 % |
| computed write + read in step | 1,611 | 1,374 | 1,388 | -14.7 % | -13.9 % |
| computed switches sources in step | 2,336 | 2,366 | 2,202 | +1.3 % | -5.7 % |
| computed chain x2 / x3 | 1,891 / 2,320 | 2,028 / 2,251 | 1,988 / 2,288 | +7.2 / -3.0 % | +5.1 / -1.4 % |
| branch replace identical | 101,829 | 105,355 | 107,168 | +3.5 % | +5.2 % |
| branch replace one field / all changed | 102,202 / 103,162 | 105,561 / 106,029 | 105,194 / 106,709 | +3.3 / +2.8 % | +2.9 / +3.4 % |
| branch plain identical / one field / all changed | 3,517 / 4,710 / 7,989 | 3,557 / 4,708 / 8,140 | 3,580 / 4,711 / 8,253 | +1.1 / 0.0 / +1.9 % | +1.8 / 0.0 / +3.3 % |

Largest differences with ranges not overlapping: none above 5 %. `branch replace` is +3 to +5 % at both builds with touching ranges
(for example identical: before 100.9-106.5 us, `714e414` 104.0-108.1 us, tip 104.4-112.0 us) and `types x4 field write` +5.6 % / +13.3 %
with 0.1 us-wide ranges that overlap (433-574 / 462-599 / 443-755 ns): the figure is in the noise of PC2, not proved. The flat cases
of `real.js` (`flat10`, `flat200`, `flatAfter10`, `flatAfter200`), nested table above: K = 1 within +6.3 % (`714e414` `flat10`), +2.4 %
(tip), ranges overlapping; K = 8 up to +37.7 % (`714e414` `flat10`), +8.0 % (tip), all with overlapping ranges.

### `nullify` removal, no nesting (ns, the removal of the target alone; setup untimed)

| case | c0d72c8 | 714e414 | 02a307b | 714e414 vs before | 02a307b vs before | limit +20 % |
|---|---:|---:|---:|---:|---:|---:|
| nullifyx1, no subscriber | 1,497 (1,436-1,648) | 1,964 (1,846-2,177) | 2,221 (1,943-3,114) | +31.2 % | +48.4 % | reported |
| nullifyx1000, no subscriber | 176,288 (170,982-184,994) | 222,444 (218,353-243,452) | 224,500 (216,912-250,939) | +26.2 % | +27.3 % | MISS |
| nullifyx10000, no subscriber | 4,519,067 (4,360,767-4,769,460) | 5,774,253 (5,590,160-6,240,187) | 5,709,134 (5,521,033-5,987,300) | +27.8 % | +26.3 % | MISS |
| nullifyx1, one batch subscriber | 4,031 (3,178-4,491) | 4,350 (3,680-5,884) | 4,541 (4,002-5,045) | +7.9 % | +12.7 % | reported |
| nullifyx1000, one batch subscriber | 614,371 (575,957-653,775) | 684,241 (648,247-747,417) | 674,062 (659,792-703,994) | +11.4 % | +9.7 % | ok |
| nullifyx10000, one batch subscriber | 11,369,047 (11,077,660-11,794,740) | 12,743,567 (12,445,727-14,564,833) | 12,983,153 (12,516,700-13,267,180) | +12.1 % | +14.2 % | ok |

Ranges do not overlap in the no-subscriber cases: the sort of the `nullify` referrers (choice 61 point 1) costs 26 to 28 % of the
removal when there is no subscriber, more than the 20 % of the review ("beyond: the comparison is made cheaper", A5). It costs 10 to
14 % with a subscriber, the removal being slower for everyone then.

### Bytes allocated per step with no nesting (`bench.js --bytes`, n = 2 000, 3 windows of 2 000 steps, `heapUsed` after a forced gc)

Expected: before + 8 bytes per cell, collection and computed created (0 for most cases, 4 on average for push / pop, insert at head,
set member, reference nullify and person add / delete; 88 for `branch replace`). Resolution about 30 bytes per step.

| case | c0d72c8 | 714e414 | 02a307b | 714e414 - before | 02a307b - before | expected | verdict `714e414` / tip |
|---|---:|---:|---:|---:|---:|---:|---:|
| root field | 1,262 (1,214-1,283) | 1,247 (1,192-1,284) | 1,240 (1,159-1,264) | -14.7 | -21.7 | 0 | ok / ok |
| element field | 1,264 (1,256-1,270) | 1,258 (1,236-1,283) | 1,262 (1,202-1,286) | -5.7 | -1.8 | 0 | ok / ok |
| push / pop | 4,267 (4,248-4,274) | 4,276 (4,266-4,300) | 4,587 (4,542-4,609) | 8.8 | 320 | 4 | ok / MISS |
| map value | 1,266 (1,151-1,280) | 1,265 (1,207-1,276) | 1,265 (1,176-1,273) | -0.8 | -0.8 | 0 | ok / ok |
| set member | 1,429 (1,399-1,450) | 1,457 (1,435-1,492) | 1,469 (1,406-1,477) | 28.4 | 40.6 | 4 | ok / MISS |
| set member (rotating) | 1,121 (1,105-1,141) | 1,147 (1,126-1,171) | 1,140 (1,128-1,156) | 25.7 | 18.8 | 4 | ok / ok |
| step without change | 144 | 144 | 144 | 0 | 0 | 0 | ok / ok |
| insert at head | 3,808 (3,737-3,857) | 3,822 (3,748-3,882) | 3,978 (3,915-4,024) | 13.2 | 169.3 | 4 | ok / MISS |
| move one element | 880.6 (873.4-884.7) | 879.5 (873.4-883.5) | 880.7 (873.4-887.6) | -1.1 | 0.1 | 0 | ok / ok |
| list reverse | 10,572 | 10,572 (10,572-10,585) | 10,572 (10,572-10,585) | 0 | 0 | 0 | ok / ok |
| list sort | 13,702 (13,642-13,891) | 13,683 (13,633-13,772) | 13,683 (13,642-13,891) | -19.6 | -19.6 | 0 | ok / ok |
| types x1 field write | 1,250 (1,201-1,278) | 1,239 (1,186-1,255) | 1,242 (1,215-1,274) | -10.6 | -7.2 | 0 | ok / ok |
| types x1 create | 3,558 (3,518-3,569) | 3,555 (3,533-3,586) | 4,008 (3,981-4,028) | -3.4 | 449.3 | 0 | ok / MISS |
| types x8 field write | 1,275 (1,209-1,291) | 1,265 (1,221-1,316) | 1,258 (1,199-1,321) | -9.7 | -16.4 | 0 | ok / ok |
| types x8 create | 3,557 (3,511-3,597) | 3,553 (3,527-3,571) | 3,998 (3,978-4,021) | -3.7 | 441.2 | 0 | ok / MISS |
| reference write | 1,564 (1,486-1,607) | 1,560 (1,515-1,594) | 1,552 (1,522-1,568) | -4.0 | -12.4 | 0 | ok / ok |
| reference retarget | 1,675 (1,550-1,700) | 1,669 (1,642-1,697) | 1,662 (1,622-1,686) | -6.5 | -13.8 | 0 | ok / ok |
| reference nullify (add / delete target) | 4,276 (4,229-4,290) | 4,310 (4,238-4,317) | 4,498 (4,435-4,505) | 33.6 | 221.6 | 4 | ok / MISS |
| person add / delete (no reference) | 2,769 (2,706-2,770) | 2,805 (2,712-2,807) | 3,078 (2,974-3,106) | 36.5 | 309.6 | 4 | MISS / MISS |
| frozen write | 1,661 (1,625-1,679) | 1,637 (1,612-1,663) | 1,646 (1,612-1,678) | -23.8 | -14.5 | 0 | ok / ok |
| custom signal | 1,719 (1,705-1,724) | 1,722 (1,706-1,733) | 1,716 (1,685-1,734) | 2.9 | -3.3 | 0 | ok / ok |
| opaque write | 1,060 (855.8-1,111) | 1,106 (855.6-1,137) | 856 (853.8-1,102) | 45.8 | -204.1 | 0 | MISS / MISS (bimodal passes) |
| computed write | 3,866 (3,519-3,894) | 3,895 (3,702-3,926) | 3,900 (3,690-3,937) | 28.6 | 33.8 | 0 | ok / MISS (noise) |
| computed write + read in step | 3,900 (3,763-3,961) | 3,862 (3,515-3,948) | 3,928 (3,492-3,970) | -37.6 | 27.6 | 0 | MISS (noise) / ok |
| computed switches sources in step | 4,202 (4,106-4,238) | 3,960 (3,803-4,022) | 4,001 (3,919-4,089) | -242.3 | -201.5 | 0 | fewer bytes |
| computed chain x2 | 3,400 (3,147-3,462) | 3,752 (3,668-3,807) | 3,648 (3,571-3,697) | 351.7 | 248 | 0 | MISS / MISS |
| computed chain x3 | 3,228 (3,189-3,286) | 3,930 (3,912-3,966) | 3,872 (3,831-3,945) | 702.6 | 644.7 | 0 | MISS / MISS |
| branch replace identical | 6,710 (6,667-6,732) | 7,332 (7,274-7,348) | 7,351 (7,316-7,393) | 622.2 | 641.3 | 88 | MISS / MISS |
| branch replace one field changed | 6,441 (6,423-6,469) | 7,065 (7,032-7,072) | 7,397 (7,340-7,413) | 623.6 | 955.5 | 88 | MISS / MISS |
| branch replace all changed | 6,910 (6,885-6,932) | 7,508 (7,486-7,526) | 7,832 (7,795-7,863) | 597.7 | 922.3 | 88 | MISS / MISS |
| branch plain identical / one field / all changed | 1,697 / 2,120 / 5,285 | 1,701 / 2,137 / 5,281 | 1,696 / 2,302 / 5,282 | 4.5 / 17.5 / -4.2 | -0.9 / 182.6 / -3.3 | none (reconcile) | ok / one field +183 at the tip |

The `computed chain` lines are real (ranges apart: chain x3 3,189-3,286 against 3,912-3,966) and appear at `714e414`: a computed in a
chain recomputed in a step allocates 350 to 700 bytes more per step, not a per-created-value 8 bytes (the step creates no computed). The
`branch replace` lines too: 598 to 624 bytes at `714e414` for an expected 88. The `create`, `push / pop`, `insert at head`,
`nullify`, `person add`, `branch ... one field` lines appear only at `02a307b` (the commit after choice 61). `opaque write` and the
three noisy `computed` lines have ranges of hundreds of bytes (the passes fall in two groups): not read.

### Bytes per iteration of nested cases (`nested.js --set bytes`; before runs the same code inline)

| case | K = 1: c0d72c8 | 714e414 | 02a307b | K = 8: c0d72c8 | 714e414 | 02a307b |
|---|---:|---:|---:|---:|---:|---:|
| flat10 (no nesting) | 2,641 | 2,641 | 2,641 | 2,642 | 2,642 | 2,642 |
| keepOwn (100 first writes in a level) | 38,232 | 40,802 | 40,807 | 38,226 | 40,786 | 40,793 |
| action5 | 960 | 1,152 | 1,152 | 961 | 1,153 | 1,153 |
| empty | 432 | 432 | 434 | 433 | 433 | 433 |
| push5 | 5,757 | 8,019 | 8,270 | 5,892 | 8,001 | 8,275 |
| relabel64 | 61,958 | 52,998 | 54,985 | 61,958 | 55,023 | 54,971 |
| action5refuse | - | 1,196 | 1,225 | - | 1,196 | 1,221 |
| action5throw | - | 1,336 | 1,296 | - | 1,337 | 1,297 |
| push5Refuse | - | 4,735 | 4,768 | - | 4,724 | 4,761 |

N1 of the review (the logs keep their stores): `empty` allocates nothing more than before (the level open is free), `action5` +192
bytes per nested transaction (the logs are allocated again at each depth-1 transaction). `action5` and `empty` miss B1 (time) at
K = 8 and `empty` also at K = 1, and the bytes per nested transaction are not 0 (192 for `action5`), so the condition of N1 is
met: the logs should keep their stores (top pointers, references cleared at the close) and the measure be made again.

## What was added to the bench

- `bench/nested.js`: the nested driver (sets `nested`, `nullify`, `bytes`; `--k`, `--only`, `--sub`, `--quick`), public API only.
- `bench/bench.js`: the `transaction` shim for builds before the lot and `--bytes`.
- `bench/nested-run.sh`: the runner of the whole series (nested, nullify, bytes, and the no-nesting groups of `bench.js`);
  `bench/nested-extra-run.sh`: the small runs (`refto`, `guard`); `bench/nested-agg.js`: the aggregation and the criteria.

## Method notes and limits

- Medians of the per-pass medians. One pass is about 4 minutes; the 10 passes took 40 minutes (11:48 to 12:28), plus 5 and 3 minutes
  for the `refto` and `guard` runs. PC2 passes are bimodal on the write path (a pass is "fast" or "slow"): ranges are wide, in
  particular at K = 8 and at `714e414`; a 2 % verdict needs a `before2` build and more passes.
- The "per unit" B2 figures count units by hand (cells, headers, links); the review asked for "per cell, header or link first touched
  in the level", which these cases do not separate.
- `proposal10` at K = 1 is run too (the review asks K = 8).
- Result files of the passes are not committed (1 561 files, kept on PC2 in `/root/crafter-nested/out2` and in `/tmp` on the Mac);
  the figures above are their medians.
- The first `mkdir` of the transfer created an empty `crafter-nested` folder on the Windows side of PC2 (`C:\Users\TheWen`) by mistake;
  the work is in `/root/crafter-nested` (WSL).
