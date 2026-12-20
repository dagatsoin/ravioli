
### n = 2000, no reader (passes: mobx 5, observable 5, declared 5)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 40817 | 51667 | 51326..53957 | 41090 | 1.27 | 1.26 |
| read field | 541 | 274 | 266..280 | 237 | 0.51 | 1.16 |
| write field | 1643 | 4438 | 4237..4680 | 1164 | 2.70 | 3.81 |
| push / pop | 2813 | 9883 | 9032..10617 | 4868 | 3.51 | 2.03 |
| map set | 1514 | 2025 | 1919..2122 | 1432 | 1.34 | 1.41 |
| pending first write | 1432 | 5575 | 4720..6487 | - | 3.89 | - |
| add key | 4293 | 16203 | 15876..17751 | - | 3.77 | - |
| read added key | 584 | 362 | 314..494 | - | 0.62 | - |
| keys(obj) | 1029 | 598 | 563..700 | - | 0.58 | - |
| remove key | 1561 | 20554 | 20195..20891 | - | 13.17 | - |
| add + remove key, same step | 3831 | 20462 | 20395..21082 | - | 5.34 | - |
| add key then remove, two steps | 2353 | 19139 | 18627..19355 | - | 8.13 | - |

### n = 2000, one reader per object (passes: mobx 5, observable 5, declared 5)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 40147 | 51268 | 49974..52420 | 43670 | 1.28 | 1.17 |
| read field | 729 | 291 | 283..303 | 213 | 0.40 | 1.37 |
| write field | 5911 | 10829 | 8755..17648 | 4503 | 1.83 | 2.40 |
| push / pop | 7264 | 16383 | 15924..16785 | 8677 | 2.26 | 1.89 |
| map set | 5783 | 8006 | 7893..8224 | 5250 | 1.38 | 1.52 |
| pending first write | 6817 | 12379 | 12038..13774 | - | 1.82 | - |
| add key | 13325 | 26563 | 25715..26958 | - | 1.99 | - |
| read added key | 520 | 630 | 523..723 | - | 1.21 | - |
| keys(obj) | 1151 | 776 | 758..845 | - | 0.67 | - |
| remove key | 10878 | 30233 | 29646..30774 | - | 2.78 | - |
| add + remove key, same step | 11256 | 21564 | 21197..22430 | - | 1.92 | - |
| add key then remove, two steps | 7857 | 27699 | 27514..28018 | - | 3.53 | - |

### n = 50000, no reader (passes: mobx 5, observable 5, declared 5)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 30937 | 50994 | 50675..51544 | 42048 | 1.65 | 1.21 |
| read field | 626 | 116 | 77..123 | 101 | 0.19 | 1.15 |
| write field | 2523 | 5088 | 4343..5198 | 1623 | 2.02 | 3.13 |
| push / pop | 4817 | 14281 | 13350..14675 | 7005 | 2.96 | 2.04 |
| map set | 2819 | 3815 | 3645..3899 | 2687 | 1.35 | 1.42 |
| pending first write | 1057 | 5231 | 5082..5401 | - | 4.95 | - |
| add key | 2451 | 16113 | 15996..16203 | - | 6.57 | - |
| read added key | 524 | 239 | 234..242 | - | 0.45 | - |
| keys(obj) | 764 | 506 | 498..531 | - | 0.66 | - |
| remove key | 2536 | 13115 | 12819..13234 | - | 5.17 | - |
| add + remove key, same step | 8833 | 16130 | 15999..16642 | - | 1.83 | - |
| add key then remove, two steps | 4236 | 19016 | 18742..19104 | - | 4.49 | - |

### n = 50000, one reader per object (passes: mobx 5, observable 5, declared 5)

| case | MobX ns | observable() ns | range of passes | declared ns | observable / MobX | observable / declared |
|---|---|---|---|---|---|---|
| create | 30585 | 52589 | 52399..52740 | 43010 | 1.72 | 1.22 |
| read field | 715 | 127 | 103..145 | 104 | 0.18 | 1.22 |
| write field | 11040 | 23727 | 23112..24161 | 10665 | 2.15 | 2.22 |
| push / pop | 12463 | 23032 | 22550..24170 | 12840 | 1.85 | 1.79 |
| map set | 10955 | 12219 | 12090..12601 | 9816 | 1.12 | 1.24 |
| pending first write | 6408 | 12997 | 12963..13078 | - | 2.03 | - |
| add key | 11038 | 25045 | 24678..25420 | - | 2.27 | - |
| read added key | 589 | 246 | 245..249 | - | 0.42 | - |
| keys(obj) | 849 | 584 | 563..718 | - | 0.69 | - |
| remove key | 11172 | 21700 | 21292..21887 | - | 1.94 | - |
| add + remove key, same step | 17844 | 20336 | 19787..20838 | - | 1.14 | - |
| add key then remove, two steps | 13457 | 30937 | 30550..31327 | - | 2.30 | - |
