# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.66 ms | 4.72 ms | 0.11x | - | 7.15 ms | 0.16x | - | 5.85 ms | 0.82x |
| frozen write [0 readers] | 0.7 us | 1.4 us | 2.07x | ok | 1.8 us | 2.58x | - / - / - | 5.1 us | 2.94x |
| frozen read (100) [0 readers] | 8.9 us | 1.7 us | 0.19x | ok | 1.1 us | 0.13x | - / - / - | 1.1 us | 1.00x |
