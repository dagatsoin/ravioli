# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 46.09 ms | 4.46 ms | 0.10x | - | 6.65 ms | 0.14x | - | 6.01 ms | 0.90x |
| applyBatch root field [0 readers] | - | 6.8 us | - | - | 6.5 us | - | - / - / - | 7.9 us | 1.22x |
| applyBatch element field [0 readers] | - | 11.6 us | - | - | 13.1 us | - | - / - / - | 8.6 us | 0.66x |
| applyBatch push / pop [0 readers] | - | 15.7 us | - | - | 15.7 us | - | - / - / - | 17.3 us | 1.10x |
| applyBatch map value [0 readers] | - | 11.0 us | - | - | 14.3 us | - | - / - / - | 15.4 us | 1.08x |
| applyBatch set member [0 readers] | - | 13.8 us | - | - | 13.4 us | - | - / - / - | 12.8 us | 0.95x |
| applyBatch set member (rotating) [0 readers] | - | 13.3 us | - | - | 12.6 us | - | - / - / - | 13.4 us | 1.07x |
| applyBatch insert at head [0 readers] | - | 16.0 us | - | - | 15.1 us | - | - / - / - | 17.4 us | 1.15x |
| applyBatch move one element [0 readers] | - | 25.9 us | - | - | 25.7 us | - | - / - / - | 24.7 us | 0.96x |
