# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 6 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 43.90 ms | 5.60 ms | 0.13x | - | 5.80 ms | 0.13x | - |
| root field [0 readers] | 1.0 us | 1.0 us | 1.02x | ok | 1.2 us | 1.16x | - / - / 0 |
| element field [0 readers] | 2.7 us | 1.4 us | 0.52x | ok | 2.3 us | 0.83x | - / - / 0 |
| push / pop [0 readers] | 14.7 us | 4.1 us | 0.28x | ok | 12.9 us | 0.88x | - / - / 0 |
| map value [0 readers] | 1.8 us | 1.5 us | 0.84x | ok | 2.6 us | 1.39x | - / - / 0 |
| set member [0 readers] | 1.5 us | 1.7 us | 1.12x | ok | 5.3 us | 3.43x | - / - / 0 |
| set member (rotating) [0 readers] | 1.1 us | 1.9 us | 1.72x | ok | 6.2 us | 5.50x | - / - / 0 |
| step without change [0 readers] | 1.2 us | 0.5 us | 0.41x | ok | 0.6 us | 0.46x | - / - / 0 |
| insert at head [0 readers] | 15.6 us | 5.6 us | 0.36x | ok | 14.1 us | 0.90x | - / - / 0 |
| move one element [0 readers] | 5.6 us | 2.8 us | 0.50x | ok | 15.8 us | 2.84x | - / - / 0 |
