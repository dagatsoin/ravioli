# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20, 3 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 389.84 ms | 49.61 ms | 0.13x | - | 53.65 ms | 0.14x | - | 58.55 ms | 1.09x |
| list reverse [0 readers] | 1.14 ms | 729.7 us | 0.64x | ok | 1.26 ms | 1.10x | 0 / 0 / 0 | 2.09 ms | 1.66x |
| list sort [0 readers] | 4.51 ms | 1.80 ms | 0.40x | ok | 2.21 ms | 0.49x | 0 / 0 / 0 | 2.89 ms | 1.31x |
