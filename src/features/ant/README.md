# ANT+ Protocol Implementation

This module implements ANT+ Fitness Equipment (FE) broadcasting for rowing machines, enabling compatibility with Garmin watches and other ANT+ devices.

## Overview

The ANT+ module provides a complete implementation of the ANT+ Fitness Equipment Device Profile for rowing machines, including:

- **Device Communication**: USB dongle communication (Node.js USB & WebUSB support)
- **Protocol Handling**: ANT+ message encoding/decoding and checksum validation
- **Data Broadcasting**: Real-time telemetry broadcasting at 4Hz
- **State Management**: Device connection, configuration, and error handling

## Architecture

```
src/features/ant/
├── broadcaster.ts       # Main ANT+ broadcaster with telemetry integration
├── usb-factory.ts      # USB device factory for adapter selection
├── usb.ts              # USB device abstraction (supports Node.js & WebUSB)
├── usb-abstraction.ts  # Common USB interfaces and types
├── usb-common.ts       # Shared USB functionality and base classes
├── node-usb-adapter.ts # Node.js USB implementation
├── webusb-adapter.ts   # Browser WebUSB implementation
├── config.ts           # ANT+ device configuration management
├── mapper.ts           # Telemetry to ANT+ data mapping
├── pages.ts            # ANT+ data page builders (16, 17, 22, 54, 80, 81)
├── constants.ts        # ANT+ protocol constants and device filters
├── types.ts            # TypeScript type definitions
└── logger.ts           # Structured logging for ANT+ operations
```

## Key Features

### 🔌 **Pluggable USB Support**

- **Node.js USB**: Server-side USB dongle communication
- **WebUSB**: Browser-based USB device access
- **Unified API**: Identical interface for both implementations

### 📡 **ANT+ Protocol Compliance**

- **Device Profile**: Full ANT+ Fitness Equipment implementation
- **Data Pages**: General FE Data (16), Settings (17), Rower Data (22)
- **Capabilities**: Manufacturer ID (80), Product Info (81), Capabilities (54)
- **Message Integrity**: Proper checksum validation and frame parsing

### ⚙️ **Configuration Management**

- **Environment Variables**: Secure configuration loading
- **Validation**: Input validation and error reporting
- **Network Keys**: Encrypted ANT+ network key handling

### 🔄 **Real-time Broadcasting**

- **4Hz Updates**: Standard ANT+ broadcast frequency
- **Page Scheduling**: Optimized data page transmission pattern
- **State Synchronization**: Real-time telemetry integration

## Usage

### Basic ANT+ Broadcaster

```typescript
import { AntFeBroadcaster } from "@/features/ant/broadcaster";
import { loadAntConfig } from "@/features/ant/config";

// Load configuration from environment
const config = loadAntConfig();

// Create and start broadcaster
const broadcaster = new AntFeBroadcaster();
await broadcaster.start(config);

// Update with live telemetry
broadcaster.updateTelemetry(telemetryData);

// Stop broadcasting
await broadcaster.stop();
```

### USB Device Selection

```typescript
import { createUsbAdapter } from "@/features/ant/usb-factory";

// Use Node.js USB (default)
const usbDevice = await createUsbAdapter();

// Use WebUSB in browser
const usbDevice = await createUsbAdapter({ implementation: "webusb" });

await usbDevice.connect();
await usbDevice.sendMessage(ANT.BROADCAST_DATA, payload);
```

## Testing

Run the comprehensive test suite:

```bash
bun test src/features/ant/
```

Tests cover:

- USB adapter implementations (Node.js & WebUSB)
- ANT+ message processing and validation
- Configuration loading and validation
- Data page building and scheduling
- Real-time telemetry integration

## Dependencies

- **USB Communication**: `usb` (Node.js) / WebUSB API (browser)
- **Protocol Constants**: Embedded ANT+ specifications
- **Logging**: Structured logging with operation context
- **TypeScript**: Full type safety for all operations

## WebUSB Setup

For browser usage, ensure the ANT+ USB dongle is configured with WinUSB drivers using [Zadig](https://zadig.akeo.ie/).

## Future Extensions

The modular architecture supports easy extension for:

- Additional ANT+ device profiles
- Alternative communication protocols
- Enhanced telemetry mapping
- Multi-device broadcasting
