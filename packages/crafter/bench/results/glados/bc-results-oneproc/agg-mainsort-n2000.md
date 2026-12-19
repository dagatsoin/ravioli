# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 200, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 44.51 ms | 4.52 ms | 0.10x | - | 4.30 ms | 0.10x | - | 5.13 ms | 1.19x |
| list reverse [0 readers] | 55.4 us | 21.9 us | 0.39x | ok | 53.2 us | 0.96x | 0 / 0 / 0 | 82.7 us | 1.56x |
| list sort [0 readers] | 120.4 us | 60.2 us | 0.50x | ok | 78.6 us | 0.65x | 0 / 0 / 0 | 105.7 us | 1.35x |
