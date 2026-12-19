# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 43.48 ms | 4.76 ms | 0.11x | - | 5.99 ms | 0.14x | - | 6.55 ms | 1.09x |
| types x16 field write [0 readers] | 0.9 us | 1.4 us | 1.53x | ok | 2.0 us | 2.09x | - / - / - | 5.9 us | 2.99x |
| types x16 field read (100) [0 readers] | 13.0 us | 7.4 us | 0.57x | ok | 7.0 us | 0.54x | - / - / - | 7.4 us | 1.06x |
| types x16 create [0 readers] | 17.9 us | 7.9 us | 0.44x | ok | 13.7 us | 0.76x | - / - / - | 19.1 us | 1.40x |
