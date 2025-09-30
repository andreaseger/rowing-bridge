// Shared WebSocket message and ANT status types

export type AntStatus = {
  status: "disconnected" | "connected" | "broadcasting" | "error";
  deviceInfo?: {
    vendorId: string;
    productId: string;
    deviceNumber: number;
    manufacturerId: number;
  } | null;
  lastBroadcast?: string | null;
  errorMessage?: string | null;
};

export interface AntControlCommand {
  channel: "control.command";
  payload: {
    type: "ant_start" | "ant_stop";
    timestamp_ms: number;
  };
}

export interface AntStatusEvent {
  channel: "server.event";
  payload: {
    type: "ant_status";
    timestamp_ms: number;
    ant_status: AntStatus;
  };
}

export type InboundMessage = AntStatusEvent;
export type OutboundMessage = AntControlCommand;
