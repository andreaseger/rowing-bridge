# SmartRow Force Curve Edge Cases - Manual Test Cases

## Overview

These test cases should be performed with real SmartRow hardware to validate force curve parsing under various edge conditions that may not be present in existing recordings.

## Test Case 1: Very Light Strokes / Low Force

**Objective**: Test force curve parsing with minimal force application

**Setup**:

- Connect to SmartRow device
- Row with very light pressure (barely moving the handle)
- Record 10-15 very light strokes

**Expected Behavior**:

- Force curves should still be generated
- Most force values should be 0-3 range (!, ", #, $)
- Z frames should still contain padding
- No parsing errors or crashes

**Validation**:

- All x/y/z sequences complete successfully
- Force values are consistently low but not all zero
- Peak forces occur in expected positions (mid-stroke)

---

## Test Case 2: Maximum Force Strokes

**Objective**: Test force curve parsing with maximum force application

**Setup**:

- Connect to SmartRow device
- Row with maximum sustainable force
- Record 10-15 very hard strokes

**Expected Behavior**:

- Force curves reach higher values (approaching 19 = '4' character)
- Clear force curve shape with high peaks
- No data corruption or overflow

**Validation**:

- Peak forces reach 15-19 range
- Force curves maintain proper shape
- No invalid characters outside ASCII 33-52 range

---

## Test Case 3: Rapid Stroke Rate

**Objective**: Test force curve parsing at high stroke rates (>30 spm)

**Setup**:

- Connect to SmartRow device
- Row at very high stroke rate (35+ spm if possible)
- Record 20+ rapid strokes

**Expected Behavior**:

- All force curve sequences complete despite rapid timing
- No dropped or incomplete x/y/z sequences
- Stroke timing intervals are consistent

**Validation**:

- Force curve count matches expected stroke count
- No incomplete sequences in `latest_force_curves`
- Timing intervals are reasonable for high stroke rate

---

## Test Case 4: Very Slow Stroke Rate

**Objective**: Test force curve parsing at very low stroke rates (<15 spm)

**Setup**:

- Connect to SmartRow device
- Row at very slow, deliberate pace (10-12 spm)
- Record 10+ slow strokes with long pauses

**Expected Behavior**:

- Force curves still parse correctly with long intervals
- No timeout issues or sequence corruption
- Extended recovery phases handled properly

**Validation**:

- All strokes captured despite long intervals
- Z frames consistently show padding pattern
- No sequence state corruption between strokes

---

## Test Case 5: Interrupted Strokes

**Objective**: Test parsing when strokes are interrupted mid-stroke

**Setup**:

- Connect to SmartRow device
- Start several strokes but stop/reverse mid-stroke
- Include partial strokes, false starts, and incomplete drives

**Expected Behavior**:

- Incomplete strokes may generate partial or no force curves
- Parser should handle incomplete sequences gracefully
- No crashes or state corruption

**Validation**:

- Parser continues working after interrupted strokes
- No invalid force curve data generated
- Subsequent complete strokes parse correctly

---

## Test Case 6: Device Reconnection During Stroke

**Objective**: Test force curve parsing across connection interruptions

**Setup**:

- Connect to SmartRow device
- Start rowing session
- Disconnect/reconnect device during active rowing
- Continue rowing after reconnection

**Expected Behavior**:

- Incomplete sequences at disconnection are discarded
- Force curve parsing resumes cleanly after reconnection
- No state corruption or invalid data

**Validation**:

- First complete x/y/z sequence after reconnection works
- No residual state from pre-disconnection sequences
- Force curve history resets appropriately

---

## Test Case 7: Extended Session (Fatigue Testing)

**Objective**: Test force curve parsing during long rowing sessions

**Setup**:

- Connect to SmartRow device
- Row for extended period (30+ minutes)
- Maintain steady pace throughout session

**Expected Behavior**:

- Force curve parsing remains stable throughout session
- Memory usage stays bounded (10 stroke history limit)
- No performance degradation over time

**Validation**:

- Force curve quality remains consistent
- Memory usage doesn't grow unbounded
- No parsing errors after extended runtime

---

## Test Case 8: Mixed Stroke Patterns

**Objective**: Test parsing with varied stroke patterns in single session

**Setup**:

- Connect to SmartRow device
- Perform varied workout:
  - 5 light strokes
  - 5 maximum effort strokes
  - 5 rapid strokes
  - 5 slow strokes
  - 5 normal strokes

**Expected Behavior**:

- All stroke types parse correctly
- Force curve characteristics match stroke intensity
- No parsing issues with rapid pattern changes

**Validation**:

- Force curves reflect stroke intensity variations
- Peak forces correlate with effort level
- All sequences complete successfully

---

## Test Case 9: Firmware Version Variations

**Objective**: Test force curve parsing across different firmware versions

**Setup**:

- Test with multiple SmartRow devices if available
- Note firmware versions for each device
- Record identical stroke patterns on each device

**Expected Behavior**:

- Force curve parsing works consistently across firmware versions
- Character encoding remains consistent
- Frame structure is stable

**Validation**:

- Same stroke patterns produce similar force curves
- No firmware-specific parsing issues
- Character encoding maps correctly for all versions

---

## Test Case 10: Environmental Interference

**Objective**: Test parsing robustness under interference conditions

**Setup**:

- Connect to SmartRow device
- Introduce potential interference:
  - Multiple Bluetooth devices nearby
  - WiFi congestion
  - Physical obstructions
- Record strokes during interference

**Expected Behavior**:

- Force curve parsing continues despite interference
- Corrupted frames are handled gracefully
- Connection stability doesn't affect parsing logic

**Validation**:

- Force curves parse correctly when frames are received
- No crashes from corrupted or partial frames
- Parser state remains consistent

---

## Recording Instructions

For each test case:

1. **Start Recording**: Use SmartRow recorder functionality
2. **Document Conditions**: Note stroke count, timing, force levels
3. **Save with Descriptive Name**:
   - Format: `smartrow-force-curve-[test-case]-[date].json`
   - Example: `smartrow-force-curve-light-strokes-2025-01-15.json`
4. **Include Metadata**: Document test conditions in recording notes

## Analysis Checklist

After each recording:

- [ ] All expected x/y/z sequences present
- [ ] Force values within expected range (0-19)
- [ ] No invalid characters outside ASCII 33-52
- [ ] Force curve shapes match stroke characteristics
- [ ] Timing intervals are reasonable
- [ ] No parser errors or crashes
- [ ] Memory usage stays bounded
- [ ] Stroke count matches expectations

## Priority Test Cases

**High Priority** (test first):

1. Very Light Strokes - validates low-force parsing
2. Maximum Force Strokes - validates high-force parsing
3. Rapid Stroke Rate - validates timing robustness

**Medium Priority**: 4. Very Slow Stroke Rate - validates long intervals 5. Mixed Stroke Patterns - validates varied conditions 6. Extended Session - validates stability

**Low Priority** (if time permits): 7. Interrupted Strokes - validates error handling 8. Device Reconnection - validates state management 9. Firmware Variations - validates compatibility 10. Environmental Interference - validates robustness

## Expected Outcomes

These test cases should help identify:

- Edge cases in force curve encoding
- Timing-related parsing issues
- Memory or performance problems
- Firmware compatibility issues
- Error handling robustness

Any issues found should be documented and addressed in the force curve parser implementation.
