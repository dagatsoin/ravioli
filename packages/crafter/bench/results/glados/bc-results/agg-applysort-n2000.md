# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 200, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 45.09 ms | 4.69 ms | 0.10x | - | 6.19 ms | 0.14x | - | 6.55 ms | 1.06x |
| applyBatch list reverse [0 readers] | - | 77.9 us | - | - | 83.7 us | - | - / - / - | 76.0 us | 0.91x |
| applyBatch list sort [0 readers] | - | 44.2 us | - | - | 43.8 us | - | - / - / - | 43.5 us | 0.99x |
