# Crafter against MobX: 200 nodes, 50000 steps per case, median of 1 passes

node v22.21.1, mobx 6.15.0, crafter loaded: true. Time per step.
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub |
|---|---|---|---|---|---|---|---|
| creation | 764.2 us | 168.5 us | 0.22x | - | 138.8 us | 0.18x | - |
| root field [0 readers] | 0.3 us | 1.0 us | 4.09x | ok | 0.7 us | 2.87x | 0 / 0 / 0 |
| element field [0 readers] | 0.4 us | 1.1 us | 2.50x | ok | 1.1 us | 2.52x | 0 / 0 / 0 |
| push / pop [0 readers] | 2.4 us | 2.9 us | 1.19x | ok | 2.2 us | 0.91x | 0 / 0 / 0 |
| map value [0 readers] | 0.3 us | 1.0 us | 3.25x | ok | 0.9 us | 3.03x | 0 / 0 / 0 |
| set member [0 readers] | 0.3 us | 1.2 us | 4.01x | ok | 1.2 us | 3.96x | 0 / 0 / 0 |
| step without change [0 readers] | 0.2 us | 0.3 us | 1.39x | ok | 0.3 us | 1.42x | 0 / 0 / 0 |
| list reverse [0 readers] | 2.7 us | 35.2 us | 12.86x | over | 32.4 us | 11.85x | 0 / 0 / 0 |
| insert at head [0 readers] | 2.3 us | 2.0 us | 0.85x | ok | 2.2 us | 0.96x | 0 / 0 / 0 |
| move one element [0 readers] | 0.7 us | 1.7 us | 2.51x | ok | 1.7 us | 2.49x | 0 / 0 / 0 |
| root field [50 readers] | 0.1 us | 0.9 us | 6.23x | ok | 0.7 us | 5.02x | 0 / 0 / 0 |
| element field [50 readers] | 0.7 us | 1.4 us | 2.05x | ok | 1.2 us | 1.82x | 50000 / 50000 / 50000 |
| push / pop [50 readers] | 2.3 us | 2.4 us | 1.03x | ok | 2.1 us | 0.92x | 0 / 0 / 0 |
| map value [50 readers] | 0.5 us | 1.3 us | 2.33x | ok | 1.2 us | 2.26x | 50000 / 50000 / 50000 |
| set member [50 readers] | 0.3 us | 1.1 us | 4.12x | ok | 1.1 us | 4.02x | 0 / 0 / 0 |
| step without change [50 readers] | 0.2 us | 0.3 us | 1.69x | ok | 0.3 us | 1.58x | 0 / 0 / 0 |
| list reverse [50 readers] | 3.1 us | 21.1 us | 6.77x | over | 16.3 us | 5.22x | 0 / 0 / 0 |
| insert at head [50 readers] | 2.3 us | 2.3 us | 1.01x | ok | 2.1 us | 0.94x | 0 / 0 / 0 |
| move one element [50 readers] | 0.6 us | 1.6 us | 2.57x | ok | 1.6 us | 2.54x | 0 / 0 / 0 |
