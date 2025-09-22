import React, { useState, useEffect } from "react";

export interface AntStatus {
  status: "disconnected" | "connected" | "broadcasting" | "error";
  deviceInfo?: {
    vendorId: string;
    productId: string;
    deviceNumber: number;
    manufacturerId: number;
  } | null;
  lastBroadcast?: string | null;
  errorMessage?: string | null;
}

interface AntControlsProps {
  wsClient: {
    send: (message: any) => void;
  } | null;
  onLog: (message: string) => void;
}

export function AntControls({ wsClient, onLog }: AntControlsProps) {
  const [antStatus, setAntStatus] = useState<AntStatus>({
    status: "disconnected",
  });

  // Listen for ANT+ status updates via window events
  // (We'll dispatch these from the main app when WebSocket messages arrive)
  useEffect(() => {
    const handleAntStatus = (event: CustomEvent<AntStatus>) => {
      setAntStatus(event.detail);
    };

    window.addEventListener("ant-status-update", handleAntStatus as EventListener);

    return () => {
      window.removeEventListener("ant-status-update", handleAntStatus as EventListener);
    };
  }, []);

  const handleStartBroadcasting = () => {
    if (!wsClient) {
      onLog("❌ WebSocket not connected");
      return;
    }

    const command = {
      channel: "control.command",
      payload: {
        type: "ant_start",
        timestamp_ms: Date.now(),
      },
    };

    wsClient.send(command);
    onLog("🐜 ANT+ start command sent");
  };

  const handleStopBroadcasting = () => {
    if (!wsClient) {
      onLog("❌ WebSocket not connected");
      return;
    }

    const command = {
      channel: "control.command",
      payload: {
        type: "ant_stop",
        timestamp_ms: Date.now(),
      },
    };

    wsClient.send(command);
    onLog("🐜 ANT+ stop command sent");
  };

  const getStatusColor = (status: AntStatus["status"]) => {
    switch (status) {
      case "broadcasting":
        return "bg-green-100 text-green-800 border-green-300";
      case "connected":
        return "bg-blue-100 text-blue-800 border-blue-300";
      case "error":
        return "bg-red-100 text-red-800 border-red-300";
      default:
        return "bg-gray-100 text-gray-800 border-gray-300";
    }
  };

  const getStatusText = (status: AntStatus["status"]) => {
    switch (status) {
      case "broadcasting":
        return "Broadcasting";
      case "connected":
        return "Connected";
      case "error":
        return "Error";
      default:
        return "Disconnected";
    }
  };

  const canStart = antStatus.status === "disconnected" && wsClient;
  const canStop =
    (antStatus.status === "connected" || antStatus.status === "broadcasting") && wsClient;

  return (
    <div className="rounded border bg-gray-50 p-4">
      <h3 className="mb-3 text-lg font-semibold">ANT+ FE Broadcasting</h3>

      <div className="mb-3 flex items-center gap-3">
        <span
          className={`rounded border px-2 py-1 text-xs font-medium ${getStatusColor(antStatus.status)}`}
        >
          {getStatusText(antStatus.status)}
        </span>

        {antStatus.deviceInfo && (
          <span className="text-xs text-gray-600">
            Device {antStatus.deviceInfo.deviceNumber} ({antStatus.deviceInfo.vendorId})
          </span>
        )}
      </div>

      <div className="mb-3 flex gap-2">
        <button
          className="rounded border bg-green-100 px-3 py-1 text-green-800 hover:bg-green-200 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={handleStartBroadcasting}
          disabled={!canStart}
        >
          Start Broadcasting
        </button>

        <button
          className="rounded border bg-red-100 px-3 py-1 text-red-800 hover:bg-red-200 disabled:cursor-not-allowed disabled:opacity-50"
          onClick={handleStopBroadcasting}
          disabled={!canStop}
        >
          Stop Broadcasting
        </button>
      </div>

      {antStatus.errorMessage && (
        <div className="text-xs text-red-600">Error: {antStatus.errorMessage}</div>
      )}

      {antStatus.lastBroadcast && antStatus.status === "broadcasting" && (
        <div className="text-xs text-gray-500">
          Last broadcast: {new Date(antStatus.lastBroadcast).toLocaleTimeString()}
        </div>
      )}

      <div className="mt-2 text-xs text-gray-500">
        Broadcasts rowing telemetry to ANT+ compatible devices and apps
      </div>
    </div>
  );
}
