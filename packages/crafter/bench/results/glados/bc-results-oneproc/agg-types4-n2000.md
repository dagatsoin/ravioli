# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.32 ms | 4.55 ms | 0.10x | - | 3.39 ms | 0.08x | - | 4.35 ms | 1.29x |
| types x4 field write [0 readers] | 1.0 us | 1.1 us | 1.03x | ok | 4.6 us | 4.40x | 0 / 0 / 0 | 5.3 us | 1.17x |
| types x4 field read (100) [0 readers] | 11.8 us | 7.5 us | 0.64x | ok | 7.5 us | 0.63x | 0 / 0 / 0 | 7.5 us | 1.00x |
| types x4 create [0 readers] | 17.4 us | 11.0 us | 0.63x | ok | 17.1 us | 0.98x | 0 / 0 / 0 | 20.9 us | 1.22x |
