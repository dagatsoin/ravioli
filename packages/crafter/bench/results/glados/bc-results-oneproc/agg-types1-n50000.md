# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 372.87 ms | 54.07 ms | 0.14x | - | 53.01 ms | 0.14x | - | 54.40 ms | 1.03x |
| types x1 field write [0 readers] | 0.9 us | 1.0 us | 1.08x | ok | 4.9 us | 5.21x | 0 / 0 / 0 | 3.2 us | 0.66x |
| types x1 field read (100) [0 readers] | 9.7 us | 2.7 us | 0.28x | ok | 2.7 us | 0.28x | 0 / 0 / 0 | 2.7 us | 1.00x |
| types x1 create [0 readers] | 16.4 us | 10.2 us | 0.62x | ok | 14.6 us | 0.89x | 0 / 0 / 0 | 17.5 us | 1.20x |
