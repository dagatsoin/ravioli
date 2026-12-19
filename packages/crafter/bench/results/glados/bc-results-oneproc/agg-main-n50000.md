# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 376.03 ms | 53.80 ms | 0.14x | - | 55.29 ms | 0.15x | - | 50.98 ms | 0.92x |
| root field [0 readers] | 1.2 us | 1.5 us | 1.23x | ok | 5.1 us | 4.06x | 0 / 0 / 0 | 5.6 us | 1.10x |
| element field [0 readers] | 4.7 us | 2.6 us | 0.55x | ok | 6.2 us | 1.34x | 0 / 0 / 0 | 10.1 us | 1.62x |
| push / pop [0 readers] | 20.6 us | 10.2 us | 0.49x | ok | 19.0 us | 0.92x | 0 / 0 / 0 | 22.2 us | 1.17x |
| map value [0 readers] | 2.8 us | 5.4 us | 1.96x | over | 6.2 us | 2.24x | 0 / 0 / 0 | 10.9 us | 1.77x |
| set member [0 readers] | 3.1 us | 3.8 us | 1.23x | ok | 8.8 us | 2.82x | 0 / 0 / 0 | 11.2 us | 1.27x |
| set member (rotating) [0 readers] | 1.3 us | 3.0 us | 2.21x | ok | 9.4 us | 7.07x | 0 / 0 / 0 | 13.6 us | 1.44x |
| step without change [0 readers] | 1.4 us | 0.7 us | 0.46x | ok | 0.7 us | 0.46x | 0 / 0 / 0 | 0.7 us | 1.01x |
| insert at head [0 readers] | 29.8 us | 26.6 us | 0.89x | ok | 30.6 us | 1.03x | 0 / 0 / 0 | 38.9 us | 1.27x |
| move one element [0 readers] | 28.1 us | 28.3 us | 1.00x | ok | 44.5 us | 1.58x | 0 / 0 / 0 | 51.2 us | 1.15x |
