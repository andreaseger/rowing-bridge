# Rowing Bridge

A server application that bridges rowing machine telemetry data to ANT+ FE (Fitness Equipment) broadcasting.

## Features

- **WebSocket Telemetry Streaming**: Receive unified telemetry data from rowing machines
- **ANT+ FE Broadcasting**: Broadcast telemetry as ANT+ Fitness Equipment data
- **Multi-source Support**: Supports SmartRow, FTMS, and other telemetry sources
- **Real-time Data Mapping**: Converts telemetry to proper ANT+ data pages

## Quick Start

1. Install dependencies:

```bash
bun install
```

2. Configure environment variables (copy `.env.example` to `.env`):

```bash
cp .env.example .env
```

3. Start development server:

```bash
bun dev
```

4. Start production server:

```bash
bun start
```

## Configuration

### WebSocket Configuration

The WebSocket connection is automatically configured based on the current page location:

- **Host & Port**: Automatically detected from `window.location.host`
- **Protocol**: `ws://` for HTTP, `wss://` for HTTPS
- **Path**: `/ws` (can be modified in `src/frontend/config.ts` if needed)

This approach ensures the application works in any deployment environment without hardcoding URLs.

### Deployment Examples

- **Development**: `ws://localhost:3000/ws`
- **Production**: `wss://yourdomain.com/ws`
- **Custom Port**: `ws://localhost:8080/ws`

**Note**: No environment variables needed for WebSocket configuration - it adapts automatically to the deployment environment.

### ANT+ Configuration

The application requires ANT+ configuration via environment variables:

| Variable              | Description                     | Required | Default            |
| --------------------- | ------------------------------- | -------- | ------------------ |
| `ANT_NETWORK_KEY`     | ANT+ network key (16 hex chars) | ✅ Yes   | None               |
| `ANT_DEVICE_NUMBER`   | Device number (1-65535)         | No       | 13555              |
| `ANT_MANUFACTURER_ID` | Manufacturer ID                 | No       | 1 (Generic/Garmin) |
| `ANT_PRODUCT_ID`      | Product/Model ID                | No       | 1                  |
| `ANT_HW_REVISION`     | Hardware revision               | No       | 1                  |
| `ANT_SW_MAIN`         | Software main version           | No       | 1                  |
| `ANT_SW_SUPPLEMENTAL` | Software supplemental version   | No       | 0                  |

#### Example Configuration

```bash
# ANT+ Configuration (required)
ANT_NETWORK_KEY=***REMOVED***

# Optional device configuration
ANT_DEVICE_NUMBER=13555
ANT_MANUFACTURER_ID=118
ANT_PRODUCT_ID=1
```

#### Network Keys

- **Public ANT+ Network**: `***REMOVED***` (for development/testing)
- **ANT+ Plus Network**: Contact ANT+ consortium for official key

### Hardware Requirements

- **ANT+ USB Dongle**: Garmin ANT+ USB stick or compatible device
- **Linux**: Requires `libusb` and proper USB permissions
- **Windows**: May require WinUSB drivers (use Zadig tool)
- **macOS**: Ensure Garmin Express is not running

## API Endpoints

### Health Check

- `GET /healthz` - Service health status

**Note**: ANT+ broadcasting is controlled via WebSocket commands and the web UI (see WebSocket Protocol and Web Interface sections below).

## WebSocket Protocol

The server accepts telemetry data and provides bidirectional communication via WebSocket at `/ws`:

### Telemetry Streaming

Send telemetry data from rowing machines:

```json
{
  "channel": "telemetry.stream",
  "payload": {
    "source": "smartrow",
    "values": {
      "timestamp_ms": 1640995200000,
      "strokeRate_spm": 20,
      "strokeCount": 100,
      "power_w": 150,
      "distance_m": 500,
      "speed_ms": 2.5,
      "heartRate_bpm": 150
    }
  }
}
```

### ANT+ Control Commands

Control ANT+ broadcasting via WebSocket:

```json
{
  "channel": "control.command",
  "payload": {
    "type": "ant_start",
    "timestamp_ms": 1640995200000
  }
}
```

```json
{
  "channel": "control.command",
  "payload": {
    "type": "ant_stop",
    "timestamp_ms": 1640995200000
  }
}
```

### ANT+ Status Updates

Receive real-time ANT+ status updates:

```json
{
  "channel": "server.event",
  "payload": {
    "type": "ant_status",
    "timestamp_ms": 1640995200000,
    "ant_status": {
      "status": "broadcasting",
      "deviceInfo": {
        "vendorId": "0x0fcf",
        "productId": "0x1008",
        "deviceNumber": 13555,
        "manufacturerId": 118
      },
      "lastBroadcast": "2023-12-31T23:59:59.999Z",
      "errorMessage": null
    }
  }
}
```

## Web Interface

The web application includes built-in ANT+ controls that provide:

- **Real-time Status Display**: Shows current ANT+ broadcasting status (disconnected, connected, broadcasting, error)
- **Device Information**: Displays connected ANT+ dongle details when available
- **Start/Stop Controls**: Buttons to start and stop ANT+ broadcasting
- **Error Messages**: Clear error reporting if configuration or hardware issues occur
- **Live Updates**: Status changes are reflected immediately via WebSocket

Access the web interface at `http://localhost:3000` when the server is running.

## ANT+ Data Pages

The broadcaster implements the following ANT+ FE data pages:

- **Page 16**: General FE Data (elapsed time, distance, speed, heart rate)
- **Page 17**: General Settings (stroke length, resistance)
- **Page 22**: Specific Rower Data (stroke count, cadence, power)
- **Page 80**: Manufacturer's Identification
- **Page 81**: Product Information
- **Page 54**: FE Capabilities (on request)

## Development

### Running Tests

```bash
bun test
```

### Linting and Formatting

```bash
bun lint:fix && bun format
```

### Type Checking

```bash
bun type-check
```

### Pre-commit

```bash
bun pre-commit
```
