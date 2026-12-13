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
  getPageBuilder,
} from "./pages";
import type { AntConfig, AntBroadcasterState, AntFeModel, AntMessage, AntStatus } from "./types";
import { AntUsbDevice } from "./usb";
import type { IUsbDevice } from "./usb-abstraction";
import type { Telemetry } from "../common/telemetry";

const COMMON_PAGE_REQUEST = 0x46; // Common Page 70: Request Data Page
const REQUEST_COMMAND_ANT_FS = 0x02;
const MAX_INJECTION_QUEUE = 32;
// Broadcasts for "transmit until acknowledged" (0x80): we only broadcast, so send a few times
const REQUEST_UNTIL_ACK_REPEATS = 4;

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
  private lastTickInjected = false;
  private finishing = false;
  private finishBroadcastMs = 1000;
  private statusListeners = new Set<(state: AntBroadcasterState) => void>();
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
    this.usbDevice.onDisconnect(() => this.handleUsbDisconnect());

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

      this.setStatus("broadcasting");
      this.log.info("ANT+ FE broadcasting started successfully", {
        operation: "start",
        deviceNumber: config.deviceNumber,
      });
    } catch (error) {
      this.setStatus("error", error instanceof Error ? error.message : "Unknown error");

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
      this.setStatus("disconnected", null);

      await this.usbDevice.connect();

      const deviceInfo = this.usbDevice.getDeviceInfo();
      if (deviceInfo) {
        this.state.deviceInfo = {
          ...deviceInfo,
          deviceNumber: config.deviceNumber,
          manufacturerId: config.manufacturerId,
        };
      }

      this.state.config = config;
      this.setStatus("connected");

      this.updateFeModelFromConfig(config);

      // Initialize ANT+ master
      await this.initializeAntMaster(config);

      this.log.info("Successfully connected to ANT+ device", {
        operation: "connect",
        deviceNumber: config.deviceNumber,
        hasDeviceInfo: !!this.state.deviceInfo,
      });
    } catch (error) {
      this.setStatus("error", error instanceof Error ? error.message : "Unknown error");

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
   * Stops ANT+ broadcasting and releases the USB dongle.
   * While broadcasting, first sends FE state FINISHED for ~1 s so displays stop
   * their chronometer (FE profile 6.3).
   */
  async stop(): Promise<void> {
    this.log.info("Stopping ANT+ broadcasting", {
      operation: "stop",
      currentStatus: this.state.status,
    });

    if (this.state.status === "broadcasting" && this.broadcastTimer) {
      this.finishing = true;
      this.feModel.feState = FE_STATE.FINISHED;
      await this.sleep(this.finishBroadcastMs);
    }

    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer);
      this.broadcastTimer = null;
    }
    this.finishing = false;
    this.injectionQueue = [];
    this.feModel.running = false;
    this.feModel.feState = FE_STATE.READY;

    const holdsDevice =
      this.state.status === "broadcasting" ||
      this.state.status === "connected" ||
      this.state.status === "error";

    if (holdsDevice && this.usbDevice.getDeviceInfo() !== null) {
      // Each step is best effort so the USB interface is always released
      for (const [messageId, label] of [
        [ANT.CLOSE_CHANNEL, "close channel"],
        [ANT.UNASSIGN_CHANNEL, "unassign channel"],
      ] as const) {
        try {
          await this.usbDevice.sendMessage(messageId, [ANT.CHANNEL_NUMBER]);
        } catch (error) {
          this.log.warn(`Error during ANT+ ${label}`, {
            operation: "stop",
            errorMessage: error instanceof Error ? error.message : String(error),
          });
        }
      }

      try {
        await this.usbDevice.disconnect();
      } catch (error) {
        this.log.warn("Error disconnecting ANT+ USB device", {
          operation: "stop",
          errorMessage: error instanceof Error ? error.message : String(error),
        });
      }
    } else {
      this.log.debug("Skipping ANT+ close commands - device not connected", {
        operation: "stop",
        currentStatus: this.state.status,
      });
    }

    this.state.deviceInfo = null;
    this.state.config = null;
    this.setStatus("disconnected", null);

    this.log.info("ANT+ broadcasting stopped", {
      operation: "stop",
    });
  }

  /**
   * Subscribe to broadcaster status changes (including dongle unplug, which
   * sets status "error"). Returns an unsubscribe function.
   */
  onStatusChange(listener: (state: AntBroadcasterState) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  /**
   * Updates the FE model with new telemetry data
   */
  updateTelemetry(telemetry: Telemetry): void {
    if (this.state.status !== "broadcasting" || this.finishing) return;

    this.feModel = mapTelemetryToAntModel(telemetry, this.feModel);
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

    this.log.info("ANT+ broadcaster state reset", {
      operation: "reset",
      newDistance: this.feModel.distanceMeters,
    });
  }

  setErrorState(message: string): void {
    this.setStatus("error", message);
  }

  private setStatus(status: AntStatus, errorMessage?: string | null): void {
    const changed =
      this.state.status !== status ||
      (errorMessage !== undefined && this.state.errorMessage !== errorMessage);
    this.state.status = status;
    if (errorMessage !== undefined) this.state.errorMessage = errorMessage;
    if (!changed) return;
    const snapshot = this.getState();
    for (const listener of this.statusListeners) {
      try {
        listener(snapshot);
      } catch (error) {
        this.log.warn("Error in status listener", {
          operation: "setStatus",
          errorMessage: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  /**
   * The USB dongle was unplugged: stop the broadcast loop and surface an error
   */
  private handleUsbDisconnect(): void {
    if (this.broadcastTimer) {
      clearInterval(this.broadcastTimer);
      this.broadcastTimer = null;
    }
    this.feModel.running = false;
    this.injectionQueue = [];
    this.state.deviceInfo = null;
    this.log.warn("ANT+ USB dongle disconnected", { operation: "handleUsbDisconnect" });
    this.setStatus("error", "ANT+ USB dongle disconnected");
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

      // Interleave requested pages with the regular pattern (at most every other tick)
      if (this.injectionQueue.length > 0 && !this.lastTickInjected) {
        this.lastTickInjected = true;
        const pageBuilder = this.injectionQueue.shift()!;
        const pageData = pageBuilder();
        await this.sendBroadcast(pageData);

        this.log.debug("Sent injected ANT+ page", {
          operation: "broadcastTick",
          tick: this.feModel.tick,
          queueLength: this.injectionQueue.length,
        });
      } else {
        this.lastTickInjected = false;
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

    // Common Page 70 (Request Data Page). payload[0] is the channel number,
    // so ANT+ data byte N is payload[N + 1].
    if (
      (messageId === ANT.BROADCAST_DATA || messageId === ANT.ACK_DATA) &&
      payload.length >= 9 &&
      payload[1] === COMMON_PAGE_REQUEST
    ) {
      const transmissionResponse = payload[6]!; // data byte 5
      const requestedPage = payload[7]!; // data byte 6
      const commandType = payload[8]!; // data byte 7
      if (commandType === REQUEST_COMMAND_ANT_FS) return;
      this.handlePageRequest(requestedPage, transmissionResponse);
    }
  }

  /**
   * Handles page request from ANT+ devices (Common Pages Rev 3.1, 6.2).
   * Bits 0-6 of transmissionResponse = number of transmissions; bit 7 asks for
   * acknowledged messages, which a broadcast master does not use.
   */
  private handlePageRequest(pageNumber: number, transmissionResponse: number): void {
    this.log.info("ANT+ page requested", {
      operation: "handlePageRequest",
      pageNumber,
      transmissionResponse,
      queueLength: this.injectionQueue.length,
    });

    const builder = getPageBuilder(pageNumber);
    if (!builder) {
      this.log.debug("Ignored unsupported page request", {
        operation: "handlePageRequest",
        pageNumber,
      });
      return;
    }

    let times = transmissionResponse & 0x7f;
    if (times === 0) {
      times = transmissionResponse === 0x80 ? REQUEST_UNTIL_ACK_REPEATS : 1;
    }

    for (let i = 0; i < times && this.injectionQueue.length < MAX_INJECTION_QUEUE; i++) {
      this.injectionQueue.push(() => builder(this.feModel));
    }
  }

  /**
   * Utility sleep function
   */
  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
