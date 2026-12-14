import { test, expect } from "bun:test";

import { FTMS_FLAG, parseFtmsRowingData } from "./parser";

function hex(s: string): DataView {
  const bytes = s.match(/../g)!.map((b) => parseInt(b, 16));
  return new DataView(new Uint8Array(bytes).buffer);
}

function u16le(v: number): number[] {
  return [v & 0xff, (v >> 8) & 0xff];
}
function u24le(v: number): number[] {
  return [v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff];
}
function i16le(v: number): number[] {
  const n = (v << 16) >> 16; // force int16 range
  return [n & 0xff, (n >> 8) & 0xff];
}

test("parseFtmsRowingData decodes core and optional fields", () => {
  // Build a Rowing Machine Data packet
  let flags = 0;
  flags |= 1 << FTMS_FLAG.totalDistancePresent;
  flags |= 1 << FTMS_FLAG.instantaneousPacePresent;
  flags |= 1 << FTMS_FLAG.averagePacePresent;
  flags |= 1 << FTMS_FLAG.instantaneousPowerPresent;
  flags |= 1 << FTMS_FLAG.averagePowerPresent;
  flags |= 1 << FTMS_FLAG.resistanceLevelPresent;
  flags |= 1 << FTMS_FLAG.expendedEnergyPresent;
  flags |= 1 << FTMS_FLAG.heartRatePresent;
  flags |= 1 << FTMS_FLAG.metabolicEquivalentPresent;
  flags |= 1 << FTMS_FLAG.elapsedTimePresent;
  flags |= 1 << FTMS_FLAG.remainingTimePresent;

  const bytes: number[] = [];
  // flags (uint16le)
  bytes.push(...u16le(flags));
  // mandatory: stroke rate raw (0.5 spm units) and stroke count (u16)
  bytes.push(56); // 28 spm
  bytes.push(...u16le(123)); // stroke count
  // total distance (u24)
  bytes.push(...u24le(1000));
  // instant pace (u16, seconds/500m, resolution 1 s)
  bytes.push(...u16le(120));
  // average pace
  bytes.push(...u16le(130));
  // instant power (i16)
  bytes.push(...i16le(200));
  // average power (i16)
  bytes.push(...i16le(180));
  // resistance level (i16)
  bytes.push(...i16le(10));
  // expended energy: total (u16), per hour (u16), per min (u8)
  bytes.push(...u16le(50));
  bytes.push(...u16le(600));
  bytes.push(10);
  // heart rate (u8)
  bytes.push(150);
  // MET * 10 (u8)
  bytes.push(85); // 8.5 MET
  // elapsed time (u16)
  bytes.push(...u16le(90));
  // remaining time (u16)
  bytes.push(...u16le(300));

  const dv = new DataView(new Uint8Array(bytes).buffer);
  const obj = parseFtmsRowingData(dv);

  expect(obj.strokeRateSpm).toBeCloseTo(28);
  expect(obj.strokeCount).toBe(123);
  expect(obj.totalDistanceMeters).toBe(1000);
  expect(obj.instantaneousPaceSecondsPer500m).toBeCloseTo(120);
  expect(obj.averagePaceSecondsPer500m).toBeCloseTo(130);
  expect(obj.instantaneousPowerWatts).toBe(200);
  expect(obj.averagePowerWatts).toBe(180);
  expect(obj.resistanceLevel).toBe(10);
  expect(obj.totalEnergyKcal).toBe(50);
  expect(obj.energyPerHourKcal).toBe(600);
  expect(obj.energyPerMinuteKcal).toBe(10);
  expect(obj.heartRateBpm).toBe(150);
  expect(obj.met).toBeCloseTo(8.5);
  expect(obj.elapsedTimeSeconds).toBe(90);
  expect(obj.remainingTimeSeconds).toBe(300);
});

test("parseFtmsRowingData decodes a recorded rower packet (pace in whole seconds)", () => {
  // From src/tests/recordings/ftms-raw-2025-09-20T23-02-11-725Z.json
  const obj = parseFtmsRowingData(hex("7C092A0E004400001D0124010F000F0001003400002E00"));
  expect(obj.moreData).toBe(false);
  expect(obj.strokeRateSpm).toBe(21);
  expect(obj.strokeCount).toBe(14);
  expect(obj.totalDistanceMeters).toBe(68);
  expect(obj.instantaneousPaceSecondsPer500m).toBe(285); // 4:45 /500m at 15 W
  expect(obj.averagePaceSecondsPer500m).toBe(292);
  expect(obj.instantaneousPowerWatts).toBe(15);
  expect(obj.averagePowerWatts).toBe(15);
  expect(obj.elapsedTimeSeconds).toBe(46);
});

test("parseFtmsRowingData omits stroke rate/count when More Data is set", () => {
  const flags = (1 << FTMS_FLAG.moreData) | (1 << FTMS_FLAG.instantaneousPowerPresent);
  const obj = parseFtmsRowingData(
    new DataView(new Uint8Array([...u16le(flags), ...i16le(150)]).buffer),
  );
  expect(obj.moreData).toBe(true);
  expect(obj.strokeRateSpm).toBeUndefined();
  expect(obj.strokeCount).toBeUndefined();
  expect(obj.instantaneousPowerWatts).toBe(150);
});

test("parseFtmsRowingData tolerates truncated packets", () => {
  const full = "7C092A0E004400001D0124010F000F0001003400002E00";
  for (let len = 0; len < full.length; len += 2) {
    const dv = new DataView(
      new Uint8Array(
        full
          .slice(0, len)
          .match(/../g)
          ?.map((b) => parseInt(b, 16)) ?? [],
      ).buffer,
    );
    expect(() => parseFtmsRowingData(dv)).not.toThrow();
  }
  const obj = parseFtmsRowingData(hex("7C092A0E00440000"));
  expect(obj.totalDistanceMeters).toBe(68);
  expect(obj.instantaneousPaceSecondsPer500m).toBeUndefined();
});
