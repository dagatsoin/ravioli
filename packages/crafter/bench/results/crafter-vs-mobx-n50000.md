# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 5 passes

node v22.21.1, mobx 6.15.0, crafter loaded: true. Time per step.
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 78.41 ms | 20.89 ms | 0.27x | - | 18.20 ms | 0.23x | - |
| root field [0 readers] | 0.8 us | 4.9 us | 5.86x | over | 2.3 us | 2.77x | 0 / 0 / 0 |
| element field [0 readers] | 1.7 us | 5.1 us | 3.12x | over | 3.3 us | 2.01x | 0 / 0 / 0 |
| push / pop [0 readers] | 4.5 us | 7.4 us | 1.63x | over | 5.9 us | 1.30x | 0 / 0 / 0 |
| map value [0 readers] | 1.0 us | 2.9 us | 2.97x | ok | 2.2 us | 2.27x | 0 / 0 / 0 |
| set member [0 readers] | 1.1 us | 4.0 us | 3.82x | over | 3.3 us | 3.10x | 0 / 0 / 0 |
| step without change [0 readers] | 0.5 us | 0.6 us | 1.40x | ok | 0.6 us | 1.40x | 0 / 0 / 0 |
| list reverse [0 readers] | 295.2 us | 34.39 ms | 116.50x | over | 35.23 ms | 119.34x | 0 / 0 / 0 |
| insert at head [0 readers] | 9.6 us | 11.1 us | 1.15x | ok | 11.0 us | 1.15x | 0 / 0 / 0 |
| move one element [0 readers] | 10.8 us | 13.1 us | 1.22x | over | 12.9 us | 1.20x | 0 / 0 / 0 |
| root field [1000 readers] | 0.4 us | 2.3 us | 6.44x | ok | 3.5 us | 9.66x | 0 / 0 / 0 |
| element field [1000 readers] | 2.3 us | 6.7 us | 2.94x | over | 4.0 us | 1.73x | 1000 / 1000 / 1000 |
| push / pop [1000 readers] | 3.5 us | 5.9 us | 1.69x | over | 5.7 us | 1.65x | 0 / 0 / 0 |
| map value [1000 readers] | 1.0 us | 2.4 us | 2.37x | ok | 3.0 us | 2.97x | 1000 / 1000 / 1000 |
| set member [1000 readers] | 1.0 us | 2.5 us | 2.46x | ok | 2.5 us | 2.53x | 0 / 0 / 0 |
| step without change [1000 readers] | 0.2 us | 0.4 us | 1.86x | ok | 0.4 us | 1.77x | 0 / 0 / 0 |
| list reverse [1000 readers] | 302.1 us | 35.23 ms | 116.62x | over | 35.43 ms | 117.31x | 0 / 0 / 0 |
| insert at head [1000 readers] | 8.1 us | 9.7 us | 1.20x | ok | 9.2 us | 1.14x | 0 / 0 / 0 |
| move one element [1000 readers] | 10.8 us | 12.8 us | 1.19x | over | 12.2 us | 1.13x | 0 / 0 / 0 |
