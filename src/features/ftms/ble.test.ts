import { test, expect } from "bun:test";

import { FtmsClient } from "./ble";
function u16le(v: number): number[] {
  return [v & 0xff, (v >> 8) & 0xff];
}
test("FtmsClient onNotify maps telemetry (unit without real BT)", () => {
  // Create a client but do not call connect(); invoke private onNotify via casting
  const telem: any[] = [];
  const logs: string[] = [];
  const c = new FtmsClient({
    onTelemetry: (t: any) => telem.push(t),
    onEvent: (t: string) => logs.push(t),
  }) as any;
  // Build minimal packet: flags + mandatory fields only (no optionals)
  const flags = 0;
  const bytes: number[] = [];
  bytes.push(...u16le(flags));
  bytes.push(60); // 30 spm
  bytes.push(...u16le(5));
  const dv = new DataView(new Uint8Array(bytes).buffer);
  c.onNotify({ target: { value: dv } });
  expect(telem.length).toBe(1);
  expect(telem[0].strokeRateSpm).toBe(30);
  expect(telem[0].strokeCount).toBe(5);
  // logs include raw hex and telemetry lines
  expect(logs.some((l) => l.startsWith("RX: "))).toBeTrue();
  expect(logs.some((l) => l.startsWith("telemetry: "))).toBeTrue();
});

test("FtmsClient keeps last stroke rate/count on split (More Data) records", () => {
  const telem: any[] = [];
  const c = new FtmsClient({ onTelemetry: (t: any) => telem.push(t) }) as any;
  const full = new Uint8Array([...u16le(0), 48, ...u16le(7)]);
  const split = new Uint8Array([...u16le(0x01 | (1 << 5)), ...u16le(120)]);
  c.onNotify({ target: { value: new DataView(full.buffer) } });
  c.onNotify({ target: { value: new DataView(split.buffer) } });
  expect(telem[1].strokeRateSpm).toBe(24);
  expect(telem[1].strokeCount).toBe(7);
  expect(telem[1].powerWatts).toBe(120);
});

function fakeControlPoint(opts: { indicate: boolean; failWrites?: boolean }) {
  const calls: string[] = [];
  const writes: number[][] = [];
  let listener: ((evt: any) => void) | null = null;
  const cp = {
    properties: { indicate: opts.indicate },
    startNotifications: async () => {
      calls.push("startNotifications");
    },
    addEventListener: (_type: string, fn: (evt: any) => void) => {
      listener = fn;
    },
    writeValue: async (data: Uint8Array) => {
      calls.push("write");
      if (opts.failWrites) throw new Error("GATT write failed");
      writes.push(Array.from(data));
      const response = new Uint8Array([0x80, data[0]!, 0x01]);
      setTimeout(() => listener?.({ target: { value: new DataView(response.buffer) } }), 0);
    },
  };
  return { cp, calls, writes };
}

test("FtmsClient start enables control point indications before writing", async () => {
  const { cp, calls, writes } = fakeControlPoint({ indicate: true });
  const c = new FtmsClient() as any;
  c.characteristics = new Map([["control", cp]]);
  await c.start();
  await c.stop();
  expect(calls[0]).toBe("startNotifications");
  expect(calls.filter((x) => x === "startNotifications").length).toBe(1);
  expect(writes).toEqual([[0x00], [0x07], [0x08, 0x01]]);
});

test("FtmsClient start/stop tolerate missing or failing control point", async () => {
  const events: string[] = [];
  const c = new FtmsClient({ onEvent: (e) => events.push(e) }) as any;
  await c.start();
  await c.stop();

  const { cp } = fakeControlPoint({ indicate: false, failWrites: true });
  c.characteristics = new Map([["control", cp]]);
  await c.start();
  await c.stop();
  expect(events.some((e) => e.includes("failed"))).toBeTrue();
});
