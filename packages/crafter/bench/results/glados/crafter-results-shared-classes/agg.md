
### main-n2000, separate, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 0.94 us | 0.90 us | 0.89 us | 0.95 us | 0.99x | 1.06x | step2 +6% (passes overlap) [0.9u,1.0u,0.9u / 0.9u,0.9u,0.9u / 1.0u,1.0u,0.9u] |
| element field [0 readers] | 2.52 us | 1.26 us | 1.44 us | 1.38 us | 1.15x | 1.10x | step1 +15% (passes overlap) step2 +10% (passes overlap) [1.2u,1.4u,1.3u / 1.2u,2.1u,1.4u / 1.4u,2.0u,1.3u] |
| push / pop [0 readers] | 14.52 us | 4.35 us | 3.96 us | 3.82 us | 0.91x | 0.88x | step1 gain step2 gain [4.3u,4.2u,4.5u / 4.0u,4.2u,3.8u / 3.8u,4.0u,3.7u] |
| map value [0 readers] | 1.63 us | 1.44 us | 1.46 us | 1.45 us | 1.02x | 1.01x | [1.4u,1.4u,1.5u / 1.4u,1.5u,1.6u / 1.4u,1.5u,1.8u] |
| set member [0 readers] | 1.48 us | 4.06 us | 2.00 us | 3.86 us | 0.49x | 0.95x | [4.2u,2.8u,4.1u / 2.8u,1.9u,2.0u / 3.8u,3.9u,3.9u] |
| set member (rotating) [0 readers] | 0.99 us | 2.26 us | 1.66 us | 2.71 us | 0.73x | 1.20x | step1 gain step2 +20% (passes overlap) [2.3u,1.7u,3.6u / 1.7u,1.6u,1.7u / 3.6u,1.7u,2.7u] |
| step without change [0 readers] | 1.02 us | 0.46 us | 0.49 us | 0.49 us | 1.05x | 1.05x | step1 +5% (passes overlap) step2 +5% (passes overlap) [0.5u,0.4u,0.5u / 0.5u,0.5u,0.5u / 0.5u,0.5u,0.5u] |
| insert at head [0 readers] | 15.20 us | 5.93 us | 5.43 us | 5.98 us | 0.92x | 1.01x | [5.9u,6.8u,5.4u / 5.4u,4.8u,7.4u / 6.0u,7.7u,5.4u] |
| move one element [0 readers] | 5.50 us | 2.58 us | 2.47 us | 2.62 us | 0.96x | 1.02x | [2.6u,2.6u,2.6u / 2.5u,2.5u,2.5u / 2.6u,2.9u,2.4u] |
| root field [500 readers] | 0.90 us | 5.14 us | 2.27 us | 0.96 us | 0.44x | 0.19x | step1 gain step2 gain [5.5u,4.4u,5.1u / 2.3u,1.8u,2.3u / 1.0u,1.2u,0.9u] |
| element field [500 readers] | 5.07 us | 3.52 us | 4.14 us | 3.49 us | 1.17x | 0.99x | step1 +17% (passes overlap) [3.4u,3.5u,4.3u / 4.6u,4.1u,3.7u / 3.3u,3.9u,3.5u] |
| push / pop [500 readers] | 14.98 us | 4.87 us | 4.70 us | 4.50 us | 0.96x | 0.92x | [4.9u,5.0u,4.8u / 4.7u,4.9u,4.5u / 5.6u,4.5u,4.3u] |
| map value [500 readers] | 4.17 us | 3.66 us | 3.80 us | 3.84 us | 1.04x | 1.05x | step2 +5% (passes overlap) [3.5u,3.7u,3.8u / 3.8u,3.7u,4.4u / 3.7u,3.8u,3.9u] |
| set member [500 readers] | 1.46 us | 3.24 us | 3.09 us | 2.10 us | 0.95x | 0.65x | step2 gain [3.2u,2.4u,3.5u / 2.1u,3.3u,3.1u / 2.2u,2.1u,2.1u] |
| set member (rotating) [500 readers] | 1.05 us | 1.79 us | 1.69 us | 2.61 us | 0.95x | 1.46x | step2 +46% (passes overlap) [1.7u,1.8u,2.9u / 3.0u,1.6u,1.7u / 2.6u,1.6u,2.7u] |
| step without change [500 readers] | 1.09 us | 0.56 us | 0.56 us | 0.60 us | 0.99x | 1.07x | step2 +7% (passes overlap) [0.6u,0.6u,0.5u / 0.6u,0.5u,0.6u / 0.5u,0.6u,0.6u] |
| insert at head [500 readers] | 15.42 us | 5.26 us | 4.67 us | 4.60 us | 0.89x | 0.87x | step1 gain [5.3u,5.0u,5.4u / 4.8u,4.7u,4.7u / 4.6u,4.6u,5.1u] |
| move one element [500 readers] | 5.68 us | 2.81 us | 2.70 us | 2.59 us | 0.96x | 0.92x | [2.8u,2.6u,3.2u / 2.7u,2.6u,2.8u / 2.6u,2.6u,2.6u] |

### main-n2000, separate, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 0.94 us | 1.18 us | 1.13 us | 1.13 us | 0.96x | 0.96x | [1.2u,1.1u,1.2u / 1.2u,1.1u,1.1u / 1.3u,1.1u,1.1u] |
| element field [0 readers] | 2.52 us | 2.33 us | 2.45 us | 2.33 us | 1.05x | 1.00x | step1 +5% (passes overlap) [2.3u,2.4u,2.3u / 2.5u,2.3u,2.4u / 2.5u,2.3u,2.3u] |
| push / pop [0 readers] | 14.52 us | 14.46 us | 14.42 us | 13.67 us | 1.00x | 0.95x | [14.5u,15.8u,14.2u / 14.4u,19.0u,14.1u / 13.7u,15.3u,12.6u] |
| map value [0 readers] | 1.63 us | 2.70 us | 2.82 us | 2.62 us | 1.05x | 0.97x | [2.7u,2.6u,2.7u / 2.7u,2.8u,2.9u / 2.6u,2.8u,2.5u] |
| set member [0 readers] | 1.48 us | 6.34 us | 6.08 us | 6.58 us | 0.96x | 1.04x | [6.8u,5.6u,6.3u / 6.1u,6.7u,5.5u / 6.6u,6.7u,5.4u] |
| set member (rotating) [0 readers] | 0.99 us | 5.91 us | 5.72 us | 6.69 us | 0.97x | 1.13x | step2 +13% (passes overlap) [5.7u,5.9u,6.6u / 5.7u,6.1u,5.7u / 5.8u,6.8u,6.7u] |
| step without change [0 readers] | 1.02 us | 0.55 us | 0.58 us | 0.58 us | 1.05x | 1.05x | step2 +5% (passes overlap) [0.5u,0.6u,0.6u / 0.5u,0.6u,0.6u / 0.6u,0.5u,0.6u] |
| insert at head [0 readers] | 15.20 us | 16.23 us | 13.93 us | 14.71 us | 0.86x | 0.91x | step1 gain [17.0u,16.2u,15.6u / 15.5u,13.9u,13.6u / 16.1u,13.9u,14.7u] |
| move one element [0 readers] | 5.50 us | 16.65 us | 17.11 us | 16.70 us | 1.03x | 1.00x | [17.0u,16.3u,16.6u / 18.2u,16.2u,17.1u / 19.8u,16.7u,16.2u] |
| root field [500 readers] | 0.90 us | 3.89 us | 3.36 us | 3.77 us | 0.86x | 0.97x | [3.9u,4.1u,3.5u / 3.5u,3.4u,3.3u / 4.2u,3.8u,3.3u] |
| element field [500 readers] | 5.07 us | 14.08 us | 9.52 us | 5.35 us | 0.68x | 0.38x | step2 gain [10.1u,26.9u,14.1u / 9.5u,6.7u,10.5u / 5.6u,5.3u,5.1u] |
| push / pop [500 readers] | 14.98 us | 13.92 us | 13.79 us | 11.96 us | 0.99x | 0.86x | step2 gain [13.6u,13.9u,16.6u / 13.8u,13.8u,14.6u / 12.0u,12.0u,11.0u] |
| map value [500 readers] | 4.17 us | 7.05 us | 4.91 us | 5.28 us | 0.70x | 0.75x | [7.0u,7.4u,5.8u / 6.6u,4.6u,4.9u / 4.5u,5.3u,6.5u] |
| set member [500 readers] | 1.46 us | 5.40 us | 6.52 us | 5.62 us | 1.21x | 1.04x | step1 +21% (passes overlap) [5.3u,5.4u,5.6u / 5.3u,7.0u,6.5u / 5.6u,4.8u,5.9u] |
| set member (rotating) [500 readers] | 1.05 us | 5.41 us | 5.97 us | 5.12 us | 1.10x | 0.95x | step1 +10% (passes overlap) step2 gain [5.4u,6.3u,5.4u / 6.0u,6.4u,4.6u / 4.7u,5.1u,5.4u] |
| step without change [500 readers] | 1.09 us | 0.56 us | 0.52 us | 0.58 us | 0.93x | 1.04x | [0.5u,0.6u,0.6u / 0.5u,0.5u,0.6u / 0.6u,0.6u,0.5u] |
| insert at head [500 readers] | 15.42 us | 13.31 us | 12.49 us | 13.34 us | 0.94x | 1.00x | [12.6u,15.3u,13.3u / 12.8u,12.5u,11.6u / 13.3u,13.1u,14.1u] |
| move one element [500 readers] | 5.68 us | 16.96 us | 18.16 us | 17.60 us | 1.07x | 1.04x | step1 +7% (passes overlap) [17.2u,17.0u,16.6u / 18.2u,18.2u,17.1u / 17.6u,16.3u,17.9u] |

### main-n2000, mixed, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.04 us | 1.53 us | 1.53 us | 1.54 us | 1.00x | 1.01x | [1.5u,1.5u,1.5u / 1.5u,1.6u,1.5u / 1.5u,1.5u,1.6u] |
| element field [0 readers] | 2.69 us | 1.65 us | 1.50 us | 1.61 us | 0.91x | 0.98x | [2.0u,1.5u,1.6u / 1.6u,1.4u,1.5u / 1.6u,1.6u,1.6u] |
| push / pop [0 readers] | 15.62 us | 5.26 us | 5.00 us | 5.29 us | 0.95x | 1.01x | [5.1u,5.5u,5.3u / 5.0u,5.0u,4.6u / 5.3u,4.7u,5.3u] |
| map value [0 readers] | 1.79 us | 1.75 us | 1.73 us | 1.69 us | 0.99x | 0.97x | [1.8u,1.7u,1.8u / 1.7u,1.7u,1.7u / 1.7u,1.6u,1.7u] |
| set member [0 readers] | 1.63 us | 2.36 us | 2.34 us | 2.26 us | 0.99x | 0.96x | [2.4u,2.4u,2.3u / 2.4u,2.3u,2.3u / 2.4u,2.1u,2.3u] |
| set member (rotating) [0 readers] | 1.14 us | 2.06 us | 2.03 us | 1.83 us | 0.98x | 0.89x | step2 gain [2.1u,2.1u,1.9u / 2.0u,2.5u,1.9u / 1.9u,1.7u,1.8u] |
| step without change [0 readers] | 1.22 us | 0.71 us | 0.54 us | 0.55 us | 0.76x | 0.78x | step1 gain step2 gain [0.7u,0.6u,0.7u / 0.6u,0.5u,0.5u / 0.6u,0.6u,0.5u] |
| insert at head [0 readers] | 15.80 us | 5.32 us | 5.43 us | 5.33 us | 1.02x | 1.00x | [5.3u,5.3u,5.9u / 5.5u,5.4u,5.4u / 5.4u,5.2u,5.3u] |
| move one element [0 readers] | 5.83 us | 3.20 us | 2.95 us | 2.92 us | 0.92x | 0.91x | step2 gain [3.2u,3.4u,3.0u / 2.9u,2.9u,3.0u / 3.0u,2.8u,2.9u] |
| root field [500 readers] | 1.06 us | 1.33 us | 1.36 us | 1.29 us | 1.02x | 0.97x | [1.3u,1.3u,1.3u / 1.3u,1.4u,1.4u / 1.6u,1.3u,1.3u] |
| element field [500 readers] | 6.08 us | 5.15 us | 4.66 us | 4.38 us | 0.91x | 0.85x | step1 gain [5.1u,5.1u,5.3u / 4.6u,4.9u,4.7u / 4.4u,4.1u,6.2u] |
| push / pop [500 readers] | 15.54 us | 5.84 us | 5.13 us | 5.04 us | 0.88x | 0.86x | step2 gain [5.8u,5.1u,6.0u / 5.1u,5.0u,5.1u / 5.0u,5.0u,5.1u] |
| map value [500 readers] | 4.46 us | 5.14 us | 4.86 us | 4.76 us | 0.95x | 0.93x | [5.1u,6.6u,4.3u / 5.3u,4.9u,4.8u / 4.4u,4.9u,4.8u] |
| set member [500 readers] | 1.68 us | 2.58 us | 3.00 us | 2.48 us | 1.16x | 0.96x | step1 +16% (passes overlap) [2.6u,2.5u,2.8u / 2.4u,3.1u,3.0u / 2.9u,2.4u,2.5u] |
| set member (rotating) [500 readers] | 1.25 us | 2.19 us | 2.17 us | 2.06 us | 0.99x | 0.94x | step2 gain [2.2u,3.2u,2.2u / 2.3u,2.1u,2.2u / 2.1u,2.1u,2.1u] |
| step without change [500 readers] | 1.36 us | 0.70 us | 0.62 us | 0.59 us | 0.89x | 0.85x | step1 gain [0.7u,0.7u,0.7u / 0.6u,0.6u,0.7u / 0.6u,0.7u,0.6u] |
| insert at head [500 readers] | 16.15 us | 5.65 us | 5.39 us | 5.65 us | 0.95x | 1.00x | [5.7u,5.5u,5.7u / 5.4u,5.4u,7.8u / 5.5u,5.7u,6.9u] |
| move one element [500 readers] | 5.90 us | 3.15 us | 3.19 us | 3.10 us | 1.01x | 0.98x | [3.2u,5.0u,3.1u / 3.2u,3.2u,3.0u / 3.1u,3.2u,3.0u] |

### main-n2000, mixed, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.04 us | 2.29 us | 2.25 us | 2.40 us | 0.98x | 1.05x | [2.0u,2.3u,2.3u / 1.5u,2.3u,2.3u / 2.4u,2.1u,2.5u] |
| element field [0 readers] | 2.69 us | 2.96 us | 3.02 us | 4.67 us | 1.02x | 1.58x | step2 +58% (passes overlap) [3.0u,3.2u,2.8u / 2.9u,4.3u,3.0u / 4.7u,4.9u,2.9u] |
| push / pop [0 readers] | 15.62 us | 15.21 us | 14.22 us | 14.52 us | 0.94x | 0.95x | [15.2u,14.5u,15.6u / 14.2u,16.1u,14.0u / 13.3u,14.5u,15.3u] |
| map value [0 readers] | 1.79 us | 3.26 us | 3.23 us | 3.20 us | 0.99x | 0.98x | [3.5u,3.3u,3.2u / 3.2u,3.5u,3.1u / 3.2u,3.1u,3.2u] |
| set member [0 readers] | 1.63 us | 5.96 us | 5.77 us | 5.85 us | 0.97x | 0.98x | [6.0u,6.8u,5.5u / 5.8u,5.4u,6.8u / 5.9u,5.8u,6.6u] |
| set member (rotating) [0 readers] | 1.14 us | 5.30 us | 4.65 us | 4.84 us | 0.88x | 0.91x | [5.3u,5.7u,4.9u / 4.6u,6.2u,4.6u / 4.8u,5.6u,4.8u] |
| step without change [0 readers] | 1.22 us | 0.69 us | 0.54 us | 0.57 us | 0.78x | 0.82x | step1 gain step2 gain [0.7u,0.6u,0.7u / 0.5u,0.5u,0.5u / 0.6u,0.5u,0.6u] |
| insert at head [0 readers] | 15.80 us | 13.57 us | 15.73 us | 15.24 us | 1.16x | 1.12x | step1 LOSS 16% step2 +12% (passes overlap) [15.0u,13.2u,13.6u / 16.2u,15.7u,15.5u / 14.1u,15.5u,15.2u] |
| move one element [0 readers] | 5.83 us | 17.02 us | 16.61 us | 16.39 us | 0.98x | 0.96x | [16.6u,17.0u,17.2u / 16.4u,16.6u,17.2u / 16.2u,16.7u,16.4u] |
| root field [500 readers] | 1.06 us | 2.13 us | 2.15 us | 3.43 us | 1.01x | 1.61x | step2 +61% (passes overlap) [2.0u,5.4u,2.1u / 2.0u,2.2u,2.2u / 3.4u,3.5u,3.4u] |
| element field [500 readers] | 6.08 us | 6.30 us | 5.76 us | 5.89 us | 0.91x | 0.93x | [6.3u,7.1u,5.8u / 6.6u,5.8u,5.6u / 5.9u,5.3u,5.9u] |
| push / pop [500 readers] | 15.54 us | 14.92 us | 15.69 us | 13.01 us | 1.05x | 0.87x | step1 +5% (passes overlap) [14.2u,15.1u,14.9u / 12.7u,15.8u,15.7u / 16.6u,13.0u,13.0u] |
| map value [500 readers] | 4.46 us | 5.99 us | 5.75 us | 5.94 us | 0.96x | 0.99x | [6.1u,5.5u,6.0u / 5.7u,5.9u,5.7u / 5.9u,6.3u,5.7u] |
| set member [500 readers] | 1.68 us | 6.45 us | 6.95 us | 6.28 us | 1.08x | 0.97x | step1 +8% (passes overlap) [6.5u,6.4u,6.7u / 6.9u,6.5u,7.3u / 6.3u,7.0u,6.2u] |
| set member (rotating) [500 readers] | 1.25 us | 6.25 us | 6.11 us | 5.58 us | 0.98x | 0.89x | [6.3u,6.7u,5.7u / 6.1u,6.4u,5.4u / 5.4u,5.8u,5.6u] |
| step without change [500 readers] | 1.36 us | 0.69 us | 0.62 us | 0.59 us | 0.90x | 0.85x | [0.7u,0.7u,0.7u / 0.6u,0.6u,0.7u / 0.6u,0.7u,0.6u] |
| insert at head [500 readers] | 16.15 us | 14.50 us | 13.78 us | 13.32 us | 0.95x | 0.92x | [14.7u,13.0u,14.5u / 13.7u,13.8u,14.7u / 13.3u,16.3u,12.7u] |
| move one element [500 readers] | 5.90 us | 18.13 us | 17.76 us | 18.46 us | 0.98x | 1.02x | [18.1u,17.9u,18.6u / 17.0u,17.8u,17.8u / 18.5u,16.6u,19.6u] |

### main-n50000, separate, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.26 us | 1.40 us | 1.39 us | 1.28 us | 0.99x | 0.91x | [1.3u,1.4u,1.5u / 1.4u,1.3u,1.4u / 1.3u,1.3u,1.4u] |
| element field [0 readers] | 4.44 us | 1.90 us | 2.08 us | 1.94 us | 1.09x | 1.02x | step1 +9% (passes overlap) [1.9u,1.8u,2.3u / 1.8u,2.1u,2.1u / 2.0u,1.8u,1.9u] |
| push / pop [0 readers] | 17.78 us | 4.98 us | 4.62 us | 4.62 us | 0.93x | 0.93x | step1 gain step2 gain [5.1u,5.0u,4.9u / 4.6u,4.6u,4.8u / 4.6u,4.9u,4.6u] |
| map value [0 readers] | 2.70 us | 2.02 us | 2.04 us | 2.01 us | 1.01x | 1.00x | [2.0u,2.0u,2.1u / 2.1u,2.0u,2.0u / 2.0u,2.6u,2.0u] |
| set member [0 readers] | 3.01 us | 4.42 us | 4.46 us | 4.03 us | 1.01x | 0.91x | [4.4u,4.7u,4.4u / 4.5u,4.8u,4.0u / 4.0u,3.7u,4.8u] |
| set member (rotating) [0 readers] | 1.31 us | 2.26 us | 2.65 us | 2.35 us | 1.17x | 1.04x | step1 +17% (passes overlap) [4.0u,2.2u,2.3u / 3.7u,2.6u,2.2u / 2.3u,2.4u,2.8u] |
| step without change [0 readers] | 1.33 us | 0.49 us | 0.50 us | 0.46 us | 1.03x | 0.95x | [0.5u,0.5u,0.5u / 0.5u,0.5u,0.5u / 0.5u,0.5u,0.5u] |
| insert at head [0 readers] | 27.43 us | 16.68 us | 17.43 us | 16.24 us | 1.04x | 0.97x | [23.2u,16.5u,16.7u / 17.4u,16.5u,19.0u / 18.6u,16.1u,16.2u] |
| move one element [0 readers] | 25.88 us | 22.16 us | 21.73 us | 22.99 us | 0.98x | 1.04x | [20.5u,23.5u,22.2u / 22.4u,21.7u,20.8u / 23.0u,22.6u,23.5u] |
| root field [1000 readers] | 1.26 us | 5.05 us | 2.96 us | 1.29 us | 0.59x | 0.25x | step1 gain step2 gain [5.6u,5.0u,4.9u / 2.6u,3.0u,3.0u / 1.4u,1.3u,1.3u] |
| element field [1000 readers] | 7.47 us | 4.83 us | 4.11 us | 4.53 us | 0.85x | 0.94x | step1 gain step2 gain [4.8u,4.7u,4.9u / 4.1u,4.1u,4.1u / 4.6u,3.8u,4.5u] |
| push / pop [1000 readers] | 17.46 us | 6.60 us | 5.55 us | 5.41 us | 0.84x | 0.82x | step1 gain [7.2u,5.6u,6.6u / 5.2u,5.5u,5.6u / 5.0u,5.7u,5.4u] |
| map value [1000 readers] | 5.94 us | 4.83 us | 5.00 us | 4.77 us | 1.04x | 0.99x | [4.8u,4.7u,5.1u / 5.0u,5.2u,4.2u / 4.7u,4.9u,4.8u] |
| set member [1000 readers] | 3.01 us | 3.89 us | 3.86 us | 3.53 us | 0.99x | 0.91x | [3.6u,4.0u,3.9u / 3.9u,4.6u,3.7u / 3.4u,3.6u,3.5u] |
| set member (rotating) [1000 readers] | 1.22 us | 2.76 us | 2.77 us | 2.19 us | 1.00x | 0.79x | step2 gain [2.8u,2.3u,3.1u / 2.2u,3.0u,2.8u / 2.1u,2.2u,2.2u] |
| step without change [1000 readers] | 1.39 us | 0.54 us | 0.55 us | 0.51 us | 1.01x | 0.93x | [0.6u,0.5u,0.5u / 0.5u,0.6u,0.6u / 0.6u,0.5u,0.5u] |
| insert at head [1000 readers] | 27.89 us | 19.34 us | 17.23 us | 16.08 us | 0.89x | 0.83x | step2 gain [18.0u,19.3u,19.5u / 16.3u,17.2u,19.4u / 16.1u,15.4u,17.5u] |
| move one element [1000 readers] | 27.22 us | 23.68 us | 22.68 us | 23.92 us | 0.96x | 1.01x | [22.8u,23.7u,24.0u / 23.8u,22.7u,22.5u / 23.9u,26.0u,23.7u] |

### main-n50000, separate, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.26 us | 1.60 us | 1.61 us | 1.58 us | 1.00x | 0.98x | [1.6u,1.6u,1.5u / 1.6u,1.6u,1.6u / 1.6u,1.6u,1.6u] |
| element field [0 readers] | 4.44 us | 3.07 us | 3.09 us | 2.84 us | 1.01x | 0.93x | [2.9u,3.1u,3.3u / 3.4u,2.9u,3.1u / 3.6u,2.8u,2.8u] |
| push / pop [0 readers] | 17.78 us | 16.87 us | 17.78 us | 20.67 us | 1.05x | 1.23x | step1 +5% (passes overlap) step2 +23% (passes overlap) [18.5u,16.9u,14.4u / 16.9u,20.1u,17.8u / 21.7u,17.2u,20.7u] |
| map value [0 readers] | 2.70 us | 3.21 us | 3.27 us | 3.29 us | 1.02x | 1.02x | [3.2u,3.3u,3.2u / 3.3u,3.4u,3.1u / 3.5u,3.3u,3.3u] |
| set member [0 readers] | 3.01 us | 7.88 us | 7.42 us | 7.58 us | 0.94x | 0.96x | [8.3u,7.9u,6.3u / 7.2u,7.9u,7.4u / 7.6u,8.7u,7.6u] |
| set member (rotating) [0 readers] | 1.31 us | 7.09 us | 7.35 us | 5.64 us | 1.04x | 0.80x | [5.9u,7.9u,7.1u / 4.6u,7.3u,8.1u / 5.6u,5.6u,7.1u] |
| step without change [0 readers] | 1.33 us | 0.65 us | 0.60 us | 0.56 us | 0.92x | 0.85x | step1 gain [0.7u,0.7u,0.6u / 0.6u,0.5u,0.6u / 0.6u,0.5u,0.6u] |
| insert at head [0 readers] | 27.43 us | 26.05 us | 28.93 us | 25.94 us | 1.11x | 1.00x | step1 +11% (passes overlap) [26.0u,25.4u,26.7u / 28.9u,28.9u,26.2u / 25.9u,24.4u,26.5u] |
| move one element [0 readers] | 25.88 us | 35.98 us | 36.21 us | 36.11 us | 1.01x | 1.00x | [36.0u,36.5u,33.8u / 36.9u,36.2u,35.3u / 36.5u,36.1u,34.5u] |
| root field [1000 readers] | 1.26 us | 4.60 us | 4.81 us | 4.22 us | 1.05x | 0.92x | [4.6u,4.8u,4.6u / 5.0u,4.8u,4.5u / 5.4u,4.2u,3.7u] |
| element field [1000 readers] | 7.47 us | 13.41 us | 5.58 us | 6.33 us | 0.42x | 0.47x | step1 gain step2 gain [14.4u,7.4u,13.4u / 5.3u,5.6u,6.3u / 7.1u,6.0u,6.3u] |
| push / pop [1000 readers] | 17.46 us | 15.44 us | 14.08 us | 13.92 us | 0.91x | 0.90x | [12.8u,15.4u,15.7u / 14.1u,14.7u,14.1u / 14.1u,13.9u,13.4u] |
| map value [1000 readers] | 5.94 us | 5.92 us | 5.94 us | 5.47 us | 1.00x | 0.92x | [6.2u,5.4u,5.9u / 5.9u,8.2u,5.5u / 7.1u,5.4u,5.5u] |
| set member [1000 readers] | 3.01 us | 6.69 us | 6.82 us | 6.74 us | 1.02x | 1.01x | [6.7u,7.0u,6.6u / 7.1u,6.8u,6.4u / 7.6u,6.7u,6.5u] |
| set member (rotating) [1000 readers] | 1.22 us | 5.68 us | 6.06 us | 5.55 us | 1.07x | 0.98x | step1 +7% (passes overlap) [5.4u,5.9u,5.7u / 5.4u,6.1u,7.1u / 5.5u,5.5u,6.2u] |
| step without change [1000 readers] | 1.39 us | 0.59 us | 0.55 us | 0.59 us | 0.93x | 1.00x | [0.7u,0.6u,0.6u / 0.6u,0.5u,0.5u / 0.6u,0.6u,0.5u] |
| insert at head [1000 readers] | 27.89 us | 26.04 us | 25.26 us | 24.74 us | 0.97x | 0.95x | step2 gain [26.0u,26.7u,26.0u / 22.7u,25.7u,25.3u / 24.2u,25.1u,24.7u] |
| move one element [1000 readers] | 27.22 us | 36.43 us | 38.89 us | 36.81 us | 1.07x | 1.01x | step1 LOSS 7% [36.4u,34.6u,37.3u / 39.2u,38.9u,37.4u / 37.6u,36.6u,36.8u] |

### main-n50000, mixed, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.21 us | 1.37 us | 1.37 us | 1.31 us | 1.00x | 0.95x | [1.2u,1.4u,1.4u / 1.4u,2.3u,1.3u / 1.3u,1.4u,1.3u] |
| element field [0 readers] | 4.70 us | 2.32 us | 2.26 us | 2.23 us | 0.97x | 0.96x | [2.8u,2.2u,2.3u / 2.3u,2.4u,2.2u / 2.3u,2.2u,2.2u] |
| push / pop [0 readers] | 21.24 us | 7.83 us | 8.36 us | 7.96 us | 1.07x | 1.02x | step1 +7% (passes overlap) [8.2u,7.8u,7.8u / 8.0u,10.2u,8.4u / 7.6u,8.0u,8.0u] |
| map value [0 readers] | 2.76 us | 2.60 us | 2.52 us | 2.53 us | 0.97x | 0.98x | [2.8u,2.6u,2.6u / 2.5u,2.5u,2.6u / 2.2u,2.5u,2.6u] |
| set member [0 readers] | 3.12 us | 4.27 us | 4.37 us | 4.30 us | 1.02x | 1.01x | [4.4u,4.3u,4.2u / 3.9u,4.5u,4.4u / 4.3u,4.3u,4.6u] |
| set member (rotating) [0 readers] | 1.27 us | 2.65 us | 2.55 us | 2.64 us | 0.96x | 1.00x | [2.7u,2.5u,2.7u / 2.5u,2.7u,2.6u / 2.6u,2.5u,3.0u] |
| step without change [0 readers] | 1.41 us | 0.59 us | 0.61 us | 0.56 us | 1.02x | 0.94x | [0.6u,0.6u,0.5u / 0.6u,0.5u,0.6u / 0.5u,0.6u,0.6u] |
| insert at head [0 readers] | 30.75 us | 19.04 us | 18.70 us | 21.20 us | 0.98x | 1.11x | step2 +11% (passes overlap) [19.0u,17.9u,24.4u / 18.7u,18.3u,18.9u / 19.2u,23.7u,21.2u] |
| move one element [0 readers] | 28.68 us | 24.32 us | 25.90 us | 23.74 us | 1.06x | 0.98x | step1 +6% (passes overlap) [23.7u,27.9u,24.3u / 25.9u,26.6u,24.7u / 26.5u,23.4u,23.7u] |
| root field [1000 readers] | 1.09 us | 1.42 us | 1.62 us | 1.53 us | 1.14x | 1.07x | step1 +14% (passes overlap) step2 +7% (passes overlap) [1.7u,1.4u,1.4u / 1.6u,1.4u,1.7u / 1.5u,1.4u,1.6u] |
| element field [1000 readers] | 9.72 us | 7.05 us | 7.00 us | 6.82 us | 0.99x | 0.97x | [8.0u,6.7u,7.0u / 7.0u,6.8u,7.0u / 7.3u,6.8u,6.8u] |
| push / pop [1000 readers] | 20.80 us | 8.74 us | 7.94 us | 8.01 us | 0.91x | 0.92x | step2 gain [8.7u,9.2u,8.5u / 7.9u,7.9u,8.5u / 8.0u,8.2u,7.9u] |
| map value [1000 readers] | 7.81 us | 7.34 us | 6.97 us | 7.02 us | 0.95x | 0.96x | [7.6u,7.3u,7.1u / 7.0u,7.2u,7.0u / 7.0u,6.9u,7.2u] |
| set member [1000 readers] | 3.17 us | 4.45 us | 4.60 us | 4.33 us | 1.03x | 0.97x | [4.4u,4.2u,4.8u / 4.6u,4.5u,4.7u / 4.3u,4.3u,4.6u] |
| set member (rotating) [1000 readers] | 1.34 us | 2.96 us | 3.06 us | 2.83 us | 1.04x | 0.95x | [2.9u,3.1u,3.0u / 3.1u,2.8u,3.1u / 3.2u,2.8u,2.8u] |
| step without change [1000 readers] | 1.52 us | 0.62 us | 0.56 us | 0.64 us | 0.91x | 1.03x | [0.6u,0.6u,0.6u / 0.6u,0.6u,0.7u / 0.6u,0.6u,0.6u] |
| insert at head [1000 readers] | 31.74 us | 23.07 us | 20.48 us | 21.83 us | 0.89x | 0.95x | [23.1u,23.1u,20.7u / 20.5u,22.9u,19.7u / 21.4u,21.8u,22.8u] |
| move one element [1000 readers] | 28.37 us | 25.19 us | 24.48 us | 26.74 us | 0.97x | 1.06x | step2 +6% (passes overlap) [26.0u,25.2u,24.6u / 23.7u,25.5u,24.5u / 27.0u,23.6u,26.7u] |

### main-n50000, mixed, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| root field [0 readers] | 1.21 us | 1.80 us | 1.72 us | 2.06 us | 0.96x | 1.15x | step2 +15% (passes overlap) [1.8u,1.9u,1.7u / 1.9u,1.6u,1.7u / 3.5u,2.1u,1.7u] |
| element field [0 readers] | 4.70 us | 4.68 us | 5.00 us | 4.55 us | 1.07x | 0.97x | step1 +7% (passes overlap) [6.3u,4.5u,4.7u / 5.0u,4.8u,5.4u / 4.6u,4.6u,4.5u] |
| push / pop [0 readers] | 21.24 us | 18.92 us | 16.64 us | 16.93 us | 0.88x | 0.89x | [19.4u,16.8u,18.9u / 16.6u,16.6u,17.0u / 16.9u,18.7u,16.7u] |
| map value [0 readers] | 2.76 us | 4.96 us | 5.09 us | 5.02 us | 1.03x | 1.01x | [6.2u,4.8u,5.0u / 5.1u,5.1u,4.8u / 4.9u,5.0u,5.3u] |
| set member [0 readers] | 3.12 us | 9.05 us | 8.71 us | 8.68 us | 0.96x | 0.96x | [8.1u,9.0u,9.4u / 8.7u,8.3u,8.8u / 8.7u,8.7u,8.5u] |
| set member (rotating) [0 readers] | 1.27 us | 7.20 us | 7.36 us | 7.36 us | 1.02x | 1.02x | [7.2u,7.5u,7.2u / 7.6u,7.4u,7.3u / 7.3u,7.4u,7.5u] |
| step without change [0 readers] | 1.41 us | 0.59 us | 0.61 us | 0.55 us | 1.03x | 0.93x | [0.6u,0.6u,0.5u / 0.6u,0.6u,0.6u / 0.5u,0.5u,0.6u] |
| insert at head [0 readers] | 30.75 us | 29.25 us | 26.24 us | 27.28 us | 0.90x | 0.93x | step1 gain step2 gain [28.9u,29.3u,29.4u / 25.5u,26.2u,27.4u / 26.5u,27.3u,27.5u] |
| move one element [0 readers] | 28.68 us | 38.52 us | 38.67 us | 37.95 us | 1.00x | 0.99x | [38.7u,37.3u,38.5u / 38.7u,39.8u,38.6u / 38.2u,37.6u,37.9u] |
| root field [1000 readers] | 1.09 us | 2.62 us | 2.82 us | 2.84 us | 1.08x | 1.08x | step1 +8% (passes overlap) step2 +8% (passes overlap) [2.6u,2.6u,2.8u / 4.3u,2.8u,2.7u / 2.9u,2.6u,2.8u] |
| element field [1000 readers] | 9.72 us | 8.72 us | 9.03 us | 8.72 us | 1.04x | 1.00x | [8.7u,8.7u,8.7u / 8.7u,9.1u,9.0u / 8.9u,7.9u,8.7u] |
| push / pop [1000 readers] | 20.80 us | 16.93 us | 16.88 us | 17.48 us | 1.00x | 1.03x | [19.9u,16.6u,16.9u / 16.9u,18.7u,15.8u / 19.0u,16.7u,17.5u] |
| map value [1000 readers] | 7.81 us | 9.19 us | 8.79 us | 8.94 us | 0.96x | 0.97x | [9.6u,8.8u,9.2u / 8.8u,8.9u,8.4u / 8.9u,9.0u,8.7u] |
| set member [1000 readers] | 3.17 us | 9.51 us | 9.65 us | 9.20 us | 1.02x | 0.97x | [9.5u,9.6u,9.5u / 9.5u,9.6u,9.9u / 9.8u,9.2u,9.2u] |
| set member (rotating) [1000 readers] | 1.34 us | 8.22 us | 8.49 us | 8.45 us | 1.03x | 1.03x | [8.3u,8.2u,8.2u / 7.9u,8.7u,8.5u / 8.7u,8.5u,7.9u] |
| step without change [1000 readers] | 1.52 us | 0.62 us | 0.58 us | 0.62 us | 0.94x | 1.01x | [0.6u,0.6u,0.6u / 0.6u,0.6u,0.7u / 0.6u,0.6u,0.6u] |
| insert at head [1000 readers] | 31.74 us | 27.79 us | 29.26 us | 28.80 us | 1.05x | 1.04x | step1 +5% (passes overlap) [27.8u,27.6u,32.5u / 31.1u,29.3u,27.5u / 29.2u,28.8u,26.6u] |
| move one element [1000 readers] | 28.37 us | 40.45 us | 39.69 us | 39.06 us | 0.98x | 0.97x | [40.9u,40.4u,40.1u / 39.7u,37.8u,40.1u / 39.5u,38.0u,39.1u] |

### sort-n2000, separate, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 53.53 us | 17.59 us | 17.21 us | 16.52 us | 0.98x | 0.94x | [22.5u,17.6u,16.4u / 17.2u,16.7u,17.4u / 16.5u,16.5u,16.9u] |
| list sort [0 readers] | 121.89 us | 47.58 us | 52.71 us | 61.43 us | 1.11x | 1.29x | step1 +11% (passes overlap) step2 +29% (passes overlap) [42.9u,47.6u,52.8u / 46.8u,54.2u,52.7u / 63.2u,61.4u,50.7u] |

### sort-n2000, separate, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 53.53 us | 410.00 us | 414.62 us | 415.34 us | 1.01x | 1.01x | [395.4u,410.0u,414.8u / 417.7u,414.6u,390.2u / 406.2u,416.4u,415.3u] |
| list sort [0 readers] | 121.89 us | 236.18 us | 238.80 us | 227.00 us | 1.01x | 0.96x | [236.2u,226.0u,238.0u / 243.7u,235.2u,238.8u / 227.0u,238.2u,224.7u] |

### sort-n2000, mixed, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 55.83 us | 21.30 us | 21.59 us | 21.78 us | 1.01x | 1.02x | [21.0u,21.3u,21.3u / 20.8u,21.6u,23.0u / 21.3u,23.2u,21.8u] |
| list sort [0 readers] | 122.96 us | 61.94 us | 54.56 us | 51.48 us | 0.88x | 0.83x | step1 gain step2 gain [60.1u,61.9u,78.8u / 58.0u,54.6u,51.6u / 51.5u,51.4u,51.7u] |

### sort-n2000, mixed, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 55.83 us | 405.92 us | 412.37 us | 429.64 us | 1.02x | 1.06x | step2 +6% (passes overlap) [416.0u,394.1u,405.9u / 399.5u,421.4u,412.4u / 469.9u,429.6u,414.6u] |
| list sort [0 readers] | 122.96 us | 253.77 us | 245.80 us | 252.44 us | 0.97x | 0.99x | [253.8u,244.0u,256.5u / 245.8u,285.8u,229.1u / 253.4u,252.4u,231.9u] |

### sort-n50000, separate, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 1.15 ms | 328.95 us | 332.42 us | 331.40 us | 1.01x | 1.01x | [329.0u,331.8u,327.8u / 332.4u,330.7u,344.2u / 331.4u,325.3u,364.4u] |
| list sort [0 readers] | 4.87 ms | 1.21 ms | 941.63 us | 988.16 us | 0.78x | 0.82x | step1 gain step2 gain [1.23m,1.21m,1.21m / 982.3u,900.6u,941.6u / 896.6u,993.5u,988.2u] |

### sort-n50000, separate, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 1.15 ms | 6.34 ms | 6.21 ms | 7.97 ms | 0.98x | 1.26x | step2 +26% (passes overlap) [6.34m,6.23m,8.45m / 6.01m,8.05m,6.21m / 8.33m,7.97m,6.18m] |
| list sort [0 readers] | 4.87 ms | 7.45 ms | 7.32 ms | 9.14 ms | 0.98x | 1.23x | step2 +23% (passes overlap) [7.45m,7.09m,9.39m / 7.11m,9.10m,7.32m / 9.26m,9.14m,7.16m] |

### sort-n50000, mixed, crafter (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 1.12 ms | 482.85 us | 466.62 us | 463.65 us | 0.97x | 0.96x | [494.8u,482.9u,481.9u / 480.0u,466.6u,459.9u / 480.9u,455.3u,463.7u] |
| list sort [0 readers] | 4.54 ms | 1.25 ms | 1.23 ms | 1.31 ms | 0.99x | 1.05x | step2 +5% (passes overlap) [1.25m,1.28m,1.18m / 1.23m,1.37m,1.22m / 1.28m,1.31m,1.35m] |

### sort-n50000, mixed, crafterSub (passes per version: 3/3/3)

| case | MobX | before | step1 | step2 | step1/before | step2/before | note |
|---|---|---|---|---|---|---|---|
| list reverse [0 readers] | 1.12 ms | 6.52 ms | 6.64 ms | 6.23 ms | 1.02x | 0.95x | [6.77m,6.45m,6.52m / 6.16m,6.64m,6.73m / 6.23m,6.20m,7.32m] |
| list sort [0 readers] | 4.54 ms | 7.37 ms | 7.37 ms | 7.04 ms | 1.00x | 0.95x | [7.50m,7.37m,7.26m / 7.05m,7.37m,7.55m / 7.03m,7.04m,8.29m] |

### creation (ms, median over passes and protocols)

- main-n2000 crafter: before 5.66 ms, step1 5.89 ms, step2 5.29 ms
- main-n2000 crafterSub: before 5.86 ms, step1 5.04 ms, step2 5.33 ms
- main-n2000 mixed: before 5.89 ms, step1 5.29 ms, step2 5.67 ms
- main-n50000 crafter: before 75.72 ms, step1 71.59 ms, step2 73.56 ms
- main-n50000 crafterSub: before 78.47 ms, step1 72.48 ms, step2 76.43 ms
- main-n50000 mixed: before 59.88 ms, step1 51.72 ms, step2 53.62 ms
- sort-n2000 crafter: before 5.90 ms, step1 5.43 ms, step2 5.50 ms
- sort-n2000 crafterSub: before 6.31 ms, step1 5.87 ms, step2 5.91 ms
- sort-n2000 mixed: before 5.93 ms, step1 4.58 ms, step2 5.35 ms
- sort-n50000 crafter: before 75.23 ms, step1 71.49 ms, step2 76.92 ms
- sort-n50000 crafterSub: before 73.69 ms, step1 72.03 ms, step2 74.80 ms
- sort-n50000 mixed: before 57.37 ms, step1 60.75 ms, step2 55.22 ms

### K containers

- K=1: before 0.42/0.4/0.4 us, step1 0.43/0.42/0.41 us, step2 0.41/0.42/0.41 us
- K=5: before 0.65/0.68/0.64 us, step1 0.41/0.41/0.43 us, step2 0.4/0.42/0.42 us
- K=16: before 0.78/0.81/0.8 us, step1 0.53/0.52/0.52 us, step2 0.51/0.51/0.52 us

### LOSSES (>5 %, passes do not overlap)

- main-n2000 mixed, crafterSub insert at head [0 readers]: step1 13.57 us -> 15.73 us
- main-n50000 separate, crafterSub move one element [1000 readers]: step1 36.43 us -> 38.89 us
