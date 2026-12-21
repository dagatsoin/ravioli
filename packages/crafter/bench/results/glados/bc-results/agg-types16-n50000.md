# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 388.44 ms | 52.87 ms | 0.14x | - | 70.78 ms | 0.18x | - | 70.02 ms | 0.99x |
| types x16 field write [0 readers] | 0.9 us | 1.4 us | 1.55x | ok | 1.9 us | 2.04x | - / - / - | 5.0 us | 2.68x |
| types x16 field read (100) [0 readers] | 12.8 us | 7.3 us | 0.57x | ok | 7.4 us | 0.57x | - / - / - | 7.2 us | 0.97x |
| types x16 create [0 readers] | 17.9 us | 7.8 us | 0.44x | ok | 13.6 us | 0.76x | - / - / - | 18.5 us | 1.36x |
