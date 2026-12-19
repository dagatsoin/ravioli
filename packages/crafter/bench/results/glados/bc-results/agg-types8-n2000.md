# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.84 ms | 4.64 ms | 0.10x | - | 6.75 ms | 0.15x | - | 6.51 ms | 0.96x |
| types x8 field write [0 readers] | 0.9 us | 1.4 us | 1.44x | ok | 1.9 us | 2.00x | - / - / - | 6.3 us | 3.37x |
| types x8 field read (100) [0 readers] | 12.8 us | 7.6 us | 0.59x | ok | 7.1 us | 0.55x | - / - / - | 7.0 us | 1.00x |
| types x8 create [0 readers] | 17.4 us | 7.5 us | 0.43x | ok | 14.2 us | 0.82x | - / - / - | 16.3 us | 1.15x |
