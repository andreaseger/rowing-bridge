import { memo } from "react";

import { BluetoothIcon } from "./icons";
import type { AntUiStatus, RowerUiStatus } from "../bridge";

type Light = "ok" | "busy" | "error" | "off";

const LIGHT_COLOR: Record<Light, string> = {
  ok: "var(--green)",
  busy: "var(--gold)",
  error: "var(--red)",
  off: "var(--dim)",
};

export function rowerLight(s: RowerUiStatus): Light {
  switch (s) {
    case "connected":
    case "reconnected":
      return "ok";
    case "connecting":
    case "connecting-previous":
    case "requesting-device":
    case "reconnecting":
      return "busy";
    default:
      return "error";
  }
}

export function antLight(s: AntUiStatus): Light {
  switch (s) {
    case "broadcasting":
      return "ok";
    case "connecting":
    case "connected":
      return "busy";
    case "error":
      return "error";
    default:
      return "off";
  }
}

type Props = {
  rower: RowerUiStatus;
  ant: AntUiStatus;
  recording: boolean;
  className?: string;
};

/** Small connection lights: rower (BLE), ANT+, REC. Red = disconnected / error */
function StatusLightsImpl({ rower, ant, recording, className = "" }: Props) {
  const r = rowerLight(rower);
  const a = antLight(ant);
  const row = "flex h-[18px] items-center gap-1.5 text-[13px] font-semibold tracking-[0.06em]";
  return (
    <div className={`flex flex-col gap-1 ${className}`} aria-label="Connection status">
      <div className={row} title={`Rower: ${rower}`} data-testid="light-rower" data-state={r}>
        <BluetoothIcon
          className="h-[14px] w-[14px]"
          color={r === "ok" ? "var(--blue)" : LIGHT_COLOR[r]}
        />
        <span style={{ color: r === "error" ? "var(--red)" : "var(--muted)" }}>ROWER</span>
      </div>
      <div className={row} title={`ANT+: ${ant}`} data-testid="light-ant" data-state={a}>
        <i
          className="mx-0.5 inline-block h-2.5 w-2.5 rounded-full"
          style={{ background: LIGHT_COLOR[a], opacity: a === "off" ? 0.5 : 1 }}
        />
        <span
          style={{
            color: a === "error" ? "var(--red)" : "var(--muted)",
            opacity: a === "off" ? 0.6 : 1,
          }}
        >
          ANT+
        </span>
      </div>
      <div
        className={row}
        title={recording ? "Recording" : "Not recording"}
        data-testid="light-rec"
      >
        <i
          className={`mx-0.5 inline-block h-2.5 w-2.5 rounded-full ${recording ? "rec-blink" : ""}`}
          style={{
            background: recording ? "var(--red)" : "var(--dim)",
            opacity: recording ? 1 : 0.5,
          }}
        />
        <span className="text-muted" style={{ opacity: recording ? 1 : 0.6 }}>
          REC
        </span>
      </div>
    </div>
  );
}

const memoStatusLights = memo(StatusLightsImpl);
export { memoStatusLights as StatusLights };
