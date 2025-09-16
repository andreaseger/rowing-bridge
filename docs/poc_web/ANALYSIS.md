# PoC Analysis: FTMS BLE, SmartRow BLE, and ANT+ Broadcaster

This document extracts the critical implementation details from the browser PoCs to guide the production web app and backend bridge.

## FTMS BLE PoC (docs/poc_web/ftms_ble.html)

- Service and characteristics
  - FTMS Service: `0x1826`
  - Rowing Machine Data characteristic: `0x2AD1`
  - Fitness Machine Control Point characteristic: `0x2AD9` (optional)
  - Device Information Service: `0x180A` (optional; manufacturer/model/fw/hw/sn)
- Connection flow
  - `navigator.bluetooth.requestDevice({ filters: [{ services: [0x1826] }], optionalServices: [0x180A] })`
  - `server.getPrimaryService(0x1826)` → get `0x2AD1`, start notifications → parse packets
  - Try `0x2AD9` (Control Point) if present
  - UI controls: Start sends `Request Control (0x00)` then `Start/Resume (0x07)`; Stop sends `Stop/Pause (0x08)`
  - Reconnect flow supports `navigator.bluetooth.getDevices()` with exponential backoff; optional wake lock when connected
- Rowing Machine Data packet parsing (units)
  - Flags: bitfield for optional fields (AverageStrokeRate, TotalDistance, InstantaneousPace, AveragePace, InstantaneousPower, AveragePower, Resistance, Energy, HeartRate, MET, ElapsedTime, RemainingTime)
  - Common fields:
    - `strokeRateSpm = uint8 / 2` (0.5 spm units)
    - `strokeCount = uint16`
  - Optionals if flags present:
    - `avgStrokeRateSpm = uint8 / 2`
    - `totalDistanceMeters = uint24` (little-endian)
    - `instantaneousPace_s_per_500m = uint16 / 10`
    - `averagePace_s_per_500m = uint16 / 10`
    - `instantaneousPowerWatts = int16`
    - `averagePowerWatts = int16`
    - `resistanceLevel = int16`
    - `totalEnergy_kcal = uint16`, `energyPerHour_kcal = uint16`, `energyPerMinute_kcal = uint8`
    - `heartRate_bpm = uint8`
    - `met = uint8 / 10`
    - `elapsedTime_s = uint16`
    - `remainingTime_s = uint16`
- Practical notes
  - Some FTMS devices require taking control to emit full data; others stream regardless
  - iOS browsers don’t support Web Bluetooth; use desktop Chrome/Edge or Android Chrome
  - The PoC maintains packet count, last update timestamp, and exposes raw hex + parsed JSON for debugging

## SmartRow BLE PoC (docs/poc_web/smartrow.html)

- Custom service/characteristics (reverse engineered)
  - Service: `00001234-0000-1000-8000-00805f9b34fb`
  - Write characteristic: `00001235-0000-1000-8000-00805f9b34fb`
  - Data characteristic: `00001236-0000-1000-8000-00805f9b34fb`
  - Generic Access `0x1800` and Device Information `0x180A` read best-effort
- Connection and handshake
  - `navigator.bluetooth.requestDevice({ filters: [{ namePrefix: "SmartRow" }], optionalServices: [custom, 0x1800, 0x180A] })`
  - Start notifications on DATA; start heartbeat: send `0x24` every 1s
  - Send Reset sequence shortly after connect: `[0x0D, 0x56, 0x40, 0x0D]` (CR 'V' '@' CR)
  - SmartRow V3 detection:
    - If event contains `V3.00`, send `0x23` (kickstart)
    - If event contains `KEYLOCK...`, compute challenge response and write it back (see PoC function `calculateChallengeResponse`)
    - V3 “decrypt”: for chars 1..5, `(char & 0x0F) | 0x30`
- Notification payloads and parsing
  - ASCII event frames starting with a type letter:
    - `a`: total distance (m, 5 digits); total kcal (4 digits)
    - `b`: total distance; work (J, 1 decimal across 4 digits); stroke length (cm, 3 digits)
    - `c`: total distance; watts (3 digits); average watts (5 digits, 1 decimal)
    - `d`: total distance; stroke rate (2 digits, spm = value*2 unless halted); total strokes (4 digits)
    - `e`: total distance; pace_inst (mm:ss -> seconds); speed (derived: `500*100/pace_inst` cm/s or 0 when halted); pace_avg (mm:ss)
    - `f`: total distance; optional force (N, 4 digits) on non-V3; activity state: `'!'` indicates halt/full stop, otherwise running
  - Runtime-derived
    - `elapsedtime` is tracked based on start/stop events (not directly sent by SmartRow); resets/halts affect computation
    - `smartRowHalt` zeroes some metrics while halted
- Data fields gathered (WRValues)
  - `stroke_rate` (spm), `total_strokes`, `total_distance_m`, `pace_inst` (s/500m), `speed` (cm/s), `watts`, `watts_avg`, `total_kcal`, `pace_avg` (s/500m), `work` (J), `stroke_length` (cm), `force` (N, not V3), `elapsedtime` (s)

## ANT+ Broadcaster PoC (docs/poc_web/ant.html)

- Transport and device
  - WebUSB with known ANT USB dongle IDs (Dynastream/ANT+): `0x0fcf` with PIDs `0x1006, 0x1008, 0x1009, 0x1011`
  - Bulk in/out endpoints discovered dynamically; custom ANT frame builder with XOR checksum
  - 4 Hz broadcast cadence (period 8192)
- Channel setup (master FE Rower)
  - `SYSTEM_RESET` → `SET_NETWORK_KEY` (8 bytes) → `ASSIGN_CHANNEL (master)`
  - `SET_CHANNEL_ID` with device number (u16 LE), device type `0x11` (FE), transmission type `0x05`
  - `SET_CHANNEL_RF_FREQ` to 2457 MHz (57), `SET_CHANNEL_PERIOD` to 8192, optional `SET_TX_POWER`
  - `OPEN_CHANNEL` and begin periodic `BROADCAST_DATA`
- Pages implemented and schedule
  - Main pages:
    - Page 16: General FE Data (elapsed 0.25s ticks, distance m, speed 0.001 m/s, HR, FE state in high nibble)
    - Page 22: Rower Specific (stroke count, cadence spm, instantaneous power W, FE state)
    - Page 17: General Settings (stroke length 0.01 m, resistance 0.5% steps)
  - Common pages:
    - Page 80: Manufacturer’s Identification (manuf ID, product ID)
    - Page 81: Product Information (SW revs, 32-bit serial)
    - Page 54: FE Capabilities (non-controllable rower; all control bits clear)
  - Schedule (4 Hz): initial identity front-load (16 → 80 → 81), then cyclic pattern `[16,16,22,17,16,16,22,17]` with periodic common pages (80, 81) at spec intervals
  - Handles Request Data Page (70): responds by injecting 80/81/54 when requested
- Model/state and encoding details
  - FE Types: ROWER = 22; FE States: ASLEEP=1, READY=2, IN_USE=3, FINISHED=4
  - State nibble: high nibble of Byte7 carries FE state (with lap toggle bit)
  - Units/rollovers:
    - Page 16: elapsed (0.25 s ticks, Byte2 rollover 256→64s), distance (Byte3 rollover 256 m), speed (0.001 m/s or 0xFFFF invalid), HR (0..254, 255 invalid)
    - Page 22: stroke count Byte rollover (0..255), cadence spm (0..254, 255 invalid), power W (u16, 65535 invalid)
    - Page 17: stroke length 0.01 m (0xFF invalid), resistance 0.5% units (1..200 valid; 0 treated as 0%)
  - Lap toggle: sets bit 3 of state nibble; UI button flips this for testing
  - Device identity: use stable device number for watch pairing; manuf/product IDs arbitrary for MVP

## Unified Telemetry Mapping (recommended)

- Canonical fields (per-sample):
  - `timestamp_ms`, `strokeRate_spm`, `strokeCount`, `distance_m`, `pace_s_500m`, `power_w`, `avgPower_w?`, `avgPace_s_500m?`, `heartRate_bpm?`, `energy_total_kcal?`, `energy_per_hour_kcal?`, `energy_per_min_kcal?`, `met?`, `elapsedTime_s?`, `remainingTime_s?`, `resistance?`, `strokeLength_m?`, `speed_ms?`
- FTMS → Unified
  - strokeRate: `uint8/2`
  - strokeCount: `uint16`
  - distance: `uint24 m`
  - pace inst/avg: `uint16/10 s/500m`
  - power inst/avg: `int16 W`
  - resistance: `int16`
  - energy fields as given; HR `uint8`; MET `u8/10`; elapsed/remaining `u16 s`
  - speed_ms can be derived from pace: `speed_ms ≈ 500 / pace_s_500m` when pace present
- SmartRow → Unified
  - strokeRate_spm: from `d` frame (value*2 unless halted)
  - strokeCount: total_strokes
  - distance_m: total_distance_m
  - pace_s_500m: `e` frame mm:ss → seconds
  - power_w: `c` frame watts
  - avgPower_w: `c` frame watts_avg
  - energy_total_kcal: `a` frame total_kcal
  - strokeLength_m: stroke_length (cm → m)
  - speed_ms: compute from pace or `speed (cm/s) / 100`
  - elapsedTime_s: internal tracker from PoC (careful when formalizing)
  - force N present only non-V3; can be ignored for unified MVP
- Backend ANT+ Encoding (from unified)
  - Page16: elapsed (s→ticks), distance (m→byte with rollover), speed (ms→0.001 m/s), HR
  - Page22: stroke count (accum, 0..255), cadence spm, power W
  - Page17: stroke length (m→0.01 m), resistance (%→0.5% units)
  - FE State mapping: app start→IN_USE, stop→FINISHED, idle→READY

## Control Semantics

- FTMS Control Point: `0x00` Request Control → `0x07` Start/Resume → `0x08` Stop/Pause
- SmartRow: no explicit start/stop; heartbeat `0x24`, reset sequence `[0x0D,0x56,0x40,0x0D]`; `'!'` in `f` frame indicates halt; track session state on client
- ANT+ FE state: broadcast READY/IN_USE/FINISHED accordingly; lap toggle optional

## Implementation Considerations

- Browser support: Web Bluetooth is Chrome/Edge desktop and Android only; WebUSB limited similarly; iOS unsupported
- Reconnect: FTMS PoC shows `getDevices`-based restore and exponential retry; replicate in production
- Secrets: ANT+ network key must not be public; load from env; device number should be stable per environment
- Units and rollovers: ANT rollovers on 0.25s ticks, 256 m distance, 8-bit stroke count; ensure server maintains accumulators
- Validation: adopt JSON Schema for the unified telemetry to validate on client and server

## Next Steps

- Extract pure parsing adapters from PoCs (FTMS DataView, SmartRow ASCII frames) with unit tests
- Define unified telemetry JSON Schema and control message contracts (AsyncAPI)
- Implement backend encoders for ANT+ pages 16/17/22/80/81/54
- Document error handling, reconnect strategies, and unsupported-browser UX
