# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 379.31 ms | 51.99 ms | 0.14x | - | 69.59 ms | 0.18x | - | 71.36 ms | 1.03x |
| custom signal [0 readers] | 1.0 us | 4.6 us | 4.44x | over | 5.3 us | 5.19x | - / - / - | 5.6 us | 1.04x |
| custom replace object [0 readers] | 12.5 us | 4.9 us | 0.40x | ok | 6.3 us | 0.51x | - / - / - | 8.2 us | 1.29x |
| custom read (100) [0 readers] | 17.4 us | 1.2 us | 0.07x | ok | 0.6 us | 0.04x | - / - / - | 0.7 us | 1.08x |
| opaque write [0 readers] | 0.8 us | 1.1 us | 1.28x | ok | 1.7 us | 2.06x | - / - / - | 3.1 us | 1.77x |
| opaque read (100) [0 readers] | 9.0 us | 2.9 us | 0.32x | ok | 2.3 us | 0.25x | - / - / - | 2.3 us | 1.02x |
