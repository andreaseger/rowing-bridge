# Rowing Bridge

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Bridge BLE rowing machine data to ANT+ Fitness Equipment for Garmin watch compatibility. Supports SmartRow and FTMS rowing machines with live telemetry and ANT+ broadcasting.

Note: Currently using a old OnePlus 7T running LineageOS + Garmin Ant+ dongle with Chrome to run the PWA - might switch to a cheap Android tablet to have a bigger screen.

![](assets/screenshot.png)

## Quick Start

```bash
bun install
bun dev          # development with HMR
```

**Requires Chrome-based browser** for WebBluetooth & WebUSB support and needs to be served from a "secure" location (localhost or https)

Open `http://localhost:3000` while the server is running to access the UI.

### Features

- **Client-side Solution**: Complete WebBluetooth device connection and WebUSB ANT+ dongle support in a single-page application
- **Live Telemetry**: Real-time workout metrics with responsive dashboard
- **ANT+ Broadcasting**: Direct USB dongle communication for Garmin watch compatibility
- **Heart Rate Monitoring**: Optional Bluetooth heart rate sensor support (standard BLE HR Service) - displayed in UI only, not broadcasted via ANT+
- **Session Recording**: Built-in recording and replay functionality for analysis

## Hardware

This project is build for use with a [smartrow power pulley](https://smartrow.fit/smartrow-for-waterrower/) for WaterRower rowing
machines, either directly or through the official smartrow app. ( It may work with other FTMS BLE compliant rowers but I don't have
one to test that. )

Additionally you'll need a ANT+ dongle. I used both an official Garmin/dynastream dongle (https://www.garmin.com/p/10997/) as well
as a 3rd party dongle from COOSPO.

Both of my Garmin Sportwatches were able to connect and use to the exposed ANT rowing machine (you probably want on that support indoor rowing).

Finally aside from my dev machine I'm also using a old Oneplus 7T Android phone running LineageOS, Chrome & one of the dongles to
access and use the webapp directly from that phone while rowing. (I might get some cheap android tablet to have a bigger screen)

### Heart Rate Sensor (Optional)

The app supports connecting to a standard Bluetooth Low Energy heart rate sensor (any device using the standard BLE Heart Rate Service 0x180D). Click the heart button in the control bar to connect your heart rate monitor. Heart rate data is displayed in the UI and included in session recordings, but is **not** broadcasted via ANT+ to your watch.

## Known Issues

- This only works on chromium based browsers due to requiring web-bluetooth and webusb browser APIs. Neither Firefox nor Apple Browsers (AFAIK this includes all browsers on iOS/iPadOS) support these.
- There's a slight delay between e.g. the distance shown on screen and what e.g. a Garmin Watch receives. From what I've noticed it's ~10-15m + the distance of the smartrow wakeup stroke (if you don't reset the distance again)
  - [ ] countdown after connection, including reset to reduce distance gap between screen and watch
- The UI is not ideal yet for a small phone screen
  - [ ] phone (landscape) optimized UI
- It drains battery on the phone (not sure if I try to optimize that)

## Configuration

ANT+ configuration is now managed entirely in the browser. Open the app (`/`) and click the Settings button (top-right) to set ANT+ values: Device Number, Manufacturer ID, Product ID, Hardware/Software revisions, and the 16-character hex Network Key. These settings are persisted to `localStorage` and used by the client to start ANT+ broadcasting via WebUSB.

⚠️ Keep your ANT+ network key secure. The key is stored locally in the browser and not sent to any server.

Refer to `docs/network-key.md` for guidance on obtaining and securely handling ANT+ keys.

## Development Commands

```bash
bun test        # run tests
bun lint:fix    # lint with fixes
bun format:fix  # prettier format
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

This project was developed with the assistance of AI coding agents to accelerate implementation.
