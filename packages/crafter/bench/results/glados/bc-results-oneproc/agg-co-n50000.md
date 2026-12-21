# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 389.08 ms | 59.31 ms | 0.15x | - | 54.34 ms | 0.14x | - | 55.37 ms | 1.02x |
| custom signal [0 readers] | 1.0 us | 4.7 us | 4.57x | over | 8.9 us | 8.68x | 0 / 0 / 0 | 9.1 us | 1.03x |
| custom replace object [0 readers] | 12.3 us | 5.5 us | 0.44x | ok | 7.7 us | 0.63x | 0 / 0 / 0 | 11.5 us | 1.49x |
| custom read (100) [0 readers] | 17.3 us | 2.9 us | 0.17x | ok | 2.7 us | 0.16x | 0 / 0 / 0 | 2.8 us | 1.01x |
| opaque write [0 readers] | 0.8 us | 2.4 us | 3.03x | ok | 3.1 us | 3.97x | 0 / 0 / 0 | 4.4 us | 1.42x |
| opaque read (100) [0 readers] | 9.0 us | 2.8 us | 0.31x | ok | 2.9 us | 0.32x | 0 / 0 / 0 | 2.9 us | 1.00x |
