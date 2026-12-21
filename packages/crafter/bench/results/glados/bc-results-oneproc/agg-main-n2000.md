# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.34 ms | 4.72 ms | 0.11x | - | 3.01 ms | 0.07x | - | 3.68 ms | 1.22x |
| root field [0 readers] | 1.1 us | 1.0 us | 0.89x | ok | 4.1 us | 3.69x | 0 / 0 / 0 | 4.2 us | 1.04x |
| element field [0 readers] | 3.3 us | 2.0 us | 0.59x | ok | 6.9 us | 2.08x | 0 / 0 / 0 | 8.4 us | 1.22x |
| push / pop [0 readers] | 16.2 us | 7.7 us | 0.48x | ok | 16.3 us | 1.00x | 0 / 0 / 0 | 21.0 us | 1.29x |
| map value [0 readers] | 2.1 us | 3.4 us | 1.60x | ok | 3.7 us | 1.75x | 0 / 0 / 0 | 7.2 us | 1.93x |
| set member [0 readers] | 1.7 us | 2.6 us | 1.51x | ok | 8.2 us | 4.74x | 0 / 0 / 0 | 9.4 us | 1.15x |
| set member (rotating) [0 readers] | 1.3 us | 2.7 us | 2.08x | ok | 5.2 us | 3.94x | 0 / 0 / 0 | 10.8 us | 2.08x |
| step without change [0 readers] | 1.4 us | 0.7 us | 0.49x | ok | 0.7 us | 0.48x | 0 / 0 / 0 | 0.7 us | 1.02x |
| insert at head [0 readers] | 15.7 us | 7.7 us | 0.49x | ok | 15.0 us | 0.95x | 0 / 0 / 0 | 24.0 us | 1.60x |
| move one element [0 readers] | 5.9 us | 4.3 us | 0.72x | ok | 20.4 us | 3.44x | 0 / 0 / 0 | 28.9 us | 1.42x |
