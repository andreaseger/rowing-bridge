export type WSClientOptions = {
  url: string;
  onOpen?: () => void;
  onClose?: (ev?: CloseEvent) => void;
  onError?: (ev?: Event) => void;
};

export class TelemetryWSClient {
  private socket: WebSocket | null = null;
  private opts: WSClientOptions;

  constructor(opts: WSClientOptions) {
    this.opts = opts;
  }

  connect() {
    if (
      this.socket &&
      (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)
    )
      return;
    this.socket = new WebSocket(this.opts.url);
    this.socket.addEventListener("open", () => this.opts.onOpen?.());
    this.socket.addEventListener("close", (ev) => this.opts.onClose?.(ev));
    this.socket.addEventListener("error", (ev) => this.opts.onError?.(ev));
  }

  disconnect() {
    if (this.socket) {
      try {
        this.socket.close();
      } catch {}
    }
    this.socket = null;
  }

  sendTelemetry(payload: unknown) {
    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) return false;
    this.socket.send(JSON.stringify({ channel: "telemetry.stream", payload }));
    return true;
  }
}
