# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 5 passes

node v22.21.1, mobx 6.15.0, crafter loaded: true. Time per step.
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 6.02 ms | 1.45 ms | 0.24x | - | 750.4 us | 0.12x | - |
| root field [0 readers] | 0.8 us | 3.8 us | 4.44x | over | 2.2 us | 2.65x | 0 / 0 / 0 |
| element field [0 readers] | 2.1 us | 3.2 us | 1.56x | ok | 3.4 us | 1.64x | 0 / 0 / 0 |
| push / pop [0 readers] | 4.5 us | 6.6 us | 1.47x | over | 5.7 us | 1.28x | 0 / 0 / 0 |
| map value [0 readers] | 0.8 us | 2.9 us | 3.43x | over | 2.2 us | 2.64x | 0 / 0 / 0 |
| set member [0 readers] | 1.1 us | 3.8 us | 3.33x | over | 3.8 us | 3.40x | 0 / 0 / 0 |
| step without change [0 readers] | 0.4 us | 0.7 us | 1.57x | ok | 0.6 us | 1.52x | 0 / 0 / 0 |
| list reverse [0 readers] | 13.8 us | 207.3 us | 14.99x | over | 190.7 us | 13.79x | 0 / 0 / 0 |
| insert at head [0 readers] | 3.3 us | 4.7 us | 1.41x | ok | 5.7 us | 1.73x | 0 / 0 / 0 |
| move one element [0 readers] | 1.3 us | 4.0 us | 3.06x | over | 3.3 us | 2.51x | 0 / 0 / 0 |
| root field [500 readers] | 0.4 us | 1.8 us | 5.05x | ok | 2.3 us | 6.24x | 0 / 0 / 0 |
| element field [500 readers] | 2.2 us | 4.4 us | 2.01x | over | 4.7 us | 2.17x | 1000 / 1000 / 1000 |
| push / pop [500 readers] | 4.2 us | 5.5 us | 1.31x | ok | 5.1 us | 1.21x | 0 / 0 / 0 |
| map value [500 readers] | 1.3 us | 2.5 us | 1.87x | ok | 2.5 us | 1.88x | 1000 / 1000 / 1000 |
| set member [500 readers] | 1.0 us | 2.7 us | 2.71x | ok | 3.2 us | 3.21x | 0 / 0 / 0 |
| step without change [500 readers] | 0.2 us | 0.4 us | 1.81x | ok | 0.4 us | 1.79x | 0 / 0 / 0 |
| list reverse [500 readers] | 12.2 us | 196.8 us | 16.09x | over | 197.7 us | 16.17x | 0 / 0 / 0 |
| insert at head [500 readers] | 2.6 us | 3.0 us | 1.12x | ok | 2.9 us | 1.11x | 0 / 0 / 0 |
| move one element [500 readers] | 1.2 us | 2.4 us | 1.93x | ok | 2.4 us | 1.95x | 0 / 0 / 0 |
