# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 42.32 ms | 4.52 ms | 0.11x | - | 3.02 ms | 0.07x | - | 3.68 ms | 1.22x |
| types x1 field write [0 readers] | 1.0 us | 0.9 us | 0.88x | ok | 3.2 us | 3.12x | 0 / 0 / 0 | 3.9 us | 1.25x |
| types x1 field read (100) [0 readers] | 9.7 us | 2.6 us | 0.27x | ok | 2.7 us | 0.28x | 0 / 0 / 0 | 2.8 us | 1.03x |
| types x1 create [0 readers] | 16.7 us | 8.5 us | 0.51x | ok | 13.7 us | 0.82x | 0 / 0 / 0 | 17.8 us | 1.31x |
