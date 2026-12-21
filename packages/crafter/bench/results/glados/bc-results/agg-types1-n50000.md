# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 368.36 ms | 52.32 ms | 0.14x | - | 69.77 ms | 0.19x | - | 72.27 ms | 1.04x |
| types x1 field write [0 readers] | 0.8 us | 0.9 us | 1.09x | ok | 1.2 us | 1.42x | - / - / - | 4.6 us | 3.96x |
| types x1 field read (100) [0 readers] | 9.5 us | 2.6 us | 0.28x | ok | 2.4 us | 0.25x | - / - / - | 2.4 us | 0.99x |
| types x1 create [0 readers] | 17.9 us | 5.8 us | 0.33x | ok | 11.0 us | 0.62x | - / - / - | 15.2 us | 1.38x |
