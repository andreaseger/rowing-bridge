# Rowing Bridge

Bridge BLE rowing machine data to ANT+ Fitness Equipment for Garmin watch compatibility. Supports SmartRow and FTMS rowing machines with live telemetry and ANT+ broadcasting.

![](assets/screenshot.png)

## Quick Start

```bash
bun install
cp .env.example .env.local
bun dev          # development with HMR
bun start        # production-like run
```

**Requires Chrome-based browser** for WebBluetooth & WebUSB support and needs to be served from a "secure" location (localhost or https)

Open `http://localhost:3000` while the server is running to access the UI.

### Features

- **Client-side Solution**: Complete WebBluetooth device connection and WebUSB ANT+ dongle support in a single-page application
- **Live Telemetry**: Real-time workout metrics with responsive dashboard
- **ANT+ Broadcasting**: Direct USB dongle communication for Garmin watch compatibility
- **Session Recording**: Built-in recording and replay functionality for analysis

## Configuration

| Variable              | Description                           | Default |
| --------------------- | ------------------------------------- | ------- |
| `ANT_NETWORK_KEY`     | ANT+ network key (16 hex chars)       | none    |
| `ANT_DEVICE_NUMBER`   | Device number (1-65535)               | `13555` |
| `ANT_MANUFACTURER_ID` | Manufacturer ID                       | `1`     |
| `ANT_PRODUCT_ID`      | Product/Model ID                      | `1`     |
| `ANT_HW_REVISION`     | Hardware revision                     | `1`     |
| `ANT_SW_MAIN`         | Software main version                 | `1`     |
| `ANT_SW_SUPPLEMENTAL` | Software supplemental version         | `0`     |
| `LOG_LEVEL`           | Logging level (ERROR/WARN/INFO/DEBUG) | `ERROR` |

⚠️ You need the correct ANT+ network key.

Refer to https://www.thisisant.com/developer/ant-plus/ant-plus-basics/network-keys. To have it work with e.g. Garmin Watches you need the "ANT+ network key, 64bit"

### ANT+ USB permissions (Linux/WSL)

```bash
sudo scripts/setup-antusb-udev.sh
```

Reconnect the ANTUSB2 stick (or reattach via `usbipd wsl`) after running the script so the new udev rule takes effect.

## Development Commands

```bash
bun test        # run tests
bun lint:fix    # lint with fixes
bun format      # prettier format
bun type-check  # TypeScript type checking
bun pre-commit  # full validation pipeline
```

### Replay Function

The `/replay` page allows loading and replaying recorded rowing sessions for debugging and development purposes. Drag and drop JSON recording files to visualize telemetry data and force curves.

## Acknowledgments

This project builds upon the foundational SmartRow parsing and ANT+ broadcasting logic from [pirowflo](https://github.com/inonoob/pirowflo).

## Disclaimer

This project was developed with the assistance of AI coding agents to accelerate implementation and ensure comprehensive testing.
