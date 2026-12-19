# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 371.80 ms | 53.57 ms | 0.14x | - | 55.83 ms | 0.15x | - | 52.65 ms | 0.94x |
| types x8 field write [0 readers] | 1.0 us | 1.4 us | 1.43x | ok | 5.8 us | 6.10x | 0 / 0 / 0 | 5.4 us | 0.92x |
| types x8 field read (100) [0 readers] | 12.6 us | 7.4 us | 0.58x | ok | 7.4 us | 0.59x | 0 / 0 / 0 | 7.5 us | 1.01x |
| types x8 create [0 readers] | 17.9 us | 11.6 us | 0.65x | ok | 17.6 us | 0.99x | 0 / 0 / 0 | 22.8 us | 1.29x |
