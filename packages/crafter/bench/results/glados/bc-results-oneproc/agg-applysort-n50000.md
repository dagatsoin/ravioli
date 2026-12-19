# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20, 3 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 380.92 ms | 52.78 ms | 0.14x | - | 60.32 ms | 0.16x | - | 49.44 ms | 0.82x |
| applyBatch list reverse [0 readers] | - | 1.25 ms | - | - | 1.31 ms | - | n/a / 0 / 0 | 1.25 ms | 0.96x |
| applyBatch list sort [0 readers] | - | 1.27 ms | - | - | 1.27 ms | - | n/a / 0 / 0 | 1.30 ms | 1.02x |
