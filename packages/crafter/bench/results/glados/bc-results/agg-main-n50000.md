# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 391.57 ms | 53.36 ms | 0.14x | - | 71.87 ms | 0.18x | - | 72.10 ms | 1.00x |
| root field [0 readers] | 1.3 us | 1.3 us | 1.05x | ok | 1.6 us | 1.28x | - / - / - | 5.4 us | 3.30x |
| element field [0 readers] | 4.7 us | 2.0 us | 0.43x | ok | 2.8 us | 0.59x | - / - / - | 7.2 us | 2.60x |
| push / pop [0 readers] | 19.6 us | 6.8 us | 0.35x | ok | 10.4 us | 0.53x | - / - / - | 18.2 us | 1.75x |
| map value [0 readers] | 2.7 us | 2.3 us | 0.84x | ok | 3.2 us | 1.15x | - / - / - | 5.8 us | 1.85x |
| set member [0 readers] | 3.2 us | 2.1 us | 0.66x | ok | 6.2 us | 1.96x | - / - / - | 9.1 us | 1.47x |
| set member (rotating) [0 readers] | 1.3 us | 2.4 us | 1.93x | ok | 5.9 us | 4.65x | - / - / - | 11.0 us | 1.88x |
| step without change [0 readers] | 1.4 us | 0.6 us | 0.40x | ok | 0.6 us | 0.41x | - / - / - | 1.6 us | 2.78x |
| insert at head [0 readers] | 28.5 us | 18.7 us | 0.66x | ok | 24.9 us | 0.87x | - / - / - | 30.7 us | 1.23x |
| move one element [0 readers] | 28.0 us | 24.7 us | 0.88x | ok | 34.0 us | 1.22x | - / - / - | 44.1 us | 1.30x |
