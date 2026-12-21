# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20, 3 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 378.63 ms | 54.97 ms | 0.15x | - | 72.34 ms | 0.19x | - | 70.51 ms | 0.97x |
| applyBatch list reverse [0 readers] | - | 1.20 ms | - | - | 1.22 ms | - | - / - / - | 1.19 ms | 0.98x |
| applyBatch list sort [0 readers] | - | 1.22 ms | - | - | 1.20 ms | - | - / - / - | 1.23 ms | 1.02x |
