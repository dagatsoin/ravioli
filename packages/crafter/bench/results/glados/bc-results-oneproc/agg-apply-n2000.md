# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 42.26 ms | 4.67 ms | 0.11x | - | 3.31 ms | 0.08x | - | 4.31 ms | 1.30x |
| applyBatch root field [0 readers] | - | 7.2 us | - | - | 7.8 us | - | n/a / 0 / 0 | 6.9 us | 0.88x |
| applyBatch element field [0 readers] | - | 14.0 us | - | - | 13.5 us | - | n/a / 0 / 0 | 13.1 us | 0.97x |
| applyBatch push / pop [0 readers] | - | 19.0 us | - | - | 21.0 us | - | n/a / 0 / 0 | 18.4 us | 0.88x |
| applyBatch map value [0 readers] | - | 12.6 us | - | - | 11.8 us | - | n/a / 0 / 0 | 12.7 us | 1.08x |
| applyBatch set member [0 readers] | - | 11.7 us | - | - | 12.8 us | - | n/a / 0 / 0 | 12.4 us | 0.97x |
| applyBatch set member (rotating) [0 readers] | - | - | - | - | - | - | n/a / error: 24600 batches for 25000 wanted / error: 24600 batches for 25000 wanted | - | - |
| applyBatch insert at head [0 readers] | - | 18.0 us | - | - | 18.0 us | - | n/a / 0 / 0 | 19.4 us | 1.08x |
| applyBatch move one element [0 readers] | - | 22.9 us | - | - | 20.2 us | - | n/a / 0 / 0 | 21.1 us | 1.05x |
