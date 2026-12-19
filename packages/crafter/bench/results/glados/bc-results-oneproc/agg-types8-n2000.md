# Crafter against MobX: 2000 nodes, 1000 steps per case, median of 3 passes

node v22.23.4, mobx 6.15.0, crafter loaded: true. Time per step.
Protocol: warm 20000, 5 window(s) per pass, order rotated, gc on. Crafter reverse: native reverse(); sort: native sort(cmp).
Target (Ravioli): crafter <= 1.2x mobx above 20 us, <= mobx + 2 us below, list reverse and list sort <= 1.5x.

| case | MobX | Crafter | Crafter / MobX | target | Crafter + batch subscriber | Sub / MobX | wakes MobX / Crafter / Sub | Crafter + subscriber + inverse | Inv / Sub |
|---|---|---|---|---|---|---|---|---|---|
| creation | 43.78 ms | 4.62 ms | 0.11x | - | 3.47 ms | 0.08x | - | 4.40 ms | 1.27x |
| types x8 field write [0 readers] | 1.0 us | 1.4 us | 1.34x | ok | 4.6 us | 4.49x | 0 / 0 / 0 | 5.4 us | 1.18x |
| types x8 field read (100) [0 readers] | 13.0 us | 7.3 us | 0.56x | ok | 7.2 us | 0.55x | 0 / 0 / 0 | 7.3 us | 1.02x |
| types x8 create [0 readers] | 18.3 us | 11.1 us | 0.61x | ok | 17.0 us | 0.93x | 0 / 0 / 0 | 21.3 us | 1.25x |
