# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 43.74 ms | 5.90 ms | 0.13x | - | 5.97 ms | 0.14x | - | 5.78 ms | 0.97x |
| custom signal [0 readers] | 1.1 us | 4.8 us | 4.38x | over | 4.9 us | 4.48x | - / - / - | 5.9 us | 1.21x |
| custom replace object [0 readers] | 12.4 us | 5.0 us | 0.41x | ok | 6.4 us | 0.51x | - / - / - | 9.1 us | 1.42x |
| custom read (100) [0 readers] | 17.4 us | 1.3 us | 0.07x | ok | 0.7 us | 0.04x | - / - / - | 0.7 us | 1.00x |
| opaque write [0 readers] | 0.8 us | 1.1 us | 1.30x | ok | 1.7 us | 2.10x | - / - / - | 5.3 us | 3.13x |
| opaque read (100) [0 readers] | 8.8 us | 2.9 us | 0.33x | ok | 2.3 us | 0.26x | - / - / - | 2.3 us | 0.99x |
