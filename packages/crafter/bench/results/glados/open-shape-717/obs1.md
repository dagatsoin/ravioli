
### n = 2000, no reader (passes: mobx 3, observable 3, declared 3)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 42786 | 51361 | 50204..53596 | 43079 | 1.20 | 1.19 |
| read field | 545 | 207 | 200..211 | 236 | 0.38 | 0.88 |
| write field | 1541 | 2529 | 2381..3120 | 2437 | 1.64 | 1.04 |
| push / pop | 2621 | 15630 | 15325..16171 | 7760 | 5.96 | 2.01 |
| map set | 1403 | 5398 | 5187..6146 | 3303 | 3.85 | 1.63 |
| pending first write | 1472 | 6645 | 6331..6745 | - | 4.51 | - |
| add key | 4390 | 18726 | 18337..19470 | - | 4.27 | - |
| read added key | 584 | 402 | 401..415 | - | 0.69 | - |
| keys(obj) | 1057 | 662 | 534..685 | - | 0.63 | - |
| remove key | 1566 | 21348 | 21318..21407 | - | 13.63 | - |
| add + remove key, same step | 3865 | 20109 | 19782..20178 | - | 5.20 | - |
| add key then remove, two steps | 2284 | 19991 | 19808..20445 | - | 8.75 | - |

### n = 2000, one reader per object (passes: mobx 3, observable 3, declared 3)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 41898 | 53487 | 52349..54529 | 43844 | 1.28 | 1.22 |
| read field | 716 | 278 | 275..280 | 221 | 0.39 | 1.26 |
| write field | 6524 | 15085 | 10744..16578 | 5560 | 2.31 | 2.71 |
| push / pop | 7337 | 22590 | 22308..23387 | 12102 | 3.08 | 1.87 |
| map set | 5922 | 10373 | 10209..10670 | 7456 | 1.75 | 1.39 |
| pending first write | 6947 | 13424 | 12938..13556 | - | 1.93 | - |
| add key | 13435 | 27366 | 27212..27594 | - | 2.04 | - |
| read added key | 538 | 638 | 619..671 | - | 1.19 | - |
| keys(obj) | 1139 | 791 | 789..798 | - | 0.69 | - |
| remove key | 10603 | 30897 | 30107..31762 | - | 2.91 | - |
| add + remove key, same step | 11877 | 21735 | 21410..22183 | - | 1.83 | - |
| add key then remove, two steps | 8095 | 29194 | 28928..29229 | - | 3.61 | - |

### n = 50000, no reader (passes: mobx 3, observable 3, declared 3)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 30391 | 51361 | 51353..51642 | 41700 | 1.69 | 1.23 |
| read field | 606 | 77 | 74..116 | 95 | 0.13 | 0.82 |
| write field | 2649 | 5765 | 5730..6093 | 3268 | 2.18 | 1.76 |
| push / pop | 4793 | 22308 | 22277..22466 | 10385 | 4.65 | 2.15 |
| map set | 2734 | 8180 | 7959..8264 | 5947 | 2.99 | 1.38 |
| pending first write | 1058 | 7403 | 7381..7646 | - | 7.00 | - |
| add key | 2390 | 18475 | 18015..18920 | - | 7.73 | - |
| read added key | 529 | 231 | 231..233 | - | 0.44 | - |
| keys(obj) | 767 | 602 | 563..617 | - | 0.79 | - |
| remove key | 2563 | 15368 | 14882..15680 | - | 5.99 | - |
| add + remove key, same step | 8744 | 18019 | 17972..18390 | - | 2.06 | - |
| add key then remove, two steps | 4273 | 22377 | 21742..22652 | - | 5.24 | - |

### n = 50000, one reader per object (passes: mobx 3, observable 3, declared 3)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 31122 | 52463 | 52453..52567 | 42935 | 1.69 | 1.22 |
| read field | 715 | 169 | 124..170 | 102 | 0.24 | 1.66 |
| write field | 10925 | 24055 | 23130..24570 | 10532 | 2.20 | 2.28 |
| push / pop | 12370 | 32714 | 32352..32748 | 17908 | 2.64 | 1.83 |
| map set | 10722 | 18465 | 17717..18626 | 12846 | 1.72 | 1.44 |
| pending first write | 6369 | 14693 | 14625..14714 | - | 2.31 | - |
| add key | 11347 | 27573 | 27363..27666 | - | 2.43 | - |
| read added key | 597 | 300 | 297..303 | - | 0.50 | - |
| keys(obj) | 807 | 689 | 682..702 | - | 0.85 | - |
| remove key | 11116 | 25070 | 25022..25183 | - | 2.26 | - |
| add + remove key, same step | 17985 | 22128 | 21796..22740 | - | 1.23 | - |
| add key then remove, two steps | 13362 | 34550 | 34066..34576 | - | 2.59 | - |
