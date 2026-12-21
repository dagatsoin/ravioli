
### apply (n = 2 000, one process per mode)

| | none | warm | interleave |
|---|---|---|---|
| bailouts | 76 | 144 | 171 |
| distinct functions | 41 | 73 | 83 |
| pub | 1 | 1 | 1 |
| link | 4 | 8 | 10 |
| $check | 3 | 4 | 6 |
| fromWire | 3 | 4 | 3 |
| slotFromWire | 1 | 1 | 2 |
| fieldOf | 0 | 3 | 4 |
| path | 1 | 1 | 1 |
| setLink | 0 | 0 | 1 |
| emit | 1 | 1 | 1 |
| emitLeaves | 1 | 2 | 2 |
| emitTree | 1 | 3 | 3 |
| keysChanged | 0 | 0 | 1 |
| get | 1 | 1 | 1 |
| set | 1 | 2 | 3 |

none: kinds deopt-eager 76; top reasons wrong map 49, Insufficient type feedback for generic named access 19, wrong name 3, Insufficient type feedback for compare operation 2; top functions prepare 5, applyPatches 5, link 4, putSlot 3, $check 3, bump 3, computeChanged 3, fromWire 3

warm: kinds deopt-eager 144; top reasons wrong map 93, Insufficient type feedback for generic named access 25, not a Smi 12, wrong name 4; top functions link 8, applyPatches 7, computeChanged 6, prepare 6, putSlot 5, leaf 5, insertCell 4, $check 4

interleave: kinds deopt-eager 171; top reasons wrong map 121, Insufficient type feedback for generic named access 23, not a Smi 13, wrong name 4; top functions link 10, computeChanged 7, prepare 7, applyPatches 6, $check 6, insertCell 5, putSlot 5, leaf 5

### inv-main (n = 2 000, one process per mode)

| | none | warm | interleave |
|---|---|---|---|
| bailouts | 22 | 94 | 114 |
| distinct functions | 18 | 62 | 74 |
| pub | 0 | 1 | 1 |
| link | 0 | 4 | 6 |
| $check | 1 | 3 | 4 |
| fieldOf | 0 | 3 | 3 |
| path | 1 | 1 | 1 |
| setLink | 0 | 0 | 1 |
| emit | 2 | 1 | 1 |
| emitLeaves | 0 | 2 | 2 |
| emitTree | 1 | 2 | 2 |
| keysChanged | 0 | 0 | 1 |
| set | 0 | 1 | 2 |

none: kinds deopt-eager 22; top reasons wrong map 16, wrong feedback cell 3, Insufficient type feedback for generic named access 2, Insufficient type feedback for construct 1; top functions step 2, emit 2, leaf 2, prepare 2, $check 1, bump 1, judgeRefs 1, computeChanged 1

warm: kinds deopt-eager 94; top reasons wrong map 60, Insufficient type feedback for generic named access 15, not a Smi 13, wrong name 2; top functions leaf 6, computeChanged 4, link 4, prepare 4, putSlot 4, fieldOf 3, applyPatches 3, $check 3

interleave: kinds deopt-eager 114; top reasons wrong map 78, Insufficient type feedback for generic named access 16, not a Smi 13, wrong name 2; top functions link 6, leaf 6, computeChanged 5, prepare 5, putSlot 4, $check 4, fieldOf 3, applyPatches 3

### main (n = 2 000, one process per mode)

| | none | warm | interleave |
|---|---|---|---|
| bailouts | 47 | 123 | 146 |
| distinct functions | 27 | 70 | 79 |
| pub | 0 | 1 | 1 |
| link | 2 | 6 | 8 |
| $check | 3 | 5 | 6 |
| fieldOf | 0 | 4 | 4 |
| path | 0 | 1 | 1 |
| setLink | 0 | 0 | 1 |
| emit | 0 | 1 | 1 |
| emitLeaves | 0 | 1 | 1 |
| emitTree | 0 | 1 | 1 |
| hasNet | 5 | 4 | 4 |
| keysChanged | 0 | 0 | 1 |
| get | 1 | 1 | 1 |
| set | 1 | 1 | 3 |

none: kinds deopt-eager 47; top reasons wrong map 34, Insufficient type feedback for generic named access 6, wrong feedback cell 3, wrong name 2; top functions hasNet 5, $check 3, prepare 3, computeChanged 3, step 2, leaf 2, bump 2, seal 2

warm: kinds deopt-eager 123; top reasons wrong map 83, Insufficient type feedback for generic named access 18, not a Smi 13, wrong name 4; top functions computeChanged 6, link 6, leaf 6, prepare 5, putSlot 5, $check 5, fieldOf 4, hasNet 4

interleave: kinds deopt-eager 146; top reasons wrong map 102, Insufficient type feedback for generic named access 22, not a Smi 11, wrong name 5; top functions link 8, computeChanged 7, leaf 6, $check 6, prepare 5, putSlot 5, fieldOf 4, linkAfter 4

### sub-main (n = 2 000, one process per mode)

| | none | warm | interleave |
|---|---|---|---|
| bailouts | 57 | 124 | 154 |
| distinct functions | 38 | 67 | 81 |
| pub | 1 | 0 | 1 |
| link | 4 | 8 | 10 |
| $check | 3 | 5 | 6 |
| fieldOf | 1 | 4 | 4 |
| path | 1 | 1 | 1 |
| setLink | 0 | 0 | 1 |
| emit | 1 | 1 | 1 |
| emitLeaves | 1 | 3 | 3 |
| emitTree | 1 | 3 | 3 |
| keysChanged | 0 | 0 | 1 |
| get | 1 | 1 | 1 |
| set | 1 | 1 | 3 |

none: kinds deopt-eager 57; top reasons wrong map 39, Insufficient type feedback for generic named access 11, wrong feedback cell 3, wrong name 2; top functions link 4, $check 3, prepare 3, computeChanged 3, rootStep 3, step 2, bump 2, seal 2

warm: kinds deopt-eager 124; top reasons wrong map 88, Insufficient type feedback for generic named access 17, not a Smi 10, wrong name 4; top functions link 8, computeChanged 6, leaf 6, prepare 5, putSlot 5, $check 5, fieldOf 4, emitLeaves 3

interleave: kinds deopt-eager 154; top reasons wrong map 106, Insufficient type feedback for generic named access 24, not a Smi 13, wrong name 4; top functions link 10, computeChanged 7, prepare 6, leaf 6, $check 6, putSlot 5, unlinkCell 5, fieldOf 4

### types8 (n = 2 000, one process per mode)

| | none | warm | interleave |
|---|---|---|---|
| bailouts | 11 | 87 | 103 |
| distinct functions | 10 | 59 | 67 |
| pub | 0 | 1 | 1 |
| link | 0 | 4 | 6 |
| $check | 0 | 2 | 2 |
| fieldOf | 0 | 3 | 3 |
| path | 0 | 1 | 1 |
| setLink | 0 | 0 | 1 |
| emit | 0 | 1 | 1 |
| emitLeaves | 0 | 1 | 1 |
| emitTree | 0 | 1 | 1 |
| hasNet | 1 | 1 | 1 |
| keysChanged | 0 | 0 | 1 |
| set | 0 | 1 | 2 |

none: kinds deopt-eager 11; top reasons wrong map 5, wrong feedback cell 3, wrong name 2, Insufficient type feedback for generic named access 1; top functions step 2, fromInput 1, writeSlot 1, putSlot 1, prepare 1, computeChanged 1, hasNet 1, seal 1

warm: kinds deopt-eager 87; top reasons wrong map 55, Insufficient type feedback for generic named access 14, not a Smi 12, wrong name 2; top functions computeChanged 4, link 4, prepare 4, putSlot 4, leaf 4, fieldOf 3, applyPatches 3, bump 2

interleave: kinds deopt-eager 103; top reasons wrong map 69, Insufficient type feedback for generic named access 14, not a Smi 12, wrong name 3; top functions link 6, computeChanged 5, prepare 4, putSlot 4, leaf 4, fieldOf 3, writeSlot 3, applyPatches 3
