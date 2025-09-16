# SmartRow Manual Test Cases

These test cases cover flows requiring real hardware (SmartRow BLE). Execute on Chrome/Edge desktop or Android Chrome with Web Bluetooth enabled.

## Prerequisites

- SmartRow device powered on and advertising
- ANT+/other apps not connected to SmartRow
- Chrome/Edge desktop or Android Chrome with Web Bluetooth
- Run dev server: `bun --hot src/index.tsx`

## Test Cases

### 1. Discover and Connect

- Steps:
  1. Open the app in the browser.
  2. Click "Connect SmartRow".
  3. Select your SmartRow device from chooser.
- Expected:
  - Status changes: requesting-device → connecting → connected
  - Log shows RX frames within a few seconds

### 2. Heartbeat and Reset

- Steps:
  1. After connection, wait ~3 seconds.
- Expected:
  - Heartbeat sends 0x24 bytes every 1s (implicit; observe device not timing out)
  - Reset sequence is sent once (logged implicitly by incoming activity shortly after)

### 3. V3 Initialization

- Steps:
  1. If device is V3, observe initial frames containing `V3.00` or `KEYLOCK`.
- Expected:
  - On `V3.00`, app sends `0x23` once.
  - On `KEYLOCK...`, app computes and writes challenge response, then data begins.

### 4. Live Data Parsing

- Steps:
  1. Row lightly for 30–60 seconds.
- Expected:
  - Values update: `stroke_rate`, `total_strokes`, `total_distance_m`, `watts`, `pace_inst`, `pace_avg`.
  - `speed` correlates with pace: `speed ≈ floor((500*100)/pace_inst)`.

### 5. Halt Detection

- Steps:
  1. Stop rowing until device indicates halt/full stop.
- Expected:
  - `stroke_rate` and `watts` drop to 0 while halted.
  - Other totals remain stable.

### 6. Disconnect

- Steps:
  1. Click "Disconnect".
- Expected:
  - Status becomes `disconnected`.
  - Notifications stop without page errors.

### 7. Auto-Reconnect (if supported by browser)

- Steps:
  1. After successful connection, refresh page, then call internal reconnect (optional future UI).
  2. Toggle SmartRow power off/on.
- Expected:
  - Client attempts exponential backoff reconnect via `navigator.bluetooth.getDevices()`.
  - Upon device availability, status becomes `reconnected` and values resume updating.

## Notes

- Web Bluetooth is not supported on iOS Safari.
- If permission issues occur, clear site permissions and retry.
- Keep the browser tab in foreground; some platforms throttle background timers.
