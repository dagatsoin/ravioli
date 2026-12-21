# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.28 ms | 4.39 ms | 0.10x | - | 3.42 ms | 0.08x | - | 3.53 ms | 1.03x |
| types x16 field write [0 readers] | 1.0 us | 1.4 us | 1.38x | ok | 5.3 us | 5.16x | 0 / 0 / 0 | 5.4 us | 1.03x |
| types x16 field read (100) [0 readers] | 12.9 us | 7.5 us | 0.58x | ok | 7.5 us | 0.58x | 0 / 0 / 0 | 7.8 us | 1.04x |
| types x16 create [0 readers] | 17.9 us | 10.6 us | 0.59x | ok | 17.3 us | 0.97x | 0 / 0 / 0 | 22.4 us | 1.29x |
