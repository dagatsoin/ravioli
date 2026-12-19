# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 372.28 ms | 50.39 ms | 0.14x | - | 60.10 ms | 0.16x | - | 47.97 ms | 0.80x |
| frozen write [0 readers] | 0.7 us | 1.4 us | 2.11x | ok | 4.7 us | 7.21x | 0 / 0 / 0 | 4.7 us | 1.00x |
| frozen read (100) [0 readers] | 8.8 us | 2.9 us | 0.33x | ok | 2.9 us | 0.33x | 0 / 0 / 0 | 2.9 us | 1.00x |
