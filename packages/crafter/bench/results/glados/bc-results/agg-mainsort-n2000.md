# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 9 passes

node v22.23.4, mobx ?, crafter loaded: true. Time per step.
Protocol: warm 200, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 45.17 ms | 4.52 ms | 0.10x | - | 6.04 ms | 0.13x | - | 6.52 ms | 1.08x |
| list reverse [0 readers] | 53.9 us | 17.0 us | 0.32x | ok | 35.2 us | 0.65x | - / - / - | 82.4 us | 2.34x |
| list sort [0 readers] | 120.1 us | 52.7 us | 0.44x | ok | 73.5 us | 0.61x | - / - / - | 112.0 us | 1.52x |
