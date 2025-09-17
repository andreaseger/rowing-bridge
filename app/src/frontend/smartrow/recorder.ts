export type SmartRowRawItem = {
  // relative timestamp in ms since start
  t: number;
  // raw payload without prefix and checksum
  d: string;
};

export type SmartRowRecording = {
  version: 1;
  started_ms: number;
  stopped_ms?: number;
  active: boolean;
  items: SmartRowRawItem[];
};

export class SmartRowRecorder {
  private _active: boolean = false;
  private startedAtMs: number = 0;
  private stoppedAtMs: number | undefined;
  private items: SmartRowRawItem[] = [];

  start(): void {
    this._active = true;
    this.items = [];
    this.startedAtMs = Date.now();
    this.stoppedAtMs = undefined;
  }

  stop(): void {
    this._active = false;
    this.stoppedAtMs = Date.now();
  }

  get active(): boolean {
    return this._active;
  }

  record(line: string): void {
    if (!this._active) return;
    if (!line.startsWith("RX:")) return;
    const ts = Date.now();
    const delta = Math.max(0, ts - this.startedAtMs);
    // strip prefix and any trailing whitespace/checksum chars in the log
    let payload = line.slice(3).trim();
    // Common logs look like: "RX: e00032349527 W0F" or "RX: x00035!&((((($A3"
    // We keep the ASCII payload exactly as-is after the space that follows prefix.
    if (payload.startsWith(" ")) payload = payload.slice(1);
    // Some lines may include trailing CRC like " 7A" at the end; keep full frame for later analysis
    this.items.push({ t: delta, d: payload });
  }

  toJSON(): SmartRowRecording {
    return {
      version: 1,
      started_ms: this.startedAtMs,
      stopped_ms: this.stoppedAtMs,
      active: this._active,
      items: this.items.slice(),
    };
  }

  export(): { filename: string; mime: string; content: Uint8Array } {
    const iso = new Date(this.startedAtMs || Date.now()).toISOString().replace(/[:.]/g, "-");
    const filename = `smartrow-raw-${iso}.json`;
    const json = JSON.stringify(this.toJSON());
    const content = new TextEncoder().encode(json);
    return { filename, mime: "application/json", content };
  }
}
