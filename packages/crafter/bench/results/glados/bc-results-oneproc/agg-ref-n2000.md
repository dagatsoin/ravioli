# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 41.85 ms | 4.78 ms | 0.11x | - | 4.33 ms | 0.10x | - | 5.02 ms | 1.16x |
| reference write [0 readers] | 1.0 us | 1.8 us | 1.80x | ok | 5.9 us | 6.07x | 0 / 0 / 0 | 6.2 us | 1.04x |
| reference retarget [0 readers] | 1.0 us | 2.7 us | 2.72x | ok | 4.0 us | 4.06x | 0 / 0 / 0 | 6.6 us | 1.62x |
| reference read (100) [0 readers] | 10.1 us | 3.9 us | 0.38x | ok | 3.7 us | 0.37x | 0 / 0 / 0 | 3.8 us | 1.02x |
| reference nullify (add target / delete target) [0 readers] | 11.8 us | 6.9 us | 0.58x | ok | 19.3 us | 1.63x | 0 / 0 / 0 | 24.2 us | 1.26x |
| person add / delete (no reference) [0 readers] | 11.9 us | 4.5 us | 0.38x | ok | 18.3 us | 1.54x | 0 / 0 / 0 | 19.7 us | 1.08x |
