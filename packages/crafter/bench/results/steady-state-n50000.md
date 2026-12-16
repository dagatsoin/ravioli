# Crafter against MobX: 50000 nodes, 50000 steps per case, median of 1 passes

node v22.21.1, mobx 6.15.0, crafter loaded: true. Time per step.
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 76.04 ms | 21.52 ms | 0.28x | - | 16.34 ms | 0.21x | - |
| root field [0 readers] | 0.3 us | 1.0 us | 3.70x | ok | 0.7 us | 2.49x | 0 / 0 / 0 |
| element field [0 readers] | 0.4 us | 1.1 us | 2.53x | ok | 1.0 us | 2.42x | 0 / 0 / 0 |
| push / pop [0 readers] | 2.7 us | 3.3 us | 1.20x | ok | 2.3 us | 0.86x | 0 / 0 / 0 |
| map value [0 readers] | 0.3 us | 1.1 us | 3.47x | ok | 1.0 us | 3.16x | 0 / 0 / 0 |
| set member [0 readers] | 1.6 us | 2.4 us | 1.57x | ok | 2.4 us | 1.57x | 0 / 0 / 0 |
| step without change [0 readers] | 0.2 us | 0.3 us | 1.42x | ok | 0.3 us | 1.40x | 0 / 0 / 0 |
| list reverse [0 readers] | 278.8 us | 32.69 ms | 117.26x | over | 32.86 ms | 117.86x | 0 / 0 / 0 |
| insert at head [0 readers] | 7.6 us | 7.5 us | 0.99x | ok | 7.4 us | 0.98x | 0 / 0 / 0 |
| move one element [0 readers] | 9.8 us | 11.5 us | 1.17x | ok | 11.6 us | 1.18x | 0 / 0 / 0 |
| root field [1000 readers] | 0.2 us | 0.9 us | 4.76x | ok | 0.7 us | 3.65x | 0 / 0 / 0 |
| element field [1000 readers] | 0.7 us | 1.3 us | 1.85x | ok | 1.3 us | 1.74x | 50000 / 50000 / 50000 |
| push / pop [1000 readers] | 2.4 us | 2.7 us | 1.12x | ok | 2.3 us | 0.96x | 0 / 0 / 0 |
| map value [1000 readers] | 0.6 us | 1.3 us | 2.13x | ok | 1.3 us | 2.11x | 50000 / 50000 / 50000 |
| set member [1000 readers] | 1.5 us | 2.3 us | 1.55x | ok | 2.3 us | 1.56x | 0 / 0 / 0 |
| step without change [1000 readers] | 0.2 us | 0.3 us | 1.70x | ok | 0.3 us | 1.73x | 0 / 0 / 0 |
| list reverse [1000 readers] | 296.2 us | 33.03 ms | 111.53x | over | 32.70 ms | 110.40x | 0 / 0 / 0 |
| insert at head [1000 readers] | 7.4 us | 7.8 us | 1.06x | ok | 7.6 us | 1.03x | 0 / 0 / 0 |
| move one element [1000 readers] | 10.2 us | 11.5 us | 1.12x | ok | 11.2 us | 1.09x | 0 / 0 / 0 |
