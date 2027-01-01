# Rowing Bridge

> [!IMPORTANT]
> **This repository is archived and no longer maintained.** All future development happens in the native Android app: [rowing-bridge-android](https://github.com/andreaseger/rowing-bridge-android). It is completely self-contained: no browser, and no web app to host anywhere. It also keeps the session running with the screen off.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

Bridge BLE rowing machine data to ANT+ Fitness Equipment for Garmin watch compatibility. Supports SmartRow and FTMS rowing machines with live telemetry and ANT+ broadcasting.

Current version: **2026.12.0** (shown on the setup screen). Versions use CalVer, `YYYY.MM.PATCH`: the year and month of the release, then a counter for further releases in the same month starting at 0. Release tags look like `v2026.12.0`.

Note: The web PWA was tested in Chrome on an old OnePlus 7T running LineageOS with a Garmin ANT+ dongle. I'm now using the native Android app myself.

| Setup                                | Live                               |
| ------------------------------------ | ---------------------------------- |
| ![Setup screen](assets/v2/setup.png) | ![Live screen](assets/v2/live.png) |

| Finished                               | Finished (full page)                                   |
| -------------------------------------- | ------------------------------------------------------ |
| ![Finish screen](assets/v2/finish.png) | ![Finish screen, full page](assets/v2/finish-full.png) |

Larger screens and portrait get extra widgets (force curve, stat tiles, timeline, splits):

![Live screen on a 1280×800 tablet](assets/v2/live-large.png)

| Portrait live                                        | Portrait finish                                          |
| ---------------------------------------------------- | -------------------------------------------------------- |
| ![Portrait live screen](assets/v2/live-portrait.png) | ![Portrait finish screen](assets/v2/finish-portrait.png) |

## Quick Start

```bash
bun install
bun dev          # development with HMR
```

**Requires Chrome-based browser** for WebBluetooth & WebUSB support and needs to be served from a "secure" location (localhost or https)

Open `http://localhost:3000` while the server is running to access the UI.

### Features

- **Client-side Solution**: Complete WebBluetooth device connection and WebUSB ANT+ dongle support in a single-page application (installable PWA, works offline, fonts bundled)
- **Setup screen**: pair the ANT+ dongle once (an already permitted dongle is detected on load), pick SmartRow / FTMS, lap distance, recording, theme and stroke rate / pace targets (persisted in `localStorage`)
- **Live screen** made for a phone in landscape that is never touched while rowing: a circular gauge (100 ticks = metres in the current 100 m, lap ring, stroke rate dial with target band, pace / elapsed / distance in the centre), last 30 strokes (power, coloured by stroke rate zone), power and 500 m split widgets, status lights for rower / ANT+ / recording, and a hold-to-stop button (a tap does nothing). Portrait and larger screens add force curve, stat tiles, a 5 minute timeline and a splits table.
- **Finish screen**: totals, highlights (fastest 500 m, peak power, max rate, longest steady stretch), 500 m splits and timeline charts; download the recording (if enabled) and start a new session without re-picking the dongle
- **ANT+ Broadcasting**: Direct USB dongle communication for Garmin watch compatibility; on stop the bridge sends "finished" for about a second before releasing the dongle
- **Screen wake lock** while rowing (re-acquired when the app returns to the foreground)
- **Session Recording**: Built-in recording and replay functionality for analysis

## Hardware

This project is build for use with a [smartrow power pulley](https://smartrow.fit/smartrow-for-waterrower/) for WaterRower rowing
machines, either directly or through the official smartrow app. ( It may work with other FTMS BLE compliant rowers but I don't have
one to test that. )

Additionally you'll need a ANT+ dongle. I used both an official Garmin/dynastream dongle (https://www.garmin.com/p/10997/) as well
as a 3rd party dongle from COOSPO.

Both of my Garmin Sportwatches were able to connect and use to the exposed ANT rowing machine (you probably want on that support indoor rowing).

Aside from my dev machine, I tested the web app in Chrome on an old OnePlus 7T Android phone running LineageOS, with one of the
dongles plugged directly into the phone while rowing.

## Known Issues

- This only works on chromium based browsers due to requiring web-bluetooth and webusb browser APIs. Neither Firefox nor Apple Browsers (AFAIK this includes all browsers on iOS/iPadOS) support these.
- There's a slight delay between e.g. the distance shown on screen and what e.g. a Garmin Watch receives. From what I've noticed it's ~10-15m + the distance of the smartrow wakeup stroke (if you don't reset the distance again)
  - [ ] countdown after connection, including reset to reduce distance gap between screen and watch
- It drains battery on the phone (not sure if I try to optimize that)

## Configuration

ANT+ configuration is now managed entirely in the browser. Open the app (`/`) and click the ANT+ settings (gear) button on the setup screen to set ANT+ values: Device Number, Manufacturer ID, Product ID, Hardware/Software revisions, and the 16-character hex Network Key. These settings are persisted to `localStorage` and used by the client to start ANT+ broadcasting via WebUSB.

⚠️ Keep your ANT+ network key secure. The key is stored locally in the browser and not sent to any server.

Refer to [`docs/network-key.md`](docs/network-key.md) for where to find the ANT+ network key and how to enter it.

## Development Commands

```bash
bun test        # run tests
bun lint:fix    # lint with fixes
bun format:fix  # prettier format
bun type-check  # TypeScript type checking
bun pre-commit  # full validation pipeline
```

### Simulation mode (no hardware)

In development builds (`bun dev`) the real app can run against a recorded session instead of a rower and dongle:

```
http://localhost:3000/?sim            replay a SmartRow recording in real time
http://localhost:3000/?sim=10         10× faster (the app clock runs 10× faster too)
http://localhost:3000/?sim=10&rec=2025-10-08   pick a recording from src/tests/recordings by name
http://localhost:3000/?sim&noant      without a simulated ANT+ dongle
```

The simulation fakes `navigator.bluetooth` (a SmartRow whose notifications replay the raw recording) and `navigator.usb` (an ANT+ stick that accepts every transfer), so the data goes through the real SmartRow client, parser, session tracker and ANT+ code. It is only loaded behind `import.meta.env.DEV`; neither the simulator nor the recordings end up in production builds.

### Replay Function

The `/pages/replay/` page (dev server) allows loading and replaying recorded rowing sessions for debugging and development purposes. Drag and drop JSON recording files to play them back through the live and finish screens.

The `/pages/widgets/` page (dev server only) shows every UI widget fed with a real recording, at landscape-phone sizes, including the ones not on the live screen ([screenshot](assets/v2/widgets.png)).

## Acknowledgments

This project builds upon the foundational SmartRow parsing and ANT+ broadcasting logic from [pirowflo](https://github.com/inonoob/pirowflo).

## License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## Disclaimer

This project was developed with the assistance of AI coding agents to accelerate implementation.
