import { useEffect, useMemo, useRef, useState } from "react";

import type { InboundMessage, AntStatus } from "../../shared/ws";

export type TelemetryWSClientLike = {
  connect: () => void;
  disconnect: () => void;
  send: (message: any) => void;
  sendTelemetry: (payload: unknown) => boolean;
};

export type UseTelemetryWSOptions = {
  url: string;
  clientFactory: (opts: {
    url: string;
    onOpen: () => void;
    onClose: (ev?: CloseEvent) => void;
    onError: (ev?: Event) => void;
    onMessage: (data: InboundMessage) => void;
  }) => TelemetryWSClientLike;
};

export function useTelemetryWS(opts: UseTelemetryWSOptions) {
  const [wsStatus, setWsStatus] = useState(
    "ws:connecting" as
      | "ws:connecting"
      | "ws:connected"
      | "ws:closed"
      | "ws:reconnecting"
      | "ws:error",
  );
  const clientRef = useRef<TelemetryWSClientLike | null>(null);

  // Memoize factory inputs
  const factoryArgs = useMemo(
    () => ({
      url: opts.url,
      onOpen: () => setWsStatus("ws:connected"),
      onClose: (ev?: CloseEvent) => {
        const code = ev?.code;
        if (code === 1000) setWsStatus("ws:closed");
        else if (code === 1006) setWsStatus("ws:reconnecting");
        else setWsStatus("ws:error");
      },
      onError: () => setWsStatus("ws:error"),
      onMessage: (data: InboundMessage) => {
        if (data?.channel === "server.event" && data.payload?.type === "ant_status") {
          const antStatusEvent = new CustomEvent("ant-status-update", {
            detail: data.payload.ant_status as AntStatus,
          });
          window.dispatchEvent(antStatusEvent);
        }
      },
    }),
    [opts.url],
  );

  useEffect(() => {
    if (!clientRef.current) {
      clientRef.current = opts.clientFactory(factoryArgs);
    }
    clientRef.current.connect();
    return () => {
      clientRef.current?.disconnect();
      clientRef.current = null;
    };
  }, [opts.clientFactory, factoryArgs, opts]);

  return { wsStatus, wsClient: clientRef.current } as const;
}
