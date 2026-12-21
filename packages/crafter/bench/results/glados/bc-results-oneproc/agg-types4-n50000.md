# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 384.28 ms | 51.07 ms | 0.13x | - | 55.07 ms | 0.14x | - | 52.04 ms | 0.94x |
| types x4 field write [0 readers] | 0.9 us | 1.4 us | 1.57x | ok | 4.7 us | 5.24x | 0 / 0 / 0 | 5.3 us | 1.12x |
| types x4 field read (100) [0 readers] | 11.5 us | 7.6 us | 0.66x | ok | 7.5 us | 0.65x | 0 / 0 / 0 | 7.5 us | 1.00x |
| types x4 create [0 readers] | 17.5 us | 11.1 us | 0.63x | ok | 16.8 us | 0.96x | 0 / 0 / 0 | 20.4 us | 1.22x |
