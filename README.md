# Rowing Bridge

Rowing Bridge collects rowing-machine telemetry and rebroadcasts it as ANT+ Fitness Equipment data. A Bun backend hosts the WebSocket API and ANT+ bridge while the bundled frontend handles BLE device connections.

## Quick Start

```bash
bun install
cp .env.example .env.local
bun dev          # development with HMR
bun start        # production-like run
```

Open `http://localhost:3000` while the server is running to access the UI.

## Configuration

| Variable              | Description                           | Default                                 |
| --------------------- | ------------------------------------- | --------------------------------------- |
| `ANT_NETWORK_KEY`     | ANT+ network key (16 hex chars)       | Built-in public key (override for prod) |
| `ANT_DEVICE_NUMBER`   | Device number (1-65535)               | `13555`                                 |
| `ANT_MANUFACTURER_ID` | Manufacturer ID                       | `1`                                     |
| `ANT_PRODUCT_ID`      | Product/Model ID                      | `1`                                     |
| `ANT_HW_REVISION`     | Hardware revision                     | `1`                                     |
| `ANT_SW_MAIN`         | Software main version                 | `1`                                     |
| `ANT_SW_SUPPLEMENTAL` | Software supplemental version         | `0`                                     |
| `LOG_LEVEL`           | Logging level (ERROR/WARN/INFO/DEBUG) | `ERROR`                                 |

⚠️ Use your licensed ANT+ network key in production. The bundled default is for development/testing only.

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

## Further Reading

- `docs/` – protocol specifics, data-page mappings, SmartRow notes
- `TASKS.md` – roadmap, milestones, and in-progress work
