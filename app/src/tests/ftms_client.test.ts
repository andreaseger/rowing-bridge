import { test, expect } from "bun:test";

import { FtmsClient } from "../frontend/ftms/client";
function u16le(v: number): number[] {
  return [v & 0xff, (v >> 8) & 0xff];
}
test("FtmsClient onNotify maps telemetry (unit without real BT)", () => {
  // Create a client but do not call connect(); invoke private onNotify via casting
  const updates: any[] = [];
  const telem: any[] = [];
  const logs: string[] = [];
  const c = new FtmsClient({
    onUpdate: (o) => updates.push(o),
    onTelemetry: (t) => telem.push(t),
    onEvent: (t) => logs.push(t),
  }) as any;
  // Build minimal packet: flags + mandatory fields only (no optionals)
  const flags = 0;
  const bytes: number[] = [];
  bytes.push(...u16le(flags));
  bytes.push(60); // 30 spm
  bytes.push(...u16le(5));
  const dv = new DataView(new Uint8Array(bytes).buffer);
  c.onNotify({ target: { value: dv } });
  expect(updates.length).toBe(1);
  const parsed = updates[0];
  expect(parsed.strokeRateSpm).toBe(30);
  expect(parsed.strokeCount).toBe(5);
  expect(telem.length).toBe(1);
  expect(telem[0].strokeRate_spm).toBe(30);
  expect(telem[0].strokeCount).toBe(5);
  // logs include raw hex and telemetry lines
  expect(logs.some((l) => l.startsWith("RX: "))).toBeTrue();
  expect(logs.some((l) => l.startsWith("telemetry: "))).toBeTrue();
});
