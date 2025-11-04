export type RawItem = {
  t: number;
  d: string;
};

export type Recording = {
  version: 1;
  started_ms: number;
  stopped_ms?: number;
  active: boolean;
  source?: string;
  items: RawItem[];
};

export class Recorder {
  private _active: boolean = false;
  private startedAtMs: number = 0;
  private stoppedAtMs: number | undefined;
  private items: RawItem[] = [];
  private label: string;

  constructor(opts?: { label?: string }) {
    this.label = opts?.label || "rec";
  }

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

  hasItems(): boolean {
    return this.items.length > 0;
  }

  record(line: string): void {
    if (!this._active) return;
    if (!line.startsWith("RX:")) return;
    const ts = Date.now();
    const delta = Math.max(0, ts - this.startedAtMs);
    let payload = line.slice(3).trim();
    if (payload.startsWith(" ")) payload = payload.slice(1);
    this.items.push({ t: delta, d: payload });
  }

  toJSON(): Recording {
    return {
      version: 1,
      started_ms: this.startedAtMs,
      stopped_ms: this.stoppedAtMs,
      active: this._active,
      source: this.label,
      items: this.items.slice(),
    };
  }

  export(): { filename: string; mime: string; content: Uint8Array } {
    const iso = new Date(this.startedAtMs || Date.now()).toISOString().replace(/[:.]/g, "-");
    const filename = `${this.label}-raw-${iso}.json`;
    const json = JSON.stringify(this.toJSON());
    const content = new TextEncoder().encode(json);
    return { filename, mime: "application/json", content };
  }
}
