# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.10 ms | 4.42 ms | 0.10x | - | 5.97 ms | 0.14x | - | 6.13 ms | 1.03x |
| types x4 field write [0 readers] | 0.9 us | 0.9 us | 0.97x | ok | 1.3 us | 1.41x | - / - / - | 5.4 us | 4.16x |
| types x4 field read (100) [0 readers] | 11.6 us | 2.7 us | 0.23x | ok | 2.5 us | 0.22x | - / - / - | 2.5 us | 0.99x |
| types x4 create [0 readers] | 17.6 us | 7.0 us | 0.40x | ok | 13.8 us | 0.78x | - / - / - | 17.2 us | 1.25x |
