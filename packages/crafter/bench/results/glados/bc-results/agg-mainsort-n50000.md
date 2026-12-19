# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20, 3 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 383.56 ms | 54.63 ms | 0.14x | - | 73.85 ms | 0.19x | - | 74.36 ms | 1.01x |
| list reverse [0 readers] | 1.10 ms | 449.0 us | 0.41x | ok | 694.3 us | 0.63x | - / - / - | 1.69 ms | 2.43x |
| list sort [0 readers] | 4.54 ms | 1.20 ms | 0.26x | ok | 1.55 ms | 0.34x | - / - / - | 2.54 ms | 1.64x |
