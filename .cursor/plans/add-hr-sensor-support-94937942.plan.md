<!-- 94937942-01ab-4b16-8719-e0ee09de6513 ad15ed12-9925-4e76-b238-2ce22c3a19a5 -->

# Add FTMS Heart Rate Sensor Support

## Architecture Overview

The implementation will:

- Create a standalone BLE Heart Rate client module using standard Heart Rate Service (0x180D)
- Support multiple simultaneous BLE connections (confirmed by Web Bluetooth API)
- Merge HR data into telemetry for UI display only
- Keep HR data separate from ANT+ broadcasting (already confirmed ANT+ mapper doesn't include HR)

## Key Files to Modify

**New files:**

- `src/features/heartrate/ble.ts` - Heart rate BLE client
- `src/features/heartrate/parser.ts` - Parse HR measurement data
- `src/features/heartrate/parser.test.ts` - Parser tests
- `src/frontend/components/HeartRateButton.tsx` - UI button component

**Modified files:**

- `src/App.tsx` - Add HR state, connection handlers, and telemetry merging
- `src/features/common/telemetry.ts` - Add telemetry merger function
- `src/features/index.ts` - Export new HR client
- `src/frontend/components/index.ts` - Export HeartRateButton

## Implementation Details

### 1. Heart Rate BLE Client

Create `src/features/heartrate/ble.ts` using `BluetoothRowingClientBase` pattern:

- Service UUID: 0x180D (Heart Rate Service)
- Characteristic UUID: 0x2A37 (Heart Rate Measurement)
- Emit HR updates via callback
- Handle connection/disconnection

### 2. HR Data Parser

Standard BLE Heart Rate Measurement format (byte 0 = flags, byte 1+ = HR value):

- Flags bit 0: 0=uint8 HR, 1=uint16 HR
- Parse heart rate in BPM
- Handle optional fields (energy expended, RR intervals) by ignoring them

### 3. UI Integration in App.tsx

Add state:

- `hrClient` ref
- `hrStatus` state (disconnected/connecting/connected)
- `latestHeartRate` state (number | null)

Add handlers:

- `onHrConnect()` - Connect to HR sensor
- `onHrDisconnect()` - Disconnect and clear HR value
- In `onTelemetry` callback, merge HR into telemetry: `{ ...t, heartRateBpm: latestHeartRate ?? undefined }`
- Pass merged telemetry to both UI and ANT+ (ANT+ mapper already ignores heartRateBpm field)

### 5. Heart Rate Button

Create button component similar to `AntButton.tsx` with heart icon SVG, place next to ANT+ button in control bar.

## Testing Strategy

**Tests to write:**

- `heartrate/parser.test.ts` - Parse various HR measurement formats
- Manual testing: Connect HR sensor, verify UI shows HR, verify ANT+ doesn't broadcast HR

### To-dos

- [ ] Create HR measurement parser with tests (TDD: write test first, then implementation)
- [ ] Create Heart Rate BLE client using BluetoothRowingClientBase pattern
- [ ] Add mergeTelemetryWithHeartRate function to telemetry.ts
- [ ] Create HeartRateButton component with heart icon
- [ ] Integrate HR sensor into App.tsx: state, handlers, and telemetry merging
- [ ] Update feature and component exports to include HR functionality
