# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.70 ms | 4.61 ms | 0.10x | - | 3.80 ms | 0.09x | - | 4.37 ms | 1.15x |
| frozen write [0 readers] | 0.7 us | 1.4 us | 2.03x | ok | 4.5 us | 6.64x | 0 / 0 / 0 | 5.0 us | 1.10x |
| frozen read (100) [0 readers] | 9.0 us | 2.9 us | 0.32x | ok | 3.0 us | 0.33x | 0 / 0 / 0 | 2.9 us | 0.98x |
