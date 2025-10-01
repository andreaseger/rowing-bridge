import type { InboundMessage, OutboundMessage } from "../shared/websocket-messages";

export type WSClientOptions = {
  url: string;
  onOpen?: () => void;
  onClose?: (ev?: CloseEvent) => void;
  onError?: (ev?: Event) => void;
  onMessage?: (data: InboundMessage) => void;
  autoReconnect?: boolean;
  maxReconnectAttempts?: number;
  reconnectInterval?: number;
  keepAliveInterval?: number;
};

export class TelemetryWSClient {
  private socket: WebSocket | null = null;
  private opts: WSClientOptions;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private keepAliveTimer: ReturnType<typeof setInterval> | null = null;
  private isIntentionallyClosed = false;

  constructor(opts: WSClientOptions) {
    this.opts = {
      autoReconnect: true,
      maxReconnectAttempts: 10,
      reconnectInterval: 1000, // Start with 1 second
      keepAliveInterval: 30000, // Ping every 30 seconds
      ...opts,
    };
  }

  connect() {
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    )
      return;

    this.isIntentionallyClosed = false;
    this.clearTimers();

    try {
      this.socket = new WebSocket(this.opts.url);

      this.socket.addEventListener("open", () => {
        this.reconnectAttempts = 0;
        this.startKeepAlive();
        this.opts.onOpen?.();
      });

      this.socket.addEventListener("close", (ev) => {
        this.clearTimers();
        this.opts.onClose?.(ev);

        // Auto-reconnect on unexpected closure
        if (!this.isIntentionallyClosed && this.opts.autoReconnect) {
          this.scheduleReconnect();
        }
      });

      this.socket.addEventListener("error", (ev) => {
        this.opts.onError?.(ev);
      });

      this.socket.addEventListener("message", (ev) => {
        // Handle pong responses (keep-alive)
        if (ev.data === "pong") {
          // Server responded to our ping, connection is alive
          return;
        }

        // Handle other messages
        try {
          const data = JSON.parse(ev.data) as InboundMessage;
          this.opts.onMessage?.(data);
        } catch (error) {
          console.error("Failed to parse WebSocket message:", error);
        }
      });
    } catch (error) {
      console.error("WebSocket connection failed:", error);
      if (this.opts.autoReconnect) {
        this.scheduleReconnect();
      }
    }
  }

  disconnect() {
    this.isIntentionallyClosed = true;
    this.clearTimers();

    if (this.socket) {
      try {
        this.socket.close(1000, "Client disconnect");
      } catch {}
    }
    this.socket = null;
    this.reconnectAttempts = 0;
  }

  sendTelemetry(payload: unknown) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    try {
      this.socket.send(JSON.stringify({ channel: "telemetry.stream", payload }));
      return true;
    } catch (error) {
      console.error("Failed to send telemetry:", error);
      return false;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectAttempts >= (this.opts.maxReconnectAttempts || 10)) {
      console.error("Max reconnection attempts reached");
      return;
    }

    // Exponential backoff: 1s, 2s, 4s, 8s, 16s, 32s, max 60s
    const delay = Math.min(
      (this.opts.reconnectInterval || 1000) * Math.pow(2, this.reconnectAttempts),
      60000,
    );

    this.reconnectAttempts++;
    console.log(`WebSocket reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  private startKeepAlive() {
    if (!this.opts.keepAliveInterval) return;

    this.keepAliveTimer = setInterval(() => {
      if (this.socket && this.socket.readyState === WebSocket.OPEN) {
        try {
          this.socket.send("ping");
        } catch (error) {
          console.error("Failed to send keep-alive ping:", error);
        }
      }
    }, this.opts.keepAliveInterval);
  }

  private clearTimers() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.keepAliveTimer) {
      clearInterval(this.keepAliveTimer);
      this.keepAliveTimer = null;
    }
  }

  send(message: OutboundMessage): void {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      console.warn("WebSocket not connected, cannot send message");
      return;
    }

    try {
      this.socket.send(JSON.stringify(message));
    } catch (error) {
      console.error("Failed to send message:", error);
    }
  }
}
