## SmartRow Protocol (Observed)

Frame types (ASCII first char) and field layout, based on observed device output and PoCs.

- ENERGY_KCAL_MESSAGE (`a`)
  - distance: chars [1,6) — cumulative meters (decimal)
  - kcal: chars [6,10) — total energy (kcal)

- WORK_STROKE_LENGTH_MESSAGE (`b`)
  - distance: [1,6)
  - work: [7,11) — 0.1 J resolution (divide by 10)
  - stroke_length: [11,14) — centimeters

- POWER_MESSAGE (`c`)
  - distance: [1,6)
  - watts: [6,9) — instantaneous (zero when halted)
  - watts_avg: [9,14) — 0.1 W resolution (divide by 10)

- STROKE_RATE_STROKE_COUNT_MESSAGE (`d`)
  - distance: [1,6)
  - stroke_rate: [6,8) — half-spm units (multiply by 2)
  - total_strokes: [9,13)

- PACE_MESSAGE (`e`)
  - distance: [1,6)
  - pace (instant): [6,7) minutes + [7,9) seconds — s/500m
  - pace_avg: [9,10) minutes + [10,12) seconds — s/500m average
  - Derived speed (cm/s) = floor((500*100)/pace_s)

- FORCE_MESSAGE (`f`)
  - distance: [1,6)
  - force: [7,11) — present on non-V3 devices

- FORCE CURVE MESSAGES (fully implemented)
  - FIRST_PART_FORCE_CURVE_MESSAGE (`x`)
    - distance: [1,6) — cumulative meters
    - force_data: [7,-2) — 7 force samples (catch/early drive phase)
    - Always starts with `!` after distance field
  - SECOND_PART_FORCE_CURVE_MESSAGE (`y`)
    - distance: [1,6) — cumulative meters  
    - force_data: [6,-2) — 8 force samples (drive/finish phase)
  - THIRD_PART_FORCE_CURVE_MESSAGE (`z`)
    - distance: [1,6) — cumulative meters
    - padding: [6,-2) — usually `!!!!!!!!` (recovery phase)
  - Force samples encoded as ASCII chars 33-52 mapping to values 0-19
  - Complete x→y→z sequence represents one stroke's force curve (15 samples total)
  - See [Force Curve Parsing Documentation](../smartrow-force-curve-parsing.md) for details

Notes:
- Some frames include trailing checksum-like suffixes (e.g., space + 2 hex chars). We strip these and normalize spaces within numeric fields to zero during parsing.
- SmartRow V3: payload after first char may be obfuscated; `parseV3Decrypt` maps chars 1..5 to digit-nibbles before normal parsing.
- Halt detection: `f` frames include an exclamation mark `!` when halted; we zero certain instantaneous metrics during halt.


