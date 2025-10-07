/**
 * ANT+ FE Broadcaster
 * Main module for ANT+ Fitness Equipment broadcasting
 */

import { ANT, FE_STATE, DEFAULT_CONFIG, DATA_PAGES } from "./constants";
import { logger } from "./logger";
import { mapTelemetryToAntModel } from "./mapper";
import {
  buildPage16,
  buildPage17,
  buildPage22,
  buildPage80,
  buildPage81,
  buildPage54,
} from "./pages";
import type { AntConfig, AntBroadcasterState, AntFeModel, AntMessage } from "./types";
import { AntUsbDevice } from "./usb";
import type { IUsbDevice } from "./usb-abstraction";
import type { Telemetry } from "../common/telemetry";

/**
 * ANT+ FE Broadcaster
 * Manages ANT+ broadcasting lifecycle and telemetry integration
 */
export class AntFeBroadcaster {
  private usbDevice: AntUsbDevice;
  private state: AntBroadcasterState;
  private feModel: AntFeModel;
  private broadcastTimer: Timer | null = null;
  private injectionQueue: (() => Uint8Array)[] = [];
  private previousLapToggle: number = 0;
  private log = logger.createComponentLogger("AntFeBroadcaster");

  constructor(usbAdapter: IUsbDevice) {
    // Create the USB device wrapper with the provided adapter
    this.usbDevice = new AntUsbDevice(usbAdapter);

    this.state = {
      status: "disconnected",
      deviceInfo: null,
      lastBroadcast: null,
      errorMessage: null,
      config: null,
    };

    this.feModel = this.createInitialFeModel();
    this.usbDevice.onMessage(this.handleAntMessage.bind(this));

    this.log.debug("ANT+ FE Broadcaster initialized", {
      operation: "constructor",
      deviceNumber: this.feModel.deviceNumber,
    });
  }

  /**
   * Initializes and starts ANT+ broadcasting
   */
  async start(config: AntConfig): Promise<void> {
    this.log.info("Starting ANT+ FE broadcasting", {
      operation: "start",
      deviceNumber: config.deviceNumber,
    });

    try {
      // Only connect if not already connected
      if (this.state.status !== "connected") {
        await this.connect(config);
      } else {
        // Update config if already connected
        this.state.config = config;
        this.updateFeModelFromConfig(config);
      }

      // Start broadcasting
      this.startBroadcastLoop();

      this.state.status = "broadcasting";
      this.log.info("ANT+ FE broadcasting started successfully", {
        operation: "start",
        deviceNumber: config.deviceNumber,
      });
    } catch (error) {
      this.state.status = "error";
      this.state.errorMessage = error instanceof Error ? error.message : "Unknown error";

      this.log.error(
        "ANT+ broadcasting failed to start",
        {
          operation: "start",
          deviceNumber: config.deviceNumber,
        },
        error instanceof Error ? error : new Error(String(error)),
      );

      throw error;
    }
  }

  async connect(config: AntConfig): Promise<void> {
    this.log.debug("Connecting to ANT+ device", {
      operation: "connect",
      deviceNumber: config.deviceNumber,
    });

    try {
      this.state.status = "disconnected";
      this.state.errorMessage = null;

      await this.usbDevice.connect();

      const deviceInfo = this.usbDevice.getDeviceInfo();
      if (deviceInfo) {
        this.state.deviceInfo = {
          ...deviceInfo,
          deviceNumber: config.deviceNumber,
          manufacturerId: config.manufacturerId,
        };
      }

      this.state.status = "connected";
      this.state.config = config;

      this.updateFeModelFromConfig(config);

      // Initialize ANT+ master
      await this.initializeAntMaster(config);

      this.log.info("Successfully connected to ANT+ device", {
        operation: "connect",
        deviceNumber: config.deviceNumber,
        hasDeviceInfo: !!this.state.deviceInfo,
      });
    } catch (error) {
      this.state.status = "error";
      this.state.errorMessage = error instanceof Error ? error.message : "Unknown error";

      this.log.error(
        "Failed to connect to ANT+ device",
        {
          operation: "connect",
          deviceNumber: config.deviceNumber,
        },
        error instanceof Error ? error : new Error(String(error)),
      );

      throw error;
    }
  }

  /**
   * Stops ANT+ broadcasting
   */
  async stop(): Promise<void> {
    this.log.info("Stopping ANT+ broadcasting", {
      operation: "stop",
      currentStatus: this.state.status,
    });

    try {
      if (this.broadcastTimer) {
        clearInterval(this.broadcastTimer);
        this.broadcastTimer = null;
      }

      // Only send ANT+ close commands if we're actually connected/broadcasting
      if (this.state.status === "broadcasting") {
        // Send ANT+ close commands
        await this.usbDevice.sendMessage(ANT.CLOSE_CHANNEL, [ANT.CHANNEL_NUMBER]);
        await this.usbDevice.sendMessage(ANT.UNASSIGN_CHANNEL, [ANT.CHANNEL_NUMBER]);

        // Disconnect USB
        await this.usbDevice.disconnect();
      } else {
        this.log.debug("Skipping ANT+ close commands - device not connected", {
          operation: "stop",
          currentStatus: this.state.status,
        });
      }

      this.state.status = "disconnected";
      this.state.deviceInfo = null;
      this.state.config = null;

      this.log.info("ANT+ broadcasting stopped successfully", {
        operation: "stop",
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.log.warn("Error stopping ANT+ broadcaster", {
        operation: "stop",
        errorMessage: message,
      });
    }
  }

  /**
   * Updates the FE model with new telemetry data
   */
  updateTelemetry(telemetry: Telemetry): void {
    if (this.state.status !== "broadcasting") return;

    this.feModel = mapTelemetryToAntModel(telemetry, this.feModel);

    // Calculate and update lap toggle based on distance
    this.updateLapToggle();
  }

  /**
   * Resets the ANT+ broadcaster's internal state including distance counter
   */
  reset(): void {
    this.log.debug("Resetting ANT+ broadcaster state", {
      operation: "reset",
      previousDistance: this.feModel.distanceMeters,
    });

    // Reset distance and other counters while preserving device configuration
    this.feModel.distanceMeters = 0;
    this.feModel.strokeCount = 0;
    this.feModel.elapsedTimeSeconds = 0;
    this.feModel.feState = FE_STATE.READY;
    this.feModel.lapToggle = 0;
    this.previousLapToggle = 0;

    this.log.info("ANT+ broadcaster state reset", {
      operation: "reset",
      newDistance: this.feModel.distanceMeters,
    });
  }

  /**
   * Updates the lap toggle bit based on distance traveled and configured lap distance
   */
  private updateLapToggle(): void {
    if (!this.state.config) return;

    const { distanceMeters } = this.feModel;
    const { lapDistanceMeters } = this.state.config;

    // If lap distance is disabled (false), don't update the lap toggle
    if (lapDistanceMeters === false) {
      this.log.debug("Lap toggle disabled, keeping initial value", {
        operation: "updateLapToggle",
        distanceMeters,
        lapDistanceMeters: "disabled",
        currentLapToggle: this.feModel.lapToggle,
      });
      return;
    }

    // Calculate lap toggle using the formula: Math.floor(distanceMeters / lapDistance) % 2
    // This will be 0 for even number of laps, 1 for odd number of laps
    const newLapToggle = Math.floor(distanceMeters / lapDistanceMeters) % 2;

    // Only update if the toggle state has actually changed to avoid false positives
    if (newLapToggle !== this.previousLapToggle) {
      this.feModel.lapToggle = newLapToggle;
      this.previousLapToggle = newLapToggle;

      this.log.debug("Lap toggle updated", {
        operation: "updateLapToggle",
        distanceMeters,
        lapDistanceMeters,
        newLapToggle,
        previousLapToggle: this.previousLapToggle,
      });
    }
  }

  setErrorState(message: string): void {
    this.state.status = "error";
    this.state.errorMessage = message;
  }

  /**
   * Gets current broadcaster state
   */
  getState(): AntBroadcasterState {
    return { ...this.state };
  }

  /**
   * Creates initial FE model with defaults
   */
  private createInitialFeModel(): AntFeModel {
    return {
      deviceNumber: DEFAULT_CONFIG.DEVICE_NUMBER,
      manufacturerId: DEFAULT_CONFIG.MANUFACTURER_ID,
      productId: DEFAULT_CONFIG.PRODUCT_ID,
      hwRevision: DEFAULT_CONFIG.HW_REVISION,
      swMain: DEFAULT_CONFIG.SW_MAIN,
      swSupplemental: DEFAULT_CONFIG.SW_SUPPLEMENTAL,
      serial32: Math.floor(Math.random() * 0xffffffff) >>> 0,

      elapsedTimeSeconds: 0,
      distanceMeters: 0,
      speedMetersPerSecond: 0,
      heartRateBpm: 0xff, // Always invalid - heart rate is webapp-only
      strokeRateSpm: 0,
      powerWatts: 0,
      strokeCount: 0,

      resistancePct: 20,
      strokeLengthMeters: 1.2,

      feState: FE_STATE.READY,
      lapToggle: 0,

      tick: 0,
      running: false,
    };
  }

  /**
   * Updates FE model with configuration values
   */
  private updateFeModelFromConfig(config: AntConfig): void {
    this.feModel.deviceNumber = config.deviceNumber;
    this.feModel.manufacturerId = config.manufacturerId;
    this.feModel.productId = config.productId;
    this.feModel.hwRevision = config.hwRevision;
    this.feModel.swMain = config.swMain;
    this.feModel.swSupplemental = config.swSupplemental;
  }

  /**
   * Initializes ANT+ master channel
   */
  private async initializeAntMaster(config: AntConfig): Promise<void> {
    // System reset
    await this.usbDevice.sendMessage(ANT.SYSTEM_RESET, [0x00]);
    await this.sleep(500);

    // Set network key
    await this.usbDevice.sendMessage(ANT.SET_NETWORK_KEY, [
      ANT.NETWORK_NUMBER,
      ...Array.from(config.networkKey),
    ]);

    // Assign channel as master
    await this.usbDevice.sendMessage(ANT.ASSIGN_CHANNEL, [
      ANT.CHANNEL_NUMBER,
      ANT.CHANNEL_TYPE_MASTER,
      ANT.NETWORK_NUMBER,
    ]);

    // Set channel ID
    const deviceNumLsb = config.deviceNumber & 0xff;
    const deviceNumMsb = (config.deviceNumber >> 8) & 0xff;
    await this.usbDevice.sendMessage(ANT.SET_CHANNEL_ID, [
      ANT.CHANNEL_NUMBER,
      deviceNumLsb,
      deviceNumMsb,
      ANT.DEVICE_TYPE_FE,
      DEFAULT_CONFIG.TX_TYPE,
    ]);

    // Set RF frequency
    await this.usbDevice.sendMessage(ANT.SET_CHANNEL_RF_FREQ, [
      ANT.CHANNEL_NUMBER,
      ANT.RF_FREQ_2457,
    ]);

    // Set channel period (4 Hz)
    await this.usbDevice.sendMessage(ANT.SET_CHANNEL_PERIOD, [
      ANT.CHANNEL_NUMBER,
      ANT.PERIOD_4HZ & 0xff,
      (ANT.PERIOD_4HZ >> 8) & 0xff,
    ]);

    // Set transmission power (optional)
    try {
      await this.usbDevice.sendMessage(ANT.SET_TX_POWER, [0x00, DEFAULT_CONFIG.TX_POWER]);
    } catch {
      // Ignore if not supported
    }

    // Open channel
    await this.usbDevice.sendMessage(ANT.OPEN_CHANNEL, [ANT.CHANNEL_NUMBER]);
  }

  /**
   * Starts the broadcast loop
   */
  private startBroadcastLoop(): void {
    if (this.broadcastTimer) return;

    this.feModel.running = true;
    this.feModel.tick = 0;

    this.broadcastTimer = setInterval(() => {
      this.broadcastTick();
    }, DEFAULT_CONFIG.BROADCAST_INTERVAL_MS);
  }

  /**
   * Performs one broadcast tick
   */
  private async broadcastTick(): Promise<void> {
    try {
      this.feModel.tick++;

      // Send any queued injected pages first
      if (this.injectionQueue.length > 0) {
        const pageBuilder = this.injectionQueue.shift()!;
        const pageData = pageBuilder();
        await this.sendBroadcast(pageData);

        this.log.debug("Sent injected ANT+ page", {
          operation: "broadcastTick",
          tick: this.feModel.tick,
          queueLength: this.injectionQueue.length,
        });
      } else {
        // Send scheduled page
        const pageNumber = this.getScheduledPage(this.feModel.tick - 1);
        const pageData = this.buildPage(pageNumber);
        await this.sendBroadcast(pageData);

        this.log.debug("Sent scheduled ANT+ page", {
          operation: "broadcastTick",
          tick: this.feModel.tick,
          pageNumber,
        });
      }

      this.state.lastBroadcast = new Date();
    } catch (error) {
      this.log.error(
        "Broadcast tick error",
        {
          operation: "broadcastTick",
          tick: this.feModel.tick,
        },
        error instanceof Error ? error : new Error(String(error)),
      );
    }
  }

  /**
   * Determines which page to send for a given tick
   */
  private getScheduledPage(tick: number): number {
    // Front-load identity pages for first few seconds to help pairing
    if (tick < 8) return DATA_PAGES.GENERAL_FE_DATA;
    if (tick < 12) return DATA_PAGES.MANUFACTURER_ID;
    if (tick < 16) return DATA_PAGES.PRODUCT_INFO;

    // After that, normal cadence with common pages every 65/66 and 131/132
    const mod132 = (tick % 132) + 1; // 1..132
    if (mod132 === 65 || mod132 === 66) return DATA_PAGES.MANUFACTURER_ID;
    if (mod132 === 131 || mod132 === 132) return DATA_PAGES.PRODUCT_INFO;

    // Pattern within 64-block: [16,16,22,17,16,16,22,17] x 8
    const pattern8 = [
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.SPECIFIC_ROWER_DATA,
      DATA_PAGES.GENERAL_SETTINGS,
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.GENERAL_FE_DATA,
      DATA_PAGES.SPECIFIC_ROWER_DATA,
      DATA_PAGES.GENERAL_SETTINGS,
    ];

    const idx8 = tick % 64;
    return pattern8[idx8 % 8]!;
  }

  /**
   * Builds a data page
   */
  private buildPage(pageNumber: number): Uint8Array {
    switch (pageNumber) {
      case DATA_PAGES.GENERAL_FE_DATA:
        return buildPage16(this.feModel);
      case DATA_PAGES.GENERAL_SETTINGS:
        return buildPage17(this.feModel);
      case DATA_PAGES.SPECIFIC_ROWER_DATA:
        return buildPage22(this.feModel);
      case DATA_PAGES.MANUFACTURER_ID:
        return buildPage80(this.feModel);
      case DATA_PAGES.PRODUCT_INFO:
        return buildPage81(this.feModel);
      case DATA_PAGES.FE_CAPABILITIES:
        return buildPage54(this.feModel);
      default:
        return buildPage16(this.feModel);
    }
  }

  /**
   * Sends a broadcast message
   */
  private async sendBroadcast(data: Uint8Array): Promise<void> {
    const payload = [ANT.CHANNEL_NUMBER, ...Array.from(data)];
    await this.usbDevice.sendMessage(ANT.BROADCAST_DATA, payload);
  }

  /**
   * Handles incoming ANT messages
   */
  private handleAntMessage(message: AntMessage): void {
    const { messageId, payload } = message;

    // Handle Common Page 70 (Request Data Page)
    if ((messageId === ANT.BROADCAST_DATA || messageId === ANT.ACK_DATA) && payload.length >= 9) {
      const pageNumber = payload[1]; // First byte of 8-byte ANT+ payload

      if (pageNumber === 0x46) {
        // Common Page 70
        const requestedPage = payload[6]; // Byte 6 holds requested page number
        if (requestedPage !== undefined) {
          this.handlePageRequest(requestedPage);
        }
      }
    }
  }

  /**
   * Handles page request from ANT+ devices
   */
  private handlePageRequest(pageNumber: number): void {
    this.log.info("ANT+ page requested", {
      operation: "handlePageRequest",
      pageNumber,
      queueLength: this.injectionQueue.length,
    });

    // Queue the requested page for injection
    switch (pageNumber) {
      case DATA_PAGES.MANUFACTURER_ID:
        this.injectionQueue.push(() => buildPage80(this.feModel));
        break;
      case DATA_PAGES.PRODUCT_INFO:
        this.injectionQueue.push(() => buildPage81(this.feModel));
        break;
      case DATA_PAGES.FE_CAPABILITIES:
        this.injectionQueue.push(() => buildPage54(this.feModel));
        break;
      // Ignore other requests for non-controllable rower
      default:
        this.log.debug("Ignored unsupported page request", {
          operation: "handlePageRequest",
          pageNumber,
        });
    }
  }

  /**
   * Utility sleep function
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
