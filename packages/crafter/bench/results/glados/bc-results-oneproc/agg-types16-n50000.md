# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 381.74 ms | 54.69 ms | 0.14x | - | 62.26 ms | 0.16x | - | 51.26 ms | 0.82x |
| types x16 field write [0 readers] | 1.0 us | 1.4 us | 1.45x | ok | 5.6 us | 5.82x | 0 / 0 / 0 | 5.6 us | 1.00x |
| types x16 field read (100) [0 readers] | 13.1 us | 7.4 us | 0.57x | ok | 7.5 us | 0.58x | 0 / 0 / 0 | 7.6 us | 1.01x |
| types x16 create [0 readers] | 18.1 us | 10.8 us | 0.60x | ok | 18.0 us | 0.99x | 0 / 0 / 0 | 20.7 us | 1.15x |
