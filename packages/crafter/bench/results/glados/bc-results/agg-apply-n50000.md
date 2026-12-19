# Crafter against MobX: 50000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 384.42 ms | 50.79 ms | 0.13x | - | 70.33 ms | 0.18x | - | 69.52 ms | 0.99x |
| applyBatch root field [0 readers] | - | 9.0 us | - | - | 7.1 us | - | - / - / - | 8.1 us | 1.14x |
| applyBatch element field [0 readers] | - | 12.0 us | - | - | 11.5 us | - | - / - / - | 12.6 us | 1.09x |
| applyBatch push / pop [0 readers] | - | 18.4 us | - | - | 19.0 us | - | - / - / - | 20.0 us | 1.05x |
| applyBatch map value [0 readers] | - | 13.9 us | - | - | 11.8 us | - | - / - / - | 14.0 us | 1.19x |
| applyBatch set member [0 readers] | - | 12.7 us | - | - | 13.0 us | - | - / - / - | 13.4 us | 1.04x |
| applyBatch set member (rotating) [0 readers] | - | 12.9 us | - | - | 14.0 us | - | - / - / - | 14.6 us | 1.05x |
| applyBatch insert at head [0 readers] | - | 16.6 us | - | - | 15.4 us | - | - / - / - | 17.5 us | 1.14x |
| applyBatch move one element [0 readers] | - | 29.1 us | - | - | 28.5 us | - | - / - / - | 25.4 us | 0.89x |
