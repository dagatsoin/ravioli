# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 371.77 ms | 54.92 ms | 0.15x | - | 70.67 ms | 0.19x | - | 72.89 ms | 1.03x |
| types x8 field write [0 readers] | 0.9 us | 1.4 us | 1.53x | ok | 1.9 us | 2.12x | - / - / - | 5.0 us | 2.67x |
| types x8 field read (100) [0 readers] | 12.8 us | 7.3 us | 0.57x | ok | 7.0 us | 0.55x | - / - / - | 7.1 us | 1.01x |
| types x8 create [0 readers] | 18.2 us | 7.8 us | 0.43x | ok | 12.9 us | 0.71x | - / - / - | 17.7 us | 1.37x |
