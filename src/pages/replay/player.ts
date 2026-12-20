import type { UnifiedTelemetry } from "@/features/common";
import type { ForceCurveStroke } from "@/features/smartrow/force-curve";
import { mapSmartRowToTelemetry } from "@/features/smartrow/map";
import {
  INITIAL_VALUES,
  parseSmartRowEvent,
  type SmartRowValues,
} from "@/features/smartrow/parser";
import type { Recording } from "@/frontend/recorder";

export type ReplayPlayerCallbacks = {
  onTelemetry?: (t: UnifiedTelemetry) => void;
  onForceCurve?: (stroke: ForceCurveStroke) => void;
  onTick?: (positionMs: number) => void;
  onSchedule?: (delayMs: number) => void;
  onPlayStateChange?: (playing: boolean) => void;
};

export class ReplayPlayer {
  private recording: Recording | null = null;
  private index: number = 0;
  private positionMs: number = 0;
  private playing: boolean = false;
  private values: SmartRowValues = { ...INITIAL_VALUES };
  private halted: boolean = true;
  private callbacks: ReplayPlayerCallbacks;
  private timer: any = null;
  private skipInitialDelay: boolean = true;
  private speed: number = 1;

  constructor(callbacks: ReplayPlayerCallbacks = {}) {
    this.callbacks = callbacks;
  }

  load(rec: Recording): void {
    this.recording = rec;
    this.reset();
  }

  /** Playback speed factor (1 = real time) */
  setSpeed(speed: number): void {
    this.speed = Math.max(0.1, speed);
  }

  getPositionMs(): number {
    return this.positionMs;
  }

  start(): void {
    if (!this.recording) return;
    if (this.playing) return;
    this.playing = true;
    this.callbacks.onPlayStateChange?.(true);
    this.scheduleNext();
  }

  stop(): void {
    this.playing = false;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.callbacks.onPlayStateChange?.(false);
  }

  reset(): void {
    this.stop();
    this.index = 0;
    this.positionMs = 0;
    this.values = { ...INITIAL_VALUES };
    this.halted = true;
    this.emitTick();
  }

  /** Move playback position to the start of the recording without clearing loaded state */
  rewindToStart(): void {
    this.stop();
    this.index = 0;
    this.positionMs = 0;
    this.values = { ...INITIAL_VALUES };
    this.halted = true;
    this.emitTick();
  }

  async step(): Promise<void> {
    if (!this.playing) return; // do not step when stopped
    this.processOne();
  }

  async flush(): Promise<void> {
    if (!this.recording) return;
    // Process remaining items immediately, regardless of playing state
    const wasPlaying = this.playing;
    this.playing = true;
    while (this.recording && this.index < this.recording.items.length) {
      this.processOne();
    }
    this.playing = wasPlaying;
  }

  private scheduleNext() {
    if (!this.playing || !this.recording) return;
    if (this.index >= this.recording.items.length) return;
    const currentT = this.positionMs;
    const nextT = this.recording.items[this.index]!.t;
    const delay = Math.max(0, nextT - currentT);
    // Skip the initial gap at t=0 so playback starts immediately
    if (this.index === 0 && this.skipInitialDelay && delay > 0) {
      // Jump to first sample timestamp and emit immediately
      this.positionMs = nextT;
      this.callbacks.onSchedule?.(0);
      this.processOne();
      // Schedule following items normally
      this.scheduleNext();
      return;
    }
    this.callbacks.onSchedule?.(delay);
    this.timer = setTimeout(() => {
      this.processOne();
      this.scheduleNext();
    }, delay / this.speed);
  }

  private processOne() {
    if (!this.playing || !this.recording) return;
    if (this.index >= this.recording.items.length) return;
    const it = this.recording.items[this.index]!;
    this.index++;
    this.positionMs = it.t;

    const d = String(it.d ?? "");
    if (d.length >= 1) {
      if (d.startsWith("f")) {
        this.halted = d.includes("!");
      }
      if (/[a-z]/i.test(d.charAt(0))) {
        const startMs = 0;
        const nowMs = this.positionMs;
        this.values = parseSmartRowEvent(d, this.values, { halted: this.halted, startMs, nowMs });
        // timestamps follow the recording so consumers see the original timing
        const telemetry = mapSmartRowToTelemetry(
          this.values,
          (this.recording.started_ms || 0) + this.positionMs,
        );
        // Derive elapsed time from playback position (ms -> s)
        telemetry.elapsedTimeSeconds = Math.floor(this.positionMs / 1000);
        this.callbacks.onTelemetry?.({ ...telemetry, source: "smartrow" });
        if (this.values.current_force_curve) {
          this.callbacks.onForceCurve?.(this.values.current_force_curve);
        }
      }
    }

    this.emitTick();
  }

  private emitTick() {
    this.callbacks.onTick?.(this.positionMs);
  }
}
