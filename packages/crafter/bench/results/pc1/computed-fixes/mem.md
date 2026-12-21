| quantity (bytes, 50 000 items of 4 numbers) | 0283ffa | 02a307b | 58d4234 | f17b3c8 |
|---|---|---|---|---|
| heap per node, model alone (no reader) | 611 (611..611, 5) | 611 (611..611, 5) | 611 (611..611, 5) | 611 (611..611, 5) |
| heap per node, model after a write step (no reader) | 765 (765..765, 5) | 765 (765..765, 5) | 765 (765..765, 5) | 765 (765..765, 5) |
| heap per node with 1 reader on 1 field (1 channel per node) | 1573 (1573..1573, 5) | 1573 (1573..1574, 5) | 1325 (1325..1325, 5) | 1573 (1573..1574, 5) |
|   added per reader and channel | 963 (963..963, 5) | 963 (963..963, 5) | 714 (714..714, 5) | 963 (962..963, 5) |
| heap per node with 1 reader on 4 fields (4 channels per node) | 2462 (2462..2462, 5) | 2462 (2462..2462, 5) | 2069 (2069..2069, 5) | 2462 (2462..2462, 5) |
|   added per channel (reader share included) | 463 (463..463, 5) | 463 (463..463, 5) | 365 (365..365, 5) | 463 (463..463, 5) |
| heap per node after a write step, 1 reader on 1 field | 1782 (1782..1782, 5) | 1782 (1729..1782, 5) | 1481 (1480..1533, 5) | 1782 (1782..1782, 5) |
