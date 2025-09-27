# SmartRow Force Curve Analysis

## Overview

Analyzing force curve frames (x/y/z) from SmartRow recording to reverse engineer their format.

## Force Curve Sequences Found

Based on the recording data, force curve frames always appear in x→y→z sequence, representing one stroke's force curve.

### Sequence 1 (Distance ~253m)

- x: `x00253!*.02233E5`
- y: `y002533320.*$!D8`
- z: `z00253!!!!!!!!7C`

### Sequence 2 (Distance ~261m)

- x: `x00261!),.0121D9`
- y: `y002610.,*'$!!B3`
- z: `z00261!!!!!!!!7B`

### Sequence 3 (Distance ~268m)

- x: `x00268!)-/1133E6`
- y: `y002681/-*(%"!C0`
- z: `z00269!!!!!!!!83`

### Sequence 4 (Distance ~277m)

- x: `x00277!),/0123E3`
- y: `y0027720.,*'#!CA`
- z: `z00277!!!!!!!!82`

### Sequence 5 (Distance ~285m)

- x: `x00285!)-/0111E0`
- y: `y002850/-,*'%"C8`
- z: `z00286!!!!!!!!82`

### Sequence 6 (Distance ~294m)

- x: `x00294!),./000DA`
- y: `y002940.-+)'%"C5`
- z: `z00294!!!!!!!!81`

### Sequence 7 (Distance ~302m)

- x: `x00302!),./000D0`
- y: `y00302/.-,*(%"BD`
- z: `z00302!!!!!!!!77`

### Sequence 8 (Distance ~310m)

- x: `x00310!)+--.//C7`
- y: `y00310/.-,*(&#BE`
- z: `z00310!!!!!!!!76`

### Sequence 9 (Distance ~318m)

- x: `x00318!),-./0/D3`
- y: `y00318/-,+*(%"C1`
- z: `z00318!!!!!!!!7E`

### Sequence 10 (Distance ~326m)

- x: `x00326!),--../CE`
- y: `y00326/-,,*)&"C3`
- z: `z00326!!!!!!!!7D`

### Sequence 11 (Distance ~334m)

- x: `x00334!(+-.//0CF`
- y: `y00334/.-+)&"!BA`
- z: `z00334!!!!!!!!7C`

### Sequence 12 (Distance ~342-343m)

- x: `x00342!),./124DB`
- y: `y00343421/.+&!D9`
- z: `z00343!!!!!!!!7C`

### Sequence 13 (Distance ~351m)

- x: `x00351!(+-.013D4`
- y: `y00351320/-+'"D7`
- z: `z00351!!!!!!!!7B`

### Sequence 14 (Distance ~360m)

- x: `x00360!)+-./11D2`
- y: `y0036020/-,*%!CC`
- z: `z00360!!!!!!!!7B`

### Sequence 15 (Distance ~369m)

- x: `x00369!(+.0244E6`
- y: `y00369431.-*&"E0`
- z: `z00369!!!!!!!!84`

### Sequence 16 (Distance ~378-379m)

- x: `x00378!),../01DC`
- y: `y003781000/-+'EA`
- z: `z00379#!!!!!!!87`

### Sequence 17 (Distance ~387m)

- x: `x00387!),./123E3`
- y: `y0038731/.,+)%E1`
- z: `z00387!!!!!!!!84`

### Sequence 18 (Distance ~395m)

- x: `x00395!)+,-./0D4`
- y: `y003950.-,*(%"CA`
- z: `z00395!!!!!!!!83`

### Sequence 19 (Distance ~404m)

- x: `x00404!(*+,-./C4`
- y: `y004040//-,*'"CB`
- z: `z00404!!!!!!!!7A`

### Sequence 20 (Distance ~412m)

- x: `x00412!')*+,--BB`
- y: `y00412-,+*(&#!B0`
- z: `z00412!!!!!!!!79`

## Patterns Observed

### Frame Structure

All frames follow the pattern: `[type][distance][data][checksum]`

### Distance Field

- Positions 1-5: Distance in meters (matches other frame types)
- Distance increments roughly every 8-10 meters (stroke length)

### Data Section Analysis

#### X Frames (First part)

- Always start with `!` at position 6
- Followed by 8-9 characters of varying symbols
- Characters include: `*`, `.`, `,`, `-`, `/`, `(`, `)`, `+`, `'`, numbers, letters

#### Y Frames (Second part)

- Variable content, often starting with numbers or symbols
- Contains mix of numbers, symbols, and punctuation
- Length varies but typically 8-10 characters before checksum

#### Z Frames (Third part)

- Almost always contain mostly `!` characters: `!!!!!!!!`
- Occasionally different (e.g., `#!!!!!!!` in sequence 16)
- Suggests this might be padding or end-of-curve marker

### Checksum

- Last 2-3 characters appear to be hex checksum
- Format: 2 hex digits (e.g., `7C`, `B3`, `E6`)

## Hypothesis

The force curve appears to be encoded as:

1. **X frame**: First segment of force samples (catch phase)
2. **Y frame**: Second segment of force samples (drive phase)
3. **Z frame**: Third segment of force samples (finish/recovery phase)

The encoding likely uses:

- Custom character mapping for force values
- Possibly compressed or delta-encoded values
- Z frame might be mostly empty/padding for shorter strokes

## Next Steps

1. Analyze character frequency and patterns
2. Look for correlation with stroke metrics (power, stroke length)
3. Attempt to decode the character mapping
4. Create test parser based on findings
