# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 376.43 ms | 52.39 ms | 0.14x | - | 57.53 ms | 0.15x | - | 49.64 ms | 0.86x |
| reference write [0 readers] | 0.9 us | 1.8 us | 1.91x | ok | 5.3 us | 5.70x | 0 / 0 / 0 | 5.9 us | 1.11x |
| reference retarget [0 readers] | 1.1 us | 3.9 us | 3.61x | over | 5.3 us | 4.92x | 0 / 0 / 0 | 10.6 us | 2.02x |
| reference read (100) [0 readers] | 10.2 us | 3.8 us | 0.38x | ok | 3.7 us | 0.36x | 0 / 0 / 0 | 3.8 us | 1.02x |
| reference nullify (add target / delete target) [0 readers] | 10.5 us | 8.9 us | 0.84x | ok | 19.2 us | 1.83x | 0 / 0 / 0 | 24.7 us | 1.29x |
| person add / delete (no reference) [0 readers] | 11.9 us | 4.9 us | 0.42x | ok | 16.2 us | 1.36x | 0 / 0 / 0 | 18.4 us | 1.13x |
