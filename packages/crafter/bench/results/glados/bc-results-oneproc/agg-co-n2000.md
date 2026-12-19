# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 43.26 ms | 4.71 ms | 0.11x | - | 3.38 ms | 0.08x | - | 4.30 ms | 1.27x |
| custom signal [0 readers] | 1.2 us | 6.5 us | 5.61x | over | 7.7 us | 6.67x | 0 / 0 / 0 | 8.3 us | 1.08x |
| custom replace object [0 readers] | 14.1 us | 6.4 us | 0.45x | ok | 7.9 us | 0.56x | 0 / 0 / 0 | 9.8 us | 1.24x |
| custom read (100) [0 readers] | 17.4 us | 2.9 us | 0.16x | ok | 2.7 us | 0.16x | 0 / 0 / 0 | 2.8 us | 1.02x |
| opaque write [0 readers] | 0.8 us | 3.3 us | 4.14x | over | 2.7 us | 3.41x | 0 / 0 / 0 | 4.9 us | 1.82x |
| opaque read (100) [0 readers] | 9.1 us | 2.8 us | 0.31x | ok | 2.9 us | 0.31x | 0 / 0 / 0 | 2.9 us | 1.01x |
