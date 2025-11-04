# SmartRow Recording Analysis Tool

## Overview

The SmartRow Recording Analysis Tool is a comprehensive script designed to analyze SmartRow recordings and validate/extend the force curve reverse engineering. This tool is essential for detecting new character ranges, force patterns, and ensuring our parsing implementation remains accurate as new recordings are made.

## Why This Tool is Important

The SmartRow force curve protocol was reverse engineered from limited data. As you create new recordings with different:

- **Intensity levels** (higher forces may reveal new characters)
- **Stroke rates** (faster rowing may show different patterns)
- **Session lengths** (longer sessions may capture edge cases)
- **Rowing styles** (different techniques may produce different force curves)

...this tool helps detect when our understanding needs to be extended.

## Features

### 🔍 **Character Range Detection**

- Identifies all ASCII characters used in force curve frames
- Detects when new characters appear beyond the known range (ASCII 33-68)
- Maps characters to force values and highlights gaps

### 📊 **Force Curve Analysis**

- Analyzes force curve shape characteristics
- Calculates peak forces, positions, and stroke patterns
- Validates that curves look realistic (smooth, bell-shaped)

### 🔄 **Recording Comparison**

- Compares new recordings with existing ones
- Identifies newly discovered characters or patterns
- Tracks improvements in data coverage

### 📄 **Report Generation**

- Creates detailed markdown reports
- Includes character frequencies, force analysis, and recommendations
- Perfect for documentation and sharing findings

## Usage

### Basic Analysis

```bash
bun scripts/analyze-smartrow-recording.ts path/to/recording.json
```

### Verbose Output (Detailed Analysis)

```bash
bun scripts/analyze-smartrow-recording.ts recording.json -v
```

### Compare with Existing Recording

```bash
bun scripts/analyze-smartrow-recording.ts new.json -c old.json
```

### Generate Analysis Report

```bash
bun scripts/analyze-smartrow-recording.ts recording.json -o report.md
```

### Combined Analysis

```bash
bun scripts/analyze-smartrow-recording.ts new-recording.json -v -c src/tests/recordings/smartrow-raw-2025-09-25T21-51-55-634Z.json -o analysis-report.md
```

## Command Line Options

| Option                 | Description                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------- |
| `-v, --verbose`        | Show detailed analysis including individual stroke shapes and character frequencies |
| `-c, --compare <file>` | Compare with an existing recording to identify new characters/patterns              |
| `-o, --output <file>`  | Save detailed analysis report to markdown file                                      |
| `--extended-range`     | Check for characters beyond known range (default: true)                             |
| `-h, --help`           | Show help message with usage examples                                               |

## Sample Output

### Normal Output (No Issues)

```
🔍 Analyzing SmartRow recording: new-session.json
📁 Recording info:
   Duration: 112.2s, 31 strokes
🔤 ASCII 33-68 (36 values)
🏋️ Peak force: 23.4 (10-35)
🚣 21.5 spm
✅ Within known range
```

### Extended Range Detected

```
🔍 Analyzing SmartRow recording: high-intensity.json
📁 Recording info:
   Duration: 180.5s, 45 strokes
🔤 ASCII 33-72 (40 values)
🚨 EXTENDED RANGE: 4 new characters!
   'E' = ASCII 69 = force value 36
   'F' = ASCII 70 = force value 37
   'G' = ASCII 71 = force value 38
   'H' = ASCII 72 = force value 39

🎯 NEXT STEPS:
   1. Update parser character range to ASCII 33-72
   2. Update force value range to 0-39
   3. Run tests to ensure compatibility
   4. Try rowing at even higher intensity to find maximum range
```

## When to Run Analysis

### 🏃‍♂️ **After High-Intensity Sessions**

If you've been rowing harder than previous recordings, run analysis to check for new force levels.

### 📈 **After Different Stroke Rates**

Very fast or very slow stroke rates might reveal different character patterns.

### ⏱️ **After Long Sessions**

Extended sessions may capture edge cases not seen in shorter recordings.

### 🆕 **After Firmware Updates**

SmartRow firmware updates might change the protocol - validate with analysis.

### 🔧 **Before Parser Updates**

Always analyze new recordings before updating the parser to understand what needs to change.

## Integration with Development Workflow

### Step 1: Record New Session

Create a new SmartRow recording during your workout.

### Step 2: Run Analysis

```bash
# Quick check
bun scripts/analyze-smartrow-recording.ts new-recording.json

# Detailed analysis with comparison
bun scripts/analyze-smartrow-recording.ts new-recording.json -v -c src/tests/recordings/smartrow-raw-2025-09-25T21-51-55-634Z.json -o analysis-report.md
```

### Step 3: Review Results

- ✅ **No new characters**: Continue with existing implementation
- 🚨 **Extended range detected**: Update parser and run tests

### Step 4: Update Implementation (if needed)

If new characters are found:

1. Update `charToForceValue()` function in `parser.ts`
2. Update documentation with new range
3. Run full test suite
4. Update force curve analysis limits

### Step 5: Add to Test Suite

Move significant recordings to `src/tests/recordings/` for regression testing.

## Examples from Real Analysis

### Original Recording (Conservative Range)

```
📊 Character Analysis:
   Range: ASCII 33-52 (20 values)
   Characters: ! " # $ % & ' ( ) * + , - . / 0 1 2 3 4
   🏋️ Peak force: 16.2 (range: 12-19)
```

### New Recording (Extended Range)

```
📊 Character Analysis:
   Range: ASCII 33-68 (36 values)
   Characters: ! " # $ % & ' ( ) * + , - . / 0 1 2 3 4 5 6 7 8 9 : ; < = > ? @ A B C D
   🏋️ Peak force: 23.4 (range: 10-35)
   🆕 New characters found: 5 6 7 8 9 : ; < = > ? @ A B C D
```

This analysis revealed that our original reverse engineering was incomplete, leading to the corrected implementation.

## Technical Details

### Character Mapping Logic

```typescript
function charToForceValue(char: string, extendedRange = true): number {
  const ascii = char.charCodeAt(0);
  if (extendedRange && ascii >= 33 && ascii <= 68) {
    return ascii - 33; // Current known range: ! to D (0-35)
  } else if (!extendedRange && ascii >= 33 && ascii <= 52) {
    return ascii - 33; // Original range: ! to 4 (0-19)
  }
  return 0;
}
```

### Force Curve Validation

The tool validates force curves by checking:

- **Peak position**: Should be in middle of stroke (positions 4-10)
- **Peak force**: Should be > 0 and reasonable for the range
- **Curve shape**: Should be roughly bell-shaped, not jagged
- **Sample count**: Should be consistent (typically 15-16 samples)

### Exit Codes

- **0**: Analysis successful, no action needed
- **1**: Extended range detected - parser update required

## Future Enhancements

Potential improvements to the analysis tool:

- **Protocol version detection** (if SmartRow changes protocol)
- **Force curve smoothness scoring** (detect noisy data)
- **Automatic parser update suggestions** (generate code diffs)
- **Integration with CI/CD** (automatic analysis of new recordings)
- **Performance metrics** (stroke power, efficiency calculations)

## Troubleshooting

### "Cannot load recording file"

- Check file path is correct
- Ensure file is valid JSON
- Verify it's a SmartRow recording (has `x`, `y`, `z` frames)

### "No sequences found"

- Recording may be too short
- Check if it contains force curve frames (`x`, `y`, `z`)
- Verify SmartRow was providing force curve data during recording

### "Analysis failed"

- Check if recording file is corrupted
- Ensure sufficient disk space for analysis
- Try with `--verbose` flag for more detailed error information

This tool ensures our SmartRow force curve implementation stays accurate and complete as new data becomes available!
