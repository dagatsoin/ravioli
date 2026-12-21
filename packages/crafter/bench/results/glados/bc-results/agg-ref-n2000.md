# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 43.88 ms | 4.68 ms | 0.11x | - | 6.07 ms | 0.14x | - | 5.80 ms | 0.96x |
| reference write [0 readers] | 1.0 us | 1.5 us | 1.54x | ok | 2.0 us | 2.04x | - / - / - | 5.5 us | 2.73x |
| reference retarget [0 readers] | 1.0 us | 2.1 us | 2.11x | ok | 3.4 us | 3.33x | - / - / - | 8.5 us | 2.54x |
| reference read (100) [0 readers] | 9.9 us | 3.6 us | 0.36x | ok | 3.3 us | 0.33x | - / - / - | 3.2 us | 1.00x |
| reference nullify (add target / delete target) [0 readers] | 10.4 us | 5.2 us | 0.50x | ok | 12.0 us | 1.15x | - / - / - | 23.0 us | 1.92x |
| person add / delete (no reference) [0 readers] | 10.1 us | 3.8 us | 0.38x | ok | 9.2 us | 0.91x | - / - / - | 17.2 us | 1.87x |
