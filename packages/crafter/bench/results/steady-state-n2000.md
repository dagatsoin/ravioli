# Crafter against MobX: 2000 nodes, 50000 steps per case, median of 1 passes

node v22.21.1, mobx 6.15.0, crafter loaded: true. Time per step.
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 5.84 ms | 1.32 ms | 0.23x | - | 736.0 us | 0.13x | - |
| root field [0 readers] | 0.2 us | 1.0 us | 4.21x | ok | 0.7 us | 2.75x | 0 / 0 / 0 |
| element field [0 readers] | 0.4 us | 1.2 us | 2.81x | ok | 1.1 us | 2.72x | 0 / 0 / 0 |
| push / pop [0 readers] | 2.4 us | 2.8 us | 1.16x | ok | 2.3 us | 0.93x | 0 / 0 / 0 |
| map value [0 readers] | 0.3 us | 1.0 us | 2.88x | ok | 1.0 us | 2.92x | 0 / 0 / 0 |
| set member [0 readers] | 0.8 us | 1.9 us | 2.20x | ok | 1.8 us | 2.10x | 0 / 0 / 0 |
| step without change [0 readers] | 0.2 us | 0.3 us | 1.46x | ok | 0.3 us | 1.42x | 0 / 0 / 0 |
| list reverse [0 readers] | 12.1 us | 214.8 us | 17.69x | over | 196.9 us | 16.22x | 0 / 0 / 0 |
| insert at head [0 readers] | 2.4 us | 2.2 us | 0.89x | ok | 2.2 us | 0.89x | 0 / 0 / 0 |
| move one element [0 readers] | 1.0 us | 2.0 us | 2.03x | ok | 1.9 us | 1.92x | 0 / 0 / 0 |
| root field [500 readers] | 0.2 us | 1.0 us | 6.79x | ok | 0.7 us | 4.63x | 0 / 0 / 0 |
| element field [500 readers] | 0.7 us | 1.3 us | 1.88x | ok | 1.2 us | 1.77x | 50000 / 50000 / 50000 |
| push / pop [500 readers] | 2.3 us | 2.5 us | 1.11x | ok | 2.4 us | 1.07x | 0 / 0 / 0 |
| map value [500 readers] | 0.6 us | 1.2 us | 2.10x | ok | 1.2 us | 2.10x | 50000 / 50000 / 50000 |
| set member [500 readers] | 0.9 us | 1.7 us | 1.97x | ok | 1.7 us | 1.97x | 0 / 0 / 0 |
| step without change [500 readers] | 0.2 us | 0.3 us | 1.78x | ok | 0.3 us | 1.78x | 0 / 0 / 0 |
| list reverse [500 readers] | 12.4 us | 200.5 us | 16.11x | over | 194.9 us | 15.66x | 0 / 0 / 0 |
| insert at head [500 readers] | 2.5 us | 2.4 us | 0.95x | ok | 2.4 us | 0.95x | 0 / 0 / 0 |
| move one element [500 readers] | 0.9 us | 2.0 us | 2.12x | ok | 2.0 us | 2.14x | 0 / 0 / 0 |
