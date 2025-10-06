# SmartRow Protocol Specification

## Overview

The SmartRow protocol is a custom binary protocol used for communication between SmartRow rowing devices and client applications over Bluetooth Low Energy (BLE). The protocol transmits real-time rowing telemetry data in structured frames, each containing specific rowing metrics.

## Protocol Characteristics

### BLE Service Configuration

- **Service UUID**: `00001234-0000-1000-8000-00805f9b34fb`
- **Write Characteristic UUID**: `00001235-0000-1000-8000-00805f9b34fb`
- **Data Characteristic UUID**: `00001236-0000-1000-8000-00805f9b34fb`

### Device Discovery

SmartRow devices are discovered by filtering BLE devices with names starting with "SmartRow".

## Connection and Initialization

### Connection Process

1. **Device Selection**: Client scans for BLE devices with names starting with "SmartRow"
2. **Service Connection**: Connect to the primary service using the service UUID
3. **Characteristic Setup**:
   - Subscribe to data notifications on the data characteristic
   - Enable write access to the write characteristic for control commands
4. **Protocol Detection**: Monitor initial data to detect protocol version (V3 or earlier)

### Initialization Sequence

After establishing the BLE connection, the client performs the following initialization:

1. **Heartbeat Timer**: Start a 1000ms interval timer that sends heartbeat packets (`0x24`)
2. **Delayed Reset**: After 3000ms, send a reset sequence to initialize the device state
3. **Version Detection**: Monitor incoming data for version identification

### Reset Sequence

The reset sequence consists of the following bytes sent sequentially with 20ms delays:

```
0x0D, 0x56, 0x40, 0x0D
```

This sequence:

- Zeros all telemetry values on the device
- Resets the internal session state
- Restarts the data transmission cycle

## Frame Types and Structure

All frames follow a consistent structure:

- **Frame Type**: Single character identifier (first byte)
- **Distance**: 5-digit distance value in meters (bytes 1-5)
- **Data Fields**: Variable format specific to frame type
- **Checksum**: Optional trailing checksum pattern

### Frame Identifiers

| Frame | Description                | Content                                           |
| ----- | -------------------------- | ------------------------------------------------- |
| `a`   | Energy/Kcal Message        | Distance + Energy expenditure                     |
| `b`   | Work/Stroke Length Message | Distance + Work + Stroke length                   |
| `c`   | Power Message              | Distance + Instant power + Average power          |
| `d`   | Stroke Rate/Count Message  | Distance + Stroke rate + Total strokes            |
| `e`   | Pace Message               | Distance + Instant pace + Average pace            |
| `f`   | Force Message              | Distance + Force value (non-V3 only)              |
| `x`   | Force Curve Part 1         | Distance + First 7 force samples                  |
| `y`   | Force Curve Part 2         | Distance + Next 8 force samples                   |
| `z`   | Force Curve Part 3         | Distance + Additional samples (typically padding) |

## Data Parsing and Value Conversion

### Distance Field

All frames contain a 5-character distance field representing cumulative meters rowed. This value is parsed as an integer and represents the total distance traveled since the session started.

### Frame-Specific Data Formats

#### Frame `a` - Energy/Kcal Message

```
Frame: aDDDDDKKKK
- DDDDD: Distance (5 digits, meters)
- KKKK: Energy expenditure (4 digits, kcal)
```

#### Frame `b` - Work/Stroke Length Message

```
Frame: bDDDDDWSSS
- DDDDD: Distance (5 digits, meters)
- WWWW: Work (4 digits, 0.1J resolution → divide by 10)
- SSS: Stroke length (3 digits, cm)
```

#### Frame `c` - Power Message

```
Frame: cDDDDDPWWAAAA
- DDDDD: Distance (5 digits, meters)
- PWW: Power (3 digits, watts)
- AAAA: Average power (4 digits, 0.1W resolution → divide by 10)
```

#### Frame `d` - Stroke Rate/Count Message

```
Frame: dDDDDDRR_TTTT
- DDDDD: Distance (5 digits, meters)
- RR: Stroke rate (2 digits, half-spm → multiply by 2)
- _: Separator (1 character, typically '0')
- TTTT: Total strokes (4 digits)
```

#### Frame `e` - Pace Message

```
Frame: eDDDDDMMSSTTUU
- DDDDD: Distance (5 digits, meters)
- MM: Pace minutes (2 digits)
- SS: Pace seconds (2 digits)
- TT: Average minutes (2 digits)
- UU: Average seconds (2 digits)

Pace Calculation:
- Instant pace (seconds/500m) = (MM * 60) + SS
- Average pace (seconds/500m) = (TT * 60) + UU
- Speed (cm/s) = floor((500 * 100) / pace)
```

#### Frame `f` - Force Message

```
Frame: fDDDDDFFFF
- DDDDD: Distance (5 digits, meters)
- FFFF: Force value (4 digits, unit depends on firmware version)
- Note: Present only in non-V3 firmware versions
```

## Force Curve Data

### Force Curve Structure

Force curve data is transmitted across three consecutive frames (`x`, `y`, `z`) representing a complete stroke cycle:

- **Frame `x`**: Positions 0-6 (catch/early drive phase)
- **Frame `y`**: Positions 7-14 (drive/finish phase)
- **Frame `z`**: Positions 15+ (extension/padding)

Each force sample is encoded as an ASCII character (0-51 range), but the actual physical meaning and calibration factor for these values is not yet fully understood. The values represent relative force measurements that require device-specific calibration to convert to actual force units.

A complete force curve sequence provides up to 21 force samples representing the entire stroke cycle from catch (position 0) to finish (position 20).

### Force Value Encoding

Force samples are encoded as ASCII characters representing values 0-51:

- Character `!` (ASCII 33) = Force value 0
- Character `"` (ASCII 34) = Force value 1
- ...
- Character `L` (ASCII 76) = Force value 43
- Character `M` (ASCII 77) = Force value 44
- Character `N` (ASCII 78) = Force value 45
- Character `O` (ASCII 79) = Force value 46
- Character `P` (ASCII 80) = Force value 47
- Character `Q` (ASCII 81) = Force value 48
- Character `R` (ASCII 82) = Force value 49
- Character `S` (ASCII 83) = Force value 50
- Character `T` (ASCII 84) = Force value 51

**Note**: The maximum value of 51 is not a protocol limit but represents the highest value observed in real data. The actual physical meaning and calibration of these force values (to convert from relative units 0-51 to actual force measurements) is not yet fully understood and requires device-specific calibration.

## V3 Protocol Specifics

### V3 Detection

V3 devices are detected when incoming data contains:

- `"V3.00"` string indicating V3 firmware
- `"KEYLOCK"` string indicating V3 protocol with keylock authentication

### V3 Data Decryption

V3 frames encrypt characters 1-5 of each frame:

```
Original: DDDDD...
Encrypted: EEEEE...
```

Decryption process:

1. Extract bytes 1-5 from the frame
2. Apply bit operation: `(byte & 0x0F) | 0x30`
3. Convert back to ASCII characters

### V3 Keylock Authentication

When a KEYLOCK message is received:

```
KEYLOCKKKKKKKKKKKKKKKKKKKCSS
- KKKKKKKKKKKKKKKKKKKK: 16-character key
- CSS: 2-character checksum
```

Response calculation:

1. Verify checksum matches sum of key bytes
2. Extract key portion (bytes 11-14)
3. Apply transformation: `floor((value * 17923) / 256)`
4. Format as 6-digit hex string
5. Send response: `0x0D + hex_digits + 0x0D`

## State Management

### Session State

The client maintains the following state:

- **Current Values**: Latest parsed telemetry data
- **Session Start Time**: Timestamp when first data was received
- **Halted State**: Whether rowing is paused (detected from force frame)
- **Force Curve State**: Tracks multi-frame force curve sequences

### Halted Detection

The device enters "halted" state when:

- Force frame (`f`) contains `!` characters in the force field
- Stroke rate and power values are zeroed during halted periods
- Pace and speed calculations are suppressed during halted state

## Data Flow and Processing

### Event Processing Pipeline

1. **Raw Data Reception**: BLE characteristic notifications received as byte arrays
2. **Text Decoding**: Convert UTF-8 bytes to ASCII string
3. **V3 Decryption**: Apply V3 decryption if V3 device detected
4. **Event Sanitization**: Remove trailing checksum patterns and normalize spacing
5. **Frame Parsing**: Route to appropriate parser based on frame type
6. **State Update**: Merge parsed values into current state
7. **Telemetry Generation**: Convert internal state to standardized telemetry format
8. **Event Emission**: Broadcast telemetry and force curve data to subscribers

### Error Handling

- Invalid frame data falls back to current values
- Malformed numeric fields use fallback values (default 0)
- Checksum verification prevents processing of corrupted frames
- Connection errors trigger reconnection attempts

## Data Summary and Units

The SmartRow protocol provides comprehensive rowing telemetry data across multiple frame types. Below is a complete summary of all available data fields and their units:

### Core Rowing Metrics

| Field             | Description                  | Unit                     | Frame Source | Notes                                          |
| ----------------- | ---------------------------- | ------------------------ | ------------ | ---------------------------------------------- |
| **Distance**      | Total distance rowed         | meters                   | All frames   | Cumulative value across session                |
| **Stroke Rate**   | Current rowing cadence       | strokes per minute (spm) | Frame `d`    | Encoded as half-spm, multiplied by 2           |
| **Stroke Count**  | Total number of strokes      | count                    | Frame `d`    | Cumulative across session                      |
| **Power**         | Instantaneous power output   | watts                    | Frame `c`    | Zero when rowing is halted                     |
| **Average Power** | Average power across session | watts                    | Frame `c`    | 0.1W resolution, divide raw value by 10        |
| **Pace**          | Current pace (time per 500m) | seconds/500m             | Frame `e`    | Zero when rowing is halted                     |
| **Average Pace**  | Average pace across session  | seconds/500m             | Frame `e`    | -                                              |
| **Speed**         | Current speed                | cm/s                     | Frame `e`    | Derived from pace: `floor((500 * 100) / pace)` |
| **Work**          | Total work performed         | joules                   | Frame `b`    | 0.1J resolution, divide raw value by 10        |
| **Energy**        | Total energy expenditure     | kilocalories             | Frame `a`    | -                                              |
| **Stroke Length** | Average length per stroke    | cm                       | Frame `b`    | -                                              |
| **Force**         | Force applied during stroke  | newtons                  | Frame `f`    | Non-V3 devices only, varies by firmware        |
| **Elapsed Time**  | Session duration             | seconds                  | Calculated   | Time since session start                       |

### Force Curve Data

| Field               | Description                   | Unit           | Frame Source         | Notes                                                                                         |
| ------------------- | ----------------------------- | -------------- | -------------------- | --------------------------------------------------------------------------------------------- |
| **Force Samples**   | Individual force measurements | relative units | Frames `x`, `y`, `z` | Up to 21 samples per stroke, ASCII encoded (0-51 range), requires device-specific calibration |
| **Sample Position** | Position within stroke        | index (0-20)   | Frames `x`, `y`, `z` | 0 = catch, 20 = finish                                                                        |

### Session State

| Field                  | Description                  | Type      | Notes                             |
| ---------------------- | ---------------------------- | --------- | --------------------------------- |
| **Halted State**       | Whether rowing is paused     | boolean   | Detected from force frame data    |
| **Session Start Time** | When data transmission began | timestamp | Used for elapsed time calculation |
| **Protocol Version**   | V3 or earlier detection      | version   | Affects frame processing          |

### Data Availability Notes

- **Conditional Fields**: Pace, power, and speed become unavailable (zero) during halted periods
- **Frame Synchronization**: Distance values should be consistent across all frame types
- **State Management**: The protocol maintains session state across frame sequences, particularly for force curve data
- **Error Handling**: Invalid or malformed data falls back to previous valid values

## Implementation Considerations

### Threading and Concurrency

- Frame processing is synchronous to maintain state consistency
- Force curve state machine operates in the main event processing thread
- Heartbeat timer runs on a separate interval to maintain connection

### Memory Management

- Force curve history maintains last 10 complete strokes
- Session state is reset on reconnection
- Large telemetry buffers are avoided to prevent memory leaks

### Testing Strategy

- Each frame parser has dedicated unit tests
- Integration tests verify end-to-end data flow
- Mock BLE implementations test connection reliability
- Invalid data scenarios test error handling robustness

This specification provides all necessary information to implement a SmartRow protocol consumer, including connection logic, frame parsing, state management, and data conversion rules.
