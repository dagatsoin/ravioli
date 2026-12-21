# Crafter against MobX: 200 nodes, 1000 steps per case, median of 5 passes

node v22.21.1, mobx 6.15.0, crafter loaded: true. Time per step.
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 779.7 us | 187.2 us | 0.24x | - | 143.9 us | 0.18x | - |
| root field [0 readers] | 1.2 us | 3.3 us | 2.69x | over | 2.5 us | 2.04x | 0 / 0 / 0 |
| element field [0 readers] | 1.7 us | 3.6 us | 2.20x | ok | 3.5 us | 2.13x | 0 / 0 / 0 |
| push / pop [0 readers] | 6.1 us | 6.8 us | 1.11x | ok | 6.4 us | 1.04x | 0 / 0 / 0 |
| map value [0 readers] | 0.8 us | 3.0 us | 3.53x | over | 2.2 us | 2.66x | 0 / 0 / 0 |
| set member [0 readers] | 0.5 us | 3.4 us | 6.52x | over | 3.0 us | 5.68x | 0 / 0 / 0 |
| step without change [0 readers] | 0.4 us | 0.7 us | 1.59x | ok | 0.8 us | 1.95x | 0 / 0 / 0 |
| list reverse [0 readers] | 2.6 us | 21.3 us | 8.21x | over | 18.4 us | 7.12x | 0 / 0 / 0 |
| insert at head [0 readers] | 4.9 us | 4.8 us | 0.98x | ok | 4.5 us | 0.92x | 0 / 0 / 0 |
| move one element [0 readers] | 1.0 us | 3.9 us | 3.79x | over | 3.2 us | 3.16x | 0 / 0 / 0 |
| root field [50 readers] | 0.4 us | 2.4 us | 5.82x | ok | 2.2 us | 5.42x | 0 / 0 / 0 |
| element field [50 readers] | 2.1 us | 4.5 us | 2.13x | over | 3.6 us | 1.72x | 1000 / 1000 / 1000 |
| push / pop [50 readers] | 4.1 us | 5.9 us | 1.45x | ok | 5.7 us | 1.40x | 0 / 0 / 0 |
| map value [50 readers] | 1.4 us | 3.0 us | 2.17x | ok | 2.7 us | 1.94x | 1000 / 1000 / 1000 |
| set member [50 readers] | 0.5 us | 2.2 us | 4.77x | ok | 2.2 us | 4.75x | 0 / 0 / 0 |
| step without change [50 readers] | 0.2 us | 0.7 us | 3.13x | ok | 0.7 us | 2.99x | 0 / 0 / 0 |
| list reverse [50 readers] | 3.5 us | 18.6 us | 5.31x | over | 17.0 us | 4.85x | 0 / 0 / 0 |
| insert at head [50 readers] | 2.9 us | 3.9 us | 1.38x | ok | 4.1 us | 1.42x | 0 / 0 / 0 |
| move one element [50 readers] | 0.9 us | 2.9 us | 3.16x | ok | 2.8 us | 3.06x | 0 / 0 / 0 |
