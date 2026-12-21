# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 42.72 ms | 4.60 ms | 0.11x | - | 6.00 ms | 0.14x | - | 6.04 ms | 1.01x |
| types x1 field write [0 readers] | 0.9 us | 0.9 us | 0.97x | ok | 1.1 us | 1.22x | - / - / - | 4.7 us | 4.25x |
| types x1 field read (100) [0 readers] | 9.5 us | 2.6 us | 0.28x | ok | 2.4 us | 0.25x | - / - / - | 2.4 us | 1.02x |
| types x1 create [0 readers] | 17.6 us | 5.8 us | 0.33x | ok | 12.1 us | 0.69x | - / - / - | 15.7 us | 1.29x |
