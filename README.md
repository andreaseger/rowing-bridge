# Rowing Bridge

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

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

ANT+ configuration is now managed entirely in the browser. Open the app (`/`) and click the Settings button (top-right) to set ANT+ values: Device Number, Manufacturer ID, Product ID, Hardware/Software revisions, and the 16-character hex Network Key. These settings are persisted to `localStorage` and used by the client to start ANT+ broadcasting via WebUSB.

⚠️ Keep your ANT+ network key secure. The key is stored locally in the browser and not sent to any server.

Refer to `docs/network-key.md` and `docs/network-keys.secret.yaml` for guidance on obtaining and securely handling ANT+ keys.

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

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This project was developed with the assistance of AI coding agents to accelerate implementation and ensure comprehensive testing.
