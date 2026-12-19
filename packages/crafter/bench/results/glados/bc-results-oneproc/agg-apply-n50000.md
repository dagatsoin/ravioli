# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 380.76 ms | 50.03 ms | 0.13x | - | 51.96 ms | 0.14x | - | 53.31 ms | 1.03x |
| applyBatch root field [0 readers] | - | 8.2 us | - | - | 8.3 us | - | n/a / 0 / 0 | 7.5 us | 0.91x |
| applyBatch element field [0 readers] | - | 12.2 us | - | - | 14.3 us | - | n/a / 0 / 0 | 13.5 us | 0.95x |
| applyBatch push / pop [0 readers] | - | 19.5 us | - | - | 20.0 us | - | n/a / 0 / 0 | 19.1 us | 0.96x |
| applyBatch map value [0 readers] | - | 12.2 us | - | - | 12.8 us | - | n/a / 0 / 0 | 12.3 us | 0.96x |
| applyBatch set member [0 readers] | - | 12.9 us | - | - | 13.3 us | - | n/a / 0 / 0 | 13.4 us | 1.01x |
| applyBatch set member (rotating) [0 readers] | - | 14.0 us | - | - | 14.3 us | - | n/a / 0 / 0 | 13.9 us | 0.97x |
| applyBatch insert at head [0 readers] | - | 20.6 us | - | - | 19.0 us | - | n/a / 0 / 0 | 18.3 us | 0.96x |
| applyBatch move one element [0 readers] | - | 25.6 us | - | - | 22.3 us | - | n/a / 0 / 0 | 23.6 us | 1.06x |
