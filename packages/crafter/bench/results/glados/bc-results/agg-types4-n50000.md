# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 383.02 ms | 50.56 ms | 0.13x | - | 70.87 ms | 0.19x | - | 71.40 ms | 1.01x |
| types x4 field write [0 readers] | 0.9 us | 1.0 us | 1.07x | ok | 1.2 us | 1.32x | - / - / - | 6.1 us | 5.11x |
| types x4 field read (100) [0 readers] | 11.4 us | 2.8 us | 0.24x | ok | 2.6 us | 0.23x | - / - / - | 2.5 us | 0.98x |
| types x4 create [0 readers] | 17.9 us | 8.3 us | 0.46x | ok | 11.8 us | 0.66x | - / - / - | 16.6 us | 1.41x |
