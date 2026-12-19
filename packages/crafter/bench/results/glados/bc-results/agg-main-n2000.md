# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.55 ms | 4.55 ms | 0.10x | - | 6.06 ms | 0.14x | - | 5.88 ms | 0.97x |
| root field [0 readers] | 1.0 us | 1.1 us | 1.04x | ok | 1.1 us | 1.04x | - / - / - | 4.8 us | 4.41x |
| element field [0 readers] | 2.8 us | 1.5 us | 0.52x | ok | 2.4 us | 0.85x | - / - / - | 5.6 us | 2.37x |
| push / pop [0 readers] | 14.8 us | 4.2 us | 0.28x | ok | 12.8 us | 0.87x | - / - / - | 17.6 us | 1.37x |
| map value [0 readers] | 1.8 us | 1.5 us | 0.82x | ok | 2.6 us | 1.40x | - / - / - | 7.1 us | 2.75x |
| set member [0 readers] | 1.5 us | 1.7 us | 1.08x | ok | 5.5 us | 3.61x | - / - / - | 9.0 us | 1.62x |
| set member (rotating) [0 readers] | 1.2 us | 1.8 us | 1.47x | ok | 5.7 us | 4.71x | - / - / - | 10.8 us | 1.91x |
| step without change [0 readers] | 1.2 us | 0.5 us | 0.43x | ok | 0.6 us | 0.48x | - / - / - | 1.5 us | 2.63x |
| insert at head [0 readers] | 15.4 us | 4.8 us | 0.31x | ok | 13.9 us | 0.90x | - / - / - | 19.5 us | 1.40x |
| move one element [0 readers] | 5.5 us | 2.8 us | 0.50x | ok | 15.4 us | 2.81x | - / - / - | 26.0 us | 1.69x |
