# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 377.66 ms | 49.68 ms | 0.13x | - | 69.53 ms | 0.18x | - | 70.83 ms | 1.02x |
| reference write [0 readers] | 1.0 us | 1.5 us | 1.56x | ok | 1.9 us | 1.98x | - / - / - | 5.5 us | 2.89x |
| reference retarget [0 readers] | 1.0 us | 2.1 us | 2.18x | ok | 3.2 us | 3.33x | - / - / - | 7.7 us | 2.42x |
| reference read (100) [0 readers] | 9.8 us | 3.6 us | 0.37x | ok | 3.3 us | 0.33x | - / - / - | 3.2 us | 0.99x |
| reference nullify (add target / delete target) [0 readers] | 10.3 us | 5.1 us | 0.50x | ok | 14.4 us | 1.40x | - / - / - | 18.6 us | 1.29x |
| person add / delete (no reference) [0 readers] | 10.7 us | 3.8 us | 0.36x | ok | 10.7 us | 0.99x | - / - / - | 16.8 us | 1.58x |
